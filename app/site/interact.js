/* 主动事件引擎 —— 概率、横幅通知、查岗弹窗
   所有页面挂 <script src="interact.js?v=11"></script>
   配置：wcc_prob_v1（每项 0–100），wcc_settings_v1（notify / overlay / sound） */
(function(){
  'use strict';
  var PKEY='wcc_prob_v1', SKEY='wcc_settings_v1', UAT='wcc_last_user_at';
  /* BUG-07 修复：默认值不再在本文件定义第二份。
     唯一默认值源 = prob-defaults.js（window.WCCProb）；本文件只读。 */
  function P(k){ return window.WCCProb ? WCCProb.get(k) : 0; }
  /* 事件表：每个旋钮键对应一组文案。文案属"实现"，不属"数据"，可自由增补。 */
  var EVENTS=[
    {k:'pat',      act:'pat',     txt:''},
    {k:'idle',     act:'talk',    txt:'在干嘛呢。突然有点想你。'},
    {k:'idle',     act:'talk',    txt:'今天风挺大的，你出门记得加件衣服。'},
    {k:'idle',     act:'talk',    txt:'刚路过一家店，招牌颜色很像你喜欢的那个。'},
    {k:'pickup',   act:'pickup',  txt:''},
    {k:'repeat',   act:'repeat',  txt:''},
    {k:'card',     act:'card',    txt:''},
    {k:'sticker',  act:'sticker', txt:''},
    {k:'vmsg',     act:'vmsg',    txt:''},
    {k:'voice',    act:'call',    txt:'在忙吗？我给你打个语音，接一下。'},
    {k:'video',    act:'call',    txt:'想看看你，视频一下？'},
    {k:'care',     act:'care',    txt:'今天是不是有点累。别硬撑，先坐一会儿。'},
    {k:'listen',   act:'invite',  txt:'一起听会儿歌吧，我在听《Only In My Mind》。'},
    {k:'watch',    act:'invite',  txt:'一起看个片，我这边点好了。'},
    {k:'room',     act:'invite',  txt:'你要不要搬过来住。房间我一直留着。'},
    {k:'tarot',    act:'invite',  txt:'我刚抽了张牌，你也抽一张，我们对一下。'},
    {k:'redpack',  act:'redpack', txt:'[红包] 给你的，收一下。'},
    {k:'transfer', act:'pay',     txt:'[转账] 零花钱，别省着。'},
    {k:'gift',     act:'gift',    txt:'[礼物] 看到个东西，很像你，买了。'},
    {k:'food',     act:'food',    txt:'[外卖] 点了你爱吃的那家，一会儿就到。'},
    {k:'shop',     act:'shop',    txt:'购物车我替你清了，别问，收到就好。'},
    {k:'ticket',   act:'ticket',  txt:'你提过的那个演出，两张票，第一排。'},
    {k:'ride',     act:'ride',    txt:'外面下雨了，车我叫好了，楼下等你。'},
    {k:'feel',     act:'feel',    txt:'刚才那首歌，副歌那句我想的是你。'},
    /* 第十八轮新增：梦角主动发朋友圈（以前只在朋友圈页停留时才会发） */
    {k:'moments',  act:'post',    txt:'刚发了条朋友圈。'},
    /* 第40轮补齐：原 EVENTS 里没有 letter，代码也从不往 wechat_letters 追加新信，
       所以「梦角主动写信」这条诉求一直是空的（只在首次打开时用模板生成一批）。 */
    {k:'letter',   act:'letter',   txt:'给你写了封信。'},
    /* 第十九轮补齐：这几个旋钮以前只有数字、没有事件，等于「样子货」，现在真实生效 */
    {k:'like',     act:'like',    txt:''},
    {k:'sense',    act:'sense',   txt:''},
    {k:'callcard', act:'callcard',txt:''},
    {k:'readd',    act:'readd',   txt:''},
    {k:'del',      act:'del',     txt:''},
    {k:'block',    act:'block',   txt:''},
    {k:'unblock',  act:'unblock', txt:''}
  ];
  function rd(k,d){ try{ var v=JSON.parse(localStorage.getItem(k)||'null'); if(v&&typeof v==='object') return v; }catch(e){} return d; }
  function probs(){ return window.WCCProb ? WCCProb.all() : {}; }
  function settings(){ return rd(SKEY,{}); }
  function alive(k, dflt){ var s=settings(); return s[k]===undefined ? dflt : s[k]!==false; }
  /* ============================================================
     第26轮（第26条）：功能开关按项真实拦截
     ------------------------------------------------------------------
     以前只有 notify/sound/overlay/keepalive 四个开关，其余主动功能一律拦不住，
     用户看到的就是「开关是样子货」。现在 wcc_feat_v1 记录每一项开关（缺省=开），
     命中后逐项复核；关掉的项既不生成事件，也不占每日上限。
     键名与 prob-defaults.js 的旋钮键一一对应，设置页自动列出全部 32 项。
     ============================================================ */
  var FKEY = 'wcc_feat_v1';
  /* v90（BUG-02）：featMap 读的是 wcc_feat_v1，而 features.js 读 wcc_features_v1。
     两份键以前完全独立 → 用户在设置里关了「查岗」，guard 那边仍然是开；
     反过来也成立。现在读时互相吸收对方的显式值，写时两边一起写。 */
  var FALIAS = 'wcc_features_v1';
  function featMap(){
    var m = {}, al = {};
    try{ var v=JSON.parse(localStorage.getItem(FKEY)||'null'); if(v&&typeof v==='object') m=v; }catch(e){}
    try{ var v2=JSON.parse(localStorage.getItem(FALIAS)||'null'); if(v2&&typeof v2==='object') al=v2; }catch(e){}
    Object.keys(al).forEach(function(k){ if(al[k] !== undefined && al[k] !== null) m[k] = al[k]; });
    return m;
  }
  function featOn(k){ var m=featMap(); return m[k]===undefined ? true : m[k]!==false; }
  function setFeat(k,v){
    var m={}; try{ var x=JSON.parse(localStorage.getItem(FKEY)||'null'); if(x&&typeof x==='object') m=x; }catch(e){}
    m[k]=!!v; try{ localStorage.setItem(FKEY, JSON.stringify(m)); }catch(e){}
    try{
      var al={}; var y=JSON.parse(localStorage.getItem(FALIAS)||'null'); if(y&&typeof y==='object') al=y;
      al[k]=!!v; localStorage.setItem(FALIAS, JSON.stringify(al));
    }catch(e){}
  }
  /* 一次事件涉及的键（同一件事受两个旋钮影响时，任一关掉即不触发） */
  var FEAT_GROUP = { feel:['feel','listen'], callcard:['callcard','voice'] };
  function featAllOn(k){
    var g = FEAT_GROUP[k] || [k];
    for(var i=0;i<g.length;i++){ if(!featOn(g[i])) return false; }
    return true;
  }
  /* 第二十四轮：示例梦角全部删除。没有梦角时返回 null，
     调用方全部提前退出 —— 不再回落到「梦角1」，也不会凭空发消息。 */
  function dream(){
    var list=[]; try{ list=JSON.parse(localStorage.getItem('wechat_dreams')||'[]'); }catch(e){}
    if(!Array.isArray(list)) list=[];
    /* v85：被删掉的人（墓碑）不算梦角，主动事件整体停摆 */
    var _gone = {};
    try{ _gone = JSON.parse(localStorage.getItem('wcc_gone') || '{}') || {}; }catch(e){ _gone = {}; }
    list=list.filter(function(x){ return x && (x.key||x.name) && !_gone[x.key||x.name] && !_gone[x.name]; });
    var one=list[0];
    if(!one) return null;
    return { key: one.key||one.name, name: one.name||one.key, avatar: one.avatar||'', grad: one.grad||3 };
  }
  function hasDream(){ return !!dream(); }
  /* v84：这个梦角还在不在 wechat_dreams 里。
     真删掉联系人以后，主动消息 / 礼物 / 外卖 / 弹窗一律不许再出现
     （用户反馈：联系人删没了，还能收到「他送了你·一条手链」）。 */
  function dreamLive(d){
    var k = (d && (d.key || d.name)) || '';
    if(!k) return false;
    try{
      var gm = JSON.parse(localStorage.getItem('wcc_gone') || '{}') || {};
      if(gm[k] || gm[d && d.name]) return false;   /* v85：已删除的人，一律不发 */
    }catch(e){}
    try{
      var list = JSON.parse(localStorage.getItem('wechat_dreams') || '[]');
      if(!Array.isArray(list)) return false;
      for(var i=0;i<list.length;i++){
        var x = list[i];
        if(x && String(x.key || x.name) === String(k)) return true;
      }
    }catch(e){}
    return false;
  }
  function msgsKey(k){ return 'wechat_msgs_'+k; }
  function pushMsg(d, m){
    if(!dreamLive(d)) return;
    m.ts = Date.now();
    /* v68：只有「当前打开的这个聊天」就是收信人时才走页面内的 push，
       否则会把这个人的消息塞进另一个人的聊天窗口（用户反馈：通知说 Charles，点进去没有）。 */
    var openKey = (window.__chat && window.__chat.key) ? String(window.__chat.key) : '';
    if(openKey && openKey === String(d.key || '')){
      try{ window.__chat.push(m); }catch(e){}
      try{ if(window.__chat.flush) window.__chat.flush(); }catch(e2){}
      return;
    }
    try{
      var arr=JSON.parse(localStorage.getItem(msgsKey(d.key))||'[]');
      if(!Array.isArray(arr)) arr=[];
      arr.push(m);
      localStorage.setItem(msgsKey(d.key), JSON.stringify(arr));
    }catch(e){}
  }
  /* 卡片统一出口：聊天页开着且就是这个人 → 直接进列表；否则写进队列/记录。
     无论走哪条路，落地前都先过 WCCMsg.build，字段与「我发的卡」一致。 */
  function sendCard(d, card, label){
    if(!dreamLive(d)) return null;
    try{
      if(window.WCCMsg) card = WCCMsg.build(card);
      else if(!card.ts) card.ts = Date.now();
      if(window.__chat && window.__chat.push && (!window.__chat.key || window.__chat.key === d.key)){
        window.__chat.push(card);
        return card;
      }
      if(window.WCCMsg) WCCMsg.append(d.key, card);
      else pushMsg(d, card);
    }catch(e){}
    return card;
  }
  /* 记一次“我活着”的痕迹，给查岗用 */
  function touchUser(){ try{ localStorage.setItem(UAT, String(Date.now())); }catch(e){} }
  ['pointerdown','keydown','touchstart','wheel'].forEach(function(t){
    document.addEventListener(t, touchUser, {capture:true, passive:true});
  });

  /* ---------- 横幅 ---------- */
  /* 顶部提醒横幅 + 查岗弹窗：全部走主题令牌，日夜不再「永远白」。
     形态 / 圆角 / 不透明度 / 模糊由美化中心写入 --pop-* 变量。 */
  var st=document.createElement('style');
  st.textContent =
    '.wcc-bn{position:fixed;left:10px;right:10px;top:calc(8px + env(safe-area-inset-top,0px));z-index:1500;' +
    'display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--pop-r,14px);' +
    'background:var(--pop-bg,rgba(255,255,255,.52));border:.5px solid var(--pop-line,rgba(0,0,0,.06));' +
    'backdrop-filter:var(--pop-blur,blur(22px) saturate(1.5));-webkit-backdrop-filter:var(--pop-blur,blur(22px) saturate(1.5));' +
    'box-shadow:var(--pop-shadow,0 10px 30px rgba(0,0,0,.14));color:var(--pop-fg,var(--c-text,#111));' +
    'transform:translateY(-140%);transition:transform .32s cubic-bezier(.2,.9,.2,1);' +
    'font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;' +
    'opacity:var(--pop-opa,1)}' +
    '.wcc-bn.on{transform:none}' +
    '.wcc-bn .bn-bar{position:absolute;left:50%;bottom:3px;width:34px;height:3px;margin-left:-17px;border-radius:2px;background:var(--pop-sub,rgba(0,0,0,.22));opacity:.45}' +
    'html[data-theme="dark"] .wcc-bn{background:var(--pop-bg,rgba(32,32,36,.55));border-color:rgba(255,255,255,.08)}' +
    'html[data-pop="solid"] .wcc-bn{background:var(--c-bg-card,#fff);backdrop-filter:none;-webkit-backdrop-filter:none}' +
    'html[data-pop="outline"] .wcc-bn{background:transparent;border:1px solid var(--c-brand,#07c160);backdrop-filter:var(--pop-blur,blur(18px))}' +
    '.wcc-bn .av{width:34px;height:34px;border-radius:7px;overflow:hidden;background:var(--c-bg-panel,#3a3d42);flex:0 0 auto;display:flex;align-items:center;justify-content:center;font-size:13px}' +
    '.wcc-bn .av img{width:100%;height:100%;object-fit:cover}' +
    '.wcc-bn .tt{flex:1;min-width:0}' +
    '.wcc-bn .tt b{display:block;font-size:12.5px;font-weight:600;color:var(--pop-fg,var(--c-text,#111))}' +
    '.wcc-bn .tt i{display:block;font-style:normal;font-size:11.5px;color:var(--pop-sub,var(--c-text-2,#8b8f96));margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.wcc-bn .go{font-size:11.5px;color:var(--c-brand,#07c160);flex:0 0 auto}' +
    '.wcc-check{position:fixed;inset:0;z-index:1600;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,var(--pop-mask,.38));backdrop-filter:blur(var(--pop-mask-blur,5px));font-family:-apple-system,"PingFang SC",sans-serif}' +
    '.wcc-check.on{display:flex}' +
    '.wcc-check .bx{width:min(360px,88vw);background:var(--pop-bg,rgba(255,255,255,.52));border:.5px solid var(--pop-line,var(--c-line,rgba(0,0,0,.06)));border-radius:var(--pop-r,18px);padding:20px 18px 16px;color:var(--pop-fg,var(--c-text,#111));box-shadow:0 20px 60px rgba(0,0,0,.18);opacity:var(--pop-opa,1);' +
    'backdrop-filter:var(--pop-blur,blur(22px) saturate(1.5));-webkit-backdrop-filter:var(--pop-blur,blur(22px) saturate(1.5))}' +
    'html[data-theme="dark"] .wcc-check .bx{background:var(--pop-bg,rgba(32,32,36,.55))}' +
    '.wcc-check h4{margin:0;font-size:16px;color:var(--pop-fg,var(--c-text,#111))}' +
    '.wcc-check p{margin:8px 0 14px;font-size:12.5px;color:var(--pop-sub,var(--c-text-2,#a9adb4));line-height:1.7}' +
    '.wcc-check .r{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}' +
    '.wcc-check .r button{padding:10px 4px;border-radius:10px;background:var(--c-bg-panel,#f2f3f5);border:.5px solid var(--c-line,rgba(0,0,0,.06));font-size:11.5px;color:var(--c-text,#1a1a1a)}' +
    '.wcc-check .r button:active{background:var(--c-bg-press,#e3f6ea)}' +
    '.wcc-check .no{margin-top:12px;width:100%;text-align:center;font-size:11.5px;color:var(--c-text-3,#7c8087);padding:6px;background:none;border:0}' +
    'html[data-pop="solid"] .wcc-check .bx{background:var(--c-bg-card,#fff);backdrop-filter:none}' +
    'html[data-pop="outline"] .wcc-check .bx{background:transparent;border:1px solid var(--c-brand,#07c160)}';
  (document.head||document.documentElement).appendChild(st);

  var bn=null, bnTimer=null, bnAct=null;
  /* 第十九轮：横幅只在「不在这一条聊天里」的时候出现。
     · 在 App/网站后台（切走、锁屏）→ 走系统通知，不在页面里画横幅；
     · 在别的页面（朋友圈/商城/我…）→ 页面顶部毛玻璃横幅；
     · 已经在这条私聊里 → 不弹横幅（消息本来就在眼前），避免打断。
     形态：无色毛玻璃，跟随日夜主题；支持上滑收起。 */
  var EVENT_KINDS = { takeout:1, gift:1, moments:1, letter:1, hotel:1, food:1 };
  function inThisChat(){
    try{
      if(!/chat\.html/.test(location.pathname)) return false;
      var q = new URLSearchParams(location.search);
      var n = q.get('name') || '';
      var d = dream();
      if(!d) return false;
      return !n || n === d.key || n === d.name;
    }catch(e){ return false; }
  }
  function banner(d, text, act){
    if(!dreamLive(d)) return;
    if(!alive('notify', true)) return;
    /* 后台：系统通知（页面里的横幅看不见，画了也没用） */
    if(document.visibilityState === 'hidden' || document.hidden){
      sysNotify(d, text);
      return;
    }
    /* 就在这条私聊里：不打扰 */
    if(inThisChat()) return;
    /* 前台其它页面：可交互事件卡走弹窗，普通消息走顶部横幅 */
    if(act && act.kind && EVENT_KINDS[act.kind] && window.WCCPopup){
      try{ window.WCCPopup.fromBanner(d, text, act); return; }catch(e){}
    }
    bnAct = act || null;
    if(!bn){
      bn=document.createElement('div');
      bn.className='wcc-bn';
      bn.innerHTML='<div class="av"></div><div class="tt"><b></b><i></i></div><span class="go">查看</span><span class="bn-bar"></span>';
      bn.addEventListener('click', function(){
        var a = bnAct;
        hideBanner();
        if(a && a.kind) openInvite(a);
        else goChat();
      });
      /* 上滑收起 */
      var sy=0, dy=0, dragging=false;
      bn.addEventListener('touchstart', function(e){
        if(!e.touches || !e.touches[0]) return;
        sy=e.touches[0].clientY; dy=0; dragging=true; bn.style.transition='none';
      }, {passive:true});
      bn.addEventListener('touchmove', function(e){
        if(!dragging || !e.touches || !e.touches[0]) return;
        dy=e.touches[0].clientY-sy;
        if(dy<0) bn.style.transform='translateY('+dy+'px)';
      }, {passive:true});
      bn.addEventListener('touchend', function(){
        dragging=false; bn.style.transition='';
        if(dy < -28){ hideBanner(); } else { bn.style.transform=''; }
      });
      document.body.appendChild(bn);
    }
    bn.style.transform='';
    bn.querySelector('.go').textContent = (act && act.kind === 'listen') ? '一起听'
      : ((act && act.kind === 'watch') ? '一起看'
      : ((act && act.kind === 'call') ? '去接' : '查看'));
    bn.querySelector('.av').innerHTML = d.avatar ? '<img src="'+String(d.avatar).replace(/"/g,'&quot;')+'" alt="">' : (d.name||'梦').slice(0,1);
    bn.querySelector('b').textContent = d.name || '梦角';
    bn.querySelector('i').textContent = text;
    requestAnimationFrame(function(){ bn.classList.add('on'); });
    clearTimeout(bnTimer);
    bnTimer=setTimeout(hideBanner, 6000);
  }
  function hideBanner(){
    if(!bn) return;
    bn.classList.remove('on');
    bn.style.transform='';
  }
  function goChat(){
    var d=dream();
    if(!d) return;
    nav('chat.html?name='+encodeURIComponent(d.key)+'&nm='+encodeURIComponent(d.name));
  }
  /* 第35轮：统一出口。以前这里全是裸 location.href，页面从没进过 nav.js 的返回栈，
     于是「返回键乱跳 / 挂断后返回又跳回旧页」一直修不干净。
     现在统一走 WCCNav.go（有则用，无则回落），栈里始终是真实来源页。 */
  function nav(u){
    if(!u) return;
    try{
      if(window.WCCNav && typeof WCCNav.go === 'function'){ WCCNav.go(u); return; }
    }catch(e){}
    location.href = u;
  }
  function chatQuery(d){
    return 'name='+encodeURIComponent(d.key)+'&nm='+encodeURIComponent(d.name)+'&g='+encodeURIComponent(d.grad||3)
      + (d.avatar ? '&avatar='+encodeURIComponent(d.avatar) : '');
  }
  /* ================= 互动「直接触发行为」 =================
     第二十四轮：互动事件不再生成一张字卡消息。它的效果就是那件事本身：
     一起听 → 进一起听页；一起看 → 进一起看；塔罗 → 进塔罗页；
     语音/视频 → 直接来电。所以这里只做跳转 / 弹来电，不写聊天记录。 */
  function markPending(kind, d){
    try{
      localStorage.setItem('wcc_call_pending', JSON.stringify({
        kind: kind, key: (d && d.key) || '', name: (d && d.name) || '', at: Date.now()
      }));
    }catch(e){}
  }
  function goAct(d, kind, text, extra){
    extra = extra || {};
    /* 人在这个私聊里：就地落地，绝不替他跳页 */
    if(inThisChat() && window.__chat){
      try{
        if(kind === 'video' || kind === 'voice'){
          /* 来电层是覆盖在聊天页上的浮层，不是换页，可以就地弹 */
          if(window.__chat.incoming){ window.__chat.incoming(kind); return true; }
        }else if(kind === 'listen'){
          /* 第39轮修复：原来这里直接调 openMusic → location.href 跳走，
             正在聊的这页被顶掉，用户回来还要再点一次。
             改成和「对方发来的邀请」完全一样的可点击邀请卡，点了才进房间。 */
          var _sg = (extra && extra.song) || {};
          try{ localStorage.setItem('wcc_music_open', JSON.stringify(_sg)); }catch(e){}
          pushMsg(d, {type:'interact', side:'in', act:'listen',
            text: text || ('一起听《' + (_sg.title || '首歌') + '》吧。'), song:_sg});
          return true;
        }else if(kind === 'watch'){
          var _wt = (extra && extra.title) || '一起看';
          pushMsg(d, {type:'interact', side:'in', act:'watch',
            text: text || ('一起看《' + _wt + '》？'), watch:{title:_wt}});
          return true;
        }else if(kind === 'tarot'){
          pushMsg(d, {type:'text', side:'in', text: text || '抽张牌看看？'});
          return true;
        }else if(kind === 'room'){
          pushMsg(d, {type:'text', side:'in', text: text || '想跟你待在同一个房间。'});
          return true;
        }
      }catch(e){}
    }
    /* 第29轮修复：乱跳页的根因就在这里——梦角一主动触发，代码就替用户 location.href
       跳走（正在看的页面被顶掉，后台切回来也跳）。改成：只留指令 + 横幅/通知，
       用户自己点才进页面。 */
    if(kind === 'video' || kind === 'voice'){
      markPending(kind, d);
      banner(d, text || (kind === 'video' ? '想看看你，视频一下？' : '在忙吗？我给你打个语音。'), {kind:'call', call:kind});
      sysNotify(d, text || (kind === 'video' ? '给你打视频电话' : '给你打语音电话'));
      return true;
    }
    /* 一起听 / 一起看 / 塔罗 / 房间：登记意向 + 弹横幅，不自动跳页 */
    if(kind === 'listen'){
      var sg = (extra && extra.song) || {};
      try{ localStorage.setItem('wcc_music_open', JSON.stringify(sg)); }catch(e){}
      banner(d, text || ('一起听《' + (sg.title || '首歌') + '》？'), {kind:'listen', song:sg});
      return true;
    }
    if(kind === 'watch'){
      banner(d, text || '一起看个片子？', {kind:'watch', title:(extra && extra.title) || '一起看'});
      return true;
    }
    if(kind === 'tarot'){
      banner(d, text || '抽张牌看看？', {kind:'tarot'});
      return true;
    }
    if(kind === 'room'){
      banner(d, text || '想跟你待在同一个房间。', {kind:'room'});
      return true;
    }
    return false;
  }

  /* 只有用户点了横幅上的按钮，才真的跳页 */
  function openInvite(a){
    var d=dream();
    if(!d) return;
    a = a || {};
    if(a.kind==='call'){
      markPending(a.call || 'voice', d);
      nav('chat.html?' + chatQuery(d) + '&callin=' + (a.call || 'voice'));
      return;
    }
    if(a.kind==='listen'){
      try{ localStorage.setItem('wcc_music_open', JSON.stringify(a.song || {})); }catch(e){}
      nav('music.html?' + chatQuery(d));
      return;
    }
    if(a.kind==='tarot'){ nav('tarot.html?' + chatQuery(d)); return; }
    if(a.kind==='room'){ nav('room.html?' + chatQuery(d)); return; }
    nav('watch.html?' + chatQuery(d) + '&auto=1&title=' + encodeURIComponent(a.title || '一起看'));
  }

  /* ---------- 查岗弹窗 ---------- */
  var ck=null;
  /* 查岗 / 早睡 / 喝水：同一个弹层，按时间和状态换文案 */
  function localHour(){ return new Date().getHours(); }
  /* 第十九轮：梦角所在地的时区（设置页可改）。他那边几点，决定他说话的语气、
     早睡提醒、以及「现实世界感应」的夜间判断。 */
  function dreamTz(){
    try{ var _d=dream(); if(!_d) return ''; return window.WCCRegion ? WCCRegion.regionOfDream(_d.key).tz : ''; }catch(e){ return ''; }
  }
  function dreamHour(){
    try{
      var tz = dreamTz();
      if(tz && window.WCCRegion) return WCCRegion.hourIn(tz, Date.now());
    }catch(e){}
    return localHour();
  }
  function nudgeAge(kind){ return Date.now() - (Number(localStorage.getItem('wcc_nudge_' + kind) || 0) || 0); }
  function markNudge(kind){ try{ localStorage.setItem('wcc_nudge_' + kind, String(Date.now())); }catch(e){} }
  function waterAge(){ return Date.now() - (Number(localStorage.getItem('wcc_water_at') || 0) || 0); }
  function interactCfg(){
    var c={};
    try{ c=JSON.parse(localStorage.getItem('wcc_interact_v1') || '{}') || {}; }catch(e){}
    return {
      checkEvery: (c.checkEvery===undefined ? 25 : Number(c.checkEvery) || 0),
      waterEvery: (c.waterEvery===undefined ? 120 : Number(c.waterEvery) || 0)
    };
  }
  function toastMini(t){
    try{
      var el=document.getElementById('wcc-mini-toast');
      if(!el){ el=document.createElement('div'); el.id='wcc-mini-toast'; el.style.cssText='position:fixed;left:50%;bottom:92px;transform:translateX(-50%);background:rgba(30,32,36,.94);color:#e8e9eb;font-size:12px;padding:8px 13px;border-radius:8px;z-index:9999;transition:.2s;max-width:78vw;text-align:center;opacity:1'; document.body.appendChild(el); }
      el.textContent=t; el.style.opacity='1';
      clearTimeout(toastMini._t);
      toastMini._t=setTimeout(function(){ el.style.opacity='0'; },1600);
    }catch(e){}
  }
  /* 真实截屏：优先系统屏幕捕获；失败时生成一张带当前时间的屏幕快照卡 */
  function captureScreen(done){
    var settled=false;
    var finish=function(src){ if(settled) return; settled=true; done(src || ''); };
    setTimeout(function(){ finish(''); }, 10000);
    /* v53：App 内先走原生截图（WebView 里 getDisplayMedia 必然失败，以前就卡在这里报「没权限」）
       原生回的是整屏 JPEG，体积偏大，先缩到宽 720 再塞进聊天记录，免得撑爆 localStorage。 */
    try{
      if(window.WCCNative && typeof WCCNative.capture === 'function'){
        var nat=WCCNative.capture();
        if(nat && String(nat).indexOf('data:image')===0){
          var im=new Image();
          im.onload=function(){
            try{
              var s=Math.min(1, 720/Math.max(1, im.width));
              if(s>=1){ finish(nat); return; }
              var c2=document.createElement('canvas');
              c2.width=Math.round(im.width*s); c2.height=Math.round(im.height*s);
              c2.getContext('2d').drawImage(im,0,0,c2.width,c2.height);
              finish(c2.toDataURL('image/jpeg',0.78));
            }catch(e1){ finish(nat); }
          };
          im.onerror=function(){ finish(nat); };
          im.src=nat;
          return;
        }
      }
    }catch(e0){}
    try{
      if(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia){
        navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1 }, audio:false }).then(function(stream){
          var track=stream.getVideoTracks()[0];
          var v=document.createElement('video');
          v.srcObject=stream; v.muted=true; v.playsInline=true;
          v.onloadedmetadata=function(){
            v.play().then(function(){
              setTimeout(function(){
                try{
                  var w=v.videoWidth||720, h=v.videoHeight||1280;
                  var s=Math.min(1, 720/Math.max(w,h));
                  var c=document.createElement('canvas'); c.width=Math.round(w*s); c.height=Math.round(h*s);
                  c.getContext('2d').drawImage(v,0,0,c.width,c.height);
                  try{ track.stop(); }catch(e){}
                  finish(c.toDataURL('image/jpeg',0.82));
                }catch(e){ try{track.stop();}catch(_){}; finish(''); }
              }, 260);
            }).catch(function(){ try{track.stop();}catch(e){}; finish(''); });
          };
          v.onerror=function(){ try{track.stop();}catch(e){}; finish(''); };
        }).catch(function(){ finish(''); });
        return;
      }
    }catch(e){}
    finish('');
  }
  function fallbackShot(d){
    var c=document.createElement('canvas'); c.width=540; c.height=960;
    var g=c.getContext('2d');
    var grd=g.createLinearGradient(0,0,540,960); grd.addColorStop(0,'#ffffff'); grd.addColorStop(1,'#f2f3f5');
    g.fillStyle=grd; g.fillRect(0,0,540,960);
    g.fillStyle='#f7f7f7'; g.fillRect(0,0,540,96);
    g.fillStyle='#111'; g.font='600 19px -apple-system,sans-serif'; g.fillText('微信 · 当前屏幕',24,52);
    g.fillStyle='#8a8f96'; g.font='13px -apple-system,sans-serif';
    var t=new Date(); g.fillText('截图时间 '+String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0'),24,76);
    g.fillStyle='#fafafa'; g.fillRect(24,120,492,300);
    g.fillStyle='#3fc45a'; for(var i=0;i<6;i++){ g.beginPath(); g.arc(60,160+i*44,16,0,7); g.fill(); }
    g.fillStyle='rgba(0,0,0,.10)'; for(var j=0;j<6;j++){ g.fillRect(88,150+j*44, 220+((j*37)%120), 18); }
    g.fillStyle='#8a8f96'; g.font='14px -apple-system,sans-serif';
    g.fillText('「'+d.name+'」收到了一张屏幕截图',24,470);
    return c.toDataURL('image/jpeg',0.8);
  }
  function checkOverlay(d, mode){
    if(window.WCCFeatures && !WCCFeatures.on('check')) return;
    mode = mode || 'check';
    /* v90（BUG-11：凌晨照样跳「在等你回话」的查岗弹窗）：
       查岗 / 喝水这类主动打扰只在 08:00–23:00 之间弹；
       sleep（催睡）本身就是夜间提醒，不受这个时间窗限制。 */
    try{
      var _h = dreamHour();
      if(mode !== 'sleep' && (_h >= 23 || _h < 8)) return;
    }catch(e){}

    var cfg = {
      check: {
        title: '「' + d.name + '」在等你回话',
        desc: '在做什么？为什么不回消息？<br>报备内容可以自己写，也可以直接截当前屏幕给他看。',
        opts: [['voice','语音报备'],['call','电话报备'],['shot','截图报备']],
        no: '我这就回他',
        ask: true
      },
      sleep: {
        title: '「' + d.name + '」看了一眼时间',
        desc: '他那边已经 ' + String(dreamHour()).padStart(2,'0') + ' 点多了，手机还亮着。<br>今晚准备什么时候睡？',
        opts: [['sleep_now','马上睡'],['sleep_5','再玩五分钟'],['sleep_no','睡不着']],
        no: '先关屏幕'
      },
      water: {
        title: '「' + d.name + '」把水杯推过来',
        desc: '你好像很久没喝水了。<br>先去接一杯，回来再继续。',
        opts: [['water_yes','现在去喝'],['water_done','刚喝过了'],['water_no','不想喝']],
        no: '等会儿再喝'
      }
    }[mode] || null;
    if(!cfg) return;
    /* 第二十二轮：已经弹着就别再叠一层（以前每 30 秒 tick 一次就新建一个，看着像「一直提醒」） */
    if(ck && ck.parentNode) return;
    /* 弹出来的这一刻就算一次，间隔从这时起算；以前只有用户回答了才计时，
       不回答/直接关掉就永远算「还没提醒过」，于是每轮都弹。 */
    markNudge(mode);
    ck=document.createElement('div');
    ck.className='wcc-check on';
    ck.innerHTML =
      '<div class="bx">'+
        '<h4>'+'「'+esc(d.name)+'」'+(mode === 'sleep' ? '在催你睡觉' : (mode === 'water' ? '在提醒你喝水' : '在等你回话'))+'</h4>'+
        '<p>'+cfg.desc+'</p>'+
        (cfg.ask ? '<textarea class="rp-ta" rows="2" placeholder="报备内容（自己写，留空就按下面的方式自动生成）" style="width:100%;box-sizing:border-box;margin:0 0 10px;padding:10px 12px;border-radius:10px;border:.5px solid rgba(0,0,0,.12);background:rgba(0,0,0,.04);font-size:13px;line-height:1.6;color:inherit;resize:none;outline:none"></textarea>' : '')+
        '<div class="r">'+cfg.opts.map(function(o){ return '<button data-r="'+o[0]+'">'+o[1]+'</button>'; }).join('')+'</div>'+
        '<button class="no" data-x="1">'+cfg.no+'</button>'+
        (cfg.ask ? '<button class="no" data-reject="1" style="margin-top:8px;color:#e0705f">拒绝报备</button>' : '')+
      '</div>';
    ck.addEventListener('click', function(e){
      if(e.target===ck){ ck.remove(); ck=null; markNudge(mode); return; }
      var ta = ck.querySelector('.rp-ta');
      var typed = ta ? String(ta.value || '').trim().slice(0, 200) : '';
      /* 拒绝报备：发一句话过去；他有一定概率直接打过来（语音/视频随机） */
      if(e.target.closest('[data-reject]')){
        ck.remove(); ck=null;
        pushMsg(d, {type:'text', side:'out', text: typed || '【报备】这会儿不太方便报备，晚点再说。'});
        try{ localStorage.setItem(UAT, String(Date.now())); }catch(err){}
        markNudge('check');
        touchUser();
        var willCall = Math.random() < 0.62;
        if(willCall){
          var isVideo = Math.random() < 0.45;
          /* 第35轮：原来这里 1.5 秒后强制 location.href 跳到通话页，正在看的页面被顶掉，
             用户看到的就是「接听/通话页面莫名其妙跳走」。改成登记来电意向 + 横幅，
             用户点「去接」才进入通话页（进聊天页即自动进全屏来电）。 */
          markPending(isVideo ? 'video' : 'voice', d);
          banner(d, isVideo ? '不接受拒绝，我给你打视频。' : '不接受拒绝，我给你打过来。',
                 {kind:'call', call: isVideo ? 'video' : 'voice'});
          sysNotify(d, isVideo ? '给你打视频电话' : '给你打语音电话');
          return;
        }
        toastMini('「'+d.name+'」没说什么，但你感觉他在生气');
        goChat();
        return;
      }
      var b=e.target.closest('[data-r]');
      if(b){
        var kind=b.getAttribute('data-r');
        if(kind==='shot'){
          ck.remove(); ck=null;
          pushMsg(d, {type:'text', side:'out', text:'【截图报备】等一下，我把屏幕截给你看。'});
          try{ localStorage.setItem(UAT, String(Date.now())); }catch(err){}
          markNudge('check');
          toastMini('正在截取当前屏幕…');
          captureScreen(function(src){
            /* 只发真实截图：拿不到就说明原因，不拿合成图糊弄 */
            if(!src){
              pushMsg(d, {type:'text', side:'out', text:'【截图报备】截图没成功——这次没抓到画面，等会儿我再试一次。'});
              try{ localStorage.setItem(UAT, String(Date.now())); }catch(err){}
              toastMini('这次没抓到画面，稍后再试');
              goChat();
              return;
            }
            pushMsg(d, {type:'image', side:'out', src:src});
            pushMsg(d, {type:'text', side:'out', text: typed || '【截图报备】这是我现在的屏幕，没骗你。'});
            try{ localStorage.setItem(UAT, String(Date.now())); }catch(err){}
            goChat();
          });
          return;
        }
        if(kind==='call'){
          ck.remove(); ck=null;
          pushMsg(d, {type:'text', side:'out', text: typed || '【电话报备】好，你打过来吧，我接。'});
          try{ localStorage.setItem(UAT, String(Date.now())); }catch(err){}
          markNudge('check');
          /* 第35轮：同上，不自动跳页。 */
          markPending('voice', d);
          banner(d, '好，我打过来了。', {kind:'call', call:'voice'});
          sysNotify(d, '给你打语音电话');
          return;
        }
        var text = kind==='voice' ? '【语音报备】我现在不方便打字，一会儿给你发语音。'
                 : kind==='sleep_now' ? '【早睡报备】知道了，我现在就关手机睡觉。'
                 : kind==='sleep_5' ? '【早睡报备】再给我五分钟，五分钟一定放下。'
                 : kind==='sleep_no' ? '【早睡报备】睡不着，你再陪我一会儿。'
                 : kind==='water_yes' ? '【喝水报备】现在去接一杯，喝完告诉你。'
                 : kind==='water_done' ? '【喝水报备】刚喝过了，别担心。'
                 : '【喝水报备】不太想喝，等会儿再喝。';
        if(typed) text = typed;
        pushMsg(d, {type:'text', side:'out', text:text});
        if(kind==='water_yes' || kind==='water_done'){ try{ localStorage.setItem('wcc_water_at', String(Date.now())); }catch(err){} }
        /* 第二十二轮：「不想喝 / 等会儿再喝」也算一次，重新开始算间隔，
           以前这个分支不更新喝水时间，点完隔一轮又弹。 */
        if(kind==='water_no'){ try{ localStorage.setItem('wcc_water_at', String(Date.now())); }catch(err){} }
        try{ localStorage.setItem(UAT, String(Date.now())); }catch(err){}
        markNudge(mode === 'sleep' ? 'sleep' : (mode === 'water' ? 'water' : 'check'));
        ck.remove(); ck=null;
        goChat();
        return;
      }
      if(e.target.closest('[data-x]')){ ck.remove(); ck=null; markNudge(mode); touchUser(); }
    });
    document.body.appendChild(ck);
    sysNotify(d, mode === 'sleep' ? '该睡了，手机放下。' : (mode === 'water' ? '先喝口水。' : '在做什么？为什么不回消息？'));
  }
  /* 时间型提醒：23 点后早睡；白天按用户设置的喝水间隔提醒；各自限频 */
  function nudgeTick(){
    var d = dream();
    if(!d) return;                     /* 第二十四轮：没有梦角就不提醒 */
    /* 第二十一轮：他在睡觉时间段内不主动说话（含早睡/喝水提醒） */
    try{
      if(window.WCCTimeSense && !WCCTimeSense.canReply(d.key || d.name)) return;
    }catch(e){}
    var h = dreamHour();          /* 他那边几点 */
    var hm = localHour();         /* 我这边几点（喝水按我的白天算） */
    var cfg = interactCfg();
    try{
      if((h >= 23 || h < 2) && nudgeAge('sleep') > 45*60*1000){
        checkOverlay(d, 'sleep'); return;
      }
      if(cfg.waterEvery > 0 && hm >= 9 && hm <= 22 && waterAge() > cfg.waterEvery*60*1000 && nudgeAge('water') > Math.min(100*60*1000, cfg.waterEvery*2*60*1000)){
        checkOverlay(d, 'water'); return;
      }
    }catch(e){}
  }  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function sysNotify(d, text){
    if(!dreamLive(d)) return;
    /* 第40轮定向修复：
       a) 原来这里用 overlay(悬浮层) 当开关，默认是关的，所以「新消息通知」开着也永远不弹；
          改成认真正的「新消息通知」开关 wcc_settings_v1.notify（默认开）。
       b) App 内不再依赖浏览器 Notification（WebView 里恒为空），改走原生桥投递系统通知，
          锁屏 / 桌面 / 别的 App 上都能收到；浏览器打开时行为与原来一致。 */
    if(!alive('notify', true)) return;
    try{
      var N = window.WCCNative;
      if(N && N.native && N.notify && N.notify.post){
        /* 第53轮：先把梦角头像交给原生，通知的大图标就是他的脸 */
        try{ if(N.notify.avatar && d.avatar) N.notify.avatar(String(d.key||'dream'), String(d.avatar)); }catch(e0){}
        var r = N.notify.post('「'+d.name+'」', text, {
          tag:'wcc-'+(d.key||'m'), url:'chat.html', silent: !alive('sound', true)
        });
        if(r === 'native') return;
        /* 【v90 修 G4】r 为 'native-toast' 表示原生 Notifier.post 返回了 false：
           系统通知被关掉 / POST_NOTIFICATIONS 没授予。以前这里直接往下掉到
           「浏览器 Notification」分支——WebView 里恒无权限 → 整条提醒彻底消失，
           用户的感觉就是「我的系统通知没了」。
           现在改成：原生失败了也一定给出 App 内可感知的横幅，并且不再重复打扰。 */
        try{
          if(r === 'native-toast' && window.WCCInteract && WCCInteract.banner){
            WCCInteract.banner(text, { kind:'msg', from:(d.key||''), name:d.name });
          }
        }catch(e2){}
        return;
      }
    }catch(e){}
    try{
      if(!('Notification' in window) || Notification.permission!=='granted') return;
      var n=new Notification('「'+d.name+'」', { body:text, tag:'wcc-'+d.key, silent: !alive('sound', true) });
      n.onclick=function(){ try{ window.focus(); }catch(e){} goChat(); };
    }catch(e){}
  }

  /* ---------- 主动写信 ----------
     第40轮新增：用户诉求「梦角会主动写信……梦角也不主动写信」。
     写信不是聊天消息，落到 wechat_letters（与 me.html / system.html 信箱同一数据源），
     并在聊天里留一条可点的轻提示，点进去就是信箱。
     只做「追加一封新信」，不覆盖已有信件，也不改动任何页面结构。 */
  var LETTER_TITLES = [
    '见字如面', '昨夜梦见你', '路过你的城市', '雨天记事',
    '写在你睡着以后', '一些没什么用的近况', '旧物', '下次见面'
  ];
  function letterAction(d){
    try{
      var k = 'wechat_letters';
      var list = JSON.parse(localStorage.getItem(k) || '[]');
      if(!Array.isArray(list)) list = [];
      /* 同一角色一天最多一封，避免刷屏 */
      var today = new Date().toDateString();
      var mine = list.filter(function(x){ return x && x.fromName === d.name; });
      if(mine.some(function(x){ return x && x.ts && new Date(x.ts).toDateString() === today; })) return false;

      /* 正文从「字卡库 + 通用句」里拼，避免和模板信完全一样 */
      var body = '';
      try{
        var C = window.CardCore;
        if(C && C.cards){
          var pool = (C.cards() || []).filter(function(c){
            return c && c.cat === 'general' && c.type === 'text' && c.text && String(c.text).length > 8;
          });
          if(pool.length) body = String(pool[Math.floor(Math.random() * pool.length)].text);
        }
      }catch(e){}
      if(!body) body = '不知道怎么开头，就先写了你的名字。';

      var title = LETTER_TITLES[Math.floor(Math.random() * LETTER_TITLES.length)];
      var item = {
        id: 'LA' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
        key: d.key || d.name,
        fromName: d.name,
        avatar: d.avatar || '',
        grad: d.grad || 3,
        title: title,
        body: body + '\n\n——' + d.name,
        ts: Date.now(),
        unread: true
      };
      list.push(item);
      try{ localStorage.setItem(k, JSON.stringify(list)); }catch(e){}
      try{ window.dispatchEvent(new CustomEvent('wcc:letters')); }catch(e){}

      var tip = '给你写了封信：' + title;
      pushMsg(d, {type:'text', side:'in', text: tip, letterId: item.id});
      banner(d, tip);
      sysNotify(d, tip);
      return true;
    }catch(e){ return false; }
  }

  /* ---------- 概率窗口 ---------- */
  /* 梦角从他的互动字卡库里挑一张，做成「拍一拍」式的系统提示，而不是当消息发出去
     v56：拍一拍回复不再只有 3 句写死的话：
       ① 先从他自己的「拍一拍回应」字卡里抽（这些字卡你能改、能翻译）；
       ② 没有再退到你自定义的拍一拍列表；
       ③ 最后才是兜底句池（10 句，且排重，不连着重复同一句）。 */
  var PAT_LAST = '';
  var PAT_FALLBACK = [
    '我摸了摸他的发梢',
    '我拍了拍他的肩膀',
    '我戳了戳他的脸颊',
    '我扯了扯他的袖口',
    '我把下巴搁在他肩上',
    '我用指尖碰了碰他的手背',
    '我从背后抱住他，晃了晃',
    '我揉乱了他的头发',
    '我把他的围巾往上拉了拉',
    '我踮脚弹了下他的额头'
  ];
  function patAction(d){
    if(window.WCCFeatures && !WCCFeatures.on('pat')) return false;
    var s = '';
    /* ① 他的「拍一拍回应」字卡（可编辑 + 可翻译） */
    try{
      var C = window.CardCore;
      if(C && C.interactPool && C.pickOne){
        var pool = C.interactPool('pat', { charId: d.roleId || d.cid || d.key || d.name, charName: d.name });
        if(pool && pool.length){
          var card = C.pickOne({ subs:['touch','reply_pat','pat'], cats:['interact'], avoidRecentMs: 20*60*1000,
                                 ctx:{ meName:'我', charName:d.name, charId:d.roleId || d.cid || d.key || d.name } });
          if(card){
            var r = C.render(card, { meName:'我', charName:d.name, charId:d.roleId || d.cid || d.key || d.name });
            if(r && r.text) s = String(r.text).trim();
            if(s && C.rememberTr) { /* 记账已由 pickOne 内部完成 */ }
          }
        }
      }
    }catch(e){}
    /* ② 你自定义的拍一拍动作列表 */
    var list=[];
    if(!s){
      try{ if(window.WCCPat && WCCPat.get){ var got=WCCPat.get('dream', d.key || d.name); if(got && got.list) list=got.list; } }catch(e){}
      if(list.length){
        var avail = list.filter(function(t){ return String(t).trim() !== PAT_LAST; });
        if(!avail.length) avail = list;
        s = String(avail[Math.floor(Math.random()*avail.length)] || '').trim();
      }
    }
    /* v68：原来这里还有一层 10 句写死的拍一拍兜底（「我摸了摸他的发梢」等），
       同属库外造词，一并删掉。抽不到卡就只做动作、不留话。 */
    if(!s) return false;
    PAT_LAST = s;
    var out=s.replace(/^我/, '「'+d.name+'」').replace(/他|她|TA|ta/g,'你');
    if(out.indexOf('「'+d.name+'」')!==0 && !/^「/.test(out)) out='「'+d.name+'」'+out;
    pushMsg(d, {type:'interact', side:'in', act:'pat', card:true, text:out});
    banner(d, out);
    sysNotify(d, out);
    return true;
  }
  /* 在线歌单推荐：只带歌名/歌手，点进去由 music.html 在线检索并播放完整版。
     第30轮：原来 12 首里有一半（成都/光年之外/遇见/七月上/年少有为/慢慢喜欢你）
     在现有公开源里原版无版权、只能搜到伴奏或整首取不到流，用户点进去就是「没声音」。
     这里换成同样气质、在现有源里确认可播的曲目，并把网易云 ID 一起带上，
     点进去直接取流，不再靠模糊搜索碰运气。 */
  /* 用户点名的版本，逐首核对过元数据，不做同曲异版替换：
       · 丁可《If》                    网易云 79938      （专辑 Island）
       · Kenya Grace《Only In My Mind》 网易云 2087550484 （同名专辑，用户配图指定版本）
       · 萨吉《Cold》                   网易云无版权 → 走 B 站原唱完整版 BV1LQ4y1x7bh
       · Michael Jackson《Whatever Happens》 网易云 21178386（Invincible）
       · 二宮愛《You Are All I Need》   网易云 27562048  （FLY COAST & 二宮愛）
     第72轮：每首补上 cover（封面直链）/ album（专辑名）。
     原先只带 id，进播放页还要再发一次网络请求补封面，慢且偶发空白；
     现在带上后一点进去封面就位（B 站那首用 wsrv 图片代理，实测 500×500 可加载）。 */
  var COLD_COVER = 'https://wsrv.nl/?url=i1.hdslb.com/bfs/archive/37f5f13a1d23754fbaf3faf477767110727f0535.jpg&w=500&output=jpg';
  var ONLINE_SONGS = [
    { title:'If', artist:'丁可', lid:'79938', album:'Island',
      cover:'https://api.qijieya.cn/meting/?server=netease&type=pic&id=109951172952715730' },
    { title:'Only In My Mind', artist:'Kenya Grace', lid:'2087550484', album:'Only In My Mind',
      cover:'https://api.qijieya.cn/meting/?server=netease&type=pic&id=109951168959921992' },
    { title:'Cold', artist:'萨吉', lid:'', bvid:'BV1LQ4y1x7bh', album:'一闪一闪亮星星 影视原声带 Part 1：Time Tunnel',
      cover:COLD_COVER },
    { title:'Whatever Happens', artist:'Michael Jackson', lid:'21178386', album:'Invincible',
      cover:'https://api.qijieya.cn/meting/?server=netease&type=pic&id=109951165992940172' },
    { title:'You Are All I Need', artist:'二宮愛', lid:'27562048', album:'FLY COAST & 二宮愛',
      cover:'https://api.qijieya.cn/meting/?server=netease&type=pic&id=109951168475794909' }
  ];
  var WATCH_LIST = ['爱在黎明破晓前','海街日记','言叶之庭','星际穿越','花束般的恋爱','千与千寻'];
  function pickOne(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
  function songFor(d){
    var s = pickOne(ONLINE_SONGS);
    /* 带上 lid：music.html 拿到就能直接取流，不用再模糊搜索碰运气。
       第44轮：B 站专属曲目（萨吉 Cold）没有网易云 id，改用 bvid + gdSource:'bilibili'，
       播放页据此走 B 站取流通道，不再拿歌名去网易云瞎猜版本。 */
    var src = s.bvid ? 'bilibili' : 'netease';
    return { id:'online_'+Date.now().toString(36), title:s.title, artist:s.artist,
             album:s.album || '', cover:s.cover || '',
             source:'online', seedGrad:Math.floor(Math.random()*6),
             gdId: s.lid || s.bvid || '', gdSource: src, bvid: s.bvid || '',
             lyricId: s.lid || '' };
  }
  /* 从字卡库里取一张（chat.html 的 CardCore）；取不到就退回一句普通文本
     v56：改成走 CardCore.pickOne —— 按权重抽、先踢掉最近发过的、抽完记账。
     以前是 Math.random() 纯随机 + 不排重，这就是「翻来覆去那几张」的根因。 */
  function libCard(d, mood, opt){
    opt = opt || {};
    try{
      var C=window.CardCore;
      if(!C) return null;
      var ctx = { meName:'我', charName:d.name, charId:d.roleId || d.cid || d.key || d.name,
                  msg: opt.msg || '', hour: new Date().getHours(), lang: (window.dream && dream.lang) || 'zh' };
      var one = null;
      if(C.pickOne){
        one = C.pickOne({
          cats: opt.cats || ['general','emotion','role','world','interact'],
          subs: opt.subs || null,
          mood: mood || null,
          avoidRecentMs: (opt.avoidRecentMs == null) ? 15*60*1000 : opt.avoidRecentMs,
          ctx: ctx
        });
      }
      if(!one){
        var list=(C.cards && C.cards()) || [];
        var safe=list.filter(function(c){ return c && (c.type==='text'||c.type==='voice'||c.type==='sticker'); });
        if(mood){ var m=safe.filter(function(c){ return c.mood===mood; }); if(m.length) safe=m; }
        if(!safe.length) return null;
        one=safe[Math.floor(Math.random()*safe.length)];
      }
      if(C.render) { var r=C.render(one, ctx); if(r){ r.__card = one; return r; } }
      return one.type==='text' ? {type:'text', text:one.text||'', __card:one} : null;
    }catch(e){ return null; }
  }
  /* 梦角主动发一张字卡：走消息列表，不是字卡库面板
     v56：主动类字卡（interact/pro_action）要真的触发互动动作，而不是只发一句话 */
  function cardAction(d){
    var r=null;
    try{ r = libCard(d, null, { cats:['general','emotion','role','world'], avoidRecentMs: 20*60*1000 }); }catch(e){}
    if(!r || !r.text){ return false; }
    pushMsg(d, {type: r.type==='voice'?'voice':'text', side:'in', text:r.text,
                trans: r.type==='voice'? r.text : '', dur: r.dur,
                cardId:r.cardId, cat:r.cat, sub:r.sub});
    banner(d, r.type==='voice' ? ('[语音] '+r.text) : r.text);
    sysNotify(d, r.text);
    return true;
  }
  var STICKERS=['🐱','🌙','🍊','🌿','☕','🫧','🌧️','🐾','🧣','🌻'];
  function stickerAction(d){
    var e=STICKERS[Math.floor(Math.random()*STICKERS.length)];
    pushMsg(d, {type:'sticker', side:'in', sticker:{emoji:e, label:''}});
    banner(d, '[表情]');
    return true;
  }
  function vmsgAction(d){
    /* v56：优先从字卡库抽「语音」类型的卡（可编辑、可翻译），抽不到才用兜底句池 */
    var t = '';
    try{
      var C = window.CardCore;
      if(C && C.pickOne){
        var card = C.pickOne({ cats:['general','emotion','role','interact'], types:['voice'],
                               avoidRecentMs: 20*60*1000,
                               ctx:{ meName:'我', charName:d.name, charId:d.roleId || d.cid || d.key || d.name } });
        if(card){
          var r = C.render(card, { meName:'我', charName:d.name, charId:d.roleId || d.cid || d.key || d.name });
          if(r && r.text) t = String(r.text).trim();
        }
      }
    }catch(e){}
    /* v68（用户：字卡删完了还有语音卡冒出来）：这里原来有一套写死的 5 句兜底，
       '早点回来。' '嗯，我在。' 就是从这里出来的 —— 库外的话，删掉。
       抽不到语音字卡就不发这条语音，改成没有任何输出。 */
    if(!t) return false;
    VMSG_LAST = t;
    pushMsg(d, {type:'voice', side:'in', text:t, trans:t, dur:Math.max(1, Math.round(t.length/5))});
    banner(d, '[语音] '+t);
    sysNotify(d, t);
    return true;
  }
  var VMSG_LAST = '';

  /* 取我上一条说过的话（捡取原话 / 复述用） */
  function lastUserText(d){
    try{
      var arr = JSON.parse(localStorage.getItem(msgsKey(d.key)) || '[]');
      if(!Array.isArray(arr)) return '';
      for(var i=arr.length-1;i>=0;i--){
        var m = arr[i];
        if(m && m.side === 'out' && m.type === 'text' && m.text){
          var t = String(m.text).trim();
          if(t.length >= 2 && t.indexOf('【') < 0) return t;
        }
      }
    }catch(e){}
    return '';
  }
  /* 点赞/评论我发的朋友圈 */
  function likeMoment(d){
    try{
      var arr = JSON.parse(localStorage.getItem('wechat_moments') || '[]');
      if(!Array.isArray(arr) || !arr.length) return false;
      for(var i=0;i<arr.length;i++){
        var it = arr[i];
        if(!it) continue;
        if(d.name && it.name === d.name) continue;      /* 跳过他自己发的 */
        it.likes = (Number(it.likes) || 0) + 1;
        it.comments = it.comments || [];
        it.comments.push({ name: d.name || '梦角', text: '这条我看了两遍。', ts: Date.now() });
        localStorage.setItem('wechat_moments', JSON.stringify(arr));
        try{ window.dispatchEvent(new CustomEvent('wcc:moments')); }catch(e){}
        banner(d, '给你的朋友圈点了赞');
        sysNotify(d, '给你的朋友圈点了赞，还留了句话。');
        return true;
      }
    }catch(e){}
    return false;
  }
  /* 关系变化：重新加好友 / 对方删了你 / 解除 */
  function relAction(d, kind){
    try{
      var k = 'wechat_rel_' + d.key;
      var rel = JSON.parse(localStorage.getItem(k) || '{}') || {};
      if(kind === 'readd'){
        if(!rel.deletedByPeer) return false;
        rel.deletedByPeer = false; rel.anger = 0;
        localStorage.setItem(k, JSON.stringify(rel));
        pushMsg(d, {type:'sys', text: d.name + ' 已通过你的朋友验证，你们可以聊天了。'});
        banner(d, '通过了你的好友申请');
        sysNotify(d, '通过了你的好友申请。');
        return true;
      }
      /* v78：以前 kind='block' 实际做的是「删除好友」，和设置里的名字「拉黑」对不上，
         所以永远只能看到「被删」，从来没见过「被拉黑」。现在拆成两件事：
           del   = 对方把你删了（要重新发朋友验证）
           block = 对方把你拉黑（消息一律拒收，可申请解除） */
      if(kind === 'del'){
        if(rel.deletedByPeer) return false;
        rel.deletedByPeer = true;
        localStorage.setItem(k, JSON.stringify(rel));
        pushMsg(d, {type:'sys', text: '对方开启了朋友验证，你还不是他（她）朋友。'});
        banner(d, '把你删掉了');
        sysNotify(d, '对方开启了朋友验证。');
        return true;
      }
      if(kind === 'block'){
        if(rel.blockedByPeer) return false;
        rel.blockedByPeer = true;
        localStorage.setItem(k, JSON.stringify(rel));
        pushMsg(d, {type:'sys', text: '你已被 ' + d.name + ' 拉黑，消息会被拒收。'});
        banner(d, '把你拉黑了');
        sysNotify(d, '你已被拉黑。');
        return true;
      }
      if(kind === 'unblock'){
        if(rel.blockedByPeer){
          rel.blockedByPeer = false;
          localStorage.setItem(k, JSON.stringify(rel));
          pushMsg(d, {type:'sys', text: d.name + ' 把你移出黑名单了。'});
          banner(d, '把你移出黑名单了');
          return true;
        }
        if(!rel.deletedByPeer) return false;
        rel.deletedByPeer = false;
        localStorage.setItem(k, JSON.stringify(rel));
        pushMsg(d, {type:'sys', text: d.name + ' 把你好友加回来了。'});
        banner(d, '把你好友加回来了');
        return true;
      }
    }catch(e){}
    return false;
  }

  /* ============================================================
     v62：他主动说的话，一律从「主动互动字卡」（cat=proact）里取
     ------------------------------------------------------------
     用户原话：「我字卡都删完了还有这样的回复」「翻来覆去就那几句」。
     真实原因就是本文件 EVENTS 里写死的 txt 和 burstExtra 里写死的 5 句。
     现在：事件 key → 主动互动事件（pro.talk / pro.care / pro.call…）→ 取一张卡；
     取不到就返回空，这一条不发（互动/来电本身照常发生）。
     ============================================================ */
  var PRO_EVT = {
    idle:'pro.talk', care:'pro.care', feel:'pro.feel', shop:'pro.shop', ticket:'pro.ticket',
    ride:'pro.food', room:'pro.room', tarot:'pro.feel', listen:'pro.listen', watch:'pro.watch',
    call:'pro.call', video:'pro.video', letter:'pro.letter', moments:'pro.moments',
    redpack:'pro.money', gift:'pro.gift', food:'pro.food', callcard:'pro.call',
    pat:'pro.pat', pickup:'pro.talk', repeat:'pro.talk'
  };
  /* 这些事件必须有一句话才能算发生过；没有卡就当这次没发生，不硬造一句 */
  var TXT_REQUIRED = { idle:1, care:1, feel:1, shop:1, ticket:1, ride:1, room:1, tarot:1,
                       listen:1, watch:1, letter:1, moments:1, callcard:1, pickup:1, repeat:1 };
  function proLine(key, d){
    try{
      if(!window.CardCore || !CardCore.iePick) return '';
      var evt = PRO_EVT[key];
      if(!evt) return '';
      var c = CardCore.iePick(evt, { meName:'我', charName:(d && d.name) || '', msg:'' });
      if(!c || !c.text) return '';
      var txt = String(c.text);
      var lang=''; try{ lang = (window.dream && window.dream.lang) || ''; }catch(e){}
      if(lang && lang !== 'zh'){
        /* v89（与 chat.html 的 judgeTrOK 同一把尺子）：
           原来写的是 `c.tr[lang] || c.tr['en']` —— 目标语种没译文就直接拿英文顶上，
           于是「选俄语」的梦角主动消息变成一句 Good morning.；
           而且旧译文缓存里可能存着被旧版闸门放过的中文残句，也要一并拦住。 */
        var _hasKana = function(s){ return /[\u3040-\u309F\u30A0-\u30FF]/.test(s); };
        var _hasHangul = function(s){ return /[\uAC00-\uD7AF]/.test(s); };
        /* 只收「简体中文独有」的字；着/要/暖/累/点 等在日语里也常用，不能算中文标志 */
        var _zhOnly = /[们吗么这谁呢吧啊过还给让从对说觉馋凉饭伞门钱样时应车见听话爱动电头买卖边题请谢认识讲语课读书很]/;
        var _ok = function(s, L){
          if(!s) return false;
          if(L === 'ja') return _hasKana(s) ? !_zhOnly.test(s) : false;
          if(L === 'ko') return _hasHangul(s);
          return !/[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF]/.test(s);
        };
        var _cand = (c.tr && _ok(c.tr[lang], lang)) ? c.tr[lang] : '';
        if(!_cand && CardCore.translateEx){
          var tx = CardCore.translateEx(txt, lang, c.mood || 'neutral');
          if(tx && tx.text && tx.source !== 'loose' && _ok(tx.text, lang)) _cand = tx.text;
        }
        if(!_cand && CardCore.translateEx){
          /* 整句库/词典都没命中 → 允许 loose（7 语齐全的口语意译），但仍要过语言尺 */
          var tx2 = CardCore.translateEx(txt, lang, c.mood || 'neutral');
          if(tx2 && tx2.text && _ok(tx2.text, lang)) _cand = tx2.text;
        }
        /* 真的翻不出来：宁可发中文原文，也绝不冒充成英文 */
        if(_cand) txt = _cand;
      }
      return txt;
    }catch(e){ return ''; }
  }

  function fire(d, ev){
    /* 第26轮：功能开关在事件真正落地前再复核一次。
       此前只有 tick() 做了门控，设置页的「测试」按钮（WCCInteract.test）和手动
       fire(k) 都能绕开关掉的项，用户看到的就是「关掉了还会来」。
       放在最前面，check/pat 等副作用事件同样受控；返回 false 时调用方不占每日上限。 */
    if(ev && ev.k && !featAllOn(ev.k)) return false;
    /* v84：梦里人已经被删掉了，任何主动事件都不落地 */
    if(!dreamLive(d)) return false;
    /* v62：把「写死的那句话」换成字卡库里的一句话；库里没有 → 空 */
    if(ev && ev.k){
      var _t = proLine(ev.k, d);
      ev = { k: ev.k, act: ev.act, txt: _t };
      if(!_t && TXT_REQUIRED[ev.k]) return false;
    }
    if(ev.k==='check'){ checkOverlay(d); return; }
    if(ev.k==='pat'){ return patAction(d); }
    if(ev.k==='pickup' || ev.k==='repeat'){
      /* v62：不再用「你之前说过『…』我一直记着」这种拼接模板造句子，
         直接用字卡库里那句话（绑在 pro.talk 上的卡）。 */
      var t = ev.txt;
      if(!t) return false;
      pushMsg(d, {type:'text', side:'in', text:t});
      banner(d, t); sysNotify(d, t);
      return true;
    }
    if(ev.k==='letter'){ return letterAction(d); }
    if(ev.k==='like'){ return likeMoment(d); }
    if(ev.k==='sense'){
      if(window.WCCSense && WCCSense.run){ try{ WCCSense.run(); return true; }catch(e){} }
      return false;
    }
    if(ev.k==='callcard'){
      /* v62：这句话也来自「主动互动字卡 → 主动打语音电话」那一组，不再写死三句 */
      var cl = ev.txt || proLine('callcard', d);
      if(!cl) return false;
      pushMsg(d, {type:'text', side:'in', text:cl});
      banner(d, cl); sysNotify(d, cl);
      return true;
    }
    if(ev.k==='readd' || ev.k==='del' || ev.k==='block' || ev.k==='unblock'){ return relAction(d, ev.k); }
    if(ev.k==='card'){ return cardAction(d); }
    if(ev.k==='sticker'){ return stickerAction(d); }
    if(ev.k==='vmsg'){ return vmsgAction(d); }
    if(ev.k==='care'){
      pushMsg(d, {type:'care', side:'in', care:'on', text:ev.txt});
      banner(d, ev.txt); sysNotify(d, ev.txt); return true;
    }
    if(ev.k==='feel'){
      /* v62：不再拼「刚听完《歌名》。+写死的那句」，直接用字卡库里那张卡 */
      var t = ev.txt;
      if(!t) return false;
      pushMsg(d, {type:'text', side:'in', text:t});
      banner(d, t); sysNotify(d, t); return true;
    }
    if(ev.k==='room'){
      /* 第二十四轮：互动不再当字卡发出去，直接进功能页 */
      return goAct(d, 'room', ev.txt);
    }
    if(ev.k==='game'){
      /* 第二十四轮：小游戏整体下线，这个旋钮不再产生任何事件 */
      return false;
    }
    if(ev.k==='tarot'){
      return goAct(d, 'tarot', ev.txt);
    }
    if(ev.k==='shop' || ev.k==='ticket' || ev.k==='ride'){
      pushMsg(d, {type:'text', side:'in', text:ev.txt});
      banner(d, ev.txt); sysNotify(d, ev.txt); return true;
    }
    if(ev.act==='call'){
      /* 第二十四轮：来电不再先发一张「接听/忽略」卡。
         在前台就是直接打过来（聊天页弹来电层）；在后台只留系统通知，回去会直接进来电。 */
      var kind = (ev.k==='video') ? 'video' : 'voice';
      if(document.visibilityState === 'hidden' || document.hidden){
        sysNotify(d, kind === 'video' ? '给你打视频电话' : '给你打语音电话');
        markPending(kind, d);
        return true;
      }
      return goAct(d, kind, ev.txt);
    }
    if(ev.k==='listen'){
      var song = songFor(d);
      try{ localStorage.setItem('wcc_music_open', JSON.stringify(song)); }catch(e){}
      return goAct(d, 'listen', ev.txt || ('一起听《' + song.title + '》吧，我开好房间了。'), {song:song});
    }
    if(ev.k==='watch'){
      var title = pickOne(WATCH_LIST);
      return goAct(d, 'watch', ev.txt || ('一起看《' + title + '》？我这边房间已经开好了。'), {title:title});
    }
    if(ev.k==='redpack'){
      /* 梦角侧红包：必须是真卡片，字段和我发红包时完全一致
         v62：留言从字卡库「收到红包 → 他发红包时附的留言」取，没写就不留言 */
      var rp = [52, 66, 88.88, 131.4, 200][Math.floor(Math.random()*5)];
      var rpTitle = '';
      try{ if(window.CardCore && CardCore.iePick){ var _rc = CardCore.iePick('money.packet_note',{meName:'我',charName:(d&&d.name)||''}); if(_rc&&_rc.text) rpTitle = String(_rc.text); } }catch(e){}
      sendCard(d, { type:'redpacket', side:'in', amount:Number(rp).toFixed(2), title:rpTitle,
        status:'待领取', note:'', sentAt:Date.now() }, '微信红包');
      banner(d, '[红包] ' + (rpTitle || '')); sysNotify(d, '[红包] ' + (rpTitle || '给你发了个红包'));
      return;
    }
    if(ev.k==='transfer'){
      var amt = [200, 520, 888, 1314][Math.floor(Math.random()*4)];
      /* v62：转账附言同样来自字卡库「他转账时附的留言」，没写就不写附言 */
      var tNote = '';
      try{ if(window.CardCore && CardCore.iePick){ var _tc = CardCore.iePick('money.transfer_note',{meName:'我',charName:(d&&d.name)||''}); if(_tc&&_tc.text) tNote = String(_tc.text); } }catch(e){}
      sendCard(d, { type:'transfer', side:'in', amount:Number(amt).toFixed(2), note:tNote,
        status:'待收款', sentAt:Date.now() }, '转账');
      banner(d, '[转账] ' + (tNote || '')); sysNotify(d, '[转账] ' + (tNote || '给你转了一笔'));
      return;
    }
    if(ev.k==='gift' || ev.k==='food'){
      var mode = ev.k==='food' ? 'takeout' : 'gift';
      /* 有商城模块时走它，卡片和订单能对上；没有就自己组一张同结构的卡 */
      if(window.WCCMall && WCCMall.dreamAct){
        /* 商品库万一抛错也不能把整条互动打断（会连礼物都发不出来），出错就走兜底 */
        var got = null;
        try{ got = WCCMall.dreamAct(mode, d); }catch(e0){ got = null; }
        if(got && got.item){
          var label = ev.k==='food' ? ('给你点了 ' + got.item.name) : ('送了你 ' + got.item.name);
          banner(d, label, {kind: mode==='takeout' ? 'takeout' : 'gift'});
          if(window.WCCPopup){
            try{
              WCCPopup.show({
                kind: mode==='takeout' ? 'takeout' : 'gift', dream:d,
                title: label, sub: got.item.price ? ('¥' + got.item.price) : '点开看详情',
                thumb: got.item.img || '',
                btns: [{t: mode==='takeout' ? '看进度' : '点开签收',
                        /* 第64轮修复（docx 第16项「礼物卡签收跳进未添加梦角的私聊」）：
                           原来写死 href:'chat.html'，不带 name/nm，
                           点下去落到「默认会话」甚至空 key 的假私聊。
                           这里统一带上这个梦角的参数。 */
                        href: mode==='takeout' ? ('takeout.html?' + chatQuery(d)) : ('chat.html?' + chatQuery(d))}, {t:'稍后'}]
              });
              if(got.order) WCCPopup.watchTakeout({ id: got.order.id, etaAt: got.order.etaAt, title: got.title, img: got.item.img }, d);
            }catch(e){}
          }
          return true;
        }
      }
      /* 第54轮（用户：不要再从写死的几件里挑，他应该从商城上架商品和梦境礼物里选）：
       这里的写死池只作「商品库彻底不可用」时的最后应急，不再当作正常来源；
       顺手把最容易被吐槽的「一本旧书」拿掉，避免又落到同一件。 */
      var pool = mode==='takeout'
        ? [['热汤面','一份热汤面，别又不吃。'],['小笼包','刚出笼的，趁热。'],['一杯热拿铁','给你点了杯热的，少糖。'],
           ['一份寿司','挑了你不讨厌的几样。'],['一碗甜汤','睡前喝，暖一点。'],['一份牛排','今天你该好好吃一顿。']]
        : [['一条围巾','看到就想到你，买了。'],['一只小夜灯','你怕黑，我记得。'],
           ['一束洋桔梗','路过花店，觉得像你。'],['一副耳机','你说想听得清楚一点。'],['一盒手写糖','甜的东西留给你。'],
           ['一条项链','挑了很久，还是这个最像你。'],['一瓶香水','前调是雨后的味道。'],['一条手链','戴左手，离心跳近一点。'],
           ['一只手袋','装得下你那些乱七八糟的小东西。'],['一块表','想让你知道，我一直在等。'],['一枚银戒','不贵，但只给你。']];
      var lastGift = '';
      try{ lastGift = localStorage.getItem('wcc_last_gift_' + (d.key||'d')) || ''; }catch(e){}
      var cand = pool.filter(function(x){ return x[0] !== lastGift; });
      if(!cand.length) cand = pool;
      var one = pickOne(cand);
      try{ localStorage.setItem('wcc_last_gift_' + (d.key||'d'), one[0]); }catch(e){}
      var etaAt = Date.now() + (mode==='takeout' ? 28 : 40) * 60000;
      var gcard = sendCard(d, { type:'gift', side:'in', mode:mode,
        title:(mode==='takeout' ? '给你点的外卖 · ' : '送给你 · ') + one[0],
        status:(mode==='takeout' ? '骑手已取餐 · 正在路上' : '待签收'),
        note:((window.DreamLib && DreamLib.line(mode==='takeout'?'pro_care':'pro_gift')) || one[1]), img:'', pid:'', orderId:'', etaAt:etaAt,
        etaMin:(mode==='takeout' ? 28 : 40), fromDreamKey:d.key, fromDreamName:d.name }, mode==='takeout'?'外卖':'礼物');
      banner(d, mode==='takeout' ? ('给你点了 ' + one[0]) : ('送了你 ' + one[0]), {kind:mode==='takeout'?'takeout':'gift'});
      if(window.WCCPopup){
        try{
          if(mode==='takeout'){ WCCPopup.show({kind:'takeout', dream:d, title:'他给你点了外卖 · '+one[0], sub:one[1], btns:[{t:'看进度',href:'takeout.html?' + chatQuery(d)},{t:'知道了'}]}); }
          else { WCCPopup.show({kind:'gift', dream:d, title:'他送了你 · '+one[0], sub:one[1], btns:[{t:'点开签收',href:'chat.html?' + chatQuery(d)},{t:'稍后'}]}); }
          if(gcard) WCCPopup.watchTakeout(gcard, d);
        }catch(e){}
      }
      return true;
    }
    if(ev.k==='moments'){
      /* 梦角主动发朋友圈：落到同一个朋友圈存储，任何页面都能触发 */
      try{
        var mk = 'wechat_moments';
        var arr = JSON.parse(localStorage.getItem(mk) || '[]');
        if(!Array.isArray(arr)) arr = [];
        var dayAgo = Date.now() - 12 * 3600 * 1000;
        var todayCount = arr.filter(function(x){ return x && x.ts > dayAgo; }).length;
        var cap = 3;
        try{ var pv = Number(JSON.parse(localStorage.getItem('wcc_prob_v1')||'{}').moment_n); if(isFinite(pv) && pv > 0) cap = pv; }catch(e){}
        if(todayCount >= cap) return false;
        var POOLM = [
          '今天路过一家店，招牌颜色很像你喜欢的那个。',
          '把今天的事做完了。剩下的时间想留给你。',
          '早上醒得比闹钟早，想着你要是也在就好了。',
          '天气转凉，记得加衣服。别让我说第二遍。',
          '刚听完一首歌，副歌那句像在说你。',
          '窗外的云很慢。你那边呢。'
        ];
        arr.unshift({ id:'d_' + Date.now(), name:d.name || '梦角', avatar:d.avatar || '',
          grad:d.grad == null ? 3 : d.grad, text:pickOne(POOLM), ts:Date.now(), likes:0, comments:[] });
        localStorage.setItem(mk, JSON.stringify(arr.slice(0, 90)));
        try{ window.dispatchEvent(new CustomEvent('wcc:moments')); }catch(e){}
        banner(d, '刚发了条朋友圈', {kind:'moments'});
        if(window.WCCPopup){ try{ WCCPopup.show({kind:'moments', dream:d, title:'他刚发了条朋友圈', sub:'点开看看他写了什么', btns:[{t:'去看看',href:'moments.html'},{t:'稍后'}]}); }catch(e){} }
        sysNotify(d, '刚发了条朋友圈');
      }catch(e){ return false; }
      /* 第39轮修复：原来这里是裸 return（返回 undefined），
         设置页「立刻试一次」把 undefined 当成「没触发」，实际朋友圈已经发出去了。 */
      return true;
    }
    pushMsg(d, {type:'text', side:'in', text:ev.txt});
    banner(d, ev.txt);
    sysNotify(d, ev.txt);
  }
  /* tick：一次只出 1 件事；先按互斥组收窄，再按每日上限过滤（BUG-07 补齐）
     互斥组见 prob-defaults.js EXCLUSIVE：主动消息组 / 通话组 / 金钱组 各自只能出一个 */
  function tick(){
    /* 第十九轮：后台也要跑 —— 用户要的就是「App 在后台时在设备上弹通知」 */
    if(window.__chat && window.__chat.busy && window.__chat.busy()) return;
    /* v89（用户：主动闲聊好像被改没了）
       机理：这里原来只要 WCCTimeSense.canReply() 为假，就整轮 return ——
       一旦梦角那边是夜里（或时差把「他的白天」算成了我的夜里），
       主动闲聊从头到尾一次都不会发生，看起来就是「功能被删了」。
       现在改成降级：他在睡就只发「低频、短句」的那一小撮事件，其余照常跳过；
       睡醒时间一到自然恢复全量。这样既不会半夜刷屏，也不会整天死寂。 */
    var _sleepy = false;
    try{
      var _d = dream();
      if(!_d) return;                  /* 第二十四轮：没有梦角，不产生任何主动事件 */
      if(window.WCCTimeSense && !WCCTimeSense.canReply(_d.key || _d.name)) _sleepy = true;
    }catch(e){}
    var p=probs();
    if(!Object.keys(p).length) return;
    /* 睡眠时段：只保留「轻度」主动行为，概率砍到四成，重事件一律不发 */
    var SLEEPY_OK = { idle:1, care:1, feel:1, vmsg:1, moments:1, sense:1, letter:1, card:1 };
    if(_sleepy){
      p = Object.assign({}, p);
      Object.keys(p).forEach(function(k){
        if(!SLEEPY_OK[k]) { p[k] = 0; return; }
        p[k] = Math.max(1, Math.round(Number(p[k] || 0) * 0.4));
      });
    }

    /* 1) 各自独立命中的键（第26条：功能开关关掉的项直接跳过，不参与掷骰） */
    var hitKeys={};
    EVENTS.forEach(function(ev){
      var v=Number(p[ev.k]||0);
      if(v<=0) return;
      if(!featAllOn(ev.k)) return;
      if(Math.random()*100 < v) hitKeys[ev.k]=(hitKeys[ev.k]||0)+1;
    });
    if(!Object.keys(hitKeys).length) return;

    /* 2) 互斥组消解：同组只留一个 */
    var EX=(window.WCCProb && WCCProb.EXCLUSIVE) || [];
    EX.forEach(function(grp){
      var inside=grp.filter(function(k){ return hitKeys[k]; });
      if(inside.length>1){
        var keep=inside[Math.floor(Math.random()*inside.length)];
        inside.forEach(function(k){ if(k!==keep) delete hitKeys[k]; });
      }
    });

    /* 3) 每日上限（第十九轮：上限本身可调，不再是硬编码 1 条/天） */
    var left=Object.keys(hitKeys).filter(function(k){
      return !window.WCCProb || WCCProb.dailyLeft(k) > 0;
    });
    if(!left.length) return;

    var key=left[Math.floor(Math.random()*left.length)];
    var evs=EVENTS.filter(function(x){ return x.k===key; });
    if(!evs.length) return;
    var ev=evs[Math.floor(Math.random()*evs.length)];

    var _td = dream(); if(!_td) return;
    var ok = fire(_td, ev);
    if(ok !== false && window.WCCProb) WCCProb.bumpDaily(key);
    /* v89（用户：主动闲聊好像被改没了 / 一次糊一屏）
       机理：主动消息有两条独立通路 —— 本文件的 tick() 与 chat.html 的 initIdleTalk()。
       两边各自跑各自的定时器，互相不知道对方刚说过话：有时整段时间两条都不响
       （看起来「功能被删了」），有时几乎同时各发一条（看起来「一次糊一屏」）。
       现在统一到同一个节流键 wcc_proact_at_<梦角>：任何一条通路真正发出消息，
       就把时间戳写进去，另一条在冷却窗内自动让路。 */
    if(ok !== false){
      try{
        localStorage.setItem('wcc_proact_at_' + (_td.key || _td.name || 'd'), String(Date.now()));
      }catch(e){}
    }

    /* 4) 一次连发：间隔 1.4–2.6 秒，像真的在连着发
       v89.1（用户：一次性发多条消息被改没了）
        以前这里只看 p.burst，而 prob-defaults 里 burst 默认是 1，
        于是「1..burst 之间取条数」永远只能取到 1 —— 连发等于不存在。
        现在和 chat.html 的 initIdleTalk 统一成两个旋钮：
          burst_p = 这次要不要连发（%，默认 55，对应 V3 表10-1 第2项）
          burst   = 连发时最多几条（默认 3）
        算法一致：2 条最常见，3 条次之，不会一次糊一屏。 */
    var _bMax = Math.max(1, Math.min(10, Math.round(Number(p.burst) || 3)));
    var _bP = Number(p.burst_p);
    if(!isFinite(_bP)) _bP = 55;
    _bP = Math.max(0, Math.min(100, _bP));
    var _bN = 1;
    if(_bMax > 1 && Math.random() * 100 < _bP){
      var _br = Math.random();
      if(_bMax <= 2) _bN = 2;
      else if(_bMax === 3) _bN = _br < 0.62 ? 2 : 3;
      else _bN = _br < 0.55 ? 2 : (_br < 0.85 ? 3 : Math.min(_bMax, 4));
      _bN = Math.max(2, Math.min(_bMax, _bN));
    }
    if(_bN > 1) burstExtra(_td, key, _bN - 1);
  }
  /* 连发只补「说话类」事件；卡片（红包/转账/礼物…）不重复发，避免一次刷一堆卡 */
  var BURST_OK = { idle:1, feel:1, care:1, pickup:1, repeat:1, callcard:1, shop:1, ticket:1, ride:1 };
  function burstExtra(d, key, n){
    if(!BURST_OK[key] || n <= 0) return;
    /* v62：连发也是从字卡库继续取卡，不再发那 5 句写死的「还有，别熬夜。」「……说完了。」
       v89：① 同一次连发不许抽出重复的一句（以前纯随机，常常连发两条一模一样的话）；
            ② 连发的第 2 条起也要走系统通知，以前只有首条通知，
               锁屏状态下只看得到一句，剩下的悄悄躺在会话里；
            ③ 取不到卡就跳过这一条，不再用写死句子硬凑。 */
    var used = {};
    var lastAt = 0;
    for(var i=0;i<n;i++){
      (function(i){
        setTimeout(function(){
          try{
            if(!dreamLive(d)) return;
            var text = '';
            for(var t=0; t<4; t++){
              var cand = proLine(key, d);
              if(cand && !used[cand]) { text = cand; break; }
            }
            if(!text) return;
            used[text] = 1;
            pushMsg(d, {type:'text', side:'in', text: text});
            banner(d, text);
            sysNotify(d, text);
          }catch(e){}
        }, 1400 + i * 1200 + Math.random()*600);
      })(i);
    }
  }
  function checkTick(){
    var p=probs();
    var cfg=interactCfg();
    if(cfg.checkEvery <= 0) return;
    /* 第26条：查岗要「长时间没回就查岗」开关与「查岗」功能开关同时为开 */
    if(!alive('keepalive', true)) return;
    if(!featOn('check')) return;
    var last=Number(localStorage.getItem(UAT)||0)||Date.now();
    var idleMin=(Date.now()-last)/60000;
    if(idleMin < cfg.checkEvery) return;
    if(Math.random()*100 >= Number(p.check||0)) return;
    var _cd = dream(); if(!_cd) return;
    checkOverlay(_cd);
  }

  /* 第十九轮：tick 间隔由 100–140 秒缩到 55–85 秒，首次 6–12 秒就判定，
     否则用户调完概率要等两分钟才看到效果，会以为「概率没生效」。 */
  /* 第二十轮：设置页只借引擎的「试一次」，不要自动心跳（window.WCC_NO_TICK=1） */
  if(!window.WCC_NO_TICK){
    setTimeout(function(){ tick(); setInterval(tick, 55000 + Math.random()*30000); }, 6000 + Math.random()*6000);
    setTimeout(function(){ checkTick(); setInterval(checkTick, 60*1000); }, 60000);
    setTimeout(function(){ nudgeTick(); setInterval(nudgeTick, 60*1000); }, 20000);
  }

  window.WCCInteract = {
    probs: probs, fire: function(k){
      var d=dream();
      if(!d) return;
      if(k==='check'){ checkOverlay(d); return; }
      var ev=EVENTS.filter(function(x){return x.k===k;})[0];
      if(ev) fire(d, ev);
    },
    /* 第十九轮：给「概率调节」页用的自检——
       真的把事件跑一遍，返回这条事件有没有落到消息/卡片里 */
    test: function(k){
      var d=dream(), before=0;
      if(!d) return { ok:false, reason:'还没有梦角', key:k };
      try{ before=(JSON.parse(localStorage.getItem(msgsKey(d.key))||'[]')||[]).length; }catch(e){}
      /* 第39轮修复：check（查岗）不在 EVENTS 里，它对就只走弹层。
         原顺序是「先查 EVENTS 再判 check」，导致设置页测「查岗」永远显示「未知事件」。 */
      if(k==='check'){ checkOverlay(d); return { ok:true, key:k, kind:'overlay' }; }
      var ev=EVENTS.filter(function(x){return x.k===k;})[0];
      if(!ev) return { ok:false, reason:'未知事件', key:k };
      if(window.__chat && window.__chat.msgs) before = window.__chat.msgs.length;
      var r = fire(d, ev);
      var after = before;
      try{ after = (window.__chat && window.__chat.msgs) ? window.__chat.msgs.length : (JSON.parse(localStorage.getItem(msgsKey(d.key))||'[]')||[]).length; }catch(e){}
      var last = null;
      try{ var arr = (window.__chat && window.__chat.msgs) ? window.__chat.msgs : JSON.parse(localStorage.getItem(msgsKey(d.key))||'[]'); last = arr[arr.length-1] || null; }catch(e){}
      /* 第39轮修复：点赞、发朋友圈、感知、拉黑/重加这类事件的效果不写进聊天记录，
         原来只按「消息条数变多」判定，它们永远显示「没触发」（其实是成功的）。
         现在：有新增消息 → 成功；没新增但 fire 明确返回 true → 也算成功（并标明是外部生效）。 */
      var added = after - before;
      var ok = (r !== false) && (added > 0 || r === true);
      return { ok: ok, key: k, type: (last && last.type) || (added > 0 ? last.type : 'external'),
               added: added, external: (added === 0 && r === true) };
    },
    /* 概率体检：按当前旋钮跑 n 次判定，返回每个键命中次数（不真的发消息） */
    simulate: function(n){
      n = Math.max(1, Math.min(2000, Number(n) || 200));
      var p = probs(), out = {};
      EVENTS.forEach(function(ev){
        var v = Number(p[ev.k] || 0); if(v <= 0) return;
        out[ev.k] = out[ev.k] || 0;
        for(var i=0;i<n;i++) if(Math.random()*100 < v) out[ev.k]++;
      });
      return out;
    },
    caps: function(){ return window.WCCProb ? WCCProb.caps() : {}; },
    setCap: function(k,v){ if(window.WCCProb) WCCProb.setCap(k,v); },
    dailyReset: function(){ if(window.WCCProb) WCCProb.dailyReset(); },
    check: function(){ var d=dream(); if(d) checkOverlay(d); },
    nudge: function(mode){ var d=dream(); if(d) checkOverlay(d, mode || 'sleep'); },
    invite: function(kind){
      var d=dream();
      if(!d) return false;
      var ev=EVENTS.filter(function(x){return x.k===kind;})[0];
      if(ev) fire(d, ev);
      return ev ? true : false;
    },
    featOn: featOn, setFeat: setFeat, featMap: featMap, featAllOn: featAllOn,
    tick: tick,
    songs: ONLINE_SONGS.slice(), watchList: WATCH_LIST.slice(),
    banner: function(t){ var d=dream(); if(d) banner(d, t); },
    hasDream: hasDream
  };
})();


