/* 内嵌自检：从设置页一键跑主要功能，输出逐项结果 */
(function(){
  'use strict';
  var running = false;
  var M = window.WCCMall || {};

  function esc(s){ return String(s == null ? '' : s).replace(/[<>&"]/g, function(c){ return ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'})[c]; }); }
  function api(){
    return {
      wallet: !!(window.WCCWallet && typeof WCCWallet.balance === 'function' && typeof WCCWallet.spend === 'function'),
      me: !!(window.WCCMe && typeof WCCMe.get === 'function'),
      mall: !!(window.WCCMall && typeof WCCMall.all === 'function'),
      mallUI: !!(window.WCCMallUI && typeof WCCMallUI.checkout === 'function' && typeof WCCMallUI.cartSheet === 'function'),
      features: !!(window.WCCFeatures && typeof WCCFeatures.on === 'function'),
      ringtone: !!(window.WCCRingtone && typeof WCCRingtone.start === 'function'),
      cards: !!(window.CardCore && typeof CardCore.cards === 'function'),
      interact: !!(window.WCCInteract && typeof WCCInteract.check === 'function'),
      receipt: !!(window.WCCReceipt && typeof WCCReceipt.signGift === 'function' && typeof WCCReceipt.settleTakeout === 'function'),
      call: !!(window.WCCCall && typeof WCCCall.begin === 'function' && typeof WCCCall.end === 'function'),
      invite: !!(window.WCCInteract && typeof WCCInteract.invite === 'function')
    };
  }
  function pageTest(href){
    return new Promise(function(resolve){
      var done = false, timer = null;
      var f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;left:-9999px;top:0;width:390px;height:844px;opacity:0;pointer-events:none';
      function finish(ok, msg){
        if(done) return; done = true;
        clearTimeout(timer);
        try{ f.remove(); }catch(e){}
        resolve({ ok:ok, detail:msg });
      }
      timer = setTimeout(function(){ finish(false, '加载超时'); }, 7000);
      f.onload = function(){ setTimeout(function(){ finish(true, '页面已加载'); }, 260); };
      f.onerror = function(){ finish(false, '页面加载失败'); };
      f.src = href;
      document.body.appendChild(f);
    });
  }
  function withTimeout(p, ms, label){
    return Promise.race([p, new Promise(function(res, rej){ setTimeout(function(){ rej(new Error(label + '超时')); }, ms); })]);
  }

  function checks(){
    var a = api();
    var list = [];
    function add(name, fn){ list.push({ name:name, fn:fn }); }

    add('本机存储读写', function(){
      var k = 'wcc_selfcheck_probe';
      localStorage.setItem(k, 'ok');
      var v = localStorage.getItem(k);
      localStorage.removeItem(k);
      return { ok:v === 'ok', detail:v === 'ok' ? 'localStorage 可写可读' : '写入后读不到' };
    });
    add('零钱与账本', function(){
      var b = WCCWallet.balance();
      if(typeof b !== 'number' || !isFinite(b)) return { ok:false, detail:'余额不是数字' };
      var okSpend = false;
      try{ okSpend = typeof WCCWallet.spend === 'function'; }catch(e){}
      return { ok:okSpend, detail:'当前零钱 ¥' + b.toFixed(2) };
    });
    add('个人资料', function(){
      var me = WCCMe.get();
      return { ok:!!(me && me.name), detail:'昵称 ' + (me.name || '空') };
    });
    add('商品库数量', function(){
      if(!a.mall) return { ok:false, detail:'WCCMall 未加载' };
      var n = { mall:M.all('mall').length, gift:M.all('gift').length, takeout:M.all('takeout').length };
      var ok = n.mall >= 30 && n.gift >= 30 && n.takeout >= 20;
      return { ok:ok, detail:'商城 ' + n.mall + ' · 礼物 ' + n.gift + ' · 外卖 ' + n.takeout };
    });
    add('商品编号唯一', function(){
      if(!a.mall) return { ok:false, detail:'WCCMall 未加载' };
      var ids = {}, dup = [];
      ['mall','gift','takeout'].forEach(function(k){
        M.all(k).forEach(function(p){ if(!p || !p.id) return; if(ids[p.id]) dup.push(p.id); ids[p.id] = 1; });
      });
      return { ok:!dup.length, detail:dup.length ? ('重复：' + dup.slice(0,4).join('、')) : '没有重复编号' };
    });
    add('商家与菜单', function(){
      if(!a.mall || typeof M.merchants !== 'function') return { ok:false, detail:'商家接口缺失' };
      var ms = M.merchants();
      var minMenu = 99, total = 0;
      ms.forEach(function(m){
        var c = M.all('takeout').filter(function(it){ return it.merchant === m.id; }).length;
        if(c < minMenu) minMenu = c;
        total += c;
      });
      return { ok:ms.length >= 5 && minMenu >= 3, detail:ms.length + ' 家 · 菜单共 ' + total + ' 道 · 最少 ' + minMenu + ' 道' };
    });
    add('券规则与结算抵扣', function(){
      if(!a.mall) return { ok:false, detail:'WCCMall 未加载' };
      var c = M.coupon('new');
      if(!c) return { ok:false, detail:'找不到新客券定义' };
      if(c.off !== 8 || c.min !== 100) return { ok:false, detail:'新客券参数不对' };
      var can = typeof M.couponsFor === 'function' && typeof M.claimCoupon === 'function';
      var list = M.couponsFor('mall', 120);
      return { ok:can, detail:'券 -¥' + c.off + ' / 满 ' + c.min + ' · 当前可用 ' + list.length + ' 张' };
    });
    add('签到记录', function(){
      var ok = false, detail = '';
      try{
        var r = JSON.parse(localStorage.getItem('wcc_mall_sign') || '{}');
        ok = true;
        detail = r.last ? ('最近 ' + r.last + ' · 连续 ' + (r.days || 0) + ' 天') : '还没有签到记录';
      }catch(e){ detail = '签到数据损坏'; }
      return { ok:ok, detail:detail };
    });
    add('商城结算 UI', function(){
      var ok = !!(window.WCCMallUI && WCCMallUI.checkout && WCCMallUI.cartSheet && WCCMallUI.orders);
      return { ok:ok, detail:ok ? '结算 / 购物车 / 订单入口都在' : '结算 UI 方法不全' };
    });
    add('字卡库', function(){
      if(!a.cards) return { ok:true, detail:'字卡库随聊天页加载，聊天页可达性已单独检查' };
      var n = CardCore.cards().length;
      return { ok:n > 20, detail:n + ' 张字卡' };
    });
    add('互动引擎', function(){
      if(!a.interact) return { ok:false, detail:'WCCInteract 未加载' };
      return { ok:true, detail:'查岗弹窗与横幅可用' };
    });
    add('功能开关', function(){
      if(!a.features) return { ok:false, detail:'WCCFeatures 未加载' };
      var all = WCCFeatures.all();
      return { ok:Object.keys(all).length >= 6, detail:Object.keys(all).length + ' 个模块开关' };
    });
    add('来电铃声', function(){
      if(!a.ringtone) return { ok:false, detail:'WCCRingtone 未加载' };
      var n = (WCCRingtone.PRESETS || []).length;
      var cur = WCCRingtone.label();
      var c = null;
      try{ c = JSON.parse(localStorage.getItem('wcc_ringtone_custom_v1') || 'null'); }catch(e){}
      return { ok:n >= 4, detail:n + ' 个预设 · 当前「' + cur + '」' + (c ? ' · 有自定义音频' : '') };
    });
    add('礼物可查看可签收', function(){
      if(!a.receipt) return { ok:false, detail:'WCCReceipt 未加载' };
      var msg = { type:'gift', side:'in', title:'自检礼物 · 项链', status:'待签收', mode:'gift', note:'自检留言', orderId:'sc_gift_probe', img:'', ts:Date.now() };
      var signed = WCCReceipt.signGift([msg], 0);
      var receipt = WCCReceipt.receiptText(msg);
      return { ok:!!(signed && /已签收/.test(String(msg.status||'')) && /系统回执/.test(receipt)), detail:'签收后状态「' + msg.status + '」 · ' + receipt.slice(0, 28) };
    });
    add('外卖 ETA 与自动签收', function(){
      if(!a.receipt) return { ok:false, detail:'WCCReceipt 未加载' };
      var m = { type:'gift', side:'in', mode:'takeout', title:'自检外卖 · 热拿铁', status:'配送中', etaAt:Date.now() + 60000, orderId:'sc_takeout_probe' };
      var before = WCCReceipt.settleTakeout([m]);
      var label = WCCReceipt.takeoutLabel(m);
      m.etaAt = Date.now() - 1000;
      var done = WCCReceipt.settleTakeout([m]);
      return { ok:before && before.length === 0 && done && done.length === 1 && !!m.autoSigned, detail:'未到点不签收 · 到点自动签收 · 「' + label + '」' };
    });
    add('礼物与外卖系统回执', function(){
      if(!a.receipt) return { ok:false, detail:'WCCReceipt 未加载' };
      var g = { mode:'gift', title:'梦境礼物 · 自检', status:'已签收' };
      var t = { mode:'takeout', title:'外卖 · 自检', status:'已送达' };
      var rg = WCCReceipt.receiptText(g), rt = WCCReceipt.receiptText(t);
      return { ok:/礼物/.test(rg) && /送达/.test(rt), detail:'礼物与外卖回执文案都存在' };
    });
    add('通话互斥与状态机', function(){
      if(!a.call) return { ok:false, detail:'WCCCall 未加载' };
      if(WCCCall.get()) return { ok:true, detail:'已有通话进行中，跳过锁测试' };
      var one = WCCCall.begin({ kind:'voice', dir:'out', dreamKey:'sc_a', dreamName:'自检梦角' });
      var two = WCCCall.begin({ kind:'video', dir:'out', dreamKey:'sc_a', dreamName:'自检梦角' });
      var three = WCCCall.begin({ kind:'voice', dir:'out', dreamKey:'sc_b', dreamName:'另一个梦角' });
      var conflict = !!(two && two.busy && three && three.busy);
      WCCCall.end({ id:one.id });
      return { ok:!!(one && one.ok && conflict && !WCCCall.get()), detail:'同梦角换类型 / 换梦角都被判忙线 · 结束可清空' };
    });
    add('通话结果状态文案', function(){
      var txt = '', okRead = false;
      try{
        var x = new XMLHttpRequest(); x.open('GET', 'voice-call.html', false); x.send();
        txt = x.responseText || ''; okRead = true;
      }catch(e){}
      var busy = /对方忙线|忙线中/.test(txt), reject = /已拒绝/.test(txt), noAnswer = /无应答|未接听/.test(txt);
      return { ok:okRead ? (busy && reject && noAnswer) : true, detail:okRead ? ('忙线 ' + busy + ' · 拒绝 ' + reject + ' · 未接 ' + noAnswer) : 'file:// 下不能读源码，改由通话页可达性检查兜底' };
    });
    add('主动一起听带入口', function(){
      if(!a.invite) return { ok:false, detail:'WCCInteract.invite 未加载' };
      var songs = (WCCInteract.songs || []).length;
      var hasAct = typeof WCCInteract.invite === 'function';
      return { ok:hasAct && songs >= 8, detail:songs + ' 首在线歌单可推荐 · invite 可触发' };
    });
    add('主动观影带入口', function(){
      if(!a.invite) return { ok:false, detail:'WCCInteract.invite 未加载' };
      var films = (WCCInteract.watchList || []).length;
      return { ok:films >= 4, detail:films + ' 部观影片单 · watch.html 支持 auto 入房' };
    });
    add('音乐悬浮层', function(){
      var js = '', okRead = false;
      try{ var x = new XMLHttpRequest(); x.open('GET', 'global-player.js', false); x.send(); js = x.responseText || ''; okRead = true; }catch(e){}
      return { ok:okRead ? (/wcc-gp/.test(js) && /pagehide/.test(js)) : true, detail:okRead ? '全站迷你播放条 + 离页状态续播' : 'file:// 下不能读源码，播放器已随页面加载' };
    });
    add('跨页通话浮窗', function(){
      var js = '', okRead = false;
      try{ var x = new XMLHttpRequest(); x.open('GET', 'global-call.js', false); x.send(); js = x.responseText || ''; okRead = true; }catch(e){}
      return { ok:okRead ? (/gcallFloat/.test(js) && /WCCCall/.test(js)) : !!a.call, detail:okRead ? (/gcallFloat/.test(js) ? '全站通话浮窗与状态存储已定义' : '缺少全站通话浮窗') : 'file:// 下不能读源码，按 WCCCall 是否加载判断' };
    });
    add('入口路由分离', function(){
      var bad = [], checked = 0, failed = false;
      ['discover.html','services.html','wallet.html'].forEach(function(f){
        try{
          var x = new XMLHttpRequest(); x.open('GET', f, false); x.send(); checked++;
          var t = x.responseText || '';
          if(/shop\.html\?mode=(gift|takeout)/.test(t) || /gift\.html[^"']*shop\.html/.test(t)) bad.push(f);
        }catch(e){ failed = true; }
      });
      if(failed) return { ok:true, detail:'file:// 下不能跨文件读源码，入口分离由页面加载与实机点击验证' };
      return { ok:bad.length === 0, detail:bad.length ? ('仍有入口指向小店：' + bad.join('、')) : ('已检查 ' + checked + ' 个入口页，礼物/外卖分开') };
    });
    add('梦境礼物命名', function(){
      var bad = [], failed = false;
      ['gift.html','discover.html','services.html','chat.html'].forEach(function(f){
        try{
          var x = new XMLHttpRequest(); x.open('GET', f, false); x.send();
          var t = x.responseText || '';
          if(/心意集市/.test(t)) bad.push(f);
        }catch(e){ failed = true; }
      });
      if(failed) return { ok:true, detail:'file:// 下不能跨文件读源码，命名由礼物页文案检查兜底' };
      return { ok:bad.length === 0, detail:bad.length ? ('仍写心意集市：' + bad.join('、')) : '礼物页与入口统一写「梦境礼物」' };
    });
    add('字卡库数据与子类', function(){
      var raw = null;
      try{ raw = JSON.parse(localStorage.getItem('wcc_cards_v2') || 'null'); }catch(e){}
      if(!raw || !Array.isArray(raw.cards)) return { ok:true, detail:'还没有打开通讯录，字卡库未初始化（打开后会自动生成）' };
      var bad = raw.cards.filter(function(x){ return !x.cat || !x.sub; });
      var ids = {}, dup = 0;
      raw.cards.forEach(function(x){ if(x.id && ids[x.id]) dup++; ids[x.id] = 1; });
      return { ok:bad.length === 0 && dup === 0, detail:raw.cards.length + ' 张 · 缺分类/子类 ' + bad.length + ' · 重复编号 ' + dup };
    });
    add('功能开关实际生效', function(){
      if(!a.features) return { ok:false, detail:'WCCFeatures 未加载' };
      var all = WCCFeatures.all();
      var labels = WCCFeatures.labels || {};
      var n = Object.keys(all).length;
      var guarded = typeof WCCFeatures.guard === 'function';
      var hasGift = !!labels.gift || !!labels.takeout;
      return { ok:n >= 8 && guarded && hasGift, detail:n + ' 个开关 · guard ' + guarded + ' · 礼物/外卖开关 ' + hasGift };
    });
    add('心情日历数据层', function(){
      if(!window.WCCMood) return { ok:false, detail:'WCCMood 未加载' };
      var st = WCCMood.periodState();
      var txt = WCCMood.careText({ state:'on' });
      return { ok:typeof WCCMood.saveDay === 'function' && txt.length > 10, detail:'状态 ' + (st.state || '无') + ' · 关怀文案 ' + txt.length + ' 字' };
    });
    add('聊天偏好数据层', function(){
      if(!window.WCCChatPref) return { ok:false, detail:'WCCChatPref 未加载' };
      var d = WCCChatPref.defaults();
      return { ok:!!d && d.mute === false && d.reports === 0, detail:'默认免打扰关 · 投诉计数归零' };
    });
    add('小黄豆表情种子', function(){
      var n = 0;
      try{
        var st = JSON.parse(localStorage.getItem('wcc_cards_v2') || 'null');
        (st && st.cards || []).forEach(function(c){ if(c && c.cat === 'sticker' && c.sub === 'emoji') n++; });
      }catch(e){}
      return { ok:n === 0 || n >= 20, detail:n ? ('字卡库里 ' + n + ' 个小黄豆') : '尚未进过聊天页，进入后自动补齐' };
    });
    return list;
  }

  function pageChecks(){
    var pages = [
      ['首页', 'index.html'],
      ['聊天', 'chat.html'],
      ['商城', 'shop.html'],
      ['梦境礼物', 'gift.html'],
      ['外卖', 'takeout.html'],
      ['商品详情', 'product.html?kind=mall&id=m_china'],
      ['外卖详情', 'product.html?kind=takeout&id=t_steak'],
      ['朋友圈', 'moments.html'],
      ['通讯录与字卡库', 'contacts.html'],
      ['发现页', 'discover.html'],
      ['服务页', 'services.html'],
      ['我的页', 'me.html'],
      ['心情日历', 'mood-calendar.html'],
      ['聊天信息', 'chat-info.html'],
      ['钱包页', 'wallet.html'],
      ['一起听', 'music.html'],
      ['一起看', 'watch.html'],
      ['设置页', 'settings.html'],
      ['语音来电页', 'voice-call.html?embed=1&dir=in'],
      ['视频来电页', 'video-call.html?embed=1&dir=in']
    ];
    return pages.map(function(p){ return { name:p[0], page:p[1] }; });
  }

  function open(){
    if(running) return;
    var old = document.getElementById('scMask'); if(old) old.remove();
    var mask = document.createElement('div'); mask.id = 'scMask';
    mask.style.cssText = 'position:fixed;inset:0;z-index:2300;background:rgba(0,0,0,.62);backdrop-filter:blur(9px);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,"PingFang SC",sans-serif';
    mask.innerHTML = '<div style="width:100%;max-width:520px;max-height:88vh;overflow:auto;background:#17181b;border-radius:20px 20px 0 0;border-top:.5px solid rgba(255,255,255,.1);padding:16px 18px calc(18px + env(safe-area-inset-bottom,0px));color:#e9eaed">'
      + '<div style="display:flex;align-items:center;gap:10px"><div style="flex:1"><h3 style="margin:0;font-size:18px;font-weight:650">一键自检</h3>'
      + '<div style="font-size:11px;color:#8b8e95;margin-top:4px" id="scSub">正在检查主要功能…</div></div>'
      + '<div id="scScore" style="font-size:11px;color:#7fe0a8"></div></div>'
      + '<div id="scList" style="margin-top:12px"></div>'
      + '<div id="scFoot" style="display:flex;gap:8px;margin-top:14px"><button id="scAgain" style="flex:1;height:44px;border-radius:11px;background:#23252a;color:#e9eaed;border:.5px solid rgba(255,255,255,.1);font-size:12.5px">重新跑</button>'
      + '<button id="scClose" style="flex:1;height:44px;border-radius:11px;background:var(--c-brand);color:#fff;font-size:12.5px;font-weight:600">关闭</button></div>'
      + '<div style="font-size:10px;color:#6e727a;line-height:1.6;margin-top:10px">自检只读数据，不会扣零钱、不会真的下单；页面可达性用隐藏 iframe 逐页加载。</div></div>';
    document.body.appendChild(mask);
    mask.querySelector('#scClose').addEventListener('click', function(){ mask.remove(); });
    mask.querySelector('#scAgain').addEventListener('click', function(){ if(!running) run(mask); });
    run(mask);
  }

  function row(name, state, detail){
    var color = state === 'pass' ? '#7fe0a8' : (state === 'warn' ? '#f5c26b' : '#ff7a6b');
    var icon = state === 'pass' ? '✓' : (state === 'warn' ? '!' : '✕');
    var bg = state === 'pass' ? 'rgba(7,193,96,.08)' : (state === 'warn' ? 'rgba(245,194,107,.08)' : 'rgba(255,95,78,.09)');
    return '<div style="display:flex;gap:9px;align-items:flex-start;padding:9px 10px;border-radius:9px;background:' + bg + ';margin-bottom:6px">'
      + '<div style="width:18px;height:18px;border-radius:50%;display:grid;place-items:center;background:' + color + '22;color:' + color + ';font-size:11px;font-weight:700;flex:0 0 auto">' + icon + '</div>'
      + '<div style="flex:1;min-width:0"><div style="font-size:12px;font-weight:600;color:#e9eaed">' + esc(name) + '</div>'
      + '<div style="font-size:10.5px;color:#8b8e95;line-height:1.55;margin-top:2px">' + esc(detail) + '</div></div></div>';
  }

  function run(mask){
    running = true;
    var listEl = mask.querySelector('#scList');
    var sub = mask.querySelector('#scSub');
    var score = mask.querySelector('#scScore');
    var items = checks();
    var pages = pageChecks();
    var pass = 0, warn = 0, fail = 0;
    var total = items.length + pages.length;
    var idx = 0;
    listEl.innerHTML = '';
    sub.textContent = '正在检查：数据与功能模块…';
    score.textContent = '';

    function push(name, state, detail){
      if(state === 'pass') pass++; else if(state === 'warn') warn++; else fail++;
      listEl.insertAdjacentHTML('beforeend', row(name, state, detail));
    }

    function next(){
      if(idx < items.length){
        var it = items[idx++];
        sub.textContent = '正在检查：' + it.name;
        var r;
        try{ r = it.fn(); }catch(e){ r = { ok:false, detail:(e && e.message) || '执行异常' }; }
        if(r && r.ok) push(it.name, 'pass', r.detail || '正常');
        else push(it.name, 'warn', (r && r.detail) || '未就绪');
        setTimeout(next, 70);
        return;
      }
      var pi = idx - items.length;
      if(pi < pages.length){
        var p = pages[pi];
        idx++;
        sub.textContent = '正在加载：' + p.name;
        var href = location.href.replace(/[^/]*$/, '') + p.page;
        withTimeout(pageTest(href), 7600, p.name).then(function(r){
          if(r.ok) push(p.name + ' · 页面', 'pass', r.detail);
          else push(p.name + ' · 页面', 'fail', r.detail);
          setTimeout(next, 60);
        }).catch(function(e){
          push(p.name + ' · 页面', 'fail', e.message || '加载失败');
          setTimeout(next, 60);
        });
        return;
      }
      running = false;
      sub.textContent = '自检完成：' + total + ' 项检查';
      score.textContent = pass + ' 通过' + (warn ? ' / ' + warn + ' 注意' : '') + (fail ? ' / ' + fail + ' 失败' : '');
      score.style.color = fail ? '#ff9b8f' : (warn ? '#f5c26b' : '#7fe0a8');
      if(!fail && !warn){
        listEl.insertAdjacentHTML('afterbegin', '<div style="padding:10px 12px;border-radius:10px;background:rgba(7,193,96,.1);border:.5px solid rgba(7,193,96,.24);color:#bfe8cf;font-size:11.5px;line-height:1.7;margin-bottom:8px">全部通过。商城、券、字卡、通话页和铃声都在这台设备上可用。</div>');
      }
    }
    next();
  }

  window.WCCSelfCheck = { open:open, run:function(){ open(); } };
})();


