/* 功能开关：设置页写入，其它页面读取；关掉后入口拦截 + 页面遮罩 */
(function(){
  'use strict';
  var KEY = 'wcc_features_v1';
  var DEFAULTS = { mall:true, takeout:true, gift:true, call:true, check:true, pat:true, ringtone:true, moments:true, tarot:true };
  var LABELS = { mall:'商城', takeout:'外卖', gift:'梦境礼物', call:'语音/视频通话', check:'查岗', pat:'拍一拍', ringtone:'来电铃声', moments:'朋友圈', tarot:'塔罗' };
  var cache = null;
  function all(){
    var v = {};
    try{ v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; }catch(e){}
    var out = {};
    Object.keys(DEFAULTS).forEach(function(k){ out[k] = v[k] === undefined ? DEFAULTS[k] : v[k] !== false; });
    return out;
  }
  function on(name){ var a = all(); return a[name] !== false; }
  function set(name, val){
    var v = {};
    try{ v = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; }catch(e){}
    v[name] = !!val;
    try{ localStorage.setItem(KEY, JSON.stringify(v)); }catch(e){}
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
  window.WCCFeatures = { all:all, on:on, set:set, guard:guard, labels:LABELS, toast:toast };
})();
