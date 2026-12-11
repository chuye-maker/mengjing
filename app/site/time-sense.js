/* ============================================================================
   time-sense.js —— 第二十一轮新增：双套时间感知
   ----------------------------------------------------------------------------
   一个梦角身上同时存在两套时间：
     1) 他那边的时间：按「朋友资料 → 地区与时区」里设的时区走，他按自己的作息
        生活（12 点吃午饭、18 点下班、23:30 睡觉……），睡觉时间段里不回复、
        也不会主动发消息；
     2) 我这边的时间：按本机时区走，他知道我这个点在做什么（深夜会催我睡、
        早上会问吃没吃），用来让他的话带「异地感」。
   存储：wcc_timesense_v1 = { "<梦角key>": { on, from, to } }
   ==========================================================================*/
(function (g) {
  'use strict';

  var KEY = 'wcc_timesense_v1';
  var DEF = { on: true, from: '23:30', to: '07:00' };
  var PENDING_KEY = 'wcc_sleep_pending_';

  function rd(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  function all() { var o = rd(KEY, {}); return (o && typeof o === 'object') ? o : {}; }
  function cfg(key) {
    var o = all()[String(key || '')] || {};
    return {
      on: (o.on === false ? false : true),
      from: o.from || DEF.from,
      to: o.to || DEF.to
    };
  }
  function save(key, patch) {
    var o = all(), k = String(key || '');
    var cur = cfg(k);
    if (patch && typeof patch === 'object') {
      if (patch.on != null) cur.on = !!patch.on;
      if (patch.from) cur.from = patch.from;
      if (patch.to) cur.to = patch.to;
    }
    o[k] = cur; wr(KEY, o);
    return cur;
  }
  function reset(key) { var o = all(); delete o[String(key || '')]; wr(KEY, o); }

  function mins(hm) {
    var a = String(hm || '').split(':');
    var h = parseInt(a[0], 10), m = parseInt(a[1], 10);
    if (isNaN(h)) h = 0; if (isNaN(m)) m = 0;
    return (h % 24) * 60 + (m % 60);
  }
  function pad(n) { n = Number(n) || 0; return (n < 10 ? '0' : '') + n; }

  /* ---------- 时区 ---------- */
  function myTz() {
    try { if (g.WCCRegion) return g.WCCRegion.myTz(); } catch (e) {}
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'; } catch (e) { return 'Asia/Shanghai'; }
  }
  function hisTz(key) {
    try { if (g.WCCRegion) return g.WCCRegion.regionOfDream(key).tz || myTz(); } catch (e) {}
    return myTz();
  }
  function parts(tz, ts) {
    try { if (g.WCCRegion) return g.WCCRegion.parts(tz, ts); } catch (e) {}
    var d = new Date(ts == null ? Date.now() : ts);
    return { hh: d.getHours(), mm: d.getMinutes(), y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  }
  function myHour(ts) { return parts(myTz(), ts).hh; }
  function hisHour(key, ts) { return parts(hisTz(key), ts).hh; }
  function clock(tz, ts) {
    var p = parts(tz, ts);
    return pad(p.hh) + ':' + pad(p.mm);
  }
  function hisClock(key, ts) { return clock(hisTz(key), ts); }
  function myClock(ts) { return clock(myTz(), ts); }

  /* ---------- 睡觉 ---------- */
  function isSleeping(key, ts) {
    var c = cfg(key);
    if (!c.on) return false;
    var p = parts(hisTz(key), ts);
    var now = p.hh * 60 + p.mm;
    var a = mins(c.from), b = mins(c.to);
    if (a === b) return false;
    if (a < b) return now >= a && now < b;          /* 当天内，如 01:00-07:00 */
    return now >= a || now < b;                      /* 跨零点，如 23:30-07:00 */
  }
  function canReply(key, ts) { return !isSleeping(key, ts); }

  /* ---------- 作息文案 ---------- */
  /* 他那边这个点通常在做的事（只用于文案，不影响功能） */
  function hisDoing(key, ts) {
    var c = cfg(key);
    var h = hisHour(key, ts), m = parts(hisTz(key), ts).mm;
    var t = h * 60 + m;
    if (isSleeping(key, ts)) return '在睡';
    if (t >= mins(c.to) && t < mins(c.to) + 45) return '刚醒';
    if (t >= 7 * 60 && t < 9 * 60) return '在洗漱、准备出门';
    if (t >= 9 * 60 && t < 11 * 60 + 30) return '在忙';
    if (t >= 11 * 60 + 30 && t < 13 * 60) return '在吃午饭';
    if (t >= 13 * 60 && t < 14 * 60) return '在午休';
    if (t >= 14 * 60 && t < 18 * 60) return '在忙';
    if (t >= 18 * 60 && t < 19 * 60 + 30) return '在吃晚饭';
    if (t >= 19 * 60 + 30 && t < 22 * 60) return '在放松';
    if (t >= 22 * 60 && t < mins(c.from)) return '准备睡了';
    return '在忙';
  }
  /* 我这边这个点通常在做什么：让他「知道我这边几点了」 */
  function myDoing(ts) {
    var h = myHour(ts), m = parts(myTz(), ts).mm;
    var t = h * 60 + m;
    if (t < 5 * 60) return '还在熬夜';
    if (t < 7 * 60) return '快天亮了还没睡';
    if (t < 9 * 60) return '刚起床';
    if (t < 11 * 60 + 30) return '在上课/上班';
    if (t < 13 * 60) return '在吃午饭';
    if (t < 14 * 60) return '在午休';
    if (t < 18 * 60) return '在忙';
    if (t < 19 * 60 + 30) return '在吃晚饭';
    if (t < 23 * 60) return '在休息';
    return '还没睡';
  }

  /* 他"感知到我这边时间"时可能说的一句（只在合适的时候调用） */
  function awareLine(key) {
    var h = myHour();
    var pool;
    if (h >= 0 && h < 5) pool = ['你那边都 ' + myClock() + ' 了，还不睡？', '这么晚还没睡，明天又要起不来。', '你那边快天亮了吧，别熬了。'];
    else if (h >= 5 && h < 8) pool = ['这么早就醒了？', '你那边才 ' + myClock() + '，再睡会儿。'];
    else if (h >= 11 && h < 13) pool = ['你那边该吃午饭了吧。', '记得吃饭，别又拖到下午。'];
    else if (h >= 22) pool = ['你那边 ' + myClock() + ' 了，早点休息。', '快睡吧，我这边' + hisDoing(key) + '。'];
    else pool = [];
    if (!pool.length) return '';
    return pool[Math.floor(Math.random() * pool.length)];
  }
  /* 他在睡觉时，界面/回复里用的一句说明 */
  function sleepHint(key) {
    var c = cfg(key);
    return '他那边 ' + hisClock(key) + '，' + c.from + '–' + c.to + ' 是睡觉时间';
  }
  /* 醒来后补的一句 */
  function wakeLine(key) {
    var pool = ['刚醒，看到你消息了。', '早，睡过头了，现在才看到。', '醒了，你那边现在' + myClock() + '？'];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /* ---------- 睡觉期间收到的消息，醒来补一句 ---------- */
  function markPending(key, text) {
    var o = rd(PENDING_KEY + String(key || ''), []);
    if (!Array.isArray(o)) o = [];
    o.push({ text: String(text || '').slice(0, 120), ts: Date.now() });
    wr(PENDING_KEY + String(key || ''), o.slice(-8));
  }
  function pending(key) { var o = rd(PENDING_KEY + String(key || ''), []); return Array.isArray(o) ? o : []; }
  function clearPending(key) { wr(PENDING_KEY + String(key || ''), []); }

  g.WCCTimeSense = {
    KEY: KEY, DEF: DEF,
    cfg: cfg, save: save, reset: reset,
    myTz: myTz, hisTz: hisTz, myHour: myHour, hisHour: hisHour,
    myClock: myClock, hisClock: hisClock, clock: clock,
    isSleeping: isSleeping, canReply: canReply,
    hisDoing: hisDoing, myDoing: myDoing,
    awareLine: awareLine, sleepHint: sleepHint, wakeLine: wakeLine,
    markPending: markPending, pending: pending, clearPending: clearPending
  };
})(window);