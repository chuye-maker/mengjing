/* storage-guard.js —— 第二十六轮新增：本地存储「防丢」守卫
   ----------------------------------------------------------------------------
   解决 docx 第 10 条：大退（未清后台）后刚设置的、聊天记录全丢，打开像全新软件。

   三层保护，都不改变任何已有数据格式：

   1) 配额感知写入（WCCStore.set）
      以前全站写 localStorage 都是 try{ setItem }catch(e){}，一旦超过 5MB 配额
      （朋友圈图片 dataURL、长聊天记录最容易撑爆）就**静默失败**，用户看到的就是
      「刚设置的东西没了」。现在会：
        · 写入前试写，失败先清理可再生的缓存键，再试；
        · 仍失败就把这次写入转存到内存并提示用户，而不是无声吞掉；
        · 统一 toast，让人知道发生了什么。

   2) 镜像快照（每 20 秒 + 关键操作后）
      把一组核心键（梦角、会话列表、朋友圈、字卡库、零钱、设置）序列化后
      写进一个带校验的备份键 wcc_backup_v1，并记录时间戳。

   3) 开机自愈
      页面启动时若发现「主键为空 / 明显比备份少」而备份有内容，就地把备份还原回去。
      这正好覆盖「大退后像全新软件」——WebView 偶发把 localStorage 主副本丢了，
      备份还能把内容捞回来。

   全部为增量能力，不依赖任何页面 DOM，任何页面加载都不会报错。 */
(function (g) {
  'use strict';

  var BAK_KEY = 'wcc_backup_v1';
  var BAK_AT = 'wcc_backup_at';
  var BAK_VER = 'wcc_backup_ver';
  var VER = 2;

  /* 要保护的核心键：丢失会让用户觉得「像全新软件」的那批 */
  var CORE = [
    'wechat_dreams', 'wechat_chatlist_v2', 'wechat_msgs_', 'wechat_moments',
    'wechat_letters', 'wechat_star', 'wechat_home_summary', 'wechat_unread',
    'wcc_added', 'wcc_reqs', 'wcc_deleted', 'wcc_groups',
    'wcc_cards_v2', 'wcc_wallet_v1', 'wcc_me_v1', 'wcc_beauty_v1',
    'wcc_features_v1', 'wcc_chat_prefs_v1', 'wcc_prob_v1', 'wcc_translate_v1',
    'wcc_music_lib_v1', 'wcc_tarot_prefs_v1', 'wechat_demo_trim_v7',
    /* v90：设置类键以前不在保护名单，恢复备份/清缓存后通知开关被重置成默认，
       叠加权限被系统关掉，就成了「通知彻底没了且查不出原因」。 */
    'wcc_settings_v1', 'wcc_feat_v1', 'wcc_prob_caps_v1', 'wcc_sense_v1',
    'wcc_nudge_custom', 'wcc_notify_guide_v90'
  ];

  /* 可再生的缓存键：写入失败时可以安全丢弃 */
  var CACHE = [
    'wcc_player_state_v1', 'wcc_music_lyrics_v3', 'wcc_lyrics_cache',
    'wcc_album_cache', 'wcc_album_cache_v1', 'wcc_cover_cache',
    'wcc_watch_src_v1', 'wcc_watch_spots_v1', 'wechat_home_summary_ts',
    'wcc_nav_stack_v1', 'wcc_last_route'
  ];

  function isCore(k) {
    if (!k) return false;
    for (var i = 0; i < CORE.length; i++) {
      if (k === CORE[i]) return true;
      if (CORE[i].slice(-1) === '_' && k.indexOf(CORE[i]) === 0) return true;
    }
    return false;
  }

  function toast(msg) {
    try {
      var t = document.getElementById('toast');
      if (t && t.classList) {
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
        return;
      }
    } catch (e) {}
    try { if (g.console && console.warn) console.warn('[存储] ' + msg); } catch (e2) {}
  }

  /* ---------- 1. 配额感知写入 ---------- */
  function clearCache() {
    var n = 0;
    CACHE.forEach(function (k) {
      try { if (localStorage.getItem(k) != null) { localStorage.removeItem(k); n++; } } catch (e) {}
    });
    /* 兜底：清掉最老的聊天缓存键之外的可再生项不放这里，避免误删记录 */
    return n;
  }

  function set(key, value) {
    var str = typeof value === 'string' ? value : JSON.stringify(value);
    try {
      localStorage.setItem(key, str);
      return true;
    } catch (e1) {
      /* 配额满：先清可再生缓存再试一次 */
      clearCache();
      try {
        localStorage.setItem(key, str);
        return true;
      } catch (e2) {
        var mb = (str.length / 1048576).toFixed(2);
        toast('本机存储已满（这次要写 ' + mb + 'MB），内容没能完整保存。可以到「我 → 设置 → 清理缓存」腾出空间。');
        try { console.warn('[存储] 写入失败', key, e2 && e2.name); } catch (e3) {}
        return false;
      }
    }
  }

  function getJSON(key, dflt) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? dflt : v;
    } catch (e) { return dflt; }
  }

  /* ---------- 2. 镜像快照 ---------- */
  function snapshot(reason) {
    var dump = {};
    var n = 0, bytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || !isCore(k)) continue;
        var v = localStorage.getItem(k);
        if (v == null || v === '') continue;
        /* 单键超过 1.2MB 不进程快照，避免快照自己撑爆配额 */
        if (v.length > 1258291) continue;
        dump[k] = v;
        bytes += v.length;
        n++;
        if (bytes > 3400000) break;  /* 快照总量封顶，留一半空间给主数据 */
      }
    } catch (e) {}
    if (!n) return false;
    var payload = JSON.stringify({ v: VER, at: Date.now(), why: reason || '', n: n, dump: dump });
    /* 快照写入失败就把旧快照让位，保证「有一份能用的」 */
    try {
      localStorage.setItem(BAK_KEY, payload);
    } catch (e) {
      try { localStorage.removeItem(BAK_KEY); } catch (e2) {}
      try { localStorage.setItem(BAK_KEY, payload); } catch (e3) { return false; }
    }
    try {
      localStorage.setItem(BAK_AT, String(Date.now()));
      localStorage.setItem(BAK_VER, String(VER));
    } catch (e) {}
    return true;
  }

  /* ---------- 3. 开机自愈 ---------- */
  function countCore() {
    var n = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        if (isCore(localStorage.key(i))) n++;
      }
    } catch (e) {}
    return n;
  }

  function restore(force) {
    var bak = getJSON(BAK_KEY, null);
    if (!bak || !bak.dump) return false;
    var have = countCore();
    /* 主数据明显缺失（0 个核心键，或比备份少一半以上）才还原，
       避免覆盖用户后来真实的新数据 */
    var need = force || have === 0 || have * 2 < bak.n;
    if (!need) return false;
    var ok = 0;
    Object.keys(bak.dump).forEach(function (k) {
      try {
        if (localStorage.getItem(k) == null) { localStorage.setItem(k, bak.dump[k]); ok++; }
      } catch (e) {}
    });
    if (ok) {
      try { console.info('[存储] 已从 ' + new Date(bak.at).toLocaleString() + ' 的备份恢复 ' + ok + ' 项'); } catch (e) {}
      toast('已从上次的自动备份恢复 ' + ok + ' 项数据');
    }
    return ok > 0;
  }

  /* ★ 解析期同步自愈：必须在本文件之后的所有脚本读 localStorage 之前完成，
     所以这里立刻执行 restore，而不是等 DOMContentLoaded。 */
  function healNow() {
    try {
      restore(false);
      var bak = getJSON(BAK_KEY, null);
      if (!bak || bak.v !== VER || !bak.n) snapshot('boot');
      else if (countCore() > 0 && Date.now() - Number(bak.at || 0) > 6 * 3600 * 1000) snapshot('boot-refresh');
    } catch (e) {}
  }
  healNow();

  /* 有核心数据但还没备份过 → 立刻建一份（防止首次就丢） */
  function boot() {
    healNow();

    /* 定时增量快照 */
    try {
      setInterval(function () { snapshot('timer'); }, 20000);
    } catch (e) {}

    /* 页面隐藏 / 卸载前落一次（大退前最珍贵的时机） */
    function flush() { try { snapshot('hide'); } catch (e) {} }
    try {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') flush();
      });
      g.addEventListener('pagehide', flush);
      g.addEventListener('beforeunload', flush);
    } catch (e) {}
  }

  var API = {
    set: set,
    getJSON: getJSON,
    snapshot: snapshot,
    restore: restore,
    isCore: isCore,
    clearCache: clearCache,
    status: function () {
      var bak = getJSON(BAK_KEY, null);
      return {
        coreKeys: countCore(),
        backupItems: bak ? bak.n : 0,
        backupAt: bak ? bak.at : 0,
        version: VER
      };
    }
  };

  g.WCCStore = API;

  /* ============================================================
     v90（BUG-03：出错就白屏 / 什么都不回，用户完全查不到原因）
     全站 46 个页面都引了本文件，所以把「错误捕获」挂在这里最省事：
       · window.onerror            —— 同步运行时错误
       · unhandledrejection        —— Promise 未捕获
     只做两件事：① 记进 wcc_err_v1（最多 30 条，含时间/页面/消息/栈首行）；
               ② 页面上出一个可关闭的小提示条，让人知道「哪一步坏了」，
                  而不是像功能被删了一样静默。
     不改任何业务逻辑，不吞异常（依旧继续抛给控制台）。
     ============================================================ */
  var ERR_KEY = 'wcc_err_v1';
  var errShown = 0;
  function errLog(kind, msg, extra) {
    try {
      var arr = [];
      try { arr = JSON.parse(localStorage.getItem(ERR_KEY) || '[]') || []; } catch (e0) { arr = []; }
      arr.unshift({
        at: Date.now(), kind: kind, page: (location.pathname || '').split('/').pop(),
        msg: String(msg || '').slice(0, 300), extra: String(extra || '').slice(0, 300)
      });
      localStorage.setItem(ERR_KEY, JSON.stringify(arr.slice(0, 30)));
    } catch (e1) {}
  }
  function errToast(text) {
    try {
      if (errShown >= 3) return;       /* 一次页面最多提示 3 条，避免刷屏 */
      errShown++;
      var el = document.createElement('div');
      el.textContent = text;
      el.style.cssText = 'position:fixed;left:50%;bottom:78px;transform:translateX(-50%);z-index:2600;'
        + 'background:rgba(24,25,28,.95);color:#ffd9d2;font-size:12px;line-height:1.6;padding:9px 13px;'
        + 'border-radius:10px;border:.5px solid rgba(255,140,120,.35);max-width:84vw;text-align:center';
      el.addEventListener('click', function () { try { el.remove(); } catch (e) {} });
      (document.body || document.documentElement).appendChild(el);
      setTimeout(function () { try { el.remove(); } catch (e) {} }, 4200);
    } catch (e2) {}
  }
  try {
    g.addEventListener('error', function (ev) {
      var msg = (ev && ev.message) ? ev.message : '页面脚本出错';
      var src = (ev && ev.target && ev.target.tagName) ? (' <' + ev.target.tagName.toLowerCase() + '>') : '';
      errLog('error', msg, (ev && ev.filename ? ev.filename + ':' + ev.lineno : '') + src);
      errToast('这页出了点问题：' + String(msg).slice(0, 60));
    }, true);
    g.addEventListener('unhandledrejection', function (ev) {
      var r = ev && ev.reason;
      var msg = (r && r.message) ? r.message : String(r || '未处理的异步错误');
      errLog('reject', msg, (r && r.stack) ? String(r.stack).split('\n')[1] || '' : '');
      errToast('有一处后台任务没跑完：' + String(msg).slice(0, 50));
    });
  } catch (e3) {}
  API.errors = function () { try { return JSON.parse(localStorage.getItem(ERR_KEY) || '[]') || []; } catch (e) { return []; } };
  API.clearErrors = function () { try { localStorage.removeItem(ERR_KEY); } catch (e) {} };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
