/* 小店与卡包 · 页面逻辑 */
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
  var $$ = function(s){ return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var Q = new URLSearchParams(location.search);
  var toKey = Q.get('to') || '';
  var toName = Q.get('nm') || '';
  var M = WCCMall, fmt = M.fmt, esc = M.esc;
  if(window.WCCFeatures && !WCCFeatures.guard('mall','商城')) return;
  var dream = M.currentDream(toKey, toName);
  var state = { tab:'rec', cat:'全部', kw:'' };
  /* 第49轮：用户要求商城品类再多一些（生活用品 / 服饰 / 数码 / 鞋帽 / 包 / 美妆护肤）。
     保留原有分类与「我的上架」，只做追加，不动原有顺序。 */
  var CATS = ['全部','居家','食品','香氛','配饰','礼品',
              '生活用品','服饰','数码','鞋帽','包','美妆护肤','我的上架'];

  function toast(t){ WCCMallUI.toast(t); }
  function signRec(){
    try{ return JSON.parse(localStorage.getItem('wcc_mall_sign') || '{}'); }catch(e){ return {}; }
  }
  function todayStr(){ return new Date().toISOString().slice(0,10); }
  function syncSign(){
    var el = $('#signHot'); if(!el) return;
    var signed = signRec().last === todayStr();
    el.textContent = signed ? '已签到' : '待签到';
    el.style.background = signed ? 'rgba(7,193,96,.72)' : '#ff5b45';
  }
  function syncWalletBadge(){
    var n = 0;
    ['wcc_coupon_new','wcc_coupon_food','wcc_coupon_gift'].forEach(function(k){ if(localStorage.getItem(k) === '1') n++; });
    var b = $('#icoWallet');
    var old = b.querySelector('.cbdg'); if(old) old.remove();
    if(!n) return;
    var s = document.createElement('span');
    s.className = 'cbdg'; s.textContent = n;
    s.style.cssText = 'position:absolute;top:2px;right:calc(50% - 30px);font-size:9px;color:#fff;background:#ff5b45;border-radius:7px;padding:1px 4px;line-height:1.4';
    b.appendChild(s);
  }
  function pimg(p){
    return p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy" onerror="this.style.opacity=0">' : '<div class="ph">◻</div>';
  }
  function link(p){
    return 'product.html?kind=' + encodeURIComponent(p.kind) + '&id=' + encodeURIComponent(p.id) +
      (toKey ? '&to=' + encodeURIComponent(toKey) + '&nm=' + encodeURIComponent(toName || dream.name) : '') +
      (p.kind === 'gift' ? '&gift=1' : '');
  }

  function syncBadge(){
    var n = M.cartCount();
    var b = $('#dotCart').querySelector('.bdg');
    if(!n){ if(b) b.remove(); return; }
    if(!b){ b = document.createElement('span'); b.className = 'bdg'; $('#dotCart').appendChild(b); }
    b.textContent = n > 99 ? '99+' : n;
  }

  function pool(){
    var list = M.all('mall');
    if(state.tab === 'subsidy') list = list.filter(function(p){ return (p.tags||[]).some(function(t){ return /补贴|包邮|直降|立减/.test(t); }); });
    if(state.tab === 'anchor') list = list.filter(function(p){ return (p.tags||[]).some(function(t){ return /限量|招牌|专柜|中古/.test(t); }); });
    if(state.cat === '我的上架') list = list.filter(function(p){ return p.custom; });
    else if(state.cat !== '全部') list = list.filter(function(p){ return p.cat === state.cat; });
    if(state.kw){
      var k = state.kw.toLowerCase();
      list = list.filter(function(p){
        return (p.name + ' ' + (p.short||'') + ' ' + (p.cat||'') + ' ' + (p.desc||'')).toLowerCase().indexOf(k) >= 0;
      });
    }
    return list;
  }

  function renderFeat(){
    var p = M.find('m_china');
    var fav = localStorage.getItem('wcc_mall_fav') === '1';
    $('#featBody').innerHTML =
      '<div class="pic">' + (p.img ? '<img src="' + esc(p.img) + '" alt="">' : '') + '</div>' +
      '<div class="meta"><div class="nm">【官方补贴】' + esc(p.name) + '</div>' +
      '<div class="rv">' + esc(p.sold) + ' 个资深买家好评 · ' + esc(p.rating) + ' 分</div>' +
      '<div class="bottom"><div class="price"><small>¥</small>' + fmt(p.price) + '<span class="new">新客价</span></div>' +
      '<div class="acts"><button class="heart' + (fav ? ' on' : '') + '" id="favBtn"><svg viewBox="0 0 24 24" fill="' + (fav ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.7"><path d="M12 20.4s-7.6-4.6-7.6-10A4.3 4.3 0 0112 7.4a4.3 4.3 0 017.6 3c0 5.4-7.6 10-7.6 10z" stroke-linejoin="round"/></svg></button>' +
      '<button class="buy" id="featBuy">购买</button></div></div></div>';
    $('#featDesc').textContent = p.desc;
    $('#favBtn').addEventListener('click', function(){
      var on = localStorage.getItem('wcc_mall_fav') === '1';
      localStorage.setItem('wcc_mall_fav', on ? '0' : '1');
      renderFeat();
      toast(on ? '已取消收藏' : '已收藏，慢慢看');
    });
    $('#featBuy').addEventListener('click', function(){
      WCCMallUI.checkout({ mode:'mall', lines:[M.lineOf(p.id, 1)], to:'me', dream:dream,
        onDone:function(){ syncBadge(); renderGrid(); } });
    });
  }

  function renderChips(){
    $('#chips').innerHTML = CATS.map(function(c){
      return '<button class="chip' + (state.cat === c ? ' on' : '') + '" data-cat="' + c + '">' + c + '</button>';
    }).join('') + '<span class="sp"></span>';
    $('#chips').querySelectorAll('[data-cat]').forEach(function(b){
      b.addEventListener('click', function(){ state.cat = b.getAttribute('data-cat'); renderChips(); renderGrid(); });
    });
  }

  function syncTabs(){
    $$('#tabs [data-tab]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-tab') === state.tab); });
  }

  function renderGrid(){
    var list = pool();
    $('#grid').innerHTML = list.map(function(p){
      return '<article class="gcard" data-id="' + esc(p.id) + '">' +
        '<div class="pic">' + pimg(p) +
        (p.custom ? '<span class="corner">我的上架</span>' : (p.online ? '<span class="corner">联网上新</span>' : (p.cat === '香氛' ? '<span class="corner">专柜正品</span>' : ''))) +
        '<button class="add" data-add="' + esc(p.id) + '" title="加入购物车"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button></div>' +
        '<div class="txt"><div class="nm">' + esc(p.name) + '</div>' +
        (p.tags && p.tags[0] ? '<span class="tag">' + esc(p.tags[0]) + '</span>' : '<span class="tag" style="opacity:.55">' + esc(p.cat || '') + '</span>') +
        '<div class="b"><span class="p"><small>¥</small>' + fmt(p.price) + '</span><span class="sold">已售 ' + esc(p.sold || '0') + '</span></div></div></article>';
    }).join('');
    $('#gridEmpty').innerHTML = list.length ? '' : '<div class="empty">没有搜到对应的商品。<br>换个词，或者点右上角「联网补货」。</div>';
    $('#grid').querySelectorAll('.gcard').forEach(function(c){
      c.addEventListener('click', function(e){
        if(e.target.closest('[data-add]')) return;
        var p = M.find(c.getAttribute('data-id'));
        if(p) __goSafe(link(p));
      });
    });
    $('#grid').querySelectorAll('[data-add]').forEach(function(b){
      b.addEventListener('click', function(e){
        e.stopPropagation();
        var r = M.cartAdd(b.getAttribute('data-add'), 1);
        if(r.ok){ toast('已加入购物车'); syncBadge(); }
        else toast(r.message || '加入失败');
      });
    });
  }

  function showTa(info){
    if(!info) return;
    $('#taSlot').innerHTML = '<div class="ta-card"><span class="av">' + (dream.avatar ? '<img src="' + esc(dream.avatar) + '" style="width:100%;height:100%;object-fit:cover">' : esc((dream.name||'梦').slice(-1))) + '</span>' +
      '<div class="tx"><b>' + esc(dream.name) + ' 那边</b>' + esc(info.text) + '</div>' +
      '<button data-go>看看</button></div>';
    $('#taSlot').querySelector('[data-go]').addEventListener('click', function(){
      var p = info.item;
      if(p) __goSafe('product.html?kind=' + (p.kind || 'mall') + '&id=' + encodeURIComponent(p.id));
    });
  }

  function openCart(){
    WCCMallUI.cartSheet({ toKey:dream.key, toName:dream.name, onDone:function(){ syncBadge(); renderGrid(); } });
  }

  $('#back').addEventListener('click', function(){
    if(window.WCCNav) return window.WCCNav.back('index.html');
    if(history.length > 1) history.back(); else location.href = 'index.html';
  });
  $('#dotCart').addEventListener('click', openCart);
  $('#icoCart').addEventListener('click', openCart);
  $('#icoOrders').addEventListener('click', function(){ WCCMallUI.orders(); });
  $('#bell').addEventListener('click', function(){ WCCMallUI.orders(); });

  $('#icoWallet').addEventListener('click', function(){
    var COUPONS = ['new','food','gift'];
    WCCMallUI.open('<div class="mui-grab"></div><div class="mui-h"><h3>卡包</h3><button class="mui-x" data-mui-close>×</button></div>' +
      '<div class="mui-p">领到的券会真的在结算页抵扣，付款后自动核销。</div>' +
      COUPONS.map(function(key){
        var c = M.coupon(key);
        var got = M.couponClaimed(c);
        return '<div class="mui-line"><div class="mui-thumb ph" style="font-size:15px;color:#ffb27a">券</div><div class="mui-lm"><div class="mui-ln">' + esc(c.name) + '</div><div class="mui-ls">' + esc(c.short) + '</div></div>' +
          '<button class="mui-btn sm ' + (got ? 'ghost' : '') + '" data-coupon="' + key + '" data-cname="' + esc(c.name) + '"' + (got ? ' disabled' : '') + '>' + (got ? '已领取' : '领取') + '</button></div>';
      }).join('') +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>关闭</button></div></div>');
    $$('.mui-mask [data-coupon]').forEach(function(b){
      b.addEventListener('click', function(){
        var key = b.getAttribute('data-coupon');
        M.claimCoupon(key);
        b.textContent = '已领取'; b.disabled = true; b.classList.add('ghost');
        syncWalletBadge();
        toast('已领取：' + b.getAttribute('data-cname') + '，结算时可用');
      });
    });
  });

  $('#icoFlash').addEventListener('click', function(){
    var flash = M.all('mall').filter(function(p){ return /补贴|限量|招牌/.test((p.tags||[]).join(' ')); }).slice(0, 3);
    WCCMallUI.open('<div class="mui-grab"></div><div class="mui-h"><h3>限时秒杀 · 20:00 场</h3><button class="mui-x" data-mui-close>×</button></div>' +
      '<div class="mui-p">每天 20:00 开抢。以下为今晚场次的演示选品。</div>' +
      flash.map(function(p){
        return '<div class="mui-line"><img class="mui-thumb" src="' + esc(p.img) + '" alt=""><div class="mui-lm"><div class="mui-ln">' + esc(p.name) + '</div><div class="mui-ls">秒杀参考价 ¥' + fmt(p.price * 0.88) + ' · 原价 ¥' + fmt(p.price) + '</div></div>' +
          '<button class="mui-btn sm" data-flash="' + esc(p.id) + '">去看看</button></div>';
      }).join('') +
      '<div class="mui-foot-note">秒杀为演示文案，实际价格以下单页为准。</div>');
    $$('.mui-mask [data-flash]').forEach(function(b){
      b.addEventListener('click', function(){ __goSafe('product.html?kind=mall&id=' + encodeURIComponent(b.getAttribute('data-flash'))); });
    });
  });

  $('#icoSign').addEventListener('click', function(){
    var today = todayStr();
    var rec = signRec();
    var signed = rec.last === today;
    var days = signed ? (rec.days || 1) : (rec.last === new Date(Date.now() - 864e5).toISOString().slice(0,10) ? (rec.days || 1) : 0);
    WCCMallUI.open('<div class="mui-grab"></div><div class="mui-h"><h3>签到和补贴</h3><button class="mui-x" data-mui-close>×</button></div>' +
      '<div class="mui-p">每天签到领 0.88 元零钱补贴；连续签到第 7 天额外 5 元。</div>' +
      '<div class="mui-line"><div class="mui-thumb ph" style="color:#7fe0a8">签</div><div class="mui-lm"><div class="mui-ln">今日签到</div><div class="mui-ls">' + (signed ? '今天已签到，已连续 ' + days + ' 天' : '还差一步，点右边领取') + '</div></div>' +
      '<button class="mui-btn sm ' + (signed ? 'ghost' : '') + '" id="doSign"' + (signed ? ' disabled' : '') + '>' + (signed ? '已签到' : '签到') + '</button></div>' +
      '<div class="mui-line"><div class="mui-thumb ph" style="color:#ffb27a">补</div><div class="mui-lm"><div class="mui-ln">平台补贴</div><div class="mui-ls">新客首单至高立减 8 元，结算页会提示补贴额度</div></div></div>' +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>关闭</button></div></div>');
    var btn = document.getElementById('doSign');
    if(btn && !signed) btn.addEventListener('click', function(){
      var r = WCCWallet.recharge(0.88, '签到补贴');
      if(!r.ok){ toast(r.message); return; }
      var d = (rec.last === new Date(Date.now() - 864e5).toISOString().slice(0,10)) ? Math.min(7, (rec.days || 1) + 1) : 1;
      localStorage.setItem('wcc_mall_sign', JSON.stringify({ last: today, days: d }));
      btn.textContent = '已签到'; btn.disabled = true; btn.classList.add('ghost');
      syncSign();
      toast('签到成功 +¥0.88，连续 ' + d + ' 天');
      if(d >= 7) WCCWallet.recharge(5, '连续签到奖励');
    });
  });

  $('#cam').addEventListener('click', function(){
    WCCMallUI.upload('mall', function(){ state.cat = '我的上架'; state.tab = 'rec'; syncTabs(); renderChips(); renderGrid(); toast('已经上架，往下滑就能看到'); });
  });
  $('#uploadBtn').addEventListener('click', function(){
    WCCMallUI.upload('mall', function(){ state.cat = '我的上架'; state.tab = 'rec'; syncTabs(); renderChips(); renderGrid(); });
  });

  $('#netBtn').addEventListener('click', function(){
    $('#netMask').classList.add('on');
    $('#netTip').textContent = '正在按「' + (state.cat === '全部' ? '推荐' : state.cat) + '」匹配云端货架';
    M.online('mall', state.cat === '全部' || state.cat === '我的上架' ? '' : state.cat).then(function(r){
      $('#netMask').classList.remove('on');
      renderGrid();
      if(r.added && r.added.length) toast('联网上新 ' + r.added.length + ' 件：' + r.added.map(function(a){ return a.name; }).join('、'));
      else toast(r.message || '暂时没有新品');
    }).catch(function(){ $('#netMask').classList.remove('on'); toast('联网失败，稍后再试'); });
  });

  $('#tabs').addEventListener('click', function(e){
    var b = e.target.closest('[data-tab]'); if(!b) return;
    var t = b.getAttribute('data-tab');
    if(t === 'gift'){
      __goSafe('gift.html' + (toKey ? '?to=' + encodeURIComponent(toKey) + '&nm=' + encodeURIComponent(toName || dream.name) : ''));
      return;
    }
    state.tab = t; syncTabs(); renderGrid();
    toast(t === 'subsidy' ? '只看有补贴的商品' : (t === 'anchor' ? '只看主播同款' : '按默认排序'));
  });

  $('#promo').addEventListener('click', function(){
    var got = M.couponClaimed(M.coupon('new'));
    WCCMallUI.open('<div class="mui-grab"></div><div class="mui-h"><h3>平台新客专享</h3><button class="mui-x" data-mui-close>×</button></div>' +
      '<div class="mui-p">首单结算页会自动使用这张券，最高减 8 元。券由平台承担，不影响商家结算。</div>' +
      '<div class="mui-line"><div class="mui-thumb ph" style="color:#ffb27a">券</div><div class="mui-lm"><div class="mui-ln">新客立减 8 元</div><div class="mui-ls">满 100 可用 · 领取后放在「卡包」</div></div><button class="mui-btn sm ' + (got ? 'ghost' : '') + '" id="claimNew"' + (got ? ' disabled' : '') + '>' + (got ? '已领取' : '领取') + '</button></div>' +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>知道了</button><button class="mui-btn" data-go>去逛逛</button></div></div>');
    document.getElementById('claimNew').addEventListener('click', function(){
      M.claimCoupon('new');
      this.textContent = '已领取'; this.disabled = true; this.classList.add('ghost');
      syncWalletBadge();
      toast('已放入卡包，结算满 100 自动抵扣');
    });
    document.querySelector('.mui-mask [data-go]').addEventListener('click', function(){
      WCCMallUI.closeAll(); $('#grid').scrollIntoView({ behavior:'smooth' });
    });
  });

  $('#searchGo').addEventListener('click', function(){
    state.kw = $('#kw').value.trim();
    renderGrid();
    toast(state.kw ? '搜索：' + state.kw : '显示全部商品');
  });
  $('#kw').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ $('#searchGo').click(); this.blur(); } });
  $('#kw').addEventListener('input', function(){ if(!this.value.trim()){ state.kw = ''; renderGrid(); } });
  window.addEventListener('wcc-mall-change', function(){ syncBadge(); });

  renderFeat(); renderChips(); syncTabs(); renderGrid(); syncBadge(); syncSign(); syncWalletBadge();
  setTimeout(function(){
    var info = M.autoDream('mall', dream);
    if(info) showTa(info);
  }, 1600);
})();
