/* ============================================================================
   event-popup.js —— 第十九轮新增：可交互「事件卡片弹窗」
   ----------------------------------------------------------------------------
   解决什么：
     · 外卖送到、梦角送礼、梦角替你点外卖、替你订酒店、发朋友圈、写信……
       以前只会是一条消息 + 一条横幅，用户要么没看到，要么看到也没法操作；
     · 现在统一弹一张「事件卡」，点卡片直接进对应功能：签收 / 查看订单 / 看朋友圈 / 读信。

   样式：
     · 默认无色毛玻璃，跟随日/夜主题（html[data-theme]）；
     · 圆角、模糊、透明度全部读美化中心的 --pop-* 令牌，改美化这里会一起变；
     · 支持上滑收起、点遮罩收起；不阻塞聊天。

   用法：
     WCCPopup.show({ kind:'takeout', title:'外卖到了', sub:'骑手在楼下', icon:'🛵',
                     btns:[{t:'签收', href:'takeout.html'}] })
     WCCPopup.fromBanner(dream, text, {kind:'gift', ...})
   ==========================================================================*/
(function (g) {
  'use strict';
  /* 第37轮：统一跳转出口。走 nav.js 的返回栈，目标页才会进栈，
     返回键才能退回真实来源页；nav.js 未加载时回落原生跳转。 */
  function __goSafe(u){
    try{
      if(window.WCCNav && typeof WCCNav.go === 'function'){ WCCNav.go(u); return; }
    }catch(e){}
    location.href = u;
  }


  var ICON = {
    takeout: '🛵', gift: '🎁', moments: '🌤', letter: '✉️', hotel: '🛏',
    food: '🍜', shop: '🛍', money: '🧧', default: '💬'
  };
  var SUB = {
    takeout: '点开可以查看进度，或者直接签收',
    gift: '点开签收，会记一条回执',
    moments: '去看看他发了什么',
    letter: '有一封信没读',
    hotel: '房间已经订好了，点开看订单'
  };

  var host = null, panel = null, cur = null, timer = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function isDark() {
    try { return document.documentElement.getAttribute('data-theme') === 'dark'; } catch (e) { return false; }
  }

  function css() {
    if (document.getElementById('wcc-popup-css')) return;
    var st = document.createElement('style');
    st.id = 'wcc-popup-css';
    st.textContent =
      '.wcc-ep{position:fixed;inset:0;z-index:1700;display:flex;align-items:flex-end;justify-content:center;' +
      'background:rgba(0,0,0,var(--pop-mask,.28));opacity:0;transition:opacity .24s ease;' +
      'font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}' +
      '.wcc-ep.on{opacity:1}' +
      '.wcc-ep .ep-card{width:min(440px,calc(100vw - 24px));margin:0 12px calc(16px + env(safe-area-inset-bottom,0px));' +
      'border-radius:var(--pop-r,20px);padding:16px 16px 12px;position:relative;' +
      'background:var(--pop-bg,rgba(255,255,255,.52));' +
      'backdrop-filter:var(--pop-blur,blur(22px) saturate(1.5));-webkit-backdrop-filter:var(--pop-blur,blur(22px) saturate(1.5));' +
      'border:.5px solid var(--pop-line,rgba(0,0,0,.07));box-shadow:0 18px 48px rgba(0,0,0,.22);' +
      'color:var(--pop-fg,var(--c-text,#111));opacity:var(--pop-opa,1);' +
      'transform:translateY(20px) scale(.985);transition:transform .26s cubic-bezier(.2,.9,.2,1)}' +
      'html[data-theme="dark"] .wcc-ep .ep-card{background:var(--pop-bg,rgba(32,32,36,.55));border-color:rgba(255,255,255,.08)}' +
      '.wcc-ep.on .ep-card{transform:none}' +
      '.wcc-ep .ep-top{display:flex;align-items:center;gap:10px}' +
      '.wcc-ep .ep-ico{width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:20px;' +
      'background:rgba(127,127,127,.14);flex:0 0 auto}' +
      '.wcc-ep .ep-tt{flex:1;min-width:0}' +
      '.wcc-ep .ep-t1{font-size:14.5px;font-weight:600;color:var(--pop-fg,var(--c-text,#111));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.wcc-ep .ep-t2{font-size:12px;color:var(--pop-sub,var(--c-text-2,#8b8f96));margin-top:4px;line-height:1.55;' +
      'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
      '.wcc-ep .ep-thumb{width:44px;height:44px;border-radius:10px;overflow:hidden;flex:0 0 auto;background:rgba(127,127,127,.14)}' +
      '.wcc-ep .ep-thumb img{width:100%;height:100%;object-fit:cover}' +
      '.wcc-ep .ep-btns{display:flex;gap:8px;margin-top:14px}' +
      '.wcc-ep .ep-btn{flex:1;text-align:center;padding:10px 8px;border-radius:11px;font-size:13px;border:0;' +
      'background:rgba(127,127,127,.12);color:var(--pop-fg,var(--c-text,#111))}' +
      '.wcc-ep .ep-btn.main{background:var(--c-brand,#07c160);color:#fff;font-weight:600}' +
      '.wcc-ep .ep-btn:active{filter:brightness(.94)}' +
      '.wcc-ep .ep-bar{width:36px;height:3px;border-radius:2px;margin:8px auto 0;background:var(--pop-sub,rgba(0,0,0,.22));opacity:.4}' +
      '.wcc-ep .ep-close{position:absolute;right:10px;top:8px;width:26px;height:26px;border-radius:50%;border:0;' +
      'background:transparent;color:var(--pop-sub,#8b8f96);font-size:16px;line-height:1}';
    (document.head || document.documentElement).appendChild(st);
  }

  function close() {
    if (!host) return;
    host.classList.remove('on');
    var h = host;
    host = null;
    setTimeout(function () { try { h.remove(); } catch (e) {} }, 220);
    clearTimeout(timer);
  }

  /* v84：联系人已经删掉（wechat_dreams 里没有这个 key）时，
     排队 / 延迟的弹窗也不再冒出来。 */
  function dreamAlive(k){
    if(!k) return false;
    try{
      var list = JSON.parse(localStorage.getItem('wechat_dreams') || '[]');
      if(!Array.isArray(list)) return false;
      for(var i=0;i<list.length;i++){
        var x = list[i];
        if(x && String(x.key || x.name) === String(k)) return true;
      }
    }catch(e){}
    return false;
  }
  function show(o) {
    o = o || {};
    if(o.dream){
      var _dk = o.dream.key || o.dream.name;
      if(_dk && !dreamAlive(_dk)) return null;
    }
    css();
    close();
    cur = o;
    var kind = o.kind || 'default';
    var btns = (o.btns && o.btns.length) ? o.btns : defaultBtns(kind, o);
    host = document.createElement('div');
    host.className = 'wcc-ep';
    host.innerHTML =
      '<div class="ep-card">' +
      '<button class="ep-close" aria-label="关闭">×</button>' +
      '<div class="ep-top">' +
      (o.thumb ? '<div class="ep-thumb"><img src="' + esc(o.thumb) + '" alt=""></div>'
        : '<div class="ep-ico">' + (o.icon || ICON[kind] || ICON.default) + '</div>') +
      '<div class="ep-tt"><div class="ep-t1">' + esc(o.title || '') + '</div>' +
      '<div class="ep-t2">' + esc(o.sub || SUB[kind] || '') + '</div></div></div>' +
      '<div class="ep-btns">' + btns.map(function (b, i) {
        return '<button class="ep-btn' + (i === 0 ? ' main' : '') + '" data-i="' + i + '">' + esc(b.t || '好的') + '</button>';
      }).join('') + '</div>' +
      '<div class="ep-bar"></div>' +
      '</div>';
    document.body.appendChild(host);
    requestAnimationFrame(function () { host.classList.add('on'); });

    var sy = 0, dy = 0, dragging = false;
    var card = host.querySelector('.ep-card');
    card.addEventListener('touchstart', function (e) {
      if (!e.touches[0]) return;
      sy = e.touches[0].clientY; dy = 0; dragging = true;
    }, { passive: true });
    card.addEventListener('touchmove', function (e) {
      if (!dragging || !e.touches[0]) return;
      dy = e.touches[0].clientY - sy;
      if (dy > 0) card.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: true });
    card.addEventListener('touchend', function () {
      dragging = false;
      card.style.transform = '';
      if (dy > 48) close();
    });

    host.addEventListener('click', function (e) {
      if (e.target === host) { close(); return; }
      if (e.target.closest('.ep-close')) { close(); return; }
      var b = e.target.closest('[data-i]');
      if (!b) { return; }
      var item = btns[Number(b.getAttribute('data-i'))] || {};
      close();
      var fn = item.act;
      var href = item.href;
      setTimeout(function () {
        if (typeof fn === 'function') { try { fn(); return; } catch (err) {} }
        /* 第37轮：两个 bug 一起修
           ① 原来无 href 时 go('chat.html') 不带 name/nm，落到「默认会话」，
              正是用户说的「点卡片进到我没建过角色的聊天页」；现在一律带当前梦角身份。
           ② 裸 location.href 不进返回栈，返回键会乱跳；统一走 __goSafe。 */
        if (href) { __goSafe(href); return; }
        var d = (o.dream || {});
        __goSafe(chat(d));
      }, 40);
    });

    /* 12 秒自动收起，不挡操作 */
    clearTimeout(timer);
    timer = setTimeout(close, 12000);
    return host;
  }

  /* 第81轮修复（docx「礼物签收跳到不相干的聊天页/未建立角色的私聊」）：
     原实现直接用 (d && d.key) || ''，一旦上游没带 dream 对象（送礼事件的
     d 为空 {}），就拼出 chat.html?name= —— 空 name 在聊天页等于「无主会话」，
     用户看到的就是「跳到一个我没建过角色的聊天」。
     现在加三级兜底：① 传入的 d.key ② 本地第一个已建立梦角 ③ 退回首页会话列表。
     绝不产出空 name 的链接。 */
  function firstDream(){
    try{
      var list = JSON.parse(localStorage.getItem('wechat_dreams') || '[]');
      if(!Array.isArray(list)) return null;
      for(var i=0;i<list.length;i++){
        var x = list[i];
        if(x && (x.key || x.name)){
          return { key: x.key || x.name, name: x.name || x.key || '', grad: x.grad || 3, avatar: x.avatar || '' };
        }
      }
    }catch(e){}
    return null;
  }
  function chat(d, extra) {
    var k = (d && d.key) || '';
    var nm = (d && d.name) || '';
    if(!k){
      var f = firstDream();
      if(f){ k = f.key; nm = nm || f.name; }
    }
    /* 一个梦角都没有：回会话列表，而不是进空会话 */
    if(!k) return 'wechat-page1-v7.html';
    return 'chat.html?name=' + encodeURIComponent(k) +
      (nm ? '&nm=' + encodeURIComponent(nm) : '') + (extra || '');
  }

  function defaultBtns(kind, o) {
    var d = o.dream || {};
    if (kind === 'gift' || kind === 'takeout') {
      /* 第二十三轮：礼物原来写死 'chat.html'，不带 name/nm，点了会落到默认会话、
         根本不是发礼物给你的那个梦角。统一走 chat(d) 带当前梦角参数。 */
      return [
        { t: kind === 'takeout' ? '查看外卖' : '打开礼物', href: kind === 'takeout' ? 'takeout.html' : chat(d) },
        { t: '稍后', act: function () {} }
      ];
    }
    if (kind === 'moments') return [{ t: '去看看', href: 'moments.html' }, { t: '稍后' }];
    /* 第二十三轮：原来指向 letters.html，但全站没有这个页面（点「读信」直接 404）。
       信箱的真实入口是 system.html?type=mail&k=sys_mail（me.html 的「信箱」行也走这里）。 */
    if (kind === 'letter') return [{ t: '读信', href: 'system.html?type=mail&k=sys_mail' }, { t: '稍后' }];
    /* 第二十三轮：酒店原来指向 travel.html（火车票/机票页，里面没有酒店订单）。
       真正的酒店订单在 hotel.html 的 #mineSec（「我的入住」），原来点了看不到订单。 */
    if (kind === 'hotel') return [{ t: '查看订单', href: 'hotel.html#mineSec' }, { t: '稍后' }];
    return [{ t: '查看', href: chat(d) }, { t: '稍后' }];
  }

  /* 横幅入口：interact.js 里 act.kind 命中事件类型时走这里 */
  function fromBanner(d, text, act) {
    act = act || {};
    var kind = act.kind || 'default';
    var map = {
      gift: { title: text || '他送了你一样东西', sub: '点开签收，会记一条回执' },
      takeout: { title: text || '他给你点了外卖', sub: '点开看进度，到了可以签收' },
      food: { title: text || '他给你点了外卖', sub: '点开看进度' },
      moments: { title: text || '他刚发了条朋友圈', sub: SUB.moments },
      letter: { title: text || '他写了一封信给你', sub: SUB.letter },
      hotel: { title: text || '他替你订好了酒店', sub: SUB.hotel }
    };
    var cfg = map[kind] || { title: text || '', sub: '' };
    return show({
      kind: kind, dream: d, title: cfg.title, sub: cfg.sub,
      thumb: act.img || '', icon: act.icon || ICON[kind]
    });
  }

  /* 业务页调用：外卖送达 / 礼物 / 订酒店 */
  function takeoutArrived(o) {
    o = o || {};
    return show({
      kind: 'takeout', dream: o.dream || {},
      title: o.title || '外卖到了',
      sub: o.sub || '骑手说放在门口了，点开确认一下吧',
      thumb: o.img || '',
      btns: [
        { t: '确认收到', act: o.onSign || null, href: o.onSign ? '' : 'takeout.html' },
        { t: '看订单', href: o.href || 'takeout.html' }
      ]
    });
  }
  function gift(o) {
    o = o || {};
    return show({
      kind: 'gift', dream: o.dream || {},
      title: o.title || '他送了你一样东西',
      sub: o.sub || '点开签收',
      thumb: o.img || '',
      /* 第29轮修复：原来 href 写死 'chat.html'（不带 name/nm）→ 点了落到默认会话，
         就是他截图里那个「跳到不相干聊天页」的 bug。 */
      btns: [
        { t: '签收', act: o.onSign || null, href: o.onSign ? '' : chat(o.dream) },
        { t: '稍后' }
      ]
    });
  }
  function hotel(o) {
    o = o || {};
    return show({
      kind: 'hotel', dream: o.dream || {},
      title: o.title || '酒店订好了',
      sub: o.sub || SUB.hotel,
      thumb: o.img || '',
      btns: [
        /* 第二十三轮：默认从 travel.html 改成 hotel.html#mineSec，和 defaultBtns 保持一致 */
        { t: '查看订单', href: o.href || 'hotel.html#mineSec' },
        { t: '稍后' }
      ]
    });
  }

  /* 外卖倒计时：登记一张外卖卡，到点自动弹「外卖到了」 */
  var ETA = {};
  function watchTakeout(card, dream) {
    if (!card) return;
    var id = card.id || card.orderId;
    if (!id || ETA[id]) return;
    var eta = Number(card.etaAt) || 0;
    if (!eta) return;
    var wait = eta - Date.now();
    if (wait < 0) wait = 1200;
    if (wait > 3 * 3600 * 1000) return;
    ETA[id] = setTimeout(function () {
      delete ETA[id];
      takeoutArrived({ dream: dream, title: '外卖到了', sub: (card.title || '外卖') + ' · 骑手已送达', img: card.img });
      try { window.dispatchEvent(new CustomEvent('wcc:takeout-arrived', { detail: { card: card, dream: dream } })); } catch (e) {}
    }, wait);
  }

  g.WCCPopup = {
    show: show,
    close: close,
    fromBanner: fromBanner,
    takeoutArrived: takeoutArrived,
    gift: gift,
    hotel: hotel,
    watchTakeout: watchTakeout,
    ICON: ICON,
    isDark: isDark
  };
})(window);