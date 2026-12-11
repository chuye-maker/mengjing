/* chat-prefs.js — 每个梦角会话的聊天设置（第十五轮）
   统一存在 wcc_chat_prefs_v1，聊天页 / 聊天信息页 / 首页共用。 */
(function(){
  'use strict';
  var KEY = 'wcc_chat_prefs_v1';

  function readAll(){
    try{
      var o = JSON.parse(localStorage.getItem(KEY) || '{}');
      return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
    }catch(e){ return {}; }
  }
  function writeAll(o){
    try{ localStorage.setItem(KEY, JSON.stringify(o || {})); }catch(e){}
  }
  function defaults(){
    /* 第54轮：新增「回复速度」两个字段，按会话（单人）独立保存——
       replyMin / replyMax 单位毫秒，梦角会在这个区间里随机挑一个时间回复，
       避免以前写死的 700~2100ms 那种「秒回得像机器人」的观感。
       0 表示「不限制」，交给调用方兜底成全局默认（见 chat.html 的 replyDelayOf）。 */
    return { mute:false, pin:false, remind:false, bg:'', bgLabel:'', reports:0, banUntil:0, members:[],
             replyMin:0, replyMax:0,
             /* recallProb：梦角发出文字后「自己撤回」的概率（0–30，单位 %）。默认 8，
                用户要求「不要太频繁」，所以上限压到 30。0 = 完全不撤回。 */
             recallProb:8,
             /* recallAsk：我点「申请查看」时，他同意给我看的概率（0–100 %）。默认 55。 */
             recallAsk:55 };
  }
  function get(k){
    k = String(k || '');
    var all = readAll();
    var p = Object.assign(defaults(), all[k] || {});
    if(!all[k]){
      try{
        var mm = JSON.parse(localStorage.getItem('wechat_mutes') || '{}');
        if(mm && mm[k] != null) p.mute = !!mm[k];
      }catch(e){}
    }
    return p;
  }
  function set(k, patch){
    k = String(k || '');
    var all = readAll();
    var p = Object.assign(defaults(), all[k] || {}, patch || {});
    all[k] = p;
    writeAll(all);
    /* 首页会话列表同步置顶 / 免打扰，返回首页立即生效 */
    if(patch && (patch.mute !== undefined || patch.pin !== undefined)){
      try{
        var list = JSON.parse(localStorage.getItem('wechat_chatlist_v2') || '[]');
        if(Array.isArray(list)){
          var hit = false;
          list.forEach(function(c){
            if(c && (c.key === k || c.name === k)){
              hit = true;
              if(patch.mute !== undefined) c.muted = !!patch.mute;
              if(patch.pin !== undefined) c.pinned = !!patch.pin;
            }
          });
          if(!hit){
            var dreams = [];
            try{ dreams = JSON.parse(localStorage.getItem('wechat_dreams') || '[]'); }catch(e){}
            if(!Array.isArray(dreams)) dreams = [];
            var d = dreams.filter(function(x){ return x && x.key === k; })[0] || { name:k };
            list.push({ id:k, key:k, name:d.name || k, avatar:d.avatar || '', grad:d.grad || '', message:'', ts:Date.now(), unread:0, muted:!!p.mute, pinned:!!p.pin });
            hit = true;
          }
          localStorage.setItem('wechat_chatlist_v2', JSON.stringify(list));
        }
      }catch(e){}
      if(patch.mute !== undefined){
        try{
          var mm = JSON.parse(localStorage.getItem('wechat_mutes') || '{}');
          if(!mm || typeof mm !== 'object' || Array.isArray(mm)) mm = {};
          mm[k] = !!patch.mute;
          localStorage.setItem('wechat_mutes', JSON.stringify(mm));
        }catch(e){}
      }
    }
    return p;
  }
  function banned(k){
    var p = get(k);
    return p.banUntil && Number(p.banUntil) > Date.now();
  }
  function banText(k){
    var p = get(k);
    var left = Math.max(0, Math.ceil((Number(p.banUntil) - Date.now()) / 60000));
    return left > 0 ? ('账号受限，约 ' + left + ' 分钟后恢复') : '';
  }

  /* ---------- 第54轮：回复速度 / 撤回概率 读取封装 ---------- */
  /* 默认区间：1.2 秒 ~ 6 秒。用户没设置过（0/0）时用这个，避免像机器人秒回。 */
  var REPLY_MIN_DEF = 1200, REPLY_MAX_DEF = 6000;
  var REPLY_MIN_LIMIT = 200, REPLY_MAX_LIMIT = 60000;

  function clampMs(v, dflt){
    v = Number(v) || 0;
    if(!v) return dflt;
    return Math.max(REPLY_MIN_LIMIT, Math.min(REPLY_MAX_LIMIT, Math.round(v)));
  }
  /* 返回 [min, max]，已保证 min <= max */
  function replyRange(k){
    var p = get(k);
    var a = clampMs(p.replyMin, REPLY_MIN_DEF);
    var b = clampMs(p.replyMax, REPLY_MAX_DEF);
    if(a > b){ var t = a; a = b; b = t; }
    return [a, b];
  }
  /* 在区间里随机取一个延时（毫秒） */
  function replyDelay(k){
    var r = replyRange(k);
    return Math.round(r[0] + Math.random() * (r[1] - r[0]));
  }
  /* 梦角撤回概率（0–30），越界自动夹住 */
  function recallProb(k){
    var p = get(k);
    var v = Number(p.recallProb);
    if(!isFinite(v)) v = 8;
    return Math.max(0, Math.min(30, v));
  }
  /* 申请查看被撤回消息时，他同意的概率（0–100） */
  function recallAsk(k){
    var p = get(k);
    var v = Number(p.recallAsk);
    if(!isFinite(v)) v = 55;
    return Math.max(0, Math.min(100, v));
  }

  window.WCCChatPref = {
    KEY: KEY, get: get, set: set, all: readAll, defaults: defaults, banned: banned, banText: banText,
    REPLY_MIN_DEF: REPLY_MIN_DEF, REPLY_MAX_DEF: REPLY_MAX_DEF,
    replyRange: replyRange, replyDelay: replyDelay,
    recallProb: recallProb, recallAsk: recallAsk
  };
})();
