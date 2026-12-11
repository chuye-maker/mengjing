/* 第二十轮新增：拉黑的双向解除
   · 我把梦角拉黑 → 他有一定几率主动「申请解除拉黑」，我可以同意或拒绝
   · 我被梦角拉黑 → 我可以向他申请解除，他可能同意也可能拒绝
   独立文件，只通过 window.__chat 与聊天页对接，不改 chat.html 既有逻辑。 */
(function(){
  'use strict';
  var C = window.__chat;
  if(!C || typeof C.rel !== 'function') return;
  var rel = C.rel();
  if(!rel) return;

  /* 读回「被对方拉黑」（chat.html 原本只存三种关系，这里补第四种） */
  if(rel.blockedByPeer === undefined){
    try{
      var saved = JSON.parse(localStorage.getItem('wechat_rel_' + C.key) || '{}') || {};
      rel.blockedByPeer = !!saved.blockedByPeer;
    }catch(e){ rel.blockedByPeer = false; }
  }

  function save(){
    try{ localStorage.setItem('wechat_rel_' + C.key, JSON.stringify(rel)); }catch(e){}
  }
  function nm(){ return C.name || '他'; }
  function sys(t){ try{ C.push({ type:'sys', text:t }); }catch(e){} }
  function resync(){ try{ C.resyncRel(); }catch(e){} decorate(); }

  var tEl = null, tT = null;
  function toast(t){
    if(!tEl){
      tEl = document.createElement('div');
      tEl.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:rgba(0,0,0,.82);color:#fff;font-size:12px;padding:9px 14px;border-radius:9px;z-index:3000;opacity:0;transition:.2s;max-width:80%;text-align:center';
      document.body.appendChild(tEl);
    }
    tEl.textContent = t; tEl.style.opacity = '1';
    clearTimeout(tT); tT = setTimeout(function(){ tEl.style.opacity = '0'; }, 1700);
  }

  var css = '.brl-mask{position:fixed;inset:0;z-index:2600;background:rgba(0,0,0,.52);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:26px}'
    + '.brl-card{width:100%;max-width:340px;background:#1b1c1f;border-radius:18px;padding:20px 18px 14px;color:#e9eaed;border:.5px solid rgba(255,255,255,.1);box-shadow:0 18px 48px rgba(0,0,0,.5)}'
    + '.brl-card h4{margin:0 0 8px;font-size:15.5px;font-weight:650;line-height:1.5}'
    + '.brl-card p{margin:0 0 16px;font-size:12.5px;line-height:1.8;color:#a9adb4}'
    + '.brl-row{display:flex;gap:9px}.brl-row button{flex:1;height:42px;border-radius:11px;font-size:13px;border:.5px solid rgba(255,255,255,.12);background:#25272b;color:#e9eaed}'
    + '.brl-row button.main{background:#07c160;border:0;color:#fff;font-weight:600}'
    + '.brl-row button.deny{color:#ff9b8f}';
  try{ var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }catch(e){}

  function ask(o){
    var m = document.createElement('div'); m.className = 'brl-mask';
    m.innerHTML = '<div class="brl-card"><h4>' + esc(o.title) + '</h4><p>' + o.desc + '</p>'
      + '<div class="brl-row"><button class="deny" data-no>' + esc(o.no || '先不理') + '</button>'
      + '<button class="main" data-yes>' + esc(o.yes || '同意') + '</button></div></div>';
    document.body.appendChild(m);
    m.addEventListener('click', function(e){
      if(e.target === m){ m.remove(); if(o.onNo) o.onNo(); return; }
      if(e.target.closest('[data-no]')){ m.remove(); if(o.onNo) o.onNo(); return; }
      if(e.target.closest('[data-yes]')){ m.remove(); if(o.onYes) o.onYes(); }
    });
  }

  /* ---------- 提示条：被拉黑时给出「申请解除」入口 ---------- */
  function decorate(){
    var bar = document.getElementById('tipbar');
    if(!bar) return;
    if(rel.blockedByPeer){
      if(bar.getAttribute('data-brl') === '1') return;
      bar.setAttribute('data-brl', '1');
      bar.innerHTML = '<b>你已被 ' + esc(nm()) + ' 拉黑</b> · 点这里申请解除拉黑';
      bar.classList.add('show');
      bar.style.cursor = 'pointer';
      return;
    }
    if(bar.getAttribute('data-brl') === '1'){
      bar.removeAttribute('data-brl');
      bar.style.cursor = '';
    }
  }

  document.addEventListener('click', function(e){
    var bar = e.target.closest && e.target.closest('#tipbar');
    if(!bar || !rel.blockedByPeer) return;
    ask({
      title: '向 ' + nm() + ' 申请解除拉黑',
      desc: '你被对方拉黑了，可以发一条申请过去。<br>他会不会同意，要看他的心情——不保证。',
      yes: '发送申请',
      no: '算了',
      onYes: function(){
        sys('你向 ' + nm() + ' 发送了「申请解除拉黑」。');
        var p = 0.45;                       /* 同意概率 */
        if((rel.anger || 0) >= 20) p = 0.2;
        setTimeout(function(){
          if(Math.random() < p){
            rel.blockedByPeer = false; rel.anger = 0; save(); resync();
            sys('对方同意了你的申请，已解除拉黑，你们可以继续聊天了。');
          }else{
            rel.anger = (rel.anger || 0) + 2; save();
            sys('对方拒绝了你的解除申请，看起来气还没消。');
          }
        }, 1400);
      }
    });
  }, true);

  /* ---------- 菜单里补一个真正的拉黑开关 ---------- */
  var menu = document.getElementById('menu');
  if(menu){
    var item = document.createElement('div');
    item.className = 'menu-item'; item.setAttribute('data-brl', '1');
    item.innerHTML = '拉黑 / 移出黑名单<span class="chk" id="brlChk"></span>';
    menu.appendChild(item);
    function paintChk(){
      var c = document.getElementById('brlChk');
      if(c) c.textContent = rel.blockedByMe ? '已拉黑' : '';
    }
    paintChk();
    item.addEventListener('click', function(){
      if(!rel.blockedByMe){
        rel.blockedByMe = true; rel.blockedByMeAt = Date.now(); save(); resync(); paintChk();
        toast('已加入黑名单');
        /* 他有一定几率过一会儿来「申请解除」 */
        if(Math.random() < 0.6){
          var wait = 12000 + Math.floor(Math.random() * 30000);
          setTimeout(function(){
            if(!rel.blockedByMe) return;          /* 我已经自己放出来了 */
            ask({
              title: '「' + nm() + '」申请解除拉黑',
              desc: '他发现发不出消息了。<br>「你把我放出来好不好？我不会再那样了。」',
              yes: '解除拉黑',
              no: '继续关着',
              onYes: function(){
                rel.blockedByMe = false; save(); resync(); paintChk();
                sys('你已经把 ' + nm() + ' 从黑名单里放出来了。');
              },
              onNo: function(){ sys(nm() + ' 又发了两条消息，全部被拦截。'); }
            });
          }, wait);
        }
      }else{
        rel.blockedByMe = false; save(); resync(); paintChk();
        toast('已移出黑名单');
      }
    });
  }

  /* ---------- 被梦角拉黑：偶发事件 ---------- */
  try{
    if(!rel.blockedByPeer && !rel.blockedByMe && !rel.deletedByMe){
      var p0 = (rel.anger || 0) >= 8 ? 0.10 : 0.015;
      if(Math.random() < p0){
        setTimeout(function(){
          rel.blockedByPeer = true; rel.blockedByPeerAt = Date.now(); save(); resync();
          sys(nm() + ' 把你拉黑了。你暂时发不出消息，可以点上方提示条申请解除。');
        }, 6000 + Math.floor(Math.random() * 8000));
      }
    }
  }catch(e){}

  /* 聊天页随时会重刷提示条，这里补一层兜底 */
  setInterval(decorate, 1200);
  decorate();

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }

  window.WCCBlockRel = {
    state: function(){ return { blockedByMe: !!rel.blockedByMe, blockedByPeer: !!rel.blockedByPeer }; },
    block: function(){ rel.blockedByMe = true; save(); resync(); },
    unblock: function(){ rel.blockedByMe = false; save(); resync(); },
    peerBlock: function(){ rel.blockedByPeer = true; save(); resync(); },
    peerUnblock: function(){ rel.blockedByPeer = false; save(); resync(); },
    apply: function(){ var b = document.getElementById('tipbar'); if(b) b.click(); }
  };
})();