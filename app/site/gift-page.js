/* 梦境礼物 · 礼物页 */
(function(){
  'use strict';
  /* 第37轮：统一跳转出口。走 nav.js 的返回栈，目标页才会进栈，
     返回键才能退回真实来源页；nav.js 未加载时回落原生跳转。 */
  function __goSafe(u){
    try{
      if(window.WCCNav && typeof WCCNav.go === 'function'){ WCCNav.go(u); return; }
    }catch(e){}
    location.href = u;
  }

  var $ = function(s){ return document.querySelector(s); };
  var Q = new URLSearchParams(location.search);
  var M = WCCMall, fmt = M.fmt, esc = M.esc;
  if(window.WCCFeatures && !WCCFeatures.guard('gift','梦境礼物')) return;
  var dream = M.currentDream(Q.get('to') || '', Q.get('nm') || '');
  var state = { cat:'全部', price:'全部', kw:'' };

  function toast(t){ WCCMallUI.toast(t); }
  function syncRecip(){
    var a = $('#recAv');
    a.innerHTML = dream.avatar ? '<img src="' + esc(dream.avatar) + '" style="width:100%;height:100%;object-fit:cover">' : esc((dream.name || '梦').slice(-1));
    $('#recName').textContent = dream.name;
    $('#tipName').textContent = dream.name;
  }
  function pool(){
    var list = M.all('gift');
    if(state.cat === '我的上架') list = list.filter(function(p){ return p.custom; });
    else if(state.cat !== '全部') list = list.filter(function(p){ return p.cat === state.cat; });
    if(state.price !== '全部'){
      list = list.filter(function(p){
        if(state.price === 'lt1000') return p.price < 1000;
        if(state.price === 'm1000') return p.price >= 1000 && p.price <= 5000;
        if(state.price === 'gt5000') return p.price > 5000;
        return true;
      });
    }
    if(state.kw){
      var k = state.kw.toLowerCase();
      list = list.filter(function(p){ return (p.name + ' ' + (p.short||'') + ' ' + (p.cat||'') + ' ' + (p.desc||'')).toLowerCase().indexOf(k) >= 0; });
    }
    return list.sort(function(a, b){ return (b.rating || 0) - (a.rating || 0); });
  }
  function link(p){
    return 'product.html?kind=gift&id=' + encodeURIComponent(p.id) + '&gift=1' +
      '&to=' + encodeURIComponent(dream.key) + '&nm=' + encodeURIComponent(dream.name);
  }
  function render(){
    var list = pool();
    $('#gcountN').textContent = list.length;
    $('#gcountCat').textContent = state.cat === '全部' ? '全部' : state.cat;
    $('#grid').innerHTML = list.map(function(p){
      return '<article class="lg" data-id="' + esc(p.id) + '">' +
        '<div class="im">' + (p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy" onerror="this.style.opacity=0">' : '') +
        '<div class="sh"></div>' +
        '<span class="bd">' + esc(p.cat || '心意') + '</span>' +
        (p.custom ? '<span class="cust">我的上架</span>' : (p.online ? '<span class="cust" style="background:rgba(200,168,106,.7)">联网</span>' : '')) + '</div>' +
        '<div class="tx"><div class="nm">' + esc(p.name) + '</div>' +
        '<div class="sub">' + esc(p.short || '') + '</div>' +
        '<div class="pt"><b><small>¥</small>' + fmt(p.price) + '</b><span class="gift">可写祝福</span><span class="sold">已送 ' + esc(p.sold || '0') + '</span></div></div></article>';
    }).join('');
    if(!list.length){
      $('#grid').innerHTML = '<div class="empty">这个品类暂时没有合适的礼物。<br>试试「联网」补货，或自己上架一件。</div>';
    }
    $('#grid').querySelectorAll('.lg').forEach(function(c){
      c.addEventListener('click', function(){
        var p = M.find(c.getAttribute('data-id'));
        if(p) __goSafe(link(p));
      });
    });
  }

  function taBar(info){
    var slot = $('#taSlot');
    if(info){
      slot.innerHTML = '<div class="ta-g"><span class="av">' + (dream.avatar ? '<img src="' + esc(dream.avatar) + '" style="width:100%;height:100%;object-fit:cover">' : esc((dream.name||'梦').slice(-1))) + '</span>' +
        '<div class="tx"><b>' + esc(dream.name) + ' 那边</b>' + esc(info.text) + '</div><button id="taChat">回聊天</button></div>';
      $('#taChat').addEventListener('click', function(){
        __goSafe('chat.html?name=' + encodeURIComponent(dream.key) + '&nm=' + encodeURIComponent(dream.name));
      });
      return;
    }
    slot.innerHTML = '<div class="ta-g"><span class="av">' + (dream.avatar ? '<img src="' + esc(dream.avatar) + '" style="width:100%;height:100%;object-fit:cover">' : esc((dream.name||'梦').slice(-1))) + '</span>' +
      '<div class="tx"><b>' + esc(dream.name) + ' 也会送礼</b>要不要看看 TA 给你留了什么？</div><button id="taAsk">看看</button></div>';
    $('#taAsk').addEventListener('click', function(){
      var info2 = M.dreamAct('gift', dream);
      taBar(info2);
      toast(dream.name + ' 送了你：' + info2.item.name);
    });
  }

  $('#back').addEventListener('click', function(){
    if(window.WCCNav) return window.WCCNav.back('index.html');
    if(history.length > 1) history.back(); else location.href = 'index.html';
  });
  $('#ordBtn').addEventListener('click', function(){ WCCMallUI.orders('gift'); });
  $('#changeTo').addEventListener('click', function(){
    WCCMallUI.dreamPicker(function(d){ dream = d; syncRecip(); }, dream.key);
  });
  $('#pickBtn').addEventListener('click', function(){
    var list = pool();
    if(!list.length) return;
    var p = list[Math.floor(Math.random() * list.length)];
    __goSafe(link(p));
  });
  $('#kw').addEventListener('input', function(){ state.kw = this.value.trim(); render(); });
  $('#blocks').addEventListener('click', function(e){
    var b = e.target.closest('[data-p]'); if(!b) return;
    state.price = b.getAttribute('data-p');
    $('#blocks').querySelectorAll('[data-p]').forEach(function(x){ x.classList.toggle('on', x === b); });
    render();
  });
  $('#cats').addEventListener('click', function(e){
    var b = e.target.closest('[data-c]'); if(!b) return;
    state.cat = b.getAttribute('data-c');
    $('#cats').querySelectorAll('[data-c]').forEach(function(x){ x.classList.toggle('on', x === b); });
    render();
  });
  $('#upBtn').addEventListener('click', function(){
    WCCMallUI.upload('gift', function(p){
      state.cat = '我的上架';
      $('#cats').querySelectorAll('[data-c]').forEach(function(x){
        x.classList.toggle('on', x.getAttribute('data-c') === '我的上架');
      });
      render();
      toast('已上架：' + p.name);
    });
  });
  $('#netBtn').addEventListener('click', function(){
    $('#netMask').classList.add('on');
    $('#netTip').textContent = '正在按「' + (state.cat === '全部' ? '心意' : state.cat) + '」挑选云端礼物';
    M.online('gift', state.cat === '全部' || state.cat === '我的上架' ? '' : state.cat).then(function(r){
      $('#netMask').classList.remove('on');
      render();
      if(r.added && r.added.length) toast('联网上新 ' + r.added.length + ' 件：' + r.added.map(function(a){ return a.name; }).join('、'));
      else toast(r.message || '暂时没有新礼物');
    }).catch(function(){ $('#netMask').classList.remove('on'); toast('联网失败'); });
  });

  syncRecip();
  render();
  taBar(null);
  setTimeout(function(){
    var info = M.autoDream('gift', dream);
    if(info) taBar(info);
  }, 1600);
})();
