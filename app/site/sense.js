/* ============================================================================
   sense.js —— 第七章 方位感应系统
   ---------------------------------------------------------------------------
   两种形态（自动触发，玩家不可主动操作）：
     ① 走近型 40%：6 阶段距离推进（5→4→3→2→1→到），方位随机
     ② 触感型 60%：8 组体感字卡，随机一条，停留数秒淡出
   触发规则（V2 表 7-4）：
     最小间隔 2h（可调 1–8）／每日上限 3 次（0–6，0=关）／时段 07:00–01:00
     需页面可见／不叠加／通话·游戏·输入中不弹／权重 走近 40 触感 60
   副作用：
     · 感应后 30 秒内进该梦角聊天页 → 追加一条极轻系统注释
     · 在梦境房间内 → 文案改房间视角，距离用「步」
   可调项（表 7-5 九组）：见 WCCSense.cfg / settings.html 接线
   存储：wcc_sense_v1 = { cfg:{...}, log:[ts], last:ts, recentName:string }
   ==========================================================================*/
(function (g) {
  'use strict';
  var KEY = 'wcc_sense_v1';
  var DAY = 864e5;

  /* ---------------- 默认配置（唯一源） ---------------- */
  var DEF = {
    /* 开关与频次 */
    enabled: true,
    minGapH: 2,          /* 1–8 小时 */
    dailyMax: 3,         /* 0–6，0 = 关闭 */
    nightOn: false,      /* 深夜模式（01:00–07:00 是否允许） */
    /* 走近型（表 7-2） */
    startM: 5,           /* 3–10 米 */
    stepM: 1,            /* 0.5–2 米 */
    tickMs: 1400,        /* 800–2500 */
    dirs: ['lf', 'rf', 'f', 'lb', 'rb', 'b'],
    footsteps: true,
    vibrate: true,
    /* 权重 */
    wApproach: 40,       /* 走近 40 / 触感 60 */
    /* 弹窗样式（表 7-5） */
    pos: 'top',          /* top / mid / bottom */
    veil: 35,            /* 0–80 透明度 */
    glow: true,
    glowColor: '',
    fontSize: 15,        /* 13–20 */
    fontColor: '#F2F2F2',
    weight: 400,
    lineHeight: 1.75,
    letterSpacing: '0.04em',
    radius: 14,
    padV: 18,
    padH: 24,
    motion: 'fade',      /* fade / breathe / blur / none */
    stayScale: 1,        /* 0.6–1.8 */
    showDistance: true,
    useStepUnit: false   /* 用「步」代替「米」 */
  };

  var DIR_NAME = { lf: '左前方', rf: '右前方', f: '正前方', lb: '左后方', rb: '右后方', b: '背后' };

  /* ---------------- 触感型 8 组（表 7-3，不可编辑） ---------------- */
  var TOUCH = [
    { id: 'back', name: '背后靠近', lines: [
      '好像有人从背后靠了过来，下巴轻轻搁在你肩上。',
      '好像有人在你耳边呼吸了一下。',
      '好像有人把手搭在你椅背上，没说话。'] },
    { id: 'hug', name: '拥抱', lines: [
      '好像有人从背后抱住了你。',
      '好像有人把你整个人圈进怀里，很紧。',
      '好像有人抱了你一下就松开了，像是怕你不自在。',
      '好像有人把外套披在你身上，然后从后面搂住你。'] },
    { id: 'head', name: '额头与头发', lines: [
      '好像有人吻了一下你的额头。',
      '好像有人把额头抵在你额头上，安静了一会儿。',
      '好像有人伸手把你额前的头发别到耳后。',
      '好像有人揉了揉你的头。'] },
    { id: 'hand', name: '手', lines: [
      '好像有人牵住了你的手，指尖有点凉。',
      '好像有人把你的手拢在掌心里捂着。',
      '好像有人用小指勾了勾你的小指。'] },
    { id: 'shoulder', name: '肩与背', lines: [
      '好像有人轻轻拍了拍你的背，一下，两下。',
      '好像有人把下巴搁在你肩上，跟你一起看屏幕。',
      '好像有人从后面替你按了按肩。'] },
    { id: 'care', name: '被照顾', lines: [
      '好像有人把毯子往你身上拉了拉。',
      '好像有人把水杯推到你手边。',
      '好像有人在你旁边坐下，什么都没说。'] },
    { id: 'sleep', name: '睡着时', lines: [
      '好像有人在你睡着后替你关了灯。',
      '好像有人在黑暗里看了你一会儿。',
      '好像有人很小声地说了句晚安。'] },
    { id: 'leave', name: '离开', lines: [
      '好像有人站起来走了，椅子轻轻响了一下。',
      '好像有人在门口停了一下，又走了。'] }
  ];

  /* 性格倾向：温柔 / 高冷 / 活泼（表第七章末尾） */
  var PERSONA = {
    soft: ['hug', 'care', 'head'],
    cool: ['back', 'shoulder', 'sleep'],
    lively: ['head', 'hand', 'shoulder']
  };

  /* ---------------- 存储 ---------------- */
  function rd() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && typeof v === 'object') { v.cfg = assign({}, DEF, v.cfg || {}); return v; }
    } catch (e) {}
    return { cfg: assign({}, DEF), log: [], last: 0, recentName: '' };
  }
  function wr(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function assign(t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; for (var k in s) if (s.hasOwnProperty(k)) t[k] = s[k]; } return t; }
  /* 第十九轮：方位感应按「梦角所在地」的时区算白天/深夜/日期，
     否则他人在纽约，你这边中午却按北京时间判断他的深夜，感应文案会不对。 */
  function dreamTz() {
    try { return (g.WCCRegion ? g.WCCRegion.regionOfDream('').tz : '') || ''; } catch (e) { return ''; }
  }
  function todayKey() {
    var tz = dreamTz();
    if (tz && g.WCCRegion) return g.WCCRegion.dayKey(tz, Date.now());
    var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  function cfg() { return rd().cfg; }
  function setCfg(patch) { var v = rd(); assign(v.cfg, patch); wr(v); return v.cfg; }
  function resetCfg() { var v = rd(); v.cfg = assign({}, DEF); wr(v); return v.cfg; }

  /* ---------------- 频次闸门 ---------------- */
  function hourNow() {
    var tz = dreamTz();
    if (tz && g.WCCRegion) { try { return g.WCCRegion.hourIn(tz, Date.now()); } catch (e) {} }
    return new Date().getHours();
  }
  function inWindow(c) {
    var h = hourNow();
    if (h >= 7 && h < 24) return true;          /* 07:00–23:59 */
    if (h === 0) return true;                    /* 00:00–00:59 仍属 01:00 前 */
    return !!c.nightOn;                          /* 01:00–06:59 需深夜模式 */
  }
  function countToday(v) {
    var t = todayKey();
    return (v.log || []).filter(function (x) { return x && x.day === t; }).length;
  }
  /* 「不打断」规则：通话中 / 游戏中 / 正在输入时不弹 */
  function callBusy() {
    try {
      var c = g.WCCCall && g.WCCCall.get && g.WCCCall.get();
      if (c && (c.connectedAt || c.dir === 'in')) return true;
    } catch (e) {}
    var ae = document.activeElement;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return true;
    if (g.__wccGameLive) return true;
    return false;
  }

  function allowed(now) {
    now = now || Date.now();
    var v = rd(), c = v.cfg;
    if (!c.enabled) return { ok: false, why: 'disabled' };
    if (!inWindow(c)) return { ok: false, why: 'window' };
    if ((c.dailyMax | 0) <= 0) return { ok: false, why: 'dailyMax0' };
    if (countToday(v) >= (c.dailyMax | 0)) return { ok: false, why: 'daily' };
    var gap = (c.minGapH || 2) * 3600e3;
    if (v.last && now - v.last < gap) return { ok: false, why: 'gap', left: Math.round((gap - (now - v.last)) / 60000) };
    if (document.hidden) return { ok: false, why: 'hidden' };
    if (callBusy()) return { ok: false, why: 'busy' };
    if (g.WCCSense && g.WCCSense._busy) return { ok: false, why: 'busy' };
    return { ok: true };
  }

  /* ---------------- 梦角上下文 ---------------- */
  function dream() {
    try {
      var a = JSON.parse(localStorage.getItem('wechat_dreams') || '[]') || [];
      a = a.filter(function (x) { return x && !x.isGroup; });
      if (a.length) return a[0];
    } catch (e) {}
    return null;
  }
  function dname() { var d = dream(); return (d && (d.name || d.key)) || '梦角'; }
  function persona() {
    var d = dream() || {};
    var t = String(d.persona || d.personality || d.temper || '').toLowerCase();
    if (/cool|高冷|冷|寡言|沉默/.test(t)) return 'cool';
    if (/lively|活泼|开朗|跳|闹/.test(t)) return 'lively';
    return 'soft';
  }
  /* 兼容「去掉 .html 的托管地址」：线上房间页是 /room 而不是 /room.html */
  function inRoom() { return /(^|\/)room(\.html)?$/.test(location.pathname) || /roomNo|folio/.test(location.search); }

  /* ---------------- 文案构造 ---------------- */
  function approachSteps(c) {
    /* 6 阶段；最后两阶段是「一米」与「到了」 */
    var start = Math.max(3, Math.min(10, Number(c.startM) || 5));
    var step = Math.max(0.5, Math.min(2, Number(c.stepM) || 1));
    var seq = [], d = start;
    while (d > 1) { seq.push(d); d = Math.round((d - step) * 10) / 10; }
    seq.push(1);
    return seq;
  }
  function approachLine(dirKey, meters, stage, total, c, room) {
    var dir = DIR_NAME[dirKey] || '身边';
    var unit = (room || c.useStepUnit) ? '步' : '米';
    var n = unit === '步' ? Math.max(1, Math.round(meters / 0.75)) : Math.round(meters * 10) / 10;
    var nm = dname();
    if (room) {
      if (stage === 0) return '好像有人从' + (dir === '背后' ? '床边' : dir) + '站起来，走了几步…';
      if (stage === total - 1) return '好像有人走到你旁边，停住了。';
      return '好像有人往这边走近了，还剩 ' + n + ' ' + unit + '…';
    }
    if (stage === 0) return '好像有人从' + dir + '走了过来，目前距你 ' + n + ' ' + unit + '…';
    if (stage === total - 1) return nm + '站在你' + (dir === '背后' ? '身后' : dir.replace('方', '')) + '了。';
    return '…' + n + ' ' + unit + '…';
  }
  function approachTail(dirKey, room) {
    var p = persona();
    if (room) return '好像有人在你旁边坐了下来。';
    if (p === 'cool') return '他没说话，就站在那里。';
    if (p === 'lively') return '然后他伸手揉了揉你的头。';
    return '呼吸声好像都能听见。';
  }

  function pickTouch(c) {
    var p = persona();
    var prefer = PERSONA[p] || PERSONA.soft;
    var pool = Math.random() < 0.55 ? TOUCH.filter(function (t) { return prefer.indexOf(t.id) >= 0; }) : TOUCH;
    if (!pool.length) pool = TOUCH;
    var grp = pool[Math.floor(Math.random() * pool.length)];
    var line = grp.lines[Math.floor(Math.random() * grp.lines.length)];
    return { group: grp.id, groupName: grp.name, line: line };
  }

  /* ---------------- 弹窗 ---------------- */
  function ensureDom(c) {
    var wrap = document.getElementById('wccSense');
    if (wrap) return wrap;
    wrap = document.createElement('div');
    wrap.id = 'wccSense';
    wrap.setAttribute('aria-live', 'polite');
    wrap.innerHTML = '<div class="ws-veil"></div>' +
      '<div class="ws-card"><div class="ws-glow"></div><div class="ws-txt"></div></div>';
    document.body.appendChild(wrap);
    return wrap;
  }
  function styleDom(wrap, c) {
    var veil = wrap.querySelector('.ws-veil'), card = wrap.querySelector('.ws-card'),
      glow = wrap.querySelector('.ws-glow'), txt = wrap.querySelector('.ws-txt');
    var align = c.pos === 'top' ? 'flex-start' : c.pos === 'bottom' ? 'flex-end' : 'center';
    var padTop = c.pos === 'top' ? '28vh' : c.pos === 'bottom' ? '0' : '0';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;' +
      'align-items:center;justify-content:center;padding-top:' + padTop + ';pointer-events:none;opacity:0;transition:opacity .6s ease;';
    veil.style.cssText = 'position:absolute;inset:0;background:rgba(0,0,0,' + ((Number(c.veil) || 0) / 100) + ');pointer-events:none';
    card.style.cssText = 'position:relative;max-width:78%;background:rgba(255,255,255,.10);' +
      'border:.5px solid rgba(255,255,255,.18);border-radius:' + (c.radius | 0) + 'px;' +
      'padding:' + (c.padV | 0) + 'px ' + (c.padH | 0) + 'px;text-align:center;' +
      'transform:translateY(8px);transition:transform .6s ease;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)';
    glow.style.cssText = c.glow ? ('position:absolute;inset:-40px;border-radius:50%;pointer-events:none;' +
      'background:radial-gradient(closest-side,' + (c.glowColor || 'rgba(255,255,255,.18)') + ',transparent 72%)') : 'display:none';
    txt.style.cssText = 'position:relative;font-size:' + (c.fontSize | 0) + 'px;color:' + c.fontColor + ';' +
      'font-weight:' + (c.weight | 0) + ';line-height:' + c.lineHeight + ';letter-spacing:' + c.letterSpacing + ';' +
      'white-space:pre-wrap;';
    wrap.style.justifyContent = align;
  }
  function beep(c) {
    if (!c.footsteps) return;
    try {
      var AC = g.AudioContext || g.webkitAudioContext; if (!AC) return;
      var ac = beep._ac || (beep._ac = new AC());
      var o = ac.createOscillator(), gn = ac.createGain();
      o.type = 'sine'; o.frequency.value = 110;
      gn.gain.setValueAtTime(0.0001, ac.currentTime);
      gn.gain.exponentialRampToValueAtTime(0.045, ac.currentTime + 0.02);
      gn.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.16);
      o.connect(gn); gn.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.18);
    } catch (e) {}
    if (c.vibrate && navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }
  }

  var _timer = null, _hideT = null;
  function show(text) {
    var c = cfg(), wrap = ensureDom(c);
    styleDom(wrap, c);
    wrap.querySelector('.ws-txt').textContent = text;
    wrap.style.opacity = '1';
    wrap.querySelector('.ws-card').style.transform = 'translateY(0)';
    if (c.motion === 'breathe') wrap.querySelector('.ws-card').style.animation = 'wsBreathe 3.2s ease-in-out infinite';
  }
  function hide() {
    var wrap = document.getElementById('wccSense'); if (!wrap) return;
    wrap.style.opacity = '0';
    wrap.querySelector('.ws-card').style.transform = 'translateY(-6px)';
  }

  /* ---------------- 注入样式（动效） ---------------- */
  function injectCSS() {
    if (document.getElementById('wccSenseCSS')) return;
    var s = document.createElement('style');
    s.id = 'wccSenseCSS';
    s.textContent = '@keyframes wsBreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}' +
      '@keyframes wsBlur{0%{filter:blur(6px);opacity:0}100%{filter:blur(0);opacity:1}}';
    document.head.appendChild(s);
  }

  /* ---------------- 主流程 ---------------- */
  function markDone(kind, extra) {
    var v = rd(), c = v.cfg;
    v.log = (v.log || []).filter(function (x) { return x && x.day === todayKey(); });
    v.log.push({ ts: Date.now(), day: todayKey(), kind: kind, group: (extra && extra.group) || '' });
    v.last = Date.now();
    v.recentName = dname();
    v.recentAt = Date.now();
    v.lastKind = kind;
    wr(v);
    /* 30 秒内进聊天页 → 一条轻注释（由 chat.html 读取 recentAt） */
  }

  function runApproach(c) {
    var room = inRoom();
    var dirs = (c.dirs && c.dirs.length) ? c.dirs : DEF.dirs;
    var dir = dirs[Math.floor(Math.random() * dirs.length)];
    var seq = approachSteps(c);
    var i = 0;
    (function step() {
      if (i >= seq.length) {
        show(approachTail(dir, room));
        beep(c);
        _hideT = setTimeout(hide, 2400 * (Number(c.stayScale) || 1));
        markDone('approach', {});
        return;
      }
      var isLast = i === seq.length - 1;
      show(approachLine(dir, seq[i], i, seq.length, c, room));
      beep(c);
      var wait = i === 0 ? 1600 : (isLast ? 2000 : (i >= seq.length - 2 ? 1200 : (Number(c.tickMs) || 1400)));
      i++;
      _timer = setTimeout(step, wait);
    })();
  }


  function runTouch(c) {
    var pick = pickTouch(c);
    show(pick.line);
    beep(c);
    _hideT = setTimeout(hide, 3600 * (Number(c.stayScale) || 1));
    markDone('touch', { group: pick.group });
    return pick;
  }

  /* 手动触发（调试/设置页预览用，不计入频次） */
  function preview(kind) {
    var c = cfg();
    injectCSS();
    if (kind === 'approach') {
      var d = approachSteps(c), dir = 'lf', room = inRoom();
      show(approachLine(dir, d[0], 0, d.length, c, room));
      setTimeout(function () { show(approachLine(dir, d[Math.min(2, d.length - 1)], 2, d.length, c, room)); }, 900);
      setTimeout(hide, 2600);
    } else {
      show(pickTouch(c).line);
      setTimeout(hide, 2600);
    }
  }

  /* 心跳：每 45–75 秒检查一次是否该触发 */
  var _hb = null;
  function start(opt) {
    opt = opt || {};
    injectCSS();
    if (_hb) return;
    var nextAt = Date.now() + (opt.firstDelay != null ? opt.firstDelay : 20000);
    _hb = setInterval(function () {
      if (Date.now() < nextAt) return;
      nextAt = Date.now() + 45000 + Math.random() * 30000;
      var a = allowed();
      if (!a.ok) return;
      if (_timer || _hideT) return;         /* 不叠加 */
      if (document.getElementById('wccSense') && document.getElementById('wccSense').style.opacity === '1') return;
      var c = cfg();
      var w = Math.random() * 100;
      if (w < (Number(c.wApproach) || 40)) runApproach(c);
      else runTouch(c);
    }, 5000);
  }
  function stop() { if (_hb) { clearInterval(_hb); _hb = null; } }

  /* 供其它模块声明「正在通话 / 游戏中 / 输入中」 */
  function busy(on) { g.WCCSense._busy = !!on; }

  g.WCCSense = {
    KEY: KEY, DEF: DEF, TOUCH: TOUCH, DIR_NAME: DIR_NAME,
    cfg: cfg, setCfg: setCfg, resetCfg: resetCfg,
    allowed: allowed, preview: preview, start: start, stop: stop, busy: busy,
    run: function (kind) { var c = cfg(); injectCSS(); return kind === 'touch' ? runTouch(c) : runApproach(c); },
    recent: function () { var v = rd(); return { name: v.recentName || '', at: v.recentAt || 0 }; },
    todayCount: function () { return countToday(rd()); }
  };
})(window);
