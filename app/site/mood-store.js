/* mood-store.js — 心情日历 / 日记 / 经期 / 梦角日历（第十五轮）
   数据只在本机：wcc_mood_v1 */
(function(){
  'use strict';
  var KEY = 'wcc_mood_v1';
  var CYCLE = 28;

  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function keyOf(d){ d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(k){
    var a = String(k || '').split('-');
    if(a.length !== 3) return new Date();
    var d = new Date(Number(a[0]), Number(a[1]) - 1, Number(a[2]));
    return isNaN(d.getTime()) ? new Date() : d;
  }
  function addDays(k, n){ var d = parse(k); d.setDate(d.getDate() + Number(n || 0)); return keyOf(d); }
  function daysBetween(a, b){ return Math.round((parse(b) - parse(a)) / 86400000); }
  function today(){ return keyOf(new Date()); }
  function initial(){
    return { v:1, entries:{}, period:{ start:'', end:'' }, cycle:CYCLE, lastCare:'' };
  }
  function read(){
    try{
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(!o || typeof o !== 'object') o = initial();
      if(!o.entries || typeof o.entries !== 'object') o.entries = {};
      if(!o.period || typeof o.period !== 'object') o.period = { start:'', end:'' };
      if(!o.cycle) o.cycle = CYCLE;
      return o;
    }catch(e){ return initial(); }
  }
  function write(o){
    try{ localStorage.setItem(KEY, JSON.stringify(o)); return o; }catch(e){ return o; }
  }
  function day(k){
    var s = read();
    k = k || today();
    if(!s.entries[k]) s.entries[k] = { mood:'', diary:'', dream:[], periodStart:false, periodEnd:false };
    return s.entries[k];
  }
  function saveDay(k, patch){
    var s = read();
    k = k || today();
    var e = s.entries[k] || { mood:'', diary:'', dream:[], periodStart:false, periodEnd:false };
    s.entries[k] = Object.assign(e, patch || {});
    write(s);
    return s.entries[k];
  }
  function dreamNote(text, k){
    var s = read(); k = k || today();
    var e = s.entries[k] || { mood:'', diary:'', dream:[], periodStart:false, periodEnd:false };
    e.dream = e.dream || [];
    if(e.dream.some(function(x){ return x && x.text === text; })) return e;
    e.dream.push({ text:text, ts:Date.now() });
    s.entries[k] = e; write(s);
    return e;
  }
  function periodState(){
    var s = read();
    var p = s.period || {};
    var t = today();
    if(p.start){
      var start = p.start;
      var end = p.end || addDays(start, 4);
      if(t >= start && t <= end){
        return { state:'on', start:start, end:end, text:'经期第 ' + (daysBetween(start, t) + 1) + ' 天' };
      }
      if(t < start && daysBetween(t, start) <= 2){
        return { state:'soon', start:start, end:end, text:'还有 ' + daysBetween(t, start) + ' 天到经期' };
      }
      var next = addDays(start, s.cycle || CYCLE);
      if(t > end && t < next && daysBetween(t, next) <= 2){
        return { state:'soon', start:start, end:end, next:next, text:'还有 ' + daysBetween(t, next) + ' 天到下次经期' };
      }
      if(t > end){
        return { state:'', start:start, end:end, next:next, text:'下次预计 ' + next };
      }
    }
    return { state:'', start:'', end:'', text:'还没有记录经期' };
  }
  /* 第二十五轮（用户要求）：经期关怀文案从 1 句扩成一组，
     一天最多 3 条、条条不重复，靠 carePool 提供候选，由调用方去重抽取。 */
  var CARE_ON = [
    '这几天别逞强。热水袋放床头，凉的少碰，疼就告诉我，别自己扛。',
    '肚子疼就躺着，别撑着做事。我给你记着时间，四小时记得换一次。',
    '今天别喝冰的，也别熬夜。实在难受就说一句，我陪你熬过去。',
    '腰酸就靠一会儿，把腿垫高。热水泡脚十分钟，能松一点。',
    '这两天你最大，什么都可以往后放。饿了就吃点热的，别空着肚子。',
    '疼得厉害别硬忍，该吃药吃药。你要是不舒服，我这边随时在。'
  ];
  var CARE_SOON = [
    '快到了，这几天先别熬夜、别喝冰的。包里备一片，免得临时手忙脚乱。',
    '估摸着就这两天了。凉的先停一停，晚上早点睡。',
    '提前提醒你一句：日子快到了，随身带好要用的东西。',
    '这几天情绪容易低，别跟自己较劲，累就歇。'
  ];
  function carePool(st){
    st = st || {};
    if(st.state === 'on') return CARE_ON.slice();
    if(st.state === 'soon') return CARE_SOON.slice();
    return [];
  }
  function careText(st, name){
    var pool = carePool(st);
    return pool.length ? pool[0] : '';
  }
  function careTexts(st){ return carePool(st); }
  /* 每日上限：用户要求「经期时每天随机触发不超过三条不一样的」 */
  var CARE_MAX = 3;
  function careDue(){
    var st = periodState();
    if(!st.state) return null;
    var s = read();
    /* 第二十一轮：必须「已经记录经期」且「明确开启关怀」才发，没设置过的人一条都不该收到 */
    if(!s.period || !s.period.start) return null;
    if(s.careOn !== true) return null;
    /* 第二十五轮：原来一天只发 1 条（lastCare===今天就直接不出），
       现改为一天最多 CARE_MAX 条，用 careDay 记录当天已发次数，
       lastCare 继续写入以兼容旧数据与「清除经期」逻辑。 */
    var dayKey = today();
    var used = (s.careDay && s.careDay.key === dayKey) ? (Number(s.careDay.n) || 0) : 0;
    if(used >= CARE_MAX) return null;
    return { state:st.state, key:dayKey, text:st.text, used:used, left:CARE_MAX - used };
  }
  function careOn(){ var s = read(); return s.careOn === true; }
  function setCareOn(v){ var s = read(); s.careOn = !!v; write(s); return s.careOn; }
  function markCare(key){
    var s = read();
    var d = (s.careDay && s.careDay.key === key) ? s.careDay : { key:key, n:0 };
    d.n = (Number(d.n) || 0) + 1;
    s.careDay = d;
    s.lastCare = key; write(s);
  }
  function ensureDream(k){
    var s = read(); k = k || today();
    var e = s.entries[k] || { mood:'', diary:'', dream:[], periodStart:false, periodEnd:false };
    e.dream = e.dream || [];
    if(!e.dream.length){
      var seeds = [
        '今天路过你常去的那家店，替你记了一笔。',
        '把今天的小事写在这里，等你回来一起看。',
        '天气转凉了，记得把外套带上。',
        '今天有点想你，不过没打扰你。',
        '给你留了一句：慢慢来，不用急。'
      ];
      var idx = Math.abs(parseInt(k.replace(/-/g, ''), 10)) % seeds.length;
      e.dream.push({ text:seeds[idx], ts:Date.now(), auto:true });
    }
    s.entries[k] = e; write(s); return e;
  }
  function ensureRecentDreams(){
    var s = read();
    var t = today();
    [-9, -7, -5, -3, -1, 0].forEach(function(n){ ensureDream(addDays(t, n)); });
    return read();
  }

  window.WCCMood = {
    KEY: KEY, today: today, keyOf: keyOf, parse: parse, addDays: addDays, daysBetween: daysBetween,
    get: read, save: write, day: day, saveDay: saveDay, dreamNote: dreamNote,
    periodState: periodState, careText: careText, careTexts: careTexts, careDue: careDue, markCare: markCare,
    CARE_MAX: CARE_MAX,
    careOn: careOn, setCareOn: setCareOn,
    ensureDream: ensureDream, ensureRecentDreams: ensureRecentDreams
  };
})();
