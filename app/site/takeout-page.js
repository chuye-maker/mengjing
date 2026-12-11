/* 外卖页 · 附近商家 / 商家菜单 / 给自己或 TA 下单 */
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
  if(window.WCCFeatures && !WCCFeatures.guard('takeout','外卖')) return;
  var toKey = Q.get('to') || '';
  var toName = Q.get('nm') || '';
  var dream = M.currentDream(toKey, toName);
  document.body.classList.add('t-light');
  var state = { filter:'全部', kw:'', tab:'near' };

  function toast(t){ WCCMallUI.toast(t); }
  function addrText(){
    var a = (window.WCCMe ? WCCMe.get().address : '') || '';
    $('#addrTxt').textContent = a || '未填写地址';
  }
  function allItems(){ return M.all('takeout'); }
  function itemMerchant(it){ return it.merchant ? M.merchant(it.merchant) : null; }

  function matchKw(m){
    if(!state.kw) return true;
    var k = state.kw.toLowerCase();
    if((m.name + ' ' + m.cat + ' ' + m.tags.join(' ')).toLowerCase().indexOf(k) >= 0) return true;
    return allItems().some(function(it){ return it.merchant === m.id && (it.name + ' ' + (it.desc||'')).toLowerCase().indexOf(k) >= 0; });
  }
  function filteredMerchants(){
    var list = M.merchants();
    /* 第49轮：新增品类 chip（奶茶 / 蛋糕 / 咖啡 / 炸鸡汉堡 等）按商家 cat 匹配，
       原「15分钟 / 堂食店 / 神券商家」仍按 tags 匹配，新客立减按券文案匹配。 */
    if(state.filter !== '全部') list = list.filter(function(m){
      if(m.cat === state.filter) return true;
      return m.tags.indexOf(state.filter) >= 0 || (state.filter === '新客立减' && /新客/.test(m.coupon));
    });
    list = list.filter(matchKw);
    if(state.tab === 'deal') list = list.slice().sort(function(a, b){ return (b.coupon ? 1 : 0) - (a.coupon ? 1 : 0); });
    return list;
  }
  function filteredItems(){
    var list = allItems();
    if(state.kw){
      var k = state.kw.toLowerCase();
      list = list.filter(function(it){ return (it.name + ' ' + (it.desc||'') + ' ' + it.cat).toLowerCase().indexOf(k) >= 0; });
    }
    if(state.tab === 'deal') list = list.filter(function(it){ return it.was && it.was > it.price; });
    return list;
  }

  function render(){
    var ms = filteredMerchants();
    $('#countTxt').textContent = ms.length + ' 家';
    $('#merchants').innerHTML = ms.map(function(m){
      return '<article class="mcard" data-m="' + esc(m.id) + '">' +
        '<div class="im">' + (m.cover ? '<img src="' + esc(m.cover) + '" alt="" loading="lazy">' : '') + (m.tags.indexOf('神券商家') >= 0 ? '<span class="tag">神券</span>' : '') + '</div>' +
        '<div class="in"><div class="nm">' + esc(m.name) + '</div>' +
        '<div class="sub"><span class="k">' + esc(m.monthly) + '</span><span class="w">' + esc(m.tags[0] || '') + '</span><span>' + esc(m.tags[1] || '') + '</span></div>' +
        '<div class="mid"><span class="r">' + esc(m.rating) + ' 分</span><span>' + esc(m.per) + '</span><span>' + esc(m.deliver) + '</span><span>' + esc(m.dist) + '</span><span class="e">' + esc(m.eta) + '</span></div>' +
        '<div class="tags">' + m.tags.slice(1).map(function(t){ return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<div class="coupon">' + esc(m.coupon) + '</div></div>' +
        '<button class="go" data-open="' + esc(m.id) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg></button></article>';
    }).join('');
    $('#empty').innerHTML = ms.length ? '' : '<div class="empty">这一带暂时没有符合条件的商家。<br>试试清空筛选，或者点「联网」补几家。</div>';

    var its = filteredItems().slice(0, 6);
    $('#items').innerHTML = its.map(function(it){
      var m = itemMerchant(it);
      return '<article class="mcard" data-it="' + esc(it.id) + '" style="align-items:flex-start">' +
        '<div class="im">' + (it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy">' : '') + '</div>' +
        '<div class="in"><div class="nm">' + esc(it.name) + '</div>' +
        '<div class="mid"><span class="r">¥' + fmt(it.price) + '</span>' + (it.was ? '<span style="text-decoration:line-through;color:var(--c-text-3)">¥' + fmt(it.was) + '</span>' : '') + '<span>' + esc((m && m.name) || '自己上架') + '</span></div>' +
        '<div class="d" style="font-size:10.5px;color:#7b7f87;margin-top:5px;line-height:1.6">' + esc(it.short || '') + '</div>' +
        '<div class="tags">' + (it.tags || []).slice(0, 2).map(function(t){ return '<span>' + esc(t) + '</span>'; }).join('') + '</div></div>' +
        '<span style="font-size:11px;color:#c46a00;align-self:center;flex:0 0 auto">去看看 ›</span></article>';
    }).join('');

    $('#merchants').querySelectorAll('[data-m],[data-open]').forEach(function(el){
      if(el.tagName === 'ARTICLE'){
        el.addEventListener('click', function(){ openMenu(M.merchant(el.getAttribute('data-m'))); });
      }
    });
    $('#merchants').querySelectorAll('[data-open]').forEach(function(b){
      b.addEventListener('click', function(e){ e.stopPropagation(); openMenu(M.merchant(b.getAttribute('data-open'))); });
    });
    $('#items').querySelectorAll('[data-it]').forEach(function(c){
      c.addEventListener('click', function(){
        __goSafe('product.html?kind=takeout&id=' + encodeURIComponent(c.getAttribute('data-it')) +
          (toKey ? '&to=' + encodeURIComponent(toKey) + '&nm=' + encodeURIComponent(toName || dream.name) : ''));
      });
    });
  }

  /* 商家菜单浮层 */
  function openMenu(m){
    if(!m) return;
    var sel = {};
    var items = M.all('takeout').filter(function(it){ return it.merchant === m.id; });
    var ui = WCCMallUI.open(
      '<div class="mui-grab"></div>' +
      '<div class="mui-h"><div style="width:44px;height:44px;border-radius:11px;overflow:hidden;background:#2a2c31;flex:0 0 auto"><img src="' + esc(m.cover) + '" style="width:100%;height:100%;object-fit:cover"></div>' +
      '<div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:650">' + esc(m.name) + '</div>' +
      '<div style="font-size:10.5px;color:#8f939b;margin-top:4px">' + esc(m.rating) + ' 分 · ' + esc(m.monthly) + ' · ' + esc(m.eta) + ' · ' + esc(m.dist) + '</div></div>' +
      '<button class="mui-x" data-mui-close>×</button></div>' +
      '<div class="mui-p">' + esc(m.notice) + '</div>' +
      '<div data-menu></div>' +
      '<div class="mui-foot" data-mfoot></div>',
      { onMount: function(api){ paint(api); } }
    );

    function paint(api){
      var menu = api.sheet.querySelector('[data-menu]');
      var foot = api.sheet.querySelector('[data-mfoot]');
      menu.innerHTML = items.map(function(it){
        var q = sel[it.id] || 0;
        return '<div class="menu-line" data-id="' + esc(it.id) + '">' +
          '<div class="im">' + (it.img ? '<img src="' + esc(it.img) + '" alt="">' : '') + '</div>' +
          '<div class="m"><div class="n">' + esc(it.name) + '</div><div class="d">' + esc(it.desc || '') + '</div>' +
          '<div class="pr">¥' + fmt(it.price) + (it.was ? ' <span style="font-size:10px;color:#6e727a;font-weight:400;text-decoration:line-through">¥' + fmt(it.was) + '</span>' : '') + '</div></div>' +
          '<div class="stp"><button class="minus' + (q ? ' on' : '') + '" data-minus>−</button><span class="num">' + q + '</span><button class="plus" data-plus>＋</button></div></div>';
      }).join('');
      if(!items.length) menu.innerHTML = '<div class="mui-empty">这家店还没有上架菜品。<br>可以去「上架菜品」自己放一份。</div>';
      var list = Object.keys(sel).map(function(id){ return M.lineOf(id, sel[id]); }).filter(Boolean);
      var total = M.sum(list);
      var count = list.reduce(function(a, l){ return a + l.qty; }, 0);
      foot.innerHTML = '<div class="mui-sum">已选 ' + count + ' 件 <b>¥' + fmt(total) + '</b></div>' +
        '<div class="mui-acts"><button class="mui-btn ghost" data-mui-close>再看看</button>' +
        '<button class="mui-btn ' + (count ? '' : '') + '" data-go' + (count ? '' : ' disabled') + '>去结算</button></div>' +
        '<div class="mui-foot-note">起送 ' + esc(m.per) + ' · ' + esc(m.deliver) + '。也可以点给 TA。</div>';
      menu.querySelectorAll('[data-plus]').forEach(function(b){
        b.addEventListener('click', function(){
          var id = b.closest('.menu-line').getAttribute('data-id');
          sel[id] = (sel[id] || 0) + 1; paint(api);
        });
      });
      menu.querySelectorAll('[data-minus]').forEach(function(b){
        b.addEventListener('click', function(){
          var id = b.closest('.menu-line').getAttribute('data-id');
          sel[id] = Math.max(0, (sel[id] || 0) - 1);
          if(!sel[id]) delete sel[id];
          paint(api);
        });
      });
      var go = foot.querySelector('[data-go]');
      if(go) go.addEventListener('click', function(){
        var list2 = Object.keys(sel).map(function(id){ return M.lineOf(id, sel[id]); }).filter(Boolean);
        if(!list2.length){ toast('先选一两样'); return; }
        ui.close();
        WCCMallUI.checkout({ mode:'takeout', lines:list2, merchant:m, to:'me', dream:dream,
          onDone:function(){ render(); } });
      });
    }
  }

  function taBar(info){
    var slot = $('#taSlot');
    if(info){
      slot.innerHTML = '<div class="ta-bar"><span class="av">' + (dream.avatar ? '<img src="' + esc(dream.avatar) + '" style="width:100%;height:100%;object-fit:cover">' : esc((dream.name||'梦').slice(-1))) + '</span>' +
        '<div class="tx"><b>' + esc(dream.name) + ' 那边</b>' + esc(info.text) + '</div><button id="taChat">回聊天</button></div>';
      $('#taChat').addEventListener('click', function(){
        __goSafe('chat.html?name=' + encodeURIComponent(dream.key) + '&nm=' + encodeURIComponent(dream.name));
      });
      return;
    }
    slot.innerHTML = '<div class="ta-bar"><span class="av">' + (dream.avatar ? '<img src="' + esc(dream.avatar) + '" style="width:100%;height:100%;object-fit:cover">' : esc((dream.name||'梦').slice(-1))) + '</span>' +
      '<div class="tx"><b>' + esc(dream.name) + ' 也在点外卖</b>让 TA 也给你点一份，送到聊天里。</div><button id="taAsk">让 TA 点</button></div>';
    $('#taAsk').addEventListener('click', function(){
      var info2 = M.dreamAct('takeout', dream);
      taBar(info2);
      toast(dream.name + ' 给你点了一份：' + info2.item.name);
    });
  }

  /* 事件 */
  $('#back').addEventListener('click', function(){
    if(window.WCCNav) return window.WCCNav.back('index.html');
    if(history.length > 1) history.back(); else location.href = 'index.html';
  });
  $('#addrEdit').addEventListener('click', function(){ WCCMallUI.address(addrText); });
  $('#addrTxt').addEventListener('click', function(){ WCCMallUI.address(addrText); });
  $('#searchGo').addEventListener('click', function(){
    state.kw = $('#kw').value.trim(); render();
    toast(state.kw ? '搜索：' + state.kw : '显示附近全部商家');
  });
  $('#kw').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ $('#searchGo').click(); this.blur(); } });
  $('#kw').addEventListener('input', function(){ if(!this.value.trim()){ state.kw = ''; render(); } });

  $('#ttabs').addEventListener('click', function(e){
    var b = e.target.closest('[data-t]'); if(!b) return;
    state.tab = b.getAttribute('data-t');
    $('#ttabs').querySelectorAll('[data-t]').forEach(function(x){ x.classList.toggle('on', x === b); });
    render();
    toast(state.tab === 'deal' ? '特价外卖：带券与折扣的商家排前面' : '附近商家');
  });

  $('#filters').addEventListener('click', function(e){
    var b = e.target.closest('[data-f]'); if(!b) return;
    state.filter = b.getAttribute('data-f');
    $('#filters').querySelectorAll('[data-f]').forEach(function(x){ x.classList.toggle('on', x === b); });
    render();
  });

  $('#upBtn').addEventListener('click', function(){
    WCCMallUI.upload('takeout', function(p){
      render();
      toast('已上架：' + p.name + '，在「随手点点」里');
    });
  });

  $('#netBtn').addEventListener('click', function(){
    $('#netMask').classList.add('on');
    $('#netTip').textContent = '正在按「' + (state.filter === '全部' ? '附近' : state.filter) + '」补充外卖';
    M.online('takeout').then(function(r){
      $('#netMask').classList.remove('on');
      render();
      if(r.added && r.added.length) toast('联网上新 ' + r.added.length + ' 道：' + r.added.map(function(a){ return a.name; }).join('、'));
      else toast(r.message || '附近暂时没有新商家');
    }).catch(function(){ $('#netMask').classList.remove('on'); toast('联网失败'); });
  });

  $('#moreBtn').addEventListener('click', function(){
    var its = allItems();
    /* 自己上架的菜永远留在这一栏，不会因为随机换一批而消失 */
    var mine = its.filter(function(it){ return it.custom; });
    var rest = its.filter(function(it){ return !it.custom; }).sort(function(){ return Math.random() - .5; });
    var pick = mine.concat(rest).slice(0, 6);
    $('#items').innerHTML = pick.map(function(it){
      var m = itemMerchant(it);
      return '<article class="mcard" data-it="' + esc(it.id) + '">' +
        '<div class="im">' + (it.img ? '<img src="' + esc(it.img) + '" alt="">' : '') + '</div>' +
        '<div class="in"><div class="nm">' + esc(it.name) + '</div><div class="mid"><span class="r">¥' + fmt(it.price) + '</span><span>' + esc((m && m.name) || '') + '</span></div>' +
        '<div class="tags">' + (it.tags || []).slice(0, 2).map(function(t){ return '<span>' + esc(t) + '</span>'; }).join('') + '</div></div>' +
        '<span style="font-size:11px;color:#c46a00;align-self:center">去看看 ›</span></article>';
    }).join('');
    $('#items').querySelectorAll('[data-it]').forEach(function(c){
      c.addEventListener('click', function(){
        __goSafe('product.html?kind=takeout&id=' + encodeURIComponent(c.getAttribute('data-it')) +
          (toKey ? '&to=' + encodeURIComponent(toKey) + '&nm=' + encodeURIComponent(toName || dream.name) : ''));
      });
    });
    toast('换了一批');
  });

  /* 底部 tab */
  $('#tbRefresh').addEventListener('click', function(){
    render();
    toast('已刷新附近商家');
    if(Math.random() < 0.5){ var info = M.autoDream('takeout', dream); if(info) taBar(info); }
  });
  $('#tbCoupon').addEventListener('click', function(){
    var got = M.couponClaimed(M.coupon('food'));
    WCCMallUI.open('<div class="mui-grab"></div><div class="mui-h"><h3>外卖神券</h3><button class="mui-x" data-mui-close>×</button></div>' +
      '<div class="mui-p">每天可领一张，满 30 减 6。结算页会自动抵扣，付款后核销。</div>' +
      '<div class="mui-line"><div class="mui-thumb ph" style="color:#ffd76b;font-size:15px">券</div><div class="mui-lm"><div class="mui-ln">外卖神券 6 元</div><div class="mui-ls">满 30 可用 · 当日有效</div></div>' +
      '<button class="mui-btn sm ' + (got ? 'ghost' : '') + '" id="getCoupon"' + (got ? ' disabled' : '') + '>' + (got ? '已领取' : '领取') + '</button></div>' +
      '<div class="mui-line"><div class="mui-thumb ph" style="color:#7fe0a8;font-size:15px">减</div><div class="mui-lm"><div class="mui-ln">新客立减 12 元</div><div class="mui-ls">首单可用 · 部分商家</div></div><span style="font-size:11px;color:#7fe0a8">自动匹配</span></div>' +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>关闭</button></div></div>');
    var b = document.getElementById('getCoupon');
    if(b && !got) b.addEventListener('click', function(){
      M.claimCoupon('food');
      b.textContent = '已领取'; b.disabled = true; b.classList.add('ghost'); toast('神券已领取，结算自动抵扣');
    });
  });
  $('#tbOrders').addEventListener('click', function(){ WCCMallUI.orders('takeout'); });
  $('#tbMe').addEventListener('click', function(){
    WCCMallUI.open('<div class="mui-grab"></div><div class="mui-h"><h3>我的外卖</h3><button class="mui-x" data-mui-close>×</button></div>' +
      '<div class="mui-row"><div class="t">收货地址</div><div class="v" id="meAddr">' + esc((window.WCCMe ? WCCMe.get().address : '') || '未填写') + '</div><button class="mui-btn sm ghost" id="meAddrEdit">修改</button></div>' +
      '<div class="mui-row"><div class="t">零钱</div><div class="v">¥' + fmt(WCCWallet.balance()) + '</div><button class="mui-btn sm ghost" id="meRech">充值</button></div>' +
      '<div class="mui-row"><div class="t">订单</div><div class="v">共 ' + M.orders().filter(function(o){ return o.mode === 'takeout'; }).length + ' 笔</div><button class="mui-btn sm ghost" id="meOrd">查看</button></div>' +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>关闭</button></div></div>');
    document.getElementById('meAddrEdit').addEventListener('click', function(){ WCCMallUI.address(addrText); });
    document.getElementById('meRech').addEventListener('click', function(){ WCCMallUI.recharge(); });
    document.getElementById('meOrd').addEventListener('click', function(){ WCCMallUI.orders('takeout'); });
  });

  addrText();
  render();
  taBar(null);
  setTimeout(function(){
    var info = M.autoDream('takeout', dream);
    if(info) taBar(info);
  }, 1600);
})();
