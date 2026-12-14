/* nudge-types.js —— 第二十六轮新增：跨桌面弹窗「可开关 + 可自定义」
   ----------------------------------------------------------------------------
   解决 docx 第 18 条：查岗 / 喝水 / 睡觉 / 消息横幅需要可开关、可自定义新增（如「吃药」）。

   数据（wcc_nudge_types_v1）：
     [
       { id:'sleep', name:'催我睡觉', on:true,  builtin:'sleep', desc:'…',  opts:[['a','马上睡']] },
       { id:'water', name:'提醒喝水', on:true,  builtin:'water' },
       { id:'check', name:'查岗',     on:true,  builtin:'check' },
       { id:'c_1',   name:'吃药',     on:true,  every:180, at:[8,20], text:'…', act:'吃了', skip:'等会儿' }
     ]

   · builtin 项沿用 interact.js 原有文案与选项；
   · 自定义项由用户写标题/正文/两个按钮，按「间隔分钟」或「每天几点」触发。

   同时提供「为什么显示该浏览器不支持」的诊断：页面内弹层从来不需要系统权限，
   需要权限的只有系统通知；这里给出可读的原因，写进设置页。 */
(function (g) {
  'use strict';

  var KEY = 'wcc_nudge_types_v1';

  var DEFAULTS = [
    { id: 'check', name: '查岗（在等你回话）', on: true, builtin: 'check',
      note: '很久没回消息时弹报备窗，可以语音、电话或截图报备' },
    { id: 'water', name: '提醒喝水', on: true, builtin: 'water',
      note: '白天每隔一段时间把水杯推过来' },
    { id: 'sleep', name: '催我睡觉', on: true, builtin: 'sleep',
      note: '他那边 23 点后看你这边还亮着屏' }
  ];

  function read() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { v = null; }
    if (!Array.isArray(v) || !v.length) v = DEFAULTS.map(function (x) { return Object.assign({}, x); });
    /* 补齐内置项（老数据里可能没有） */
    DEFAULTS.forEach(function (d) {
      if (!v.some(function (x) { return x && x.id === d.id; })) v.push(Object.assign({}, d));
    });
    return v.filter(function (x) { return x && x.id; });
  }

  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
    return list;
  }

  function all() { return read(); }
  function enabled() { return read().filter(function (x) { return x.on !== false; }); }
  function get(id) { return read().filter(function (x) { return x.id === id; })[0] || null; }

  function setOn(id, v) {
    var l = read();
    l.forEach(function (x) { if (x.id === id) x.on = !!v; });
    return write(l);
  }

  function upsert(item) {
    if (!item || !item.name) return read();
    var l = read();
    var found = false;
    l = l.map(function (x) {
      if (x.id === item.id) { found = true; return Object.assign({}, x, item); }
      return x;
    });
    if (!found) {
      item.id = item.id || ('c_' + Date.now().toString(36));
      l.push(item);
    }
    return write(l);
  }

  function remove(id) {
    var l = read().filter(function (x) { return x.builtin || x.id !== id; });
    return write(l);
  }

  /* 自定义项：按间隔分钟 / 每天固定整点判断该不该弹 */
  function dueCustom(now) {
    now = now || new Date();
    var out = [];
    enabled().forEach(function (t) {
      if (t.builtin) return;
      var lastKey = 'wcc_nudge_last_' + t.id;
      var last = 0;
      try { last = Number(localStorage.getItem(lastKey) || 0) || 0; } catch (e) {}
      var due = false;
      var every = Number(t.every) || 0;
      if (every > 0 && now.getTime() - last >= every * 60000) due = true;
      if (Array.isArray(t.at) && t.at.length) {
        var h = now.getHours(), m = now.getMinutes();
        var hit = t.at.some(function (hh) { return Number(hh) === h && m < 30; });
        if (hit && now.getTime() - last > 3600000) due = true;
      }
      if (due) out.push(t);
    });
    return out;
  }

  function markFired(id) {
    try { localStorage.setItem('wcc_nudge_last_' + id, String(Date.now())); } catch (e) {}
  }

  /* 权限诊断：说明「该浏览器不支持」到指的是哪一件事 */
  function diagnose() {
    var r = { inPageOk: true, notify: 'unknown', persist: 'unknown', overlay: 'page-only', notes: [] };
    /* v75：App 原生壳自己发系统通知，跟 WebView 的 Notification 接口没关系，
       原来一律判成 unsupported，用户就被告诉「内核不支持」——错的。 */
    var _nat = null;
    try { _nat = window.WCCNative; } catch (e0) {}
    var _inApp = !!(window.WCC_APP && window.WCC_APP.native) || !!(document.documentElement.getAttribute('data-native') === '1');
    if (_nat && _nat.native) {
      var _st = 'default';
      try { _st = String((_nat.notify && _nat.notify.state && _nat.notify.state()) || 'default'); } catch (e1) {}
      r.notify = _st === 'off' ? 'default' : _st;
      r.inApp = true;
    } else {
      try {
        r.notify = ('Notification' in window) ? Notification.permission : 'unsupported';
      } catch (e) { r.notify = 'unsupported'; }
    }

    if (r.inApp) {
      r.notes.push('当前在 App 内，系统通知由 App 原生通道发出（不经过 WebView 的 Notification 接口），所以这里不会显示「内核不支持」。收不到就检查系统设置里「梦境字卡」的通知权限。');
    } else if (r.notify === 'unsupported') {
      r.notes.push('这个浏览器内核不提供系统通知接口（常见于部分 App 内置 WebView），所以只能弹页面内横幅——横幅本身是能用的，与「悬浮窗权限」无关。');
    } else if (r.notify === 'denied') {
      r.notes.push('系统通知权限被拒绝过。要在浏览器/App 的网站设置里手动改回「允许」，网页无法再次弹窗申请。');
    } else if (r.notify === 'default') {
      r.notes.push('系统通知还没授权，点「申请通知权限」后允许即可。');
    } else if (r.notify === 'granted') {
      r.notes.push('系统通知已允许，切到后台也能收到。');
    }

    try {
      r.standalone = r.inApp || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        (navigator.standalone === true);
    } catch (e) { r.standalone = !!r.inApp; }

    if (!r.standalone) {
      r.notes.push('当前是浏览器标签页。想让它更像 App（图标、全屏、后台更稳），用「添加到主屏幕」打开。');
    }

    /* 跨应用悬浮窗：网页侧做不到，只有原生壳能做到 */
    r.notes.push('「显示在其他应用上层」是安卓原生权限，网页和浏览器标签都拿不到；在 App 里关掉后，弹窗只在 App 前台显示——这不是 bug。');
    return r;
  }

  g.WCCNudge = {
    all: all, enabled: enabled, get: get, setOn: setOn,
    upsert: upsert, remove: remove, dueCustom: dueCustom, markFired: markFired,
    diagnose: diagnose, DEFAULTS: DEFAULTS
  };
})(window);
