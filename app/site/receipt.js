/* 第十四轮 · 礼物 / 外卖签收与系统回执
   聊天页和自检共用：只改本地消息与 wcc_mall_v12 订单状态，不发网络请求。 */
(function(){
  'use strict';
  var MALL_KEY = 'wcc_mall_v12';

  function readMall(){
    try{
      var s = JSON.parse(localStorage.getItem(MALL_KEY) || 'null');
      return (s && typeof s === 'object') ? s : { orders:[] };
    }catch(e){ return { orders:[] }; }
  }
  function saveMall(s){
    try{ localStorage.setItem(MALL_KEY, JSON.stringify(s)); }catch(e){}
    try{ window.dispatchEvent(new CustomEvent('wcc-mall-change')); }catch(e){}
  }
  function orderById(id){
    if(!id) return null;
    var s = readMall();
    return (s.orders || []).filter(function(o){ return o && o.id === id; })[0] || null;
  }
  function patchOrder(id, patch){
    if(!id) return null;
    var s = readMall();
    var hit = (s.orders || []).filter(function(o){ return o && o.id === id; })[0];
    if(!hit) return null;
    Object.keys(patch || {}).forEach(function(k){ hit[k] = patch[k]; });
    saveMall(s);
    return hit;
  }
  function hhmm(ts){
    var d = new Date(ts || Date.now());
    return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
  }
  function isTakeout(m){
    if(!m) return false;
    if(m.mode === 'takeout') return true;
    return /外卖/.test(String(m.title || '')) && !/礼物/.test(String(m.title || ''));
  }
  function isGift(m){
    if(!m) return false;
    if(m.mode === 'gift' || m.mode === 'mall') return true;
    return /送给你|给你买的/.test(String(m.title || ''));
  }
  function isIncoming(m){
    return m && m.side === 'in' && (isTakeout(m) || isGift(m));
  }
  function signed(m){ return !!(m && (m.signedAt || /已签收|已自动签收/.test(String(m.status || '')))); }
  function remainMs(m, now){
    if(!m || !m.etaAt) return 0;
    return Math.max(0, Number(m.etaAt) - (now || Date.now()));
  }
  function remainText(m, now){
    var left = remainMs(m, now);
    if(left <= 0) return '已送达';
    var min = Math.ceil(left / 60000);
    if(min <= 1) return '预计 1 分钟内送达';
    return '预计 ' + min + ' 分钟送达 · ' + hhmm(m.etaAt);
  }
  function fromName(m){
    return String((m && (m.fromDreamName || m.fromName || m.from)) || 'TA');
  }
  function receiptText(mode, m){
    if(mode && typeof mode === 'object'){ m = mode; mode = isTakeout(m) ? 'takeout' : 'gift'; }
    var title = String((m && m.title) || '这份心意').replace(/^送给你 · /, '').replace(/^给你点的外卖 · /, '').replace(/^给你买的 · /, '');
    if(mode === 'takeout'){
      return '系统回执：' + fromName(m) + ' 点的「' + title + '」已送达并自动签收。';
    }
    return '系统回执：已签收 ' + fromName(m) + ' 送来的「' + title + '」，礼物已放进梦境礼物盒。';
  }
  function markMessage(m, mode, auto){
    var now = Date.now();
    m.signedAt = now;
    m.autoSigned = !!auto;
    if(mode === 'takeout'){
      m.status = '已送达 · 已自动签收';
      m.deliveredAt = now;
    }else{
      m.status = '已签收 · ' + hhmm(now);
      m.deliveredAt = now;
    }
    patchOrder(m.orderId, {
      status: mode === 'takeout' ? '已送达 · 已签收' : '已签收',
      receivedAt: now,
      autoSigned: !!auto
    });
    return { ok:true, mode:mode, title:m.title, orderId:m.orderId || '', receipt:receiptText(mode, m), at:now };
  }
  function signGift(msgs, idx){
    var m = msgs && msgs[idx];
    if(!m || !isGift(m) || signed(m)) return { ok:false, reason:'这张礼物已经签收过了' };
    return markMessage(m, 'gift', false);
  }
  function signTakeout(msgs, idx){
    var m = msgs && msgs[idx];
    if(!m || !isTakeout(m) || signed(m)) return { ok:false, reason:'这份外卖已经签收过了' };
    return markMessage(m, 'takeout', false);
  }
  /* 到点自动送达 + 自动签收；返回本次新签收的条目，调用方据此追加系统回执 */
  function settleTakeout(msgs, now){
    now = now || Date.now();
    var done = [];
    (msgs || []).forEach(function(m){
      if(!m || m.side !== 'in' || !isTakeout(m) || signed(m)) return;
      if(!m.etaAt) return;
      if(Number(m.etaAt) > now) return;
      var r = markMessage(m, 'takeout', true);
      r.message = m;
      done.push(r);
    });
    return done;
  }
  /* 外卖卡显示用：还没到点就倒计时，到点显示自动签收 */
  function takeoutLabel(m, now){
    if(!m) return '';
    if(signed(m)) return m.status || '已送达 · 已自动签收';
    if(!m.etaAt) return m.status || '骑手已取餐 · 正在路上';
    return remainText(m, now);
  }
  window.WCCReceipt = {
    KEY: MALL_KEY,
    readMall: readMall, saveMall: saveMall, orderById: orderById, patchOrder: patchOrder,
    hhmm: hhmm, isTakeout: isTakeout, isGift: isGift, isIncoming: isIncoming, signed: signed,
    remainMs: remainMs, remainText: remainText, receiptText: receiptText,
    takeoutLabel: takeoutLabel, signGift: signGift, signTakeout: signTakeout,
    settleTakeout: settleTakeout
  };
})();
