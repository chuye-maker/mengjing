/* 第十四轮 · 字卡库独立自检
   只检查字卡引擎、分类/子类、触发组、存储、移动与匹配；不依赖设置页的全局自检。 */
(function(){
  'use strict';
  var KEY = 'wcc_cards_v2';
  var overlay = null;

  function C(){ return window.CardCore || null; }
  function push(list, name, ok, detail, level){
    list.push({ name:name, ok:!!ok, detail:String(detail || ''), level:level || (ok ? 'ok' : 'fail') });
  }
  function readRaw(){
    try{ return JSON.parse(localStorage.getItem(KEY) || 'null'); }catch(e){ return null; }
  }
  function groupList(c){ return (c.groups && c.groups()) || c.TRIGGER_GROUPS || []; }
  function catList(c){ return c.CATS || []; }
  function subsOf(c, catId){ try{ return c.subs(catId) || []; }catch(e){ return []; } }

  function run(){
    var out = [], c = C();
    push(out, '字卡引擎', !!c && typeof c.cards === 'function', c ? 'CardCore 已加载' : 'CardCore 未加载');
    if(!c) return out;

    var raw = readRaw();
    push(out, '本地存储', !!raw && Array.isArray(raw.cards), raw ? ('wcc_cards_v2 · ' + (raw.cards || []).length + ' 张') : '没有 wcc_cards_v2 数据');

    var cards = [];
    try{ cards = c.cards() || []; }catch(e){ cards = []; }
    push(out, '字卡数量', cards.length > 0, cards.length + ' 张');

    var cats = catList(c);
    push(out, '分类体系', cats.length >= 10, cats.length + ' 个分类');
    var groups = groupList(c);
    push(out, '触发词组', groups.length > 0, groups.length + ' 组');

    var ids = {}, dupIds = [], badCat = [], badSub = [], badMood = [], badGroup = [], emptyText = [];
    var catMap = {};
    cats.forEach(function(x){ catMap[x.id] = x; });
    var groupMap = {};
    groups.forEach(function(g){ groupMap[g.id] = g; });
    cards.forEach(function(x){
      if(!x || !x.id) return;
      if(ids[x.id]) dupIds.push(x.id); ids[x.id] = 1;
      if(!catMap[x.cat]) badCat.push(x.id + ':' + (x.cat || '空'));
      else {
        var subs = subsOf(c, x.cat).map(function(s){ return s.id; });
        if(subs.indexOf(x.sub) < 0) badSub.push(x.id + ':' + x.cat + '/' + (x.sub || '空'));
      }
      if(c.MOODS && c.MOODS.indexOf(x.mood) < 0) badMood.push(x.id);
      (x.groups || []).forEach(function(gid){ if(!groupMap[gid]) badGroup.push(x.id + ':' + gid); });
      if(x.type === 'text' && !String(x.text || '').trim()) emptyText.push(x.id);
      if(x.type === 'voice' && !String(x.text || '').trim() && !(x.voice && x.voice.src)) emptyText.push(x.id);
      if(x.type === 'pick' && !String(x.text || '').trim() && !(x.words || []).length && !(x.tr && x.tr.en)) emptyText.push(x.id);
    });
    push(out, '字卡编号唯一', dupIds.length === 0, dupIds.length ? ('重复 ' + dupIds.length + ' 个：' + dupIds.slice(0,4).join('、')) : '无重复');
    push(out, '分类引用有效', badCat.length === 0, badCat.length ? ('无效 ' + badCat.slice(0,4).join('、')) : '全部有效');
    push(out, '子类引用有效', badSub.length === 0, badSub.length ? ('孤儿卡 ' + badSub.length + ' 张：' + badSub.slice(0,3).join('、')) : '全部有效');
    push(out, '语气值有效', badMood.length === 0, badMood.length ? ('异常 ' + badMood.length + ' 张') : '全部有效');
    push(out, '场景包引用有效', badGroup.length === 0, badGroup.length ? ('无效 ' + badGroup.slice(0,4).join('、')) : '全部有效');
    push(out, '文本卡内容', emptyText.length === 0, emptyText.length ? ('空文本 ' + emptyText.length + ' 张') : '全部有内容');

    var noTr = 0, trKeys = ['en','ja','ko'];
    cards.forEach(function(x){
      if(['text','voice','pick'].indexOf(x.type) < 0) return;
      var tr = x.tr || {};
      if(trKeys.some(function(k){ return !String(tr[k] || '').trim(); })) noTr++;
    });
    push(out, '三语覆盖', noTr === 0, noTr ? (noTr + ' 张缺译文') : '全部齐全');

    /* 实际跑一次触发匹配 */
    var hit = [];
    try{
      var sample = '在吗，今天有点累';
      var g = groups.filter(function(x){ return (x.words || []).length; })[0] || {};
      if((g.words || []).length) sample = g.words[0];
      hit = c.match(sample, { charId:'', charName:'梦角', meName:'我', hour:new Date().getHours(), pick:c.pickPhrase(sample) }, { max:4, allowFunc:true }) || [];
    }catch(e){ hit = []; }
    push(out, '触发匹配', hit.length > 0, hit.length ? ('命中 ' + hit.length + ' 张') : '没有命中');

    var pick = null;
    try{ pick = c.pickPhrase('一起听歌'); }catch(e){}
    push(out, '取句接口', !!pick, pick ? 'pickPhrase 返回结果' : '没有返回');

    /* 子类移动：临时卡 A→B，确认不消失、能查到、清理干净 */
    var moveInfo = '没有两个子类可测试';
    var moveOk = false;
    try{
      var testCat = null, aSub = null, bSub = null;
      cats.forEach(function(cat){
        if(testCat) return;
        var ss = subsOf(c, cat.id);
        if(ss.length >= 2){ testCat = cat.id; aSub = ss[0].id; bSub = ss[1].id; }
      });
      if(testCat){
        var temp = c.addCard({ cat:testCat, sub:aSub, type:'text', scope:'global', mood:'neutral', weight:1, text:'自检临时卡·移动测试', tr:{en:'self check',ja:'自己点検',ko:'자가 점검'} });
        var upd = c.updateCard(temp.id, { sub:bSub });
        var found = (c.cards() || []).filter(function(x){ return x.id === temp.id; })[0] || null;
        var countA = (c.cards() || []).filter(function(x){ return x.cat === testCat && x.sub === bSub; }).length;
        moveOk = !!(upd && found && found.sub === bSub && countA > 0);
        moveInfo = moveOk ? ('临时卡已从 ' + aSub + ' 移到 ' + bSub) : '临时卡移动后查不到';
        c.removeCard(temp.id);
        c.save();
      }
    }catch(e){ moveOk = false; moveInfo = '移动测试异常：' + (e.message || e); }
    push(out, '子类移动不丢失', moveOk, moveInfo);

    /* 新增 / 删除回写 */
    var writeOk = false;
    try{
      var t = c.addCard({ cat:cats[0].id, sub:subsOf(c,cats[0].id)[0].id, type:'text', mood:'neutral', weight:1, text:'自检临时卡·写回测试' });
      writeOk = !!(t && (c.cards() || []).some(function(x){ return x.id === t.id; }));
      c.removeCard(t.id);
      c.save();
    }catch(e){ writeOk = false; }
    push(out, '新增/删除回写', writeOk, writeOk ? '本地存储读写正常' : '读写失败');

    var st = {};
    try{ st = c.stats() || {}; }catch(e){}
    var total = Object.keys(st).reduce(function(n, k){ return n + Number(st[k] || 0); }, 0);
    push(out, '统计接口', total > 0, total + ' 张按分类统计');

    var types = {};
    cards.forEach(function(x){ types[x.type || 'unknown'] = (types[x.type || 'unknown'] || 0) + 1; });
    push(out, '卡片类型分布', Object.keys(types).length >= 3, JSON.stringify(types));

    var emptyCat = cats.filter(function(cat){ return !cards.some(function(x){ return x.cat === cat.id; }); }).map(function(cat){ return cat.id; });
    push(out, '分类覆盖', emptyCat.length <= 1, emptyCat.length ? ('空分类（可后续补充）：' + emptyCat.slice(0,5).join('、')) : '每个分类都有字卡');

    var badWeight = cards.filter(function(x){ return !isFinite(Number(x.weight)) || Number(x.weight) < 0 || Number(x.weight) > 20; });
    var badCd = cards.filter(function(x){ return x.cooldown != null && (!isFinite(Number(x.cooldown)) || Number(x.cooldown) < 0); });
    push(out, '权重与冷却', badWeight.length === 0 && badCd.length === 0, '异常权重 ' + badWeight.length + ' · 异常冷却 ' + badCd.length);

    var badChar = [];
    try{
      var chars = (c.characters && c.characters()) || c.CHARACTERS || [];
      var charIds = {};
      chars.forEach(function(x){ if(x && x.id) charIds[x.id] = 1; });
      cards.forEach(function(x){
        var m = /^char:([^:]+)$/.exec(String(x.scope || ''));
        if(m && !charIds[m[1]] && !(x.secret || x.private)) badChar.push(x.id + ':' + m[1]);
      });
    }catch(e){}
    /* 第38轮：孤儿 scope 不再算故障。示例角色被移除后，这些卡已按公共卡生效
       （见 contacts.html match() 的 isOrphanScope），所以这里属于提示级，不是 fail。 */
    if (badChar.length) {
      push(out, '专属角色引用', true,
        '有 ' + badChar.length + ' 张卡绑定的是已移除的角色，已自动按公共卡生效（不影响触发）：'
        + badChar.slice(0, 3).join('、'), 'warn');
    } else {
      push(out, '专属角色引用', true, '绑定角色都能解析');
    }

    var trigCount = 0, trigCats = 0;
    try{
      cats.forEach(function(cat){
        var list = (c.subTriggers && c.subTriggers(cat.id)) || [];
        if(list.length) trigCats++;
        trigCount += list.length;
      });
    }catch(e){}
    push(out, '子类触发配置', trigCats >= 1 && trigCount >= 1, trigCats + ' 个分类 · ' + trigCount + ' 条子类触发配置');

    var dupText = {}, dupTextN = 0;
    cards.forEach(function(x){
      var t = String(x.text || '').trim();
      if(!t) return;
      var dk = [x.cat, x.sub, x.scope, t].join('|'); if(dupText[dk]) dupTextN++; dupText[dk] = 1;
    });
    push(out, '正文重复', dupTextN === 0, dupTextN ? (dupTextN + ' 张正文重复') : '没有重复正文');

    return out;
  }

  function ensureUI(){
    if(overlay) return overlay;
    var st = document.createElement('style');
    st.textContent =
      '#cardSelfMask{position:fixed;inset:0;z-index:1800;background:rgba(0,0,0,.66);backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;padding:16px;}' +
      '#cardSelfMask.on{display:flex;}' +
      '#cardSelfBox{width:min(430px,94vw);max-height:86vh;overflow:auto;background:linear-gradient(160deg,#1c211e,#121614);border:.5px solid rgba(127,220,170,.28);border-radius:18px;padding:16px;color:#e8f4ec;font-family:-apple-system,"PingFang SC",sans-serif;box-shadow:0 24px 70px rgba(0,0,0,.55);}' +
      '#cardSelfBox h3{margin:0;font-size:17px;}' +
      '#cardSelfBox .sub{font-size:11.5px;color:#8fa99a;margin:6px 0 12px;line-height:1.6;}' +
      '#cardSelfList{display:flex;flex-direction:column;gap:6px;}' +
      '.cs-row{display:flex;align-items:flex-start;gap:8px;padding:8px 9px;border-radius:9px;background:rgba(255,255,255,.04);border:.5px solid rgba(255,255,255,.06);}' +
      '.cs-dot{width:16px;height:16px;border-radius:50%;flex:0 0 16px;margin-top:1px;font-size:10px;line-height:16px;text-align:center;}' +
      '.cs-ok{background:rgba(101,214,155,.18);color:#65d69b}.cs-fail{background:rgba(235,87,87,.18);color:#ff9d9d}' +
      '.cs-name{font-size:12.5px;font-weight:600;color:#dff6e8;}' +
      '.cs-detail{display:block;font-size:10.5px;color:#8fa99a;margin-top:2px;line-height:1.4;}' +
      '#cardSelfBtns{display:flex;gap:8px;margin-top:14px;}' +
      '#cardSelfBtns button{flex:1;border:0;border-radius:10px;padding:10px 0;font-size:12.5px;cursor:pointer;}' +
      '#cardSelfFix{background:rgba(235,180,80,.18);color:#f0d29a;border:.5px solid rgba(235,180,80,.3)!important;}' +
      '#cardSelfClose{background:rgba(255,255,255,.08);color:#cfe9d9;}' +
      '#cardSelfSum{font-size:12px;color:#b9d8c5;margin-top:12px;}';
    (document.head || document.documentElement).appendChild(st);
    overlay = document.createElement('div');
    overlay.id = 'cardSelfMask';
    overlay.innerHTML = '<div id="cardSelfBox"><h3>字卡库 · 独立自检</h3><div class="sub">只检查字卡引擎与字卡库本身：分类/子类、触发组、存储、匹配、移动和写回。</div><div id="cardSelfList"></div><div id="cardSelfSum"></div><div id="cardSelfBtns"><button id="cardSelfFix">修复孤儿卡</button><button id="cardSelfClose">关闭</button></div></div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function(e){ if(e.target === overlay) close(); });
    overlay.querySelector('#cardSelfClose').addEventListener('click', close);
    overlay.querySelector('#cardSelfFix').addEventListener('click', repairOrphans);
    return overlay;
  }
  function close(){ if(overlay) overlay.classList.remove('on'); }
  function render(list){
    ensureUI();
    overlay.querySelector('#cardSelfList').innerHTML = list.map(function(x){
      return '<div class="cs-row"><span class="cs-dot ' + (x.ok ? 'cs-ok' : 'cs-fail') + '">' + (x.ok ? '✓' : '!') + '</span><span><span class="cs-name">' + x.name + '</span><span class="cs-detail">' + x.detail + '</span></span></div>';
    }).join('');
    var ok = list.filter(function(x){ return x.ok; }).length;
    overlay.querySelector('#cardSelfSum').textContent = '共 ' + list.length + ' 项检查 · ' + ok + ' 通过 · ' + (list.length - ok) + ' 异常';
    overlay.classList.add('on');
  }
  function repairOrphans(){
    var c = C(); if(!c) return;
    var cats = catList(c);
    var fixed = 0;
    var cards = (c.cards() || []).slice();
    cards.forEach(function(x){
      var cat = cats.filter(function(y){ return y.id === x.cat; })[0];
      if(!cat) return;
      var subs = subsOf(c, cat.id);
      var valid = subs.map(function(s){ return s.id; });
      if(valid.indexOf(x.sub) < 0){
        var fallback = subs[0] && subs[0].id;
        if(fallback){ c.updateCard(x.id, { sub:fallback }); fixed++; }
      }
    });
    if(fixed){ try{ c.save(); }catch(e){} }
    render(run());
    try{ if(window.__contacts && window.__contacts.renderMain) window.__contacts.renderMain(); }catch(e){}
    if(fixed) alert('已把 ' + fixed + ' 张孤儿卡移回可用子类');
    else alert('没有发现需要修复的孤儿卡');
  }
  function open(){
    render(run());
  }
  window.WCCCardSelfCheck = { run:run, open:open, repair:repairOrphans, KEY:KEY };
})();

