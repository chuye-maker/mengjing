/* 商品详情页 · 购买 / 加购物车 / 送给 TA */
(function(){
  'use strict';
  var $ = function(s){ return document.querySelector(s); };
  var Q = new URLSearchParams(location.search);
  var M = WCCMall, fmt = M.fmt, esc = M.esc;
  var kind = Q.get('kind') || 'mall';
  document.body.classList.add('p-' + kind);
  if(window.WCCFeatures && !WCCFeatures.guard(kind === 'gift' ? 'gift' : (kind === 'takeout' ? 'takeout' : 'mall'), kind === 'gift' ? '梦境礼物' : (kind === 'takeout' ? '外卖' : '商城'))) return;
  var id = Q.get('id') || '';
  var p = M.find(id);
  var toKey = Q.get('to') || '';
  var toName = Q.get('nm') || '';
  var dream = M.currentDream(toKey, toName);
  var qty = 1;
  var to = (kind === 'gift' || Q.get('gift')) ? 'dream' : 'me';
  var merchant = (kind === 'takeout' && p && p.merchant) ? M.merchant(p.merchant) : null;

  function toast(t){ WCCMallUI.toast(t); }

  if(!p){
    $('#view').innerHTML = '<div style="padding:80px 24px;text-align:center;color:#7b7f87;font-size:13px;line-height:2">这件商品不在货架上了。<br>可能被下架，或者链接里的编号不对。</div>';
    $('#bar').innerHTML = '<a class="b cart" href="shop.html" style="display:grid;place-items:center">回商城</a>';
    return;
  }

  document.title = p.name;
  $('#navTtl').textContent = kind === 'gift' ? '礼品详情' : (kind === 'takeout' ? (merchant ? merchant.name : '外卖') : '商品详情');
  var favKey = 'wcc_mall_fav_' + p.id;
  var fav = localStorage.getItem(favKey) === '1';

  var tagHtml = (p.tags || []).map(function(t){ return '<span>' + esc(t) + '</span>'; }).join('');
  var sold = Number(String(p.sold || '0').replace(/[^0-9]/g,'')) || 0;
  var catLabel = ({mall:'商城',gift:'梦境礼物',takeout:'外卖'})[kind] || '商品';

  var recList = M.all(kind).filter(function(x){ return x.id !== p.id; }).slice(0, 4);

  $('#view').innerHTML =
    '<div class="hero">' + (p.img ? '<img src="' + esc(p.img) + '" alt="" onerror="this.style.display=\'none\'">' : '<div class="ph">◻</div>') +
    '<div class="grad"></div>' +
    '<div class="badges">' + (p.custom ? '<span>我的上架</span>' : (p.online ? '<span>联网上新</span>' : '<span>' + esc(catLabel) + '</span>')) +
    (merchant ? '<span>月售 ' + esc(merchant.monthly.replace('月售 ','')) + '</span>' : '') + '</div>' +
    '<button class="fav' + (fav ? ' on' : '') + '" id="favBtn"><svg viewBox="0 0 24 24" fill="' + (fav ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.7"><path d="M12 20.4s-7.6-4.6-7.6-10A4.3 4.3 0 0112 7.4a4.3 4.3 0 017.6 3c0 5.4-7.6 10-7.6 10z" stroke-linejoin="round"/></svg></button>' +
    '<div class="shot">图片为演示素材</div></div>' +

    '<div class="price-card"><div class="pc-top"><div class="p"><small>¥</small>' + fmt(p.price) + '</div>' +
    (p.was ? '<div class="was">¥' + fmt(p.was) + '</div>' : '') +
    '<div class="sold">已售 ' + esc(p.sold || '0') + ' · ' + (p.rating || '4.8') + ' 分</div></div>' +
    '<div class="pc-title">' + esc(p.name) + '</div>' +
    '<div class="pc-sub">' + esc(p.short || '') + (p.desc ? ' · ' + esc(p.desc.slice(0, 26)) + '…' : '') + '</div>' +
    '<div class="pc-tags">' + (tagHtml || '<span>本机商品</span>') + '</div>' +
    '<div class="pc-line"><span class="t">' + (kind === 'takeout' ? '配送' : '服务') + '</span>' +
    '<b>' + (kind === 'takeout' ? esc((merchant && merchant.eta) || '30 分钟') + ' · 配送约 ¥1' : (p.custom ? '本机商品 · 不走物流' : '顺丰包邮 · 7 天无理由')) + '</b>' +
    '<button id="serviceBtn">说明</button></div>' +
    '<div class="pc-line"><span class="t">零钱</span><b>¥' + fmt(WCCWallet.balance()) + '</b><button id="recBtn">充值</button></div></div>' +

    (merchant ? '<div class="sec2"><div class="hd"><b>' + esc(merchant.name) + '</b><span>' + esc(merchant.rating) + ' 分 · ' + esc(merchant.eta) + '</span></div>' +
      '<div class="row2"><div class="k">起送</div><div class="v">' + esc(merchant.per) + ' · ' + esc(merchant.deliver) + ' · ' + esc(merchant.dist) + '</div></div>' +
      '<div class="row2"><div class="k">公告</div><div class="v">' + esc(merchant.notice) + '</div></div></div>' : '') +

    '<div class="sec2"><div class="hd"><b>选择</b><span>数量与送达</span></div>' +
    '<div class="row2"><div class="k">数量</div><div class="qty" id="qty"><button data-minus>−</button><span>' + qty + '</span><button data-plus>＋</button></div>' +
    '<div style="flex:1"></div><span style="font-size:11px;color:#7b7f87">库存充足</span></div>' +
    '<div class="row2" style="padding-bottom:4px"><div class="k">给谁</div><div class="v" id="whoTxt"></div></div>' +
    '<div class="who" id="who"></div></div>' +

    '<div class="sec2"><div class="hd"><b>商品介绍</b><span>' + esc(p.cat || '') + '</span></div>' +
    '<div class="desc">' + esc(p.desc || '这件商品还没有写介绍。') +
    '<div class="li"><i>·</i><span>下单后可在「我的订单」里看到记录。</span></div>' +
    '<div class="li"><i>·</i><span>送给 TA 时会自动把商品卡放进聊天，TA 会回你。</span></div>' +
    (p.custom ? '<div class="li"><i>·</i><span>这是你自己上架的商品，图片只存在这台设备上。</span></div>' : '') +
    '</div></div>' +

    '<div class="sec2"><div class="hd"><b>买家评价</b><span>' + (p.reviews || 0) + ' 条</span></div><div class="rev">' +
    '<div class="r"><span class="av">' + (kind === 'takeout' ? '食' : '买') + '</span><div class="c"><div class="n">匿名买家 <span class="stars">★★★★★</span></div><div class="tx">' +
    (kind === 'takeout' ? '送得比预计快，还是热的。分量也够。' : (kind === 'gift' ? '包装很稳，送出去很有面子。对方收到就拍照给我看了。' : '收到就拆了，比图片好看。细节做得很干净。')) +
    '</div></div></div>' +
    '<div class="r"><span class="av">' + (kind === 'takeout' ? '食' : '买') + '</span><div class="c"><div class="n">老客 <span class="stars">★★★★☆</span></div><div class="tx">' +
    (kind === 'takeout' ? '味道稳定。下次还会点，建议少盐。' : '价格不算便宜，但用料对得起。会回购。') +
    '</div></div></div></div></div>' +

    '<div class="sec2"><div class="hd"><b>看了又看</b><span>' + esc(catLabel) + '</span></div><div class="rec">' +
    recList.map(function(x){
      return '<a href="product.html?kind=' + kind + '&id=' + encodeURIComponent(x.id) + (toKey ? '&to=' + encodeURIComponent(toKey) : '') + '">' +
        '<div class="im">' + (x.img ? '<img src="' + esc(x.img) + '" alt="" loading="lazy">' : '') + '</div>' +
        '<div class="nm">' + esc(x.name) + '</div><div class="pp">¥' + fmt(x.price) + '</div></a>';
    }).join('') + '</div></div>' +
    '<div style="height:16px"></div>';

  /* 送达对象 */
  function renderWho(){
    var opts = kind === 'gift'
      ? [{ k:'dream', t:'送给 ' + dream.name, ch:(dream.name||'梦').slice(-1) }]
      : [{ k:'me', t:'给自己', ch:'我' }, { k:'dream', t:'送给 ' + dream.name, ch:(dream.name||'梦').slice(-1) }];
    if(to === 'dream'){
      $('#whoTxt').textContent = '送给 ' + dream.name + '，会出现在 TA 的聊天里';
    }else{
      $('#whoTxt').textContent = '给自己，配送到收货地址';
    }
    $('#who').innerHTML = opts.map(function(o){
      return '<button class="' + (to === o.k ? 'on' : '') + '" data-to="' + o.k + '"><span class="av">' + esc(o.ch) + '</span>' + esc(o.t) + '</button>';
    }).join('') + (kind === 'gift' ? '<button data-pick style="background:transparent;border-style:dashed">换一个人</button>' : '');
    $('#who').querySelectorAll('[data-to]').forEach(function(b){
      b.addEventListener('click', function(){ to = b.getAttribute('data-to'); renderWho(); syncBar(); });
    });
    var pk = $('#who').querySelector('[data-pick]');
    if(pk) pk.addEventListener('click', function(){
      WCCMallUI.dreamPicker(function(d){ dream = d; to = 'dream'; renderWho(); syncBar(); }, dream.key);
    });
  }

  /* 底栏 */
  function syncBar(){
    var total = fmt(p.price * qty);
    var cartBadge = M.cartCount();
    var html = '<button class="ico" id="barCart"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 5h2.4l2.2 10.4h9.6l2-7.2H7.2" stroke-linejoin="round"/><circle cx="9.4" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/></svg>' +
      (cartBadge ? '<span class="bdg">' + (cartBadge > 99 ? '99+' : cartBadge) + '</span>' : '') + '</button>';
    if(kind === 'gift'){
      html += '<button class="b ghostb" data-fav style="flex:0 0 86px;background:#23252a;color:#c2c5cb;font-size:12px">收藏</button>' +
        '<button class="b giftb" data-send>送给 ' + esc(dream.name) + ' · ¥' + total + '</button>';
    }else if(kind === 'takeout'){
      html += '<button class="b buy" data-buy>立即下单 · ¥' + total + '</button>' +
        '<button class="b buy2" data-send style="max-width:112px">点给 TA</button>';
    }else{
      html += '<button class="b cart" data-add>加入购物车</button>' +
        '<button class="b buy" data-buy>立即购买 · ¥' + total + '</button>' +
        '<button class="b buy2" data-send style="max-width:104px">送给 TA</button>';
    }
    $('#bar').innerHTML = html;
    var addBtn = $('#bar').querySelector('[data-add]');
    if(addBtn) addBtn.addEventListener('click', function(){
      var r = M.cartAdd(p.id, qty);
      if(r.ok){ toast('已加入购物车'); syncBar(); } else toast(r.message || '加入失败');
    });
    $('#bar').querySelector('[data-fav]') && $('#bar').querySelector('[data-fav]').addEventListener('click', function(){
      $('#favBtn').click();
    });
    $('#barCart').addEventListener('click', function(){
      WCCMallUI.cartSheet({ toKey: dream.key, toName: dream.name, onDone: syncBar });
    });
    var buy = $('#bar').querySelector('[data-buy]');
    if(buy) buy.addEventListener('click', function(){
      WCCMallUI.checkout({ mode:kind, lines:[M.lineOf(p.id, qty)], merchant:merchant, to:to, dream:dream,
        onDone:function(){ syncBar(); } });
    });
    $('#bar').querySelector('[data-send]').addEventListener('click', function(){
      WCCMallUI.checkout({ mode:kind, lines:[M.lineOf(p.id, qty)], merchant:merchant, to:'dream', dream:dream,
        onDone:function(){ syncBar(); } });
    });
  }

  /* 数量 */
  $('#qty').addEventListener('click', function(e){
    var b = e.target.closest('button'); if(!b) return;
    if(b.hasAttribute('data-plus')) qty = Math.min(99, qty + 1);
    if(b.hasAttribute('data-minus')) qty = Math.max(1, qty - 1);
    $('#qty').querySelector('span').textContent = qty;
    syncBar();
  });

  $('#favBtn').addEventListener('click', function(){
    fav = !fav;
    localStorage.setItem(favKey, fav ? '1' : '0');
    this.classList.toggle('on', fav);
    var svg = this.querySelector('svg');
    if(svg) svg.setAttribute('fill', fav ? 'currentColor' : 'none');
    toast(fav ? '已收藏' : '已取消收藏');
  });

  $('#serviceBtn').addEventListener('click', function(){
    WCCMallUI.open('<div class="mui-grab"></div><div class="mui-h"><h3>' + (kind === 'takeout' ? '配送说明' : '服务说明') + '</h3><button class="mui-x" data-mui-close>×</button></div>' +
      '<div class="mui-p">' + (kind === 'takeout'
        ? '商家现做现送，配送时间以商家页为准。生食类请尽快食用。'
        : (p.custom ? '这是你自己上架的商品，只在本机展示，不走真实物流。' : '演示用商品页：包邮、7 天无理由与破损包赔均为文案示例，不产生真实交易。')) + '</div>' +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>知道了</button></div></div>');
  });
  $('#recBtn').addEventListener('click', function(){
    WCCMallUI.recharge(function(){ syncBar(); });
  });

  renderWho();
  syncBar();

  /* 第61轮（doc1 第⑯条：允许编辑已上架商品的图 / 名）：
     只有 custom:true 的自上传商品才显示「修改这件」按钮，内置/联网商品不显示，
     避免误改货架数据。保存后原地刷新页面数据，不跳页。 */
  (function(){
    if(!p.custom) return;
    var bar = $('#bar');
    if(!bar) return;
    var eb = document.createElement('button');
    eb.className = 'b cart';
    eb.id = 'editBtn';
    eb.textContent = '修改这件';
    eb.style.flex = '0 0 auto';
    eb.style.minWidth = '86px';
    bar.insertBefore(eb, bar.firstChild);
    eb.addEventListener('click', function(){
      WCCMallUI.editCustom(p, function(np){
        /* 保存成功后把本页展示的字段换成新值，不重载页面 */
        $('#view').querySelectorAll('.pc-title').forEach(function(el){ el.textContent = np.name; });
        var hero = $('#view').querySelector('.hero img');
        if(np.img && hero) hero.src = np.img;
        var pe = $('#view').querySelector('.price-card .p');
        if(pe) pe.innerHTML = '<small>¥</small>' + fmt(np.price);
      });
    });
  })();

  $('#back').addEventListener('click', function(){
    if(window.WCCNav) return window.WCCNav.back('shop.html');
    if(history.length > 1) history.back(); else location.href = 'shop.html';
  });
})();
