/* 功能开关：设置页写入，其它页面读取；关掉后入口拦截 + 页面遮罩 */
(function(){
  'use strict';
  var KEY = 'wcc_features_v1';
  /* v90（BUG-02：设置里明明打开了，功能还是不出现 / 关掉了却照旧）
     以前全站有两套互不相通的开关：
       · features.js  读 wcc_features_v1（9 项：商城/外卖/礼物/通话/查岗/拍一拍/铃声/朋友圈/塔罗）
       · interact.js  读 wcc_feat_v1     （32 项，主动事件逐项，缺省=开）
     用户在「设置 → 通知与开关」里改的是后者，而 features.js 读的是前者，
     于是「关不掉」；反过来某些入口 guard 读前者，用户在后者里打开也没用。
     现在两份键互为镜像：读的时候，只要对方有显式值就覆盖自己；
     写的时候两边一起写。行为更符合直觉，也不会再「功能像被删了」。 */
  var ALIAS = 'wcc_feat_v1';
  var DEFAULTS = { mall:true, takeout:true, gift:true, call:true, check:true, pat:true, ringtone:true, moments:true, tarot:true };
  var LABELS = { mall:'商城', takeout:'外卖', gift:'梦境礼物', call:'语音/视频通话', check:'查岗', pat:'拍一拍', ringtone:'来电铃声', moments:'朋友圈', tarot:'塔罗' };
  var cache = null;
  function rdRaw(k){
    try{ var v = JSON.parse(localStorage.getItem(k) || 'null'); return (v && typeof v === 'object') ? v : {}; }catch(e){ return {}; }
  }
  function all(){
    var v = rdRaw(KEY), al = rdRaw(ALIAS), out = {};
    Object.keys(DEFAULTS).forEach(function(k){
      var val = v[k];
      /* 对方键里有显式值 → 以对方为准（设置页主要在那边改） */
      if(al[k] !== undefined && al[k] !== null) val = al[k];
      out[k] = val === undefined ? DEFAULTS[k] : val !== false;
    });
    return out;
  }
  /* v90：on() 以前只认 DEFAULTS 里那 9 个键，其它键（care/listen/sense…由
     interact.js 管的 32 项）一律返回 true，于是「两套开关互通」只对 9 项有效。
     现在未知键也走同一套「对方有显式值就覆盖」的合并逻辑，缺省=开。 */
  function on(name){
    if(DEFAULTS[name] !== undefined) return all()[name] !== false;
    var v = rdRaw(KEY), al = rdRaw(ALIAS), val = v[name];
    if(al[name] !== undefined && al[name] !== null) val = al[name];
    return val === undefined ? true : val !== false;
  }
  function set(name, val){
    var v = rdRaw(KEY);
    v[name] = !!val;
    try{ localStorage.setItem(KEY, JSON.stringify(v)); }catch(e){}
    /* 同步写进 interact.js 那份键，避免「两边看到的不是同一个开关」 */
    try{
      var al = rdRaw(ALIAS);
      al[name] = !!val;
      localStorage.setItem(ALIAS, JSON.stringify(al));
    }catch(e){}
    cache = null;
  }
  function toast(t){
    try{
      if(window.WCCMallUI && WCCMallUI.toast){ WCCMallUI.toast(t); return; }
    }catch(e){}
    var el = document.createElement('div');
    el.textContent = t;
    el.style.cssText = 'position:fixed;left:50%;bottom:70px;transform:translateX(-50%);z-index:2500;background:rgba(20,21,24,.94);color:#e9eaed;font-size:12px;padding:10px 14px;border-radius:10px;border:.5px solid rgba(255,255,255,.12);max-width:82vw;text-align:center';
    document.body.appendChild(el);
    setTimeout(function(){ el.remove(); }, 1900);
  }
  function guard(name, label){
    if(on(name)) return true;
    if(document.getElementById('featureOffMask')) return false;
    var m = document.createElement('div');
    m.id = 'featureOffMask';
    m.style.cssText = 'position:fixed;inset:0;z-index:2100;background:rgba(8,9,10,.92);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:24px;font-family:-apple-system,"PingFang SC",sans-serif';
    m.innerHTML = '<div style="width:100%;max-width:330px;background:#17181b;border:.5px solid rgba(255,255,255,.1);border-radius:18px;padding:24px 20px;text-align:center;color:#e9eaed">'
      + '<div style="font-size:28px;margin-bottom:8px">◌</div>'
      + '<div style="font-size:15px;font-weight:650">' + (label || LABELS[name] || '这个功能') + ' 已关闭</div>'
      + '<div style="font-size:11.5px;color:#8b8e95;line-height:1.8;margin:8px 0 16px">去设置页把「功能开关」打开，就能继续用。</div>'
      + '<button id="featureGo" style="width:100%;height:44px;border-radius:11px;background:var(--c-brand);color:#fff;font-size:13px;font-weight:600">去设置开启</button>'
      + '<button id="featureBack" style="width:100%;height:38px;border-radius:11px;background:none;color:#7c8087;font-size:11.5px;margin-top:6px">先回去</button></div>';
    document.body.appendChild(m);
    m.querySelector('#featureGo').addEventListener('click', function(){ location.href = 'settings.html'; });
    m.querySelector('#featureBack').addEventListener('click', function(){
      /* 第71轮：统一走 nav 返回栈，避免 history.back() 把用户甩到上一个无关页面 */
      if(window.WCCNav) return window.WCCNav.back('index.html');
      if(history.length > 1) history.back(); else location.href = 'index.html';
    });
    return false;
  }
  /* v90：提供给设置页的「另一侧同步」入口，interact.js 也有同名逻辑，
     两边任意一侧改动后调用，另一侧立即可见，不需要刷新页面。 */
  window.WCCFeatures = { all:all, on:on, set:set, guard:guard, labels:LABELS, toast:toast,
    aliasKey: ALIAS, raw: rdRaw };
})();
