/* 示例角色收口（v6）
   规则：
   1) 第24轮：已取消任何示例梦角，梦角1/2 与旧梦角3-11、江照/苏晚/桃妖/沈肆等全部清掉，只保留玩家自建；
   2) 玩家自己创建的角色（custom:true 或不在演示名册里）保留；
   3) 同步清理会话、朋友圈、信箱、好友申请、聊天记录、角色专属卡里的残影；
   4) 已被玩家永久删除的示例用 wcc_removed_samples 记住，不再自动补回。
   只改本机演示存储，不动页面样式。 */
(function () {
  try {
    /* ★第25轮关键修复：本脚本原来「每次打开页面都跑一遍」。
       它会把 wechat_chatlist_v2 / wechat_moments 里 key 不在 wechat_dreams 的条目
       当成示例数据删掉，于是出现用户投诉的三件事：
         ① 主页显示已添加好友，主聊天列表却没有该角色；
         ② 已发布的朋友圈动态莫名消失；
         ③ 大退重开后「像全新软件」。
       现在改为「版本号守卫」：当前版本已迁移过就直接返回，只做一次。 */
    if (localStorage.getItem('wechat_demo_trim_v7') === '1') return;

    var OLD_NAMES = [
      '江照','苏晚','Charles Xavier','阿炽','白鹭','Kazuki 一树',
      '沈聿','桃夭','何昭','阿音','小满','林深'
    ];
    var DEMO_NAMES = ['梦角3','梦角4','梦角5','梦角6','梦角7','梦角8','梦角9','梦角10','梦角11'];
    var DEMO_WXID_PREFIX = ['bailu_','kazuki_','shenyu_','taoyao_','hezhao_','ayin_','xiaoman_'];
    var DEMO_AREAS = { '京都':1, '苏州':1, '北京':1, '纽约':1, '广州':1 };
    var SAMPLE_KEYS = { 'c_jiangzhao':1, 'c_suwan':1, 'c_prof_x':1 };
    var SAMPLE_NAMES = { '梦角1':1, '梦角2':1, '梦角3':1 };
    var OLD_ROLE_SCOPE = { 'char:c_prof_x':1, 'char:c_hezhao':1, 'char:c_ayin':1, 'char:c_xiaoman':1 };

    function read(k, dflt) {
      try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? dflt : v; }
      catch (e) { return dflt; }
    }
    function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    function arrSet(a) {
      var o = {};
      (Array.isArray(a) ? a : []).forEach(function (x) { if (x) o[String(x)] = 1; });
      return o;
    }
    function demoKey(k) {
      return OLD_NAMES.indexOf(k) > -1 || DEMO_NAMES.indexOf(k) > -1 ||
        k === '示例梦角' || k === '梦角-主角' || k === '梦角-通知' || k === '梦角-林深' ||
        k === '梦角-店铺' || k === '订阅号消息';
    }
    function isDemoDream(d) {
      if (!d) return false;
      var key = d.key || d.name, name = d.name || d.key;
      if (d.custom === true) return false;              /* 玩家新加的，明确保留 */
      if (d.sample === true) return true;              /* 第24轮：带 sample 标记的都是示例 */
      if (SAMPLE_NAMES[key] || SAMPLE_NAMES[name]) return true;
      if (d.roleId && SAMPLE_KEYS[d.roleId] && d.roleId !== 'c_jiangzhao' && d.roleId !== 'c_suwan') return true;
      if (d.roleId && OLD_ROLE_SCOPE['char:' + d.roleId]) return true;
      if (OLD_NAMES.indexOf(key) > -1 || OLD_NAMES.indexOf(name) > -1) return true;
      if (DEMO_NAMES.indexOf(key) > -1 || DEMO_NAMES.indexOf(name) > -1) return true;
      var wx = String(d.wxid || '');
      if (DEMO_WXID_PREFIX.some(function (p) { return wx.indexOf(p) === 0; })) return true;
      if ((DEMO_AREAS[d.area] || 0) && (DEMO_NAMES.indexOf(name) > -1 || DEMO_NAMES.indexOf(key) > -1)) return true;
      return false;
    }
    function isDemoChat(c) {
      if (!c) return false;
      var key = c.key || c.name, name = c.name || c.key;
      if (c.sample) return true;
      return demoKey(key) || demoKey(name) || OLD_NAMES.indexOf(name) > -1 || OLD_NAMES.indexOf(key) > -1;
    }

    /* ---------- 梦角名册：第24轮起只保留玩家自建，不再补齐示例梦角 ---------- */
    var removedSamples = arrSet(read('wcc_removed_samples', []));
    var dreams = read('wechat_dreams', null);
    if (!Array.isArray(dreams)) dreams = [];
    var kept = dreams.filter(function (d) { return d && !isDemoDream(d) && !removedSamples[d.key || d.name]; });
    /* 旧版本这里会把梦角1/梦角2 补回来（hadUserDream ? push : unshift）。
       玩家已明确要求全部删掉示例梦角，所以补齐逻辑已删除：
       空列表就是空列表，页面走「还没有梦角」空态。 */
    write('wechat_dreams', kept);

    var live = {};
    kept.forEach(function (d) { live[d.key || d.name] = 1; live[d.name] = 1; });
    var liveKeys = {};
    kept.forEach(function (d) { liveKeys[d.key || d.name] = 1; });
    var dropped = {};
    dreams.forEach(function (d) {
      if (isDemoDream(d) || removedSamples[d.key || d.name]) {
        dropped[d.key || d.name] = 1; dropped[d.name] = 1;
      }
    });

    /* ---------- 会话列表 ---------- */
    var hidden = read('wechat_hidden_chats', {});
    if (!hidden || typeof hidden !== 'object') hidden = {};
    var chats = read('wechat_chatlist_v2', []);
    if (Array.isArray(chats)) {
      var outChats = [];
      chats.forEach(function (c) {
        if (!c) return;
        if (isDemoChat(c)) { hidden[c.key || c.name] = 1; return; }
        if ((c.kind === 'dream' || (!c.kind && !c.isGroup && !c.sys)) && !live[c.key || c.name]) {
          hidden[c.key || c.name] = 1; return;
        }
        if (hidden[c.key || c.name] && (c.kind === 'dream')) return;
        outChats.push(c);
      });
      write('wechat_chatlist_v2', outChats);
    }
    write('wechat_hidden_chats', hidden);

    /* ---------- 好友申请 / 被删池 / 已添加 ---------- */
    var reqs = read('wcc_reqs', []);
    if (Array.isArray(reqs)) {
      write('wcc_reqs', reqs.filter(function (r) {
        if (!r) return false;
        var k = r.key || r.name;
        return !isDemoChat({ key:k, name:r.name });
      }));
    }
    var del = read('wcc_deleted', []);
    if (Array.isArray(del)) write('wcc_deleted', del.filter(function (d) { return d && !isDemoDream(d); }));
    var added = read('wcc_added', []);
    if (Array.isArray(added)) write('wcc_added', added.filter(function (d) { return d && !isDemoDream(d); }));

    /* ---------- 摘要 / 未读 / 置顶 / 免打扰 / 星标 / 新朋友 ---------- */
    ['wechat_home_summary','wechat_unread','wechat_mutes','wechat_pins','wechat_newfriend',
     'wechat_keepchat','wechat_clear'].forEach(function (base) {
      var v = read(base, null);
      if (!v || typeof v !== 'object') return;
      Object.keys(v).forEach(function (k) {
        if (dropped[k] || demoKey(k) || (base !== 'wechat_clear' && !live[k] && /^梦角/.test(k))) delete v[k];
      });
      write(base, v);
    });

    /* ---------- 朋友圈 / 信箱 / 星标 ---------- */
    ['wechat_moments','wechat_letters'].forEach(function (key) {
      var list = read(key, null);
      if (!Array.isArray(list)) return;
      write(key, list.filter(function (m) {
        if (!m) return false;
        var k = m.key || m.name;
        return !isDemoChat({ key:k, name:m.name }) && (!k || live[k] || !/^梦角/.test(k));
      }));
    });
    var stars = read('wechat_star', null);
    if (Array.isArray(stars)) write('wechat_star', stars.filter(function (k) { return live[k] || !/^梦角/.test(k); }));

    /* ---------- 聊天记录 / 名片缓存：删掉旧演示键 ---------- */
    var keys = [];
    for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    keys.forEach(function (k) {
      if (!k) return;
      if (/^(wechat_msgs_|wechat_peer_|wechat_rel_|wechat_clear_|wechat_keepchat_|wechat_star_)/.test(k)) {
        var suffix = k.replace(/^wechat_(msgs|peer|rel|clear|keepchat|star)_/, '');
        if (suffix && (demoKey(suffix) || OLD_NAMES.indexOf(suffix) > -1)) {
          if (suffix !== '梦角-交流群') localStorage.removeItem(k);
        }
      }
    });

    /* ---------- 角色专属卡：删掉第三角色/旧角色的孤儿卡 ---------- */
    var cs = read('wcc_cards_v2', null);
    if (cs && Array.isArray(cs.cards)) {
      cs.cards = cs.cards.filter(function (c) { return !(c && c.cat === 'role' && OLD_ROLE_SCOPE[c.scope]); });
      /* 拾取卡语义升级：删掉旧的「回声/复述/你是这个意思吧」模板卡，
         只保留玩家真实原话（tags 里带 pickup）与新写入的 collected 卡 */
      cs.cards = cs.cards.filter(function (c) {
        if (!c || c.cat !== 'pick') return true;
        if (c.tags && c.tags.indexOf('pickup') > -1) return true;
        return false;
      });
      /* 旧版本每次重开都从 c0001 重新编号，会留下同 ID 的重复卡；这里只保留最早的一张 */
      var seen = {};
      cs.cards = cs.cards.filter(function (c) {
        if (!c || !c.id) return true;
        if (seen[c.id]) return false;
        seen[c.id] = 1;
        return true;
      });
      var seq = Number(cs.seq) || 0;
      cs.cards.forEach(function (c) {
        var m = c && String(c.id || '').match(/^c(\d+)$/);
        if (m) seq = Math.max(seq, parseInt(m[1], 10) || 0);
      });
      cs.seq = seq;
      write('wcc_cards_v2', cs);
    }

    localStorage.setItem('wechat_demo_trim_v6', '1');
    localStorage.setItem('wechat_demo_trim_v7', '1');
  } catch (e) {}
})();
