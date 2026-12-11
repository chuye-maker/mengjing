/* 全站通话状态 / 跨页悬浮窗
   ─────────────────────────────────────────────────────────────
   第二十四轮重做。要修的实机问题：
   1) 切页面卡顿：旧版保留一个 iframe 通话页，换页就换文档重载，画面白一下、声音断一下。
      现在悬浮窗**不再内嵌 iframe**：它只显示对方头像/名字/走秒和挂断键，
      纯 DOM、同步挂出，切页没有任何加载空窗。
   2) 切页面就消失：只有 chat/music 两页引了这个脚本。现在全站都引。
   3) 「变回原来版本的悬浮窗样式」：全站只有一套尺寸和配色，就是聊天页那套微信风
      （视频 108×192 / 语音 112×112）。不再有 178×252 的绿框卡片。
   4) 未挂断就换页面 = 这通电话还在，只是换到悬浮窗里继续；点悬浮窗回通话页接回全屏。

   数据真相只有一个键 wcc_active_call_v1；谁活下来谁给它打心跳。
   */
(function(){
  'use strict';
  var KEY = 'wcc_active_call_v1';
  var MAX_AGE = 3 * 60 * 60 * 1000;
  var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  /* 兼容「去掉 .html 的托管地址」（线上实际是 /chat、/voice-call 这种路径） */
  if (page && page.indexOf('.') === -1) page += '.html';
  /* 通话页自己是执行体，不再悬浮一层 */
  var IS_CALL = page === 'voice-call.html' || page === 'video-call.html';
  /* 聊天页有自己那一套通话层（call-layer），并自己打心跳；这里不重复挂，
     否则会在一通电话上面叠第二层，就是以前「两个悬浮窗、样式还不一样」的来源 */
  var IS_CHAT = page === 'chat.html' || page === 'wechat-page1-v7.html';

  function read(){
    try{
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(!s || typeof s !== 'object' || !s.id) return null;
      if(Date.now() - Number(s.updatedAt || s.startedAt || 0) > MAX_AGE){
        try{ localStorage.removeItem(KEY); }catch(e){}
        return null;
      }
      return s;
    }catch(e){ return null; }
  }
  function write(s){
    try{ localStorage.setItem(KEY, JSON.stringify(s)); }catch(e){}
    try{ window.dispatchEvent(new CustomEvent('wcc-call-change', { detail:s })); }catch(e){}
  }
  function begin(opt){
    opt = opt || {};
    var cur = read();
    if(cur){
      if(opt.force){ /* 显式接管 */ }
      else if(cur.dreamKey !== opt.dreamKey || cur.kind !== opt.kind){
        return { ok:false, busy:true, current:cur };
      }
    }
    var s = {
      id: 'c_' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10),
      kind: opt.kind === 'video' ? 'video' : 'voice',
      dir: opt.dir === 'in' ? 'in' : 'out',
      dreamKey: String(opt.dreamKey || ''),
      dreamName: String(opt.dreamName || opt.dreamKey || 'TA'),
      avatar: opt.avatar || '',
      grad: opt.grad || 3,
      startedAt: Date.now(),
      connectedAt: 0,
      status: opt.dir === 'in' ? '来电中' : '正在呼叫',
      minimized: true,
      updatedAt: Date.now()
    };
    write(s);
    return { ok:true, call:s };
  }
  function update(patch){
    var s = read();
    if(!s) return null;
    Object.keys(patch || {}).forEach(function(k){ s[k] = patch[k]; });
    s.updatedAt = Date.now();
    write(s);
    return s;
  }
  function end(){
    try{ localStorage.removeItem(KEY); }catch(e){}
    try{ window.dispatchEvent(new CustomEvent('wcc-call-change', { detail:null })); }catch(e){}
  }
  function elapsed(s){
    s = s || read();
    if(!s) return 0;
    return Math.max(0, Math.round((Date.now() - Number(s.connectedAt || s.startedAt || Date.now())) / 1000));
  }
  function mmss(sec){
    sec = Math.max(0, sec | 0);
    return String(Math.floor(sec / 60)).padStart(2,'0') + ':' + String(sec % 60).padStart(2,'0');
  }
  function statusText(s){
    if(!s) return '';
    if(s.connectedAt) return (s.kind === 'video' ? '视频通话' : '语音通话') + ' · ' + mmss(elapsed(s));
    if(s.dir === 'in') return '对方来电 · 等待接听';
    return s.status === '对方忙线' ? '对方忙线' : (s.status === '对方已拒绝' ? '对方已拒绝' : '正在呼叫…');
  }
  window.WCCCall = {
    KEY: KEY, get: read, begin: begin, update: update, end: end,
    elapsed: elapsed, mmss: mmss, statusText: statusText
  };

  if(IS_CALL || IS_CHAT) return;

  var root = null, timeEl = null, beat = null, raf = null;
  var dragging = false, sx = 0, sy = 0, ox = 0, oy = 0, moved = 0;

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  var GRADS = [
    ['#5b7cfa','#8a5bfa'],['#f2a05b','#e06d5b'],['#3fbf9f','#2f8fbf'],
    ['#c95bf2','#8a5bfa'],['#5bbff2','#3f7fbf'],['#8a8a8f','#4c4c52'],
    ['#f25b8a','#c93f5b'],['#8fbf3f','#4c8f2f'],['#f2c95b','#c9932f'],
    ['#5bf2a0','#2f8f6a']
  ];

  /* 与聊天页 call-layer.mini 完全一致的一套尺寸 / 配色 */
  function injectStyle(){
    if(document.getElementById('gcallStyle')) return;
    var st = document.createElement('style');
    st.id = 'gcallStyle';
    st.textContent =
      '#gcallFloat{position:fixed;z-index:238;right:10px;top:calc(92px + env(safe-area-inset-top));' +
        'width:108px;height:192px;border-radius:10px;overflow:hidden;background:#000;' +
        'box-shadow:0 8px 22px rgba(0,0,0,.45);touch-action:none;' +
        'display:flex;flex-direction:column;color:#fff;' +
        'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;}' +
      '#gcallFloat .gcap{height:26px;display:flex;align-items:center;gap:4px;padding:0 6px;' +
        'background:linear-gradient(rgba(0,0,0,.45),transparent);font-size:9.5px;cursor:move;touch-action:none;flex:0 0 26px;}' +
      '#gcallFloat .gcap b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0;}' +
      '#gcallFloat .gdot{width:5px;height:5px;border-radius:50%;background:#3fc45a;flex:0 0 5px;' +
        'box-shadow:0 0 0 2px rgba(63,196,90,.18);}' +
      '#gcallFloat .gtime{font-size:9.5px;text-shadow:0 1px 3px rgba(0,0,0,.7);}' +
      '#gcallFloat .gbody{flex:1;display:flex;align-items:center;justify-content:center;position:relative;' +
        'background:radial-gradient(120% 90% at 50% 20%,rgba(255,255,255,.10),rgba(255,255,255,0) 62%);}' +
      '#gcallFloat .gav{width:54px;height:54px;border-radius:12px;overflow:hidden;background:#2a3a30;' +
        'display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:600;color:#eaf6ee;}' +
      '#gcallFloat .gav img{width:100%;height:100%;object-fit:cover;display:block;}' +
      '#gcallFloat .gself{position:absolute;right:6px;top:6px;width:24px;height:32px;border-radius:5px;' +
        'background:rgba(255,255,255,.16);border:.5px solid rgba(255,255,255,.28);}' +
      '#gcallFloat .gsub{position:absolute;left:0;right:0;bottom:4px;text-align:center;font-size:9px;color:#cfd8d2;}' +
      '#gcallFloat .gacts{height:26px;display:flex;flex:0 0 26px;}' +
      '#gcallFloat .gacts button{flex:1;border:0;height:26px;font-size:9.5px;font-family:inherit;' +
        'background:rgba(255,255,255,.1);color:#e8f5ee;cursor:pointer;}' +
      '#gcallFloat .gacts button.hang{background:#d9484d;color:#fff;}' +
      /* 语音：112×112 圆角话筒 + 走秒（聊天页 .is-voice 同款） */
      '#gcallFloat.voice{width:112px;height:112px;border-radius:14px;' +
        'background:rgba(24,24,26,.94);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);' +
        'border:.5px solid rgba(255,255,255,.1);box-shadow:0 8px 22px rgba(0,0,0,.4);}' +
      '#gcallFloat.voice .gbody{flex-direction:column;gap:3px;color:#07c160;}' +
      '#gcallFloat.voice .gmic{width:30px;height:30px;}' +
      '#gcallFloat.voice .gmic svg{width:30px;height:30px;}' +
      '#gcallFloat.voice .gtalk{font-size:15px;font-weight:600;letter-spacing:.6px;color:#07c160;}' +
      '#gcallFloat.voice .gacts{position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.35);' +
        'opacity:0;transition:opacity .15s;}' +
      '#gcallFloat.voice.touched .gacts{opacity:1;}' +
      '#gcallFloat.voice .gcap{background:transparent;position:absolute;left:0;right:0;top:0;z-index:3;}' +
      '#gcallFloat.voice .gsub{display:none;}' +
      '#gcallFloat.voice .gav,#gcallFloat.voice .gself{display:none;}';
    (document.head || document.documentElement).appendChild(st);
  }

  function build(s){
    injectStyle();
    root = document.createElement('div');
    root.id = 'gcallFloat';
    root.className = s.kind === 'video' ? 'video' : 'voice';
    var mic = '<span class="gmic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.4 4h3l1.4 3.6-2 1.4a11 11 0 006.2 6.2l1.4-2L20 14.6v3a2 2 0 01-2.2 2C10.1 19 5 13.9 4.4 6.2A2 2 0 016.4 4z"/></svg></span>';
    root.innerHTML =
        '<div class="gcap"><span class="gdot"></span><b></b><span class="gtime">00:00</span></div>'
      + '<div class="gbody">'
      +   (s.kind === 'video'
              ? '<div class="gav"></div><span class="gself"></span>'
              : mic + '<span class="gtalk">00:00</span>')
      +   '<span class="gsub">通话中</span>'
      + '</div>'
      + '<div class="gacts"><button class="expand">展开</button><button class="hang">挂断</button></div>';
    document.body.appendChild(root);
    timeEl = root.querySelector('.gtime');

    /* 点主体 → 回通话页接回全屏画面；点挂断 → 真的挂断 */
    root.querySelector('.gbody').addEventListener('click', function(e){
      if(moved > 6) return;
      e.stopPropagation();
      gotoCall();
    });
    root.querySelector('.gacts .expand').addEventListener('click', function(e){
      e.stopPropagation();
      gotoCall();
    });
    root.querySelector('.gacts .hang').addEventListener('click', function(e){
      e.stopPropagation();
      hangup();
    });
    /* 语音小窗空间小：碰一下才露出「展开 / 挂断」 */
    root.addEventListener('touchstart', function(){
      if(root && root.classList.contains('voice')) root.classList.add('touched');
    }, { passive:true });
    var head = root.querySelector('.gcap');
    head.addEventListener('pointerdown', function(e){
      if(e.target.closest('button')) return;
      dragging = true; moved = 0; sx = e.clientX; sy = e.clientY;
      var r = root.getBoundingClientRect(); ox = r.left; oy = r.top;
      try{ head.setPointerCapture(e.pointerId); }catch(err){}
      e.preventDefault();
    });
    head.addEventListener('pointermove', function(e){
      if(!dragging) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      var nx = Math.max(4, Math.min(window.innerWidth - root.offsetWidth - 4, ox + dx));
      var ny = Math.max(4, Math.min(window.innerHeight - root.offsetHeight - 4, oy + dy));
      root.style.left = nx + 'px'; root.style.top = ny + 'px'; root.style.right = 'auto';
    });
    head.addEventListener('pointerup', function(){
      dragging = false;
      setTimeout(function(){ moved = 0; }, 260);
    });
    head.addEventListener('pointercancel', function(){ dragging = false; });
  }

  function gotoCall(){
    var s = read();
    if(!s) return;
    /* 点悬浮窗 = 回到通话画面（全屏）。聊天页读到这个标记就不会收成小窗。 */
    try{ localStorage.setItem('wcc_call_want_full', '1'); }catch(e){}
    /* 第二十四轮修复：以前这里只写 location.href='chat.html'，
       聊天页拿不到 name/nm/g 参数，dream.key 是空串，
       于是 openCallLayer 前的「c.dreamKey !== dream.key」判断失败，
       表现就是「点悬浮窗回到聊天页，但通话没接回来、只剩一个空聊天」。
       现在把通话里的梦角身份一并带回去，聊天页才能把全屏通话接起来。 */
    var q = 'chat.html?name=' + encodeURIComponent(s.dreamKey || '')
      + '&nm=' + encodeURIComponent(s.dreamName || s.dreamKey || '')
      + '&g=' + encodeURIComponent(String(s.grad == null ? 3 : s.grad));
    /* 头像参数名保持 av（chat.html 第3932行读的就是 P.get('av')，原样不动） */
    if(s.avatar) q += '&av=' + encodeURIComponent(s.avatar);
    /* 第38轮：走统一导航出口，避免裸跳新压一层历史（返回键会退回到悬浮窗所在页） */
    try{
      if(window.WCCNav && typeof WCCNav.go === 'function'){ WCCNav.go(q); return; }
    }catch(e){}
    location.href = q;
  }

  /* 第30轮修复「挂断后消息仍显示通话中」：
     以前在悬浮窗点挂断只清全局状态，聊天页那条 type:'call' 的消息永远停在「通话中」。
     这里把最后一条未结束的通话记录补上结束状态和时长，和聊天页 finishCallRecord 一致。 */
  function patchCallRecord(s){
    if(!s) return;
    var key = String(s.dreamKey || '');
    if(!key) return;
    var mk = 'wechat_msgs_' + key;
    var arr;
    try{ arr = JSON.parse(localStorage.getItem(mk) || '[]'); }catch(e){ return; }
    if(!Array.isArray(arr) || !arr.length) return;
    for(var i = arr.length - 1; i >= 0; i--){
      var m = arr[i];
      if(m && m.type === 'call' && !m.endedAt){
        var sec = 0;
        if(s.connectedAt) sec = Math.max(0, Math.round((Number(s.endedAt || Date.now()) - Number(s.connectedAt)) / 1000));
        var mm = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
        m.endedAt = Number(s.endedAt || Date.now());
        m.durationSec = sec;
        m.status = sec > 0 ? ('通话时长 ' + mm) : (m.side === 'in' ? '已拒绝' : '对方未接听');
        try{ localStorage.setItem(mk, JSON.stringify(arr)); }catch(e){}
        /* 让已经打开的聊天页立刻重绘，不必手动刷新 */
        try{ window.dispatchEvent(new CustomEvent('wcc-msgs-changed', { detail:{ key:key } })); }catch(e){}
        return;
      }
    }
  }

  function hangup(){
    var s = read();
    /* 给聊天页留一条「已挂断」的收尾指令，回去能把通话记录写成已结束 */
    try{
      if(s){
        s.minimized = true;
        s.endedBy = 'float';
        s.endedAt = Date.now();
        localStorage.setItem('wcc_active_call_v1', JSON.stringify(s));
      }
    }catch(e){}
    patchCallRecord(s);
    end();
    unmount();
    try{ window.dispatchEvent(new CustomEvent('wcc-call-hangup')); }catch(e){}
  }

  function applyState(s){
    if(!s){ unmount(); return; }
    var want = s.kind === 'video' ? 'video' : 'voice';
    if(!root) build(s);
    if(root && root.className.indexOf(want) === -1){
      /* 换了一通电话（语音↔视频）：整块重建，尺寸也跟着换 */
      unmount();
      build(s);
    }
    var b = root.querySelector('.gcap b');
    if(b) b.textContent = (s.kind === 'video' ? '视频 · ' : '语音 · ') + (s.dreamName || 'TA');
    var av = root.querySelector('.gav');
    if(av){
      if(s.avatar) av.innerHTML = '<img src="' + esc(s.avatar) + '" alt="">';
      else av.textContent = (s.dreamName || 'TA').slice(-1);
    }
    paint();
  }

  function paint(){
    var s = read();
    if(!s){ unmount(); return; }
    var txt = s.connectedAt ? mmss(elapsed(s)) : (s.dir === 'in' ? '来电' : '呼叫');
    if(timeEl) timeEl.textContent = txt;
    var tk = root && root.querySelector('.gtalk');
    if(tk) tk.textContent = txt;
    var sub = root && root.querySelector('.gsub');
    if(sub) sub.textContent = s.connectedAt ? '通话中' : (s.dir === 'in' ? '来电' : '呼叫中');
  }

  function unmount(){
    if(beat){ clearInterval(beat); beat = null; }
    if(raf){ clearInterval(raf); raf = null; }
    if(root && root.parentNode) root.parentNode.removeChild(root);
    root = null; timeEl = null;
  }

  function maybeMount(){
    var s = read();
    if(!s){ if(root) unmount(); return; }
    applyState(s);
    if(root && !beat){
      /* 浮层在 → 这通电话就算活着：每 2 秒刷一次 updatedAt，别的页面据此判断还在通话 */
      beat = setInterval(function(){
        if(!read()){ unmount(); return; }
        update({});
      }, 2000);
      /* 走秒独立跑，1 秒一次，只改文本，不碰 DOM 结构 → 不会闪 */
      raf = setInterval(paint, 1000);
    }
  }

  function boot(){
    maybeMount();
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('storage', function(e){ if(e.key === KEY) maybeMount(); });
  window.addEventListener('wcc-call-change', maybeMount);
  window.addEventListener('focus', maybeMount);
  window.addEventListener('pageshow', maybeMount);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) maybeMount(); });
})();
