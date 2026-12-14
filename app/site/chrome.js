/* 全站统一底栏 + 页面宽度
   主页面统一使用「我」页同款四栏底栏；内容宽度统一 520px。 */
(function () {
  'use strict';
  var path = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  /* 兼容「去掉 .html 的托管地址」（线上实际是 /me、/chat 这种路径）：
     补回扩展名，下面所有按页面名做的判断才成立。 */
  if (path && path.indexOf('.') === -1) path += '.html';
  /* 第十四轮：全站通话悬浮窗。聊天页 / 通话页自己有通话层，不重复加载。 */
  if (path !== 'chat.html' && path !== 'voice-call.html' && path !== 'video-call.html' && !document.querySelector('script[src*="global-call.js"]')) {
    var gcs = document.createElement('script');
    gcs.src = 'global-call.js?v=14';
    (document.head || document.documentElement).appendChild(gcs);
  }
  /* 美化运行时：验收第 65 条要求「调一下立刻变」全站生效。
     原先有 6 个页面漏引 beautify.js，这里统一兜底注入（已引用的不重复）。 */
  if (!document.querySelector('script[src*="beautify.js"]')) {
    var bjs = document.createElement('script');
    bjs.src = 'beautify.js?v=11';
    (document.head || document.documentElement).appendChild(bjs);
  }

  /* 第七章：方位感应。除通话/视频通话页（全黑通话界面）外全站挂载。 */
  /* 第40轮：原判定 script[src*="sense.js"] 会被 time-sense.js 的子串命中，
     导致本页永远跳过注入，WCCSense 全程 undefined（方位感应/环境感知整块失效）。
     改为：已存在 WCCSense 对象、或已精确引过 sense.js（前缀匹配且排除 time-sense）才跳过。 */
  var senseLoaded = !!window.WCCSense;
  if (!senseLoaded) {
    try {
      senseLoaded = [].some.call(document.scripts, function (el) {
        var src = (el.getAttribute('src') || '');
        var name = src.split('/').pop().split('?')[0];
        return name === 'sense.js';
      });
    } catch (e) { senseLoaded = false; }
  }
  if (path !== 'voice-call.html' && path !== 'video-call.html' && !senseLoaded) {
    var sss = document.createElement('script');
    sss.src = 'sense.js?v=1';
    sss.onload = function () {
      try { window.WCCSense && window.WCCSense.start({ firstDelay: 25000 }); } catch (e) {}
    };
    (document.head || document.documentElement).appendChild(sss);
  }

  var idx = 0;
  if (path.indexOf('contacts') === 0) idx = 1;
  else if (path.indexOf('discover') === 0) idx = 2;
  else if (path.indexOf('me.html') === 0 || path.indexOf('my-profile') === 0 || path.indexOf('profile') === 0) idx = 3;

  var icons = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M20 11.4c0 3.7-3.6 6.7-8 6.7-1 0-2-.2-2.9-.5L4.6 19l1.4-3.5A6.4 6.4 0 014 11.4c0-3.7 3.6-6.7 8-6.7s8 3 8 6.7z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9.4" cy="8" r="3.4"/><path d="M3.4 19c0-2.9 2.7-4.6 6-4.6s6 1.7 6 4.6M16.6 5.2a3.4 3.4 0 010 6.6M17.4 14.8c2.1.4 3.6 1.9 3.6 4.2"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8.8"/><path d="M15.4 8.6l-2.2 4.6-4.6 2.2 2.2-4.6z"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8.2" r="3.6"/><path d="M4.8 19.4c0-3.4 3.2-5.7 7.2-5.7s7.2 2.3 7.2 5.7"/></svg>'
  ];
  var labels = ['微信', '通讯录', '发现', '我'];
  var hrefs = ['wechat-page1-v7.html', 'contacts.html', 'discover.html', 'me.html'];

  var css = document.createElement('style');
  css.textContent =
    /* v90 滚动兜底（用户：有些页面上下滑动卡死、无法滑动）：
       flex 纵向容器里写了 flex:1 + overflow-y:auto 的子项，默认 min-height:auto，
       内容一多就会把父容器撑高，滚动条永远不出现，手指划上去像「卡死」。
       这里是全站兜底；各页面本体也已经补过 min-height:0（样式不动，只补这一条）。 */
    '.scroll,.page-scroll,.chat-list,.msg-scroll,.letter-body,.order-body,.pay-body,.lyr-list,.gbox-body,.db,.ed-body{min-height:0}' +
    '.scroll,.page-scroll,.chat-list,.msg-scroll{overscroll-behavior-y:contain}' +
    '.app-container,.app,.phone,.wrap{max-width:520px!important;margin-left:auto!important;margin-right:auto!important}' +
    '@media(min-width:521px){body{max-width:520px!important;margin-left:auto!important;margin-right:auto!important}}' +
    /* 底栏：颜色全部走令牌，不再写死 rgba(250,250,250,.97) */
    '#wccTab{position:fixed!important;left:50%!important;right:auto!important;bottom:0!important;transform:translateX(-50%)!important;' +
      'width:100%!important;max-width:520px!important;height:calc(var(--sz-tabbar,56px) + var(--sz-safe,0px))!important;' +
      'padding:0 0 var(--sz-safe,0px)!important;display:flex!important;align-items:stretch!important;' +
      'background:var(--c-bg-elev)!important;border-top:.5px solid var(--c-line)!important;z-index:1000!important;' +
      'backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);box-sizing:border-box!important;' +
      'transition:background-color .22s ease,border-color .22s ease}' +
    '#wccTab a{flex:1;display:flex!important;flex-direction:column;align-items:center;justify-content:center;gap:2px;' +
      'color:var(--c-text-2)!important;text-decoration:none;font-size:10px;line-height:1.1;position:relative;' +
      'transition:color .18s ease}' +
    '#wccTab a svg{width:25px!important;height:25px!important}' +
    '#wccTab a.on{color:var(--c-brand)!important}' +
    /* 未读角标：夜蓝日红，由令牌决定，不再固定 #fa5151 */
    '#wccTab a .bdg{position:absolute;top:5px;right:calc(50% - 16px);min-width:15px;height:15px;padding:0 4px;border-radius:8px;' +
      'background:var(--c-unread,var(--c-danger));color:#fff;font-size:9px;line-height:15px;text-align:center;font-style:normal}';
  document.head.appendChild(css);

  var nav = document.querySelector('nav.tab-bar,nav.tabbar');
  if (!nav) {
    /* 没有底栏的页面仍然需要出行提醒 */
    if (path !== 'travel.html' && !document.querySelector('script[src*="travel-reminder.js"]')) {
      var trs = document.createElement('script');
      trs.src = 'travel-reminder.js?v=16';
      (document.head || document.documentElement).appendChild(trs);
    }
    return;
  }
  nav.id = 'wccTab';
  nav.className = 'tab-bar tabbar';
  nav.innerHTML = hrefs.map(function (h, i) {
    var b = (i === 0 && (localStorage.getItem('wcc_unread_total') || '0') !== '0') ? '<i class="bdg">' + (localStorage.getItem('wcc_unread_total') || '') + '</i>' : '';
    return '<a href="' + h + '" class="' + (i === idx ? 'on' : '') + '">' + b + icons[i] + '<span>' + labels[i] + '</span></a>';
  }).join('');

  /* 全站出行提醒：任何页面临近发车 / 登机时弹窗 */
  if (path !== 'travel.html' && !document.querySelector('script[src*="travel-reminder.js"]')) {
    var trs2 = document.createElement('script');
    trs2.src = 'travel-reminder.js?v=16';
    (document.head || document.documentElement).appendChild(trs2);
  }
})();
