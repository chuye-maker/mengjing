/* ============================================================
   梦境字卡 · 主题唯一入口  theme.js
   ------------------------------------------------------------
   这是全站唯一的主题真值来源。任何页面都不许再自己判断日夜。
   生效状态只有两个：document.documentElement.dataset.theme = dark | light
   存储为三档：localStorage['wcc_theme_mode'] = light | dark | auto
   兼容旧键：wcc_beauty_v1.mode / wcc_theme（首次读取时迁移后删除语义依赖）
   ============================================================ */
(function () {
  'use strict';

  var MODE_KEY = 'wcc_theme_mode';
  var LEGACY_BEAUTY = 'wcc_beauty_v1';
  var LEGACY_THEME = 'wcc_theme';
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function readMode() {
    var v = null;
    try { v = localStorage.getItem(MODE_KEY); } catch (e) {}
    if (v === 'light' || v === 'dark' || v === 'auto') return v;

    /* 迁移旧键：wcc_beauty_v1.mode 是 'auto' | 'light' | 'dark' 三档，语义一致 */
    try {
      var b = JSON.parse(localStorage.getItem(LEGACY_BEAUTY) || 'null');
      if (b && (b.mode === 'light' || b.mode === 'dark' || b.mode === 'auto')) {
        localStorage.setItem(MODE_KEY, b.mode);
        return b.mode;
      }
    } catch (e) {}

    /* 再兜一层：旧版 beautify 写入的 wcc_theme 实际是 mode 字符串 */
    try {
      var t = localStorage.getItem(LEGACY_THEME);
      if (t === 'light' || t === 'dark' || t === 'auto') {
        localStorage.setItem(MODE_KEY, t);
        return t;
      }
    } catch (e) {}

    return 'auto';
  }

  function systemDark() { return mq ? mq.matches : true; }

  function resolve(mode) {
    if (mode === 'light') return 'light';
    if (mode === 'dark') return 'dark';
    return systemDark() ? 'dark' : 'light';
  }

  var mode = readMode();
  var applied = null;

  /* ============================================================
     第26轮（第8条）：顶部设备状态栏动态取色
     ------------------------------------------------------------------
     用户诉求：状态栏留白不要固定白色，背景深就深、背景浅就浅。
     做法：读页面真实的背景色（body → html → 主题令牌），
     按相对亮度决定 theme-color 用浅色还是深色，
     并同步 apple-mobile-web-app-status-bar-style（iOS）。
     日夜切换、美化换肤都会重算，所以不会再出现「日间但状态栏还是深色」。
     ============================================================ */
  function relLum(rgb){
    var m = String(rgb||'').match(/rgba?\(([^)]+)\)/);
    if(!m) return null;
    var p = m[1].split(',').map(function(x){ return parseFloat(x); });
    if(p.length < 3) return null;
    var a = p.length > 3 ? p[3] : 1;
    if(a === 0) return null;
    var v = [p[0], p[1], p[2]].map(function(c){
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function bgLum(){
    var cs = null;
    try { cs = getComputedStyle(document.body || document.documentElement); } catch(e) {}
    var cand = [];
    if (cs) {
      cand.push(cs.backgroundColor);
      if (document.body) {
        try { cand.push(getComputedStyle(document.body).backgroundColor); } catch(e) {}
      }
    }
    for (var i = 0; i < cand.length; i++) {
      var l = relLum(cand[i]);
      if (l !== null) return l;
    }
    return null;
  }
  function toHex(rgb){
    var m = String(rgb||'').match(/rgba?\(([^)]+)\)/);
    if(!m) return null;
    var p = m[1].split(',').map(function(x){ return parseFloat(x); });
    if(p.length < 3) return null;
    var a = p.length > 3 ? p[3] : 1;
    if(a < 0.95) return null;
    return '#' + [p[0],p[1],p[2]].map(function(c){
      var v = Math.max(0, Math.min(255, Math.round(c))).toString(16);
      return v.length < 2 ? '0' + v : v;
    }).join('').toUpperCase();
  }
  function lightColor(){
    /* 第8条的关键：状态栏必须跟页面真实底色一致，而不是永远取卡片白。
       顺序：body 实际底色 → html 实际底色 → 主题卡片令牌 → 中性灰 */
    var b = null;
    try { b = getComputedStyle(document.body).backgroundColor; } catch(e) {}
    var hx = toHex(b);
    if (hx) return hx;
    var h = null;
    try { h = getComputedStyle(document.documentElement).backgroundColor; } catch(e) {}
    hx = toHex(h);
    if (hx) return hx;
    var cs = null;
    try { cs = getComputedStyle(document.documentElement); } catch(e) {}
    var raw = cs ? String(cs.getPropertyValue('--c-bg-card') || '').trim() : '';
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) {
      if (raw.length === 4) raw = '#' + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3];
      return raw;
    }
    return null;
  }
  function syncStatusBar(theme){
    var isDark = (theme || applied) === 'dark';
    var lum = bgLum();
    /* 拿不到底色就按主题判定，保证不会「日间仍深色」 */
    if (lum === null) lum = isDark ? 0.02 : 0.96;
    var darkBg = lum < 0.42;
    var color = darkBg ? '#0E0E10' : '#EDEDED';
    if (!darkBg) {
      var c = lightColor();
      if (c) color = c;
    }
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (!metas.length) {
      var m = document.createElement('meta');
      m.setAttribute('name', 'theme-color');
      (document.head || document.documentElement).appendChild(m);
      metas = [m];
    }
    for (var i = 0; i < metas.length; i++) {
      metas[i].setAttribute('content', color);
      /* iOS：黑底用 black-translucent，浅底用 default，状态栏文字才不会糊 */
      metas[i].setAttribute('media', '');
    }
    var am = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (!am) {
      am = document.createElement('meta');
      am.setAttribute('name', 'apple-mobile-web-app-status-bar-style');
      (document.head || document.documentElement).appendChild(am);
    }
    am.setAttribute('content', darkBg ? 'black-translucent' : 'default');
    try { document.documentElement.setAttribute('data-statusbar', darkBg ? 'dark' : 'light'); } catch(e) {}
    return color;
  }

  function paint() {
    var next = resolve(mode);
    if (next !== applied) {
      var root = document.documentElement;
      root.setAttribute('data-theme', next);
      /* 兼容旧选择器：部分老代码写 body.dark / body.light */
      if (document.body) {
        document.body.classList.toggle('dark', next === 'dark');
        document.body.classList.toggle('light', next === 'light');
      }
      applied = next;
      syncStatusBar(next);
      /* 通知订阅者（美化面板、图表、canvas 等） */
      try {
        document.dispatchEvent(new CustomEvent('wcc-theme', { detail: { theme: next, mode: mode } }));
      } catch (e) {
        var ev = document.createEvent('CustomEvent');
        ev.initCustomEvent('wcc-theme', true, true, { theme: next, mode: mode });
        document.dispatchEvent(ev);
      }
    }
  }

  function setMode(m) {
    if (m !== 'light' && m !== 'dark' && m !== 'auto') return;
    mode = m;
    try { localStorage.setItem(MODE_KEY, m); } catch (e) {}
    /* 同步回旧键，避免老页面读到过期值 */
    try {
      var b = JSON.parse(localStorage.getItem(LEGACY_BEAUTY) || 'null') || {};
      b.mode = m;
      localStorage.setItem(LEGACY_BEAUTY, JSON.stringify(b));
    } catch (e) {}
    applied = null;
    paint();
  }

  /* 首屏立即上色 —— 本脚本以同步方式放在 <head>，无依赖 */
  paint();

  if (document.body) {
    paint();
  } else {
    document.addEventListener('DOMContentLoaded', paint, { once: true });
  }

  if (mq) {
    var onChange = function () { if (mode === 'auto') { applied = null; paint(); } };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  /* ---------------- 移动端兼容兜底（全站唯一入口） ----------------
     1) iOS Safari 聚焦输入框会自动放大页面：把输入控件兜到 16px（仅 iOS 生效）
     2) 老浏览器没有 dvh 时，用可视高度补上，避免底栏被地址栏盖住
     3) 去掉点击 300ms 延迟与点击灰块 */
  (function compat() {
    var st = document.createElement('style');
    st.id = 'wcc-compat';
    st.textContent =
      'html{-webkit-text-size-adjust:100%;text-size-adjust:100%}' +
      'a,button,[role="button"],input,textarea,select{touch-action:manipulation}' +
      '@supports (-webkit-touch-callout:none){input:not([type=checkbox]):not([type=radio]),textarea,select{font-size:16px!important}}';
    (document.head || document.documentElement).appendChild(st);

    var supportsDvh = false;
    try { supportsDvh = !!(window.CSS && CSS.supports && CSS.supports('height', '100dvh')); } catch (e) {}
    if (!supportsDvh) {
      var st2 = document.createElement('style');
      st2.textContent = '.app-container,.app,.wrap,.phone{height:var(--wcc-vh,100vh)!important}';
      (document.head || document.documentElement).appendChild(st2);
      var setVh = function () {
        var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
        if (h) document.documentElement.style.setProperty('--wcc-vh', h + 'px');
      };
      setVh();
      window.addEventListener('resize', setVh);
      window.addEventListener('orientationchange', function () { setTimeout(setVh, 120); });
      if (window.visualViewport) window.visualViewport.addEventListener('resize', setVh);
    }
  })();

  /* 美化换肤、页面局部换底之后也要重算一次状态栏颜色 */
  try {
    window.addEventListener('load', function(){ syncStatusBar(); });
    /* 转屏 / 键盘弹起 / 从后台切回：布局与底色可能回退，重算一次 */
    window.addEventListener('resize', function(){ setTimeout(function(){ syncStatusBar(); }, 60); });
    window.addEventListener('orientationchange', function(){ setTimeout(function(){ syncStatusBar(); }, 200); });
    window.addEventListener('pageshow', function(){ setTimeout(function(){ syncStatusBar(); }, 0); });
    document.addEventListener('visibilitychange', function(){
      if (!document.hidden) setTimeout(function(){ syncStatusBar(); }, 120);
    });
    document.addEventListener('wcc-theme', function(){ setTimeout(function(){ syncStatusBar(); }, 0); });
    document.addEventListener('wcc-beauty', function(){ setTimeout(function(){ syncStatusBar(); }, 0); });
    if (window.MutationObserver) {
      var mo = new MutationObserver(function(){ syncStatusBar(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-beauty', 'data-preset', 'data-theme'] });
    }
  } catch(e) {}

  window.WCCTheme = {
    syncStatusBar: syncStatusBar,
    get mode() { return mode; },
    get theme() { return applied || resolve(mode); },
    setMode: setMode,
    toggle: function () { setMode(resolve(mode) === 'dark' ? 'light' : 'dark'); },
    isDark: function () { return (applied || resolve(mode)) === 'dark'; }
  };
})();
