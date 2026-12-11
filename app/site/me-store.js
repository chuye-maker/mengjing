/* 玩家资料 · 只保存展示与互动字段，不写入任何真实隐私信息 */
(function(){
  'use strict';
  var KEY = 'wechat_me';
  var DEFAULTS = {
    name: '褚冶', wxid: 'mengjing_my', gender: 'female', area: '未设置',
    phone: '', sign: '把想说的话，都收进字卡里。',
    avatar: '', grad: 3, status: '在线', ring: '不灵不灵',
    address: '', invoice: '', wechatBean: 0,
    friends: []
  };
  function loadRaw(){ try{ return JSON.parse(localStorage.getItem(KEY) || 'null'); }catch(e){ return null; } }
  function get(){
    var raw = loadRaw() || {};
    var out = Object.assign({}, DEFAULTS);
    Object.keys(out).forEach(function(k){
      if (raw[k] !== undefined && raw[k] !== null) out[k] = raw[k];
    });
    if (raw.gender === 'female' || raw.gender === '女') out.gender = 'female';
    else if (raw.gender === 'male' || raw.gender === '男') out.gender = 'male';
    if (!out.wxid) out.wxid = DEFAULTS.wxid;
    return out;
  }
  function save(patch){
    var cur = get();
    var next = Object.assign({}, cur, patch || {});
    /* 保留旧页面额外字段（头像列表、印象、备注等），避免覆盖 */
    var raw = loadRaw() || {};
    var merged = Object.assign({}, raw, next);
    try{ localStorage.setItem(KEY, JSON.stringify(merged)); }catch(e){}
    try{ window.dispatchEvent(new CustomEvent('wcc-me-change', { detail: next })); }catch(e){}
    return next;
  }
  function avatarStyle(p){
    p = p || get();
    /* 注意：返回值只能是「值」，不能带 "background:" 前缀。
       调用方有两种写法：el.style.background = WCCMe.avatarStyle(...)
       以及 '<span style="background:' + WCCMe.avatarStyle(...) + '">'。
       旧版这里返回了 "background:..." 前缀，导致 el.style.background 被赋成
       非法值而整条丢弃 → 头像显示为白底白字（我页头像空白的真实原因）。 */
    if (p.avatar && (/^data:image/.test(p.avatar) || /^https?:/.test(p.avatar) || /^blob:/.test(p.avatar))) {
      return 'url("' + p.avatar.replace(/"/g, '&quot;') + '") center/cover no-repeat';
    }
    var g = ['linear-gradient(135deg,#7f7fd5,#86a8e7)','linear-gradient(135deg,#f7971e,#ffd200)','linear-gradient(135deg,#c471ed,#f64f59)','linear-gradient(135deg,#43cea2,#185a9d)','linear-gradient(135deg,#ff9a9e,#fad0c4)','linear-gradient(135deg,#5b8dfa,#9b6bff)'];
    var i = parseInt(p.grad, 10); if (isNaN(i)) i = 3;
    return g[Math.abs(i) % g.length];
  }
  function initials(p){
    p = p || get();
    return String(p.name || '我').trim().slice(-1) || '我';
  }
  window.WCCMe = { KEY: KEY, get: get, save: save, avatarStyle: avatarStyle, initials: initials };
})();
