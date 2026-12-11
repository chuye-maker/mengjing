/* ============================================================
   nav.js —— 第十八轮修正版（v2）
   ------------------------------------------------------------
   修正的关键 BUG：
   v1 把栈里的地址存成「去掉 .html 的文件名」（settings、chat），
   返回时 location.replace('settings') → 服务器上没有这个文件 → 白屏。
   现在栈里一律保存「完整文件名 + 查询串」，并对旧栈做兼容补全。

   行为：
   1) 每页加载时把自己的完整地址压栈，连续重复不入栈，栈深 40。
   2) 返回：先弹掉栈尾当前页 → 取上一页 → replace 过去；
      栈空了按 PARENT 表回上级；目标与当前相同则再退一级。
   3) 接管 #back / #backBtn / .back / .nav-back / [data-nav-back]，
      跳过 [data-close]、[data-nav-own]、以及自管返回的五个页面。
   4) 对外 WCCNav.go/back/replace/home/stack/applyCss。
   5) 全站注入美化 CSS 库（wcc_css_lib）。
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'wcc_nav_stack_v1';
  var MAX = 40;
  var HOME = 'wechat-page1-v7.html';

  var SELF = (location.pathname.split('/').pop() || HOME);
  var HAS_EXT = /\.html?$/i.test(SELF);

  /* 无栈可退时的「上级页」 */
  var PARENT = {
    'index.html': HOME,
    'wechat-page1-v7.html': HOME,
    'chat.html': HOME,
    'system.html': HOME,
    'group.html': HOME,
    'discover.html': HOME,
    'me.html': HOME,
    'contacts.html': HOME,
    'settings.html': 'me.html',
    'settings-prob.html': 'settings.html',
    'settings-beauty.html': 'settings.html',
    'translate-settings.html': 'settings.html',
    'settings-features.html': 'settings.html',
    'settings-notify.html': 'settings.html',
    'settings-sense.html': 'settings.html',
    'settings-region.html': 'settings.html',
    'settings-records.html': 'settings.html',
    'chat-info.html': 'chat.html',
    'profile.html': 'contacts.html',
    'my-profile.html': 'me.html',
    'album.html': 'me.html',
    'collections.html': 'me.html',
    'favorites.html': 'me.html',
    'mood-calendar.html': 'me.html',
    'wallet.html': 'me.html',
    'services.html': 'me.html',
    'shop.html': HOME,
    'takeout.html': HOME,
    'gift.html': HOME,
    'product.html': 'shop.html',
    'watch.html': 'discover.html',
    'fun.html': 'discover.html',
    'music.html': 'discover.html',
    'moments.html': 'discover.html',
    'rooms.html': HOME,
    'room.html': 'rooms.html',
    'travel.html': HOME,
    'hotel.html': 'travel.html',
    'ride.html': HOME,
    'tarot.html': 'fun.html',
    'voice-clone.html': 'fun.html',
    'video-call.html': 'chat.html',
    'voice-call.html': 'chat.html',
    'pat.html': 'chat.html',
    'scan.html': HOME
  };

  /* 把任意地址归一成「文件名.html?查询」；旧栈里没有 .html 的自动补上 */
  function norm(u) {
    u = String(u == null ? '' : u).trim();
    if (!u) return '';
    if (/^(https?:)?\/\//i.test(u)) {
      try { u = new URL(u, location.href).pathname.split('/').pop() + (new URL(u, location.href).search || ''); }
      catch (e) {}
    }
    u = u.replace(/^\.\//, '').replace(/^\//, '');
    var hash = '';
    var hi = u.indexOf('#');
    if (hi >= 0) { hash = u.slice(hi); u = u.slice(0, hi); }
    var q = '';
    var qi = u.indexOf('?');
    if (qi >= 0) { q = u.slice(qi); u = u.slice(0, qi); }
    if (HAS_EXT && u && !/\.html?$/i.test(u)) u += '.html';
    return u + q + hash;
  }

  /* 当前页的完整地址（带查询），栈里就存这个 */
  function selfKey() { return norm(SELF + (location.search || '')); }

  function read() {
    var a;
    try { a = JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) { a = []; }
    if (!Array.isArray(a)) a = [];
    return a.map(norm).filter(Boolean);
  }
  function write(a) {
    try { sessionStorage.setItem(KEY, JSON.stringify(a.slice(-MAX))); } catch (e) {}
  }
  function pageOf(key) { return String(key || '').split('?')[0]; }
  function push(u) {
    var a = read(), k = norm(u) || selfKey();
    while (a.length && a[a.length - 1] === k) a.pop();
    a.push(k);
    write(a);
    return a;
  }
  function parentOf(page) {
    var p = pageOf(page);
    return PARENT[p] || PARENT[p.replace(/\.html?$/i, '')] || HOME;
  }
  /* 「过路页」：只做一次性动作/全屏界面，不该留在返回链里 */
  var TRANSIENT = { 'voice-call.html': 1, 'video-call.html': 1, 'index.html': 1 };
  function isTransient(key) { return !!TRANSIENT[pageOf(key)]; }
  /* 真实来源页：document.referrer 在同源时给出用户实际点的上一页 */
  function refKey() {
    try {
      var r = document.referrer || '';
      if (!r) return '';
      var u = new URL(r);
      if (u.origin !== location.origin && u.protocol !== 'file:') return '';
      return norm(u.pathname.split('/').pop() + (u.search || ''));
    } catch (e) { return ''; }
  }

  /* 第30轮修复：页面加载时登记自己的真实位置。
     原来只有 WCCNav.go() 会压栈，直接 location.href 跳来的页面永远不在栈里，
     返回时只能靠 PARENT 表，于是「从哪来都回首页」。
     这里补一步：如果栈顶既不是自己、也不是真实来源页，先把来源页补进栈，再压自己。
     已经走过 go() 的页面（栈顶==来源页）不受影响，不会重复。 */
  (function markSelf() {
    try {
      var me = selfKey(), a = read(), ref = refKey();
      if (isTransient(me)) return;
      if (ref && ref !== me && !isTransient(ref)) {
        var top = a.length ? a[a.length - 1] : '';
        if (top !== ref && top !== me) { a.push(ref); }
      }
      while (a.length && a[a.length - 1] === me) a.pop();
      a.push(me);
      write(a);
    } catch (e) {}
  })();

  /* 第29轮修复：原来这里无条件 push(selfKey())，导致每页加载都把自己塞进栈尾。
     go() 已经压过「来源页」，这次重复压栈让 back() 弹出的是重复的当前页，
     于是返回错位、越退越乱、甚至退回刚刚离开的通话页。
     现在只在 go() 前进时压栈；直接进入的页面由 PARENT 表兜底。 */
  function go(url) {
    if (!url) return;
    var t = norm(url);
    if (t === selfKey()) return;
    push(selfKey());
    location.href = t;
  }
  function replace(url) {
    if (!url) return;
    var a = read();
    while (a.length && a[a.length - 1] === selfKey()) a.pop();
    write(a);
    location.replace(norm(url));
  }
  function back(fallback) {
    var me = selfKey();
    var a = read();
    while (a.length && a[a.length - 1] === me) a.pop();
    var prev = a.length ? a[a.length - 1] : '';
    if (prev && prev === me) { a.pop(); prev = a.length ? a[a.length - 1] : ''; }
    write(a);
    /* 第30轮修复「返回键乱跳 / 总回首页」：
       全站很多地方仍是直接 location.href 跳的，那些页面从来没进过栈，
       于是这里只拿到 HOME，用户就被弹回首页。真实来源 document.referrer 是可靠的，
       在「栈里没东西」或「栈里只剩首页」时优先用它，就能退回用户真正来的那一页。 */
    var ref = refKey();
    if (ref && ref !== me && !isTransient(ref) && pageOf(ref) !== pageOf(me)) {
      if (!prev || pageOf(prev) === pageOf(HOME)) prev = ref;
    }
    /* 通话页 / 通话中界面属于「过路页」，绝不能作为返回目标，
       否则就是用户说的「挂断后返回又跳回拨打页」。 */
    if (prev && isTransient(prev)) prev = '';
    var target = prev || norm(fallback) || parentOf(me);
    if (target && isTransient(target)) target = parentOf(target);
    if (!target || target === me) target = parentOf(me);
    if (!target || target === me) target = HOME;
    location.replace(target);
  }
  function home() {
    write([]);
    location.replace(HOME);
  }

  /* 全局返回按钮接管 */
  var SEL = '#back,#backBtn,.back,.nav-back,[data-nav-back]';
  var SELF_MANAGED = { 'voice-call': 1, 'video-call': 1, 'music': 1, 'watch': 1, 'room': 1 };
  function isBackEl(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hasAttribute('data-close')) return false;
    if (el.hasAttribute('data-nav-own')) return false;
    if (el.closest('[data-close]')) return false;
    /* 卡面/牌面里的 .back 只是样式类，不是返回按钮 */
    if (el.closest('.c3d,.slot,.card-face,.tarot-board')) return false;
    if (el.disabled) return false;
    return true;
  }
  document.addEventListener('click', function (e) {
    if (SELF_MANAGED[SELF.replace(/\.html?$/i, '')]) return;
    var t = e.target;
    if (!t || !t.closest) return;
    var b = t.closest(SEL);
    if (!b || !isBackEl(b)) return;
    /* 同页抽屉/面板里的关闭按钮，交给页面自己关 */
    if (b.classList.contains('back') && b.closest('.fn,.sheet,.panel')) {
      var host = b.closest('.fn,.sheet,.panel');
      if (host && !host.hasAttribute('data-page')) return;
    }
    e.preventDefault();
    e.stopPropagation();
    back(b.getAttribute('data-fallback') || '');
  }, true);

  /* 浏览器前进/后退回到本页时，把栈对齐，避免后续返回错位 */
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    var a = read();
    if (!a.length || a[a.length - 1] !== selfKey()) push(selfKey());
  });

  /* ---------------- 美化 CSS 库：全站注入 ---------------- */
  function applyCssLib() {
    var css = '';
    try {
      var lib = JSON.parse(localStorage.getItem('wcc_css_lib') || '[]');
      if (Array.isArray(lib)) {
        css = lib.filter(function (x) { return x && x.on && x.code; })
          .map(function (x) { return '/* ' + String(x.name || 'css').replace(/\*\//g, '') + ' */\n' + x.code; })
          .join('\n');
      }
    } catch (e) {}
    var id = 'wcc-css-lib';
    var st = document.getElementById(id);
    if (!css) { if (st && st.parentNode) st.parentNode.removeChild(st); return; }
    if (!st) {
      st = document.createElement('style');
      st.id = id;
      (document.head || document.documentElement).appendChild(st);
    }
    if (st.textContent !== css) st.textContent = css;
  }
  applyCssLib();
  window.addEventListener('storage', function (e) {
    if (e && e.key === 'wcc_css_lib') applyCssLib();
  });
  document.addEventListener('wcc-css-lib', applyCssLib);

  window.WCCNav = {
    go: go, back: back, replace: replace, home: home,
    stack: function () { return read(); },
    current: SELF,
    selfKey: selfKey,
    parent: function () { return parentOf(selfKey()); },
    applyCss: applyCssLib
  };

  /* 第61轮（doc2/doc3「页面乱跳」根治）：
     全站原来的 location.href = x 不压栈，目标页因此没有来源记录，
     返回时只能靠 document.referrer 猜，猜错就表现为「乱跳 / 退回错误的页」。
     这里暴露一个全局出口 WCCGo(url)，任何页面直接调用即可正确入栈；
     nav.js 未加载时回落原生跳转，行为与旧代码一致，不会更差。 */
  window.WCCGo = function (url) {
    if (!url) return;
    try { go(url); } catch (e) { location.href = url; }
  };
})();