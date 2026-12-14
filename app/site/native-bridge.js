/* ============================================================
   native-bridge.js —— App 壳（WebView）能力统一出口   第69轮新增
   ------------------------------------------------------------
   为什么必须有这个文件（根因，勿删注释）：
     用户长期反馈「打包成 App 后摄像头/麦克风不能用、系统通知不生效、
     状态栏颜色写死、签收礼物的按钮跳错页」。核查 APK 的 classes.dex 后发现，
     原生侧其实早就注入了 JS 桥对象 window.WCCApp（方法：isNative / version /
     toast / download / shareApk / exportApk），但**站内 117 个文件里没有一处调用它**
     （全站 grep "WCCApp" 零命中，只有 update-check.js 用了原生顺带注入的 WCC_APP）。
     于是所有「需要原生配合」的能力都只能靠浏览器 API 硬试，试不通就表现为
     「改了也不生效」。本文件把这条断掉的链路接上，并且只做加法：
       · 不改任何页面的 UI 结构与既有交互
       · 拿不到原生能力时，一切行为与改动前完全一致（纯 Web 回退）
   ------------------------------------------------------------
   能力边界（实测自 classes.dex，不可臆造）：
     Bridge 实际导出：isNative() / version() / toast(String) / download(String)
                      shareApk() / exportApk()
     原生**没有**导出「申请运行时权限」「设置状态栏颜色」的 JS 方法；
     摄像头/麦克风的系统授权由 ChromeClient.onPermissionRequest → MainActivity
     .askPermission() 在原生侧自动完成（dex 内可见 CAMERA / RECORD_AUDIO /
     VIDEO_CAPTURE / AUDIO_CAPTURE 常量与 requestPermissions 调用）。
     所以网页端唯一该做的是：**真的去调 getUserMedia**，把请求送到原生那一层；
     过去很多页面在 navigator.mediaDevices 为空时直接放弃，请求根本没发出去。
   ============================================================ */
(function (g) {
  'use strict';

  var doc = g.document;

  function safe(fn, dft) { try { return fn(); } catch (e) { return dft; } }

  /* ---------- 1. 原生壳识别 ---------- */
  function raw() { return safe(function () { return g.WCCApp; }, null); }

  var native = !!(raw() && safe(function () { return raw().isNative(); }, false));
  /* 兜底：部分内核 isNative 抛异常，但注入脚本会打 data-native="1" */
  if (!native) native = safe(function () { return doc.documentElement.getAttribute('data-native') === '1'; }, false);

  var version = safe(function () { return native ? String(raw().version() || '') : ''; }, '');

  if (native) {
    try { doc.documentElement.setAttribute('data-native', '1'); } catch (e) {}
    try { doc.documentElement.classList.add('in-app'); } catch (e) {}
  }

  /* ---------- 2. 轻提示：App 内交给原生 Toast，Web 内回落到页面 toast ---------- */
  function toast(msg) {
    msg = String(msg == null ? '' : msg);
    if (native) {
      var ok = safe(function () { raw().toast(msg); return true; }, false);
      if (ok) return 'native';
    }
    /* Web 回退：优先用各页面自己的 toast 元素（#toast），没有就自己造一个 */
    var el = safe(function () { return doc.getElementById('toast'); }, null);
    if (!el) {
      el = doc.createElement('div');
      el.id = 'wcc-native-toast';
      el.style.cssText = 'position:fixed;left:50%;bottom:88px;transform:translateX(-50%);'
        + 'max-width:78vw;padding:10px 16px;border-radius:12px;background:rgba(0,0,0,.78);'
        + 'color:#fff;font-size:13px;line-height:1.45;z-index:2147483000;text-align:center;'
        + 'opacity:0;transition:opacity .18s;pointer-events:none;word-break:break-word';
      safe(function () { doc.body.appendChild(el); });
    }
    el.textContent = msg;
    el.classList.add('show');
    try { el.style.opacity = '1'; } catch (e) {}
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      try { el.classList.remove('show'); el.style.opacity = '0'; } catch (e) {}
    }, 1900);
    return 'web';
  }

  /* ---------- 3. 下载 / 导出安装包 / 分享 ---------- */
  function download(url) {
    if (native) {
      var ok = safe(function () { raw().download(String(url || '')); return true; }, false);
      if (ok) return 'native';
    }
    return safe(function () {
      var a = doc.createElement('a');
      a.href = String(url || '');
      a.rel = 'noopener';
      a.style.display = 'none';
      doc.body.appendChild(a);
      a.click();
      setTimeout(function () { try { a.remove(); } catch (e) {} }, 800);
      return 'web';
    }, 'fail');
  }

  function exportApk() {
    if (!native) return 'unsupported';
    return safe(function () { raw().exportApk(); return 'native'; }, 'fail');
  }

  function shareApk() {
    if (!native) return 'unsupported';
    return safe(function () { raw().shareApk(); return 'native'; }, 'fail');
  }

  /* ---------- 4. 系统通知 ----------
     【第40轮】App 壳里已经补上原生通知能力（WCCApp.notify / notifyCard /
     notifyPerm / notifyState / keepAlive），这里改成「原生优先」：
       有原生方法 → 交给系统通知栏（可跨桌面、可横幅）
       没有（浏览器打开） → 仍然走 Web Notification
     这一节只做加法，页面侧调用方式（WCCNative.notify.post / .request / .state）
     完全没变，所以 46 个引入本文件的页面都不用改。 */
  /* 注意：开关真值住在 settings-notify.html 的 wcc_settings_v1.notify，
     这里只读不写，避免两处各存一份导致「开关显示开、实际不弹」。 */
  var SETTINGS_KEY = 'wcc_settings_v1';
  function notifySw() {
    var s = safe(function () { return JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null') || {}; }, {});
    return s;
  }
  function notifyOn() { var s = notifySw(); return s.notify === undefined ? true : s.notify !== false; }
  function permState() {
    /* App 内：问原生（granted / denied / prompt），页面侧沿用 granted/denied/default 三态 */
    if (native) {
      var s = safe(function () { return String(raw().notifyState() || ''); }, '');
      if (s === 'granted') return 'granted';
      if (s === 'denied') return 'denied';
      if (s === 'prompt' || s === 'unknown') return 'default';
    }
    return safe(function () {
      if (!('Notification' in g)) return 'unsupported';
      return g.Notification.permission;
    }, 'unsupported');
  }
  function requestPermission() {
    return new Promise(function (resolve) {
      if (!notifyOn()) { resolve('off'); return; }
      /* App 内：交给原生弹系统权限框（Android 13+）或跳到系统通知设置页 */
      if (native && safe(function () { return typeof raw().notifyPerm === 'function'; }, false)) {
        var st0 = permState();
        if (st0 === 'granted') { resolve('granted'); return; }
        safe(function () { raw().notifyPerm(); }, null);
        var tick = 0;
        var timer = setInterval(function () {
          tick++;
          var st = permState();
          if (st === 'granted') { clearInterval(timer); resolve('granted'); return; }
          if (tick >= 30) { clearInterval(timer); resolve(st === 'denied' ? 'denied' : 'default'); }
        }, 400);
        return;
      }
      if (!('Notification' in g)) { resolve('unsupported'); return; }
      if (g.Notification.permission === 'granted') { resolve('granted'); return; }
      if (g.Notification.permission === 'denied') { resolve('denied'); return; }
      safe(function () {
        g.Notification.requestPermission().then(function (p) { resolve(p); }, function () { resolve('denied'); });
      }, null) || resolve('unsupported');
    });
  }
  /* 消息横幅（重要：heads-up，锁屏/桌面都能看到） */
  /* 第53轮（用户：弹窗里要显示有几条新消息，而不是只显示最新一条）：
     同一个会话（tag）在 90 秒内连续来消息时，标题后面累加成「· N 条新消息」，
     正文仍然是最后一条的内容——和微信的观感一致，又不会丢掉"到底堆了几条"。 */
  var UNREAD = {};
  function bumpUnread(tag) {
    var now = Date.now();
    var e = UNREAD[tag];
    if (!e || now - e.t > 90000) { e = { n: 0, t: now }; UNREAD[tag] = e; }
    e.n++; e.t = now;
    return e.n;
  }
  function clearUnread(tag) {
    if (tag) delete UNREAD[tag]; else UNREAD = {};
  }

  /* 跨桌面悬浮提醒（v53）：App 在后台/桌面上也能显示一条浮动提醒。
     没开「显示在其他应用上层」权限时，原生会自己跳去授权页并返回 false，这里不报错。 */
  function floatAlert(title, body) {
    if (!native) return false;
    return safe(function () {
      if (typeof raw().floatWin !== 'function') return false;
      return raw().floatWin(String(title || ''), String(body || '')) === true;
    }, false) === true;
  }

  /* ---------- v90 新增：通知失效自检 + 一次性引导 ---------- */
  var lastFail = '';
  var lastFailAt = 0;
  var GUIDE_KEY = 'wcc_notify_guide_v90';
  /* 每会话只劝一次，避免每条消息都弹提示把用户烦死 */
  function guideOnce() {
    var seen = safe(function () { return sessionStorage.getItem(GUIDE_KEY); }, '');
    if (seen) return false;
    safe(function () { sessionStorage.setItem(GUIDE_KEY, '1'); }, null);
    var st = permState();
    var msg = st === 'denied'
      ? '系统通知被关掉了，去「设置 → 新消息通知 → 申请通知权限」打开'
      : '系统通知还没授权，去「设置 → 新消息通知」点一下申请';
    setTimeout(function () { toast(msg); }, 600);
    return true;
  }
  /* 给设置页用的自检结果：一条能直接告诉用户「为什么收不到」的字符串 */
  function diag() {
    var st = permState();
    return {
      native: native,
      on: notifyOn(),
      state: st,
      lastFail: lastFail,
      lastFailAt: lastFailAt,
      reason: (!notifyOn() ? 'off'
        : (st === 'granted' ? 'ok'
          : (st === 'denied' ? 'system-denied'
            : (st === 'default' ? 'not-asked' : 'unsupported'))))
    };
  }
  /* 进 App 补一次通知授权：每会话只做一次，且只在「还没授权」时做。
     授权成功后原生侧 areNotificationsEnabled() 变真，Notifier.post 才会真的发通知。 */
  function ensure() {
    if (!native) return 'unsupported';
    if (!notifyOn()) return 'off';
    var st = permState();
    if (st === 'granted') return 'granted';
    var k = 'wcc_notify_ens_v90';
    if (safe(function () { return sessionStorage.getItem(k); }, '')) return st;
    safe(function () { sessionStorage.setItem(k, '1'); }, null);
    requestPermission();
    return st;
  }

  function post(title, body, opts) {
    opts = opts || {};
    if (!notifyOn()) return 'off';
    var tag = String(opts.tag || '');
    var t2 = String(title || '');
    if (tag && opts.count !== false) {
      var n = bumpUnread(tag);
      if (n > 1) t2 = t2 + ' · ' + n + ' 条新消息';
    }
    /* 重要消息同时弹一条桌面浮窗（查岗/系统提醒），和通知栏互不影响 */
    if (opts.float !== false) {
      try { floatAlert(t2, String(body || '')); } catch (e) {}
    }
    if (native) {
      var ok = safe(function () {
        /* 原生侧顺序是 notify(tag, title, body, url)，别按页面习惯传 */
        return raw().notify(tag, String(t2 || ''),
          String(body || ''), String(opts.url || '')) === true;
      }, false);
      if (ok) return 'native';
      /* 【v90 修 G4】原来这里只发一条 App 内 Toast 就 return 'native-toast'，
         调用方（interact.js sysNotify）看到不是 'native' 就静默丢弃，
         于是「系统通知没了」在用户侧完全无感、也无从得知原因。
         原生 Notifier.post 只在 can()==false 时返回 false，也就是：
           areNotificationsEnabled()==false（用户关了通知）或 POST_NOTIFICATIONS 未授予。
         这里把原因记下来给设置页自检，并在每会话第一次失败时给一次可感知的引导。 */
      lastFail = 'native-post-false';
      lastFailAt = Date.now();
      try { guideOnce(); } catch (eG) {}
      toast(t2 ? (t2 + '：' + body) : body);
      return 'native-toast';
    }
    return safe(function () {
      if (!('Notification' in g) || g.Notification.permission !== 'granted') return 'no-perm';
      var n = new g.Notification(String(t2 || '梦境字卡'), {
        body: String(body || ''), tag: tag || '', silent: opts.silent === true
      });
      n.onclick = function () { try { g.focus(); if (opts.url) location.href = opts.url; n.close(); } catch (e) {} };
      return 'web';
    }, 'fail');
  }

  /* 把角色头像交给原生（通知大图标用）：缩到 96px 转 base64 再写进 App 私有目录。
     只在 App 内有意义；图片跨域被 canvas 污染时静默跳过，不影响发通知。 */
  function syncAvatar(tag, url) {
    if (!native || !tag || !url) return false;
    if (!safe(function () { return typeof raw().saveAvatar === 'function'; }, false)) return false;
    var key = 'wcc_av_' + tag;
    try {
      if (g.sessionStorage && sessionStorage.getItem(key) === url) return true;
    } catch (e0) {}
    try {
      var img = new g.Image();
      img.onload = function () {
        try {
          var S = 96;
          var cv = doc.createElement('canvas');
          cv.width = S; cv.height = S;
          var cx = cv.getContext('2d');
          var w = img.width, h = img.height, s = Math.min(w, h);
          cx.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, S, S);
          var data = cv.toDataURL('image/jpeg', 0.86);
          /* v54：再生成一张「白色剪影 PNG」给通知栏左侧的小图标用。
             系统对通知小图标只取 alpha 通道，JPEG 没有透明度会变成一块白方块，
             所以按亮度转成 alpha，人像轮廓就会被系统染成单色显示。
             另外做两件事：圆形裁切（通知图标本身就是圆的，方形会顶边）；
             算一下平均不透明度，铺满整块（>82%）说明这张头像根本没有明暗层次，
             那就干脆不写，让原生回退成 MJ 标，免得通知栏出现一个白方块。 */
          var sil = '';
          try {
            var idt = cx.getImageData(0, 0, S, S);
            var px = idt.data;
            var R = S / 2 - 0.5, R2 = R * R, cx0 = S / 2 - 0.5, cy0 = S / 2 - 0.5;
            var lumArr = new Float32Array(S * S), sumL = 0, nIn = 0;
            for (var yy = 0; yy < S; yy++) {
              for (var xx = 0; xx < S; xx++) {
                var i = (yy * S + xx) * 4;
                var dx = xx - cx0, dy = yy - cy0;
                var inside = (dx * dx + dy * dy) <= R2;
                var lum = px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
                lumArr[yy * S + xx] = lum;
                if (inside) { sumL += lum; nIn++; }
              }
            }
            /* v55：改成自适应阈值再二分。
               之前是「亮度线性映射成 alpha」，深色头像（比如深背景的人像）
               整体亮度低，剪影几乎全透明，通知栏上看着就是「头像没了」。
               现在取圆形区域的平均亮度当阈值，亮于平均值的给满 alpha、
               暗于的剔掉，再用 36 个灰阶做柔性过渡，形状稳、不会空。 */
            var thr = nIn ? (sumL / nIn) : 128;
            var cover = 0;
            for (var k = 0; k < S * S; k++) {
              var xx2 = k % S, yy2 = (k - xx2) / S;
              var ddx = xx2 - cx0, ddy = yy2 - cy0;
              var ins = (ddx * ddx + ddy * ddy) <= R2;
              var a = ins ? ((lumArr[k] - thr + 18) / 36) * 255 : 0;
              if (a < 0) a = 0; else if (a > 255) a = 255;
              var j = k * 4;
              px[j] = 255; px[j + 1] = 255; px[j + 2] = 255; px[j + 3] = a;
              if (a > 128) cover++;
            }
            cover = cover / (S * S);
            /* 覆盖率太极端（几乎没有轮廓 / 糊成一整块）就放弃，回退成 MJ 标 */
            if (cover >= 0.12 && cover <= 0.88) {
              cx.putImageData(idt, 0, 0);
              sil = cv.toDataURL('image/png');
            }
          } catch (eSil) { sil = ''; }
          /* 通知的 tag 有两种写法（"角色key" 与 "wcc-角色key"），两种都存一份，
             原生按 tag 的 hashCode 找图，省得对不上号。 */
          safe(function () { raw().saveAvatar(tag, data); }, null);
          if (tag.indexOf('wcc-') === 0) safe(function () { raw().saveAvatar(tag.substring(4), data); }, null);
          else safe(function () { raw().saveAvatar('wcc-' + tag, data); }, null);
          if (sil) {
            safe(function () { raw().saveAvatar(tag + '.sil', sil); }, null);
            if (tag.indexOf('wcc-') === 0) safe(function () { raw().saveAvatar(tag.substring(4) + '.sil', sil); }, null);
            else safe(function () { raw().saveAvatar('wcc-' + tag + '.sil', sil); }, null);
          }
          try { if (g.sessionStorage) sessionStorage.setItem(key, url); } catch (e1) {}
        } catch (e2) {}
      };
      img.src = url;
      return true;
    } catch (e) { return false; }
  }
  /* 事件卡片通知（外卖/快递/日程这类，优先级低一档、不抢横幅） */
  function card(title, body, opts) {
    opts = opts || {};
    if (!notifyOn()) return 'off';
    if (native && safe(function () { return typeof raw().notifyCard === 'function'; }, false)) {
      var ok = safe(function () {
        return raw().notifyCard(String(opts.tag || ''), String(title || ''),
          String(body || ''), String(opts.url || '')) === true;
      }, false);
      if (ok) return 'native-card';
    }
    return post(title, body, opts);
  }
  /* 关掉某条 / 全部系统通知 */
  function cancel(tag) {
    if (!native) return 'unsupported';
    return safe(function () { raw().notifyCancel(String(tag || '')); return 'native'; }, 'fail');
  }

  /* ---------- 5. 摄像头 / 麦克风：把请求真的送到原生 ----------
     关键点：WebView 里 navigator.mediaDevices 为空有两种完全不同的原因，
     以前页面一律报「不支持」，用户无法判断该去哪里改：
       A. 页面不是安全上下文（http://dreams.localhost 在部分内核里不算）
       B. 内核确实没暴露接口（老 WebView / 被禁用）
     这里提供 probe() 给出确切原因，并保证「有接口就一定把请求发出去」。 */
  function secureCtx() {
    return safe(function () {
      if (g.isSecureContext === true) return true;
      var h = String(location.hostname || '').toLowerCase();
      if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
      if (/\.localhost$/.test(h)) return true;
      if (location.protocol === 'https:') return true;
      return false;
    }, false);
  }

  function probe() {
    var md = safe(function () { return navigator.mediaDevices; }, null);
    return {
      native: native,
      version: version,
      secure: secureCtx(),
      hasMediaDevices: !!md,
      hasGetUserMedia: !!(md && typeof md.getUserMedia === 'function'),
      hasRecorder: typeof g.MediaRecorder === 'function',
      protocol: safe(function () { return location.protocol; }, ''),
      host: safe(function () { return location.hostname; }, ''),
      notify: permState()
    };
  }

  /* 统一取流：先按调用方约束拿，失败按媒体守卫的规则降级重试 */
  function getStream(constraints, kind) {
    return new Promise(function (resolve, reject) {
      var md = safe(function () { return navigator.mediaDevices; }, null);
      if (!md || typeof md.getUserMedia !== 'function') {
        var e = new Error('当前环境没有暴露 navigator.mediaDevices（页面非安全上下文或内核禁用）');
        e.name = 'NotSupported';
        e.wccHint = 'App 内请确认底栏「设置 → 应用权限 → 相机 / 麦克风」已允许；'
          + '网页版需 https 或 localhost 打开。';
        reject(e);
        return;
      }
      md.getUserMedia(constraints || { audio: true }).then(resolve, function (err) {
        var n = String((err && err.name) || '');
        var retryable = n === 'OverconstrainedError' || n === 'ConstraintNotSatisfied' || n === 'TypeError';
        if (!retryable) { reject(err); return; }
        var simple = {};
        if (constraints && constraints.video) simple.video = true;
        if (constraints && constraints.audio) simple.audio = true;
        if (!simple.video && !simple.audio) { reject(err); return; }
        md.getUserMedia(simple).then(resolve, reject);
      });
    });
  }

  /* ---------- 6. 状态栏 / 安全区 ----------
     theme.js 已负责 <meta name="theme-color"> 随页面底色变化；
     App 内额外把「内容不能被状态栏压住」这件事兜住（原生有 InsetsTask 会改 padding，
     这里只做幂等补偿，不与之冲突：只在没有 data-native-insets 时才动）。 */
  function syncSafeArea() {
    if (!native) return;
    safe(function () {
      var st = g.getComputedStyle(doc.documentElement);
      var top = parseInt(st.getPropertyValue('--wcc-safe-top') || '0', 10) || 0;
      if (top > 0) doc.documentElement.style.setProperty('--wcc-safe-top', top + 'px');
    });
  }

  /* 截图报备（v53）：网页里的 getDisplayMedia 在 WebView 里永远拿不到权限，
     改由原生把 WebView 画面绘成 JPEG 回传。返回 dataURL，失败返回空串。 */
  function capture() {
    if (!native) return '';
    return safe(function () {
      if (typeof raw().capture !== 'function') return '';
      var s = raw().capture();
      return (s && String(s).indexOf('data:image') === 0) ? String(s) : '';
    }, '') || '';
  }

  /* ---------- 7. 对外 ---------- */
  g.WCCNative = {
    get native() { return native; },
    get version() { return version; },
    probe: probe,
    toast: toast,
    download: download,
    exportApk: exportApk,
    shareApk: shareApk,
    capture: capture,
    floatAlert: floatAlert,
    notify: { on: notifyOn, state: permState, request: requestPermission, post: post, card: card, cancel: cancel,
      avatar: syncAvatar, clearUnread: clearUnread, diag: diag, ensure: ensure },
    /* v90 新增：外链统一出口。原生命令表里没有 openUrl（已从 dex 核实），
       但 MainActivity.handleUrl(String) 会拦主框架跳转并 startActivity 交系统浏览器，
       所以 location.href 就是 App 内最可靠的外链通道；浏览器里退回 window.open。 */
    openUrl: function (u) {
      u = String(u || '');
      if (!u) return false;
      if (native) {
        var ok = safe(function () { g.location.href = u; return true; }, false);
        if (ok) return 'native';
      }
      return safe(function () { g.open(u, '_blank'); return 'web'; }, 'fail');
    },
    /* 常驻保活：让 App 退到后台/桌面时进程不被回收，通知才发得出来 */
    keepAlive: function (on) {
      if (!native) return 'unsupported';
      return safe(function () {
        if (on === false) raw().stopKeepAlive(); else raw().keepAlive();
        return 'native';
      }, 'fail');
    },
    getStream: getStream,
    syncSafeArea: syncSafeArea
  };

  /* 第40轮：App 内每次启动会话拉一次常驻服务（重复调用无副作用） */
  if (native) {
    safe(function () {
      if (typeof raw().keepAlive !== 'function') return;
      var k = 'wcc_alive_v40';
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
      raw().keepAlive();
    });
  }

  /* v77：进 App 就补一次通知权限申请（页面侧，不动原生）。
     Android 13+ 上 POST_NOTIFICATIONS 没授予，系统通知一条都发不出来，横幅更不会有；
     以前只有用户手动点「申请」才会问，冷启动从来不问，就一直停在未授权。 */
  if (native) {
    setTimeout(function () {
      safe(function () {
        /* 【v90 修 G4】原逻辑：只在 permState()==='default' 时申请。
           如果用户在系统里把通知关掉（areNotificationsEnabled()==false），
           permState() 返回 'denied'，这里直接 return，之后永远没人再问，
           前端又对失败静默 → 表现就是「系统通知没了」且毫无提示。
           现在改成走 ensure()：未授权就补一次申请/跳系统设置，并把状态摆到设置页。 */
        var st = ensure();
        if (st === 'denied' && !safe(function () { return sessionStorage.getItem('wcc_notify_denied_v90'); }, '')) {
          safe(function () { sessionStorage.setItem('wcc_notify_denied_v90', '1'); }, null);
          setTimeout(function () {
            toast('系统通知被系统关闭了：设置 → 新消息通知 → 申请通知权限');
          }, 2200);
        }
      });
    }, 1200);
  }

  /* 兼容别名：部分历史代码按 WCC_APP 取版本，原生桥就绪后补上（不覆盖原生注入的） */
  if (native) {
    safe(function () {
      g.WCC_APP = g.WCC_APP || { native: true, version: version };
      if (!g.WCC_APP.native) g.WCC_APP.native = true;
      if (version && !g.WCC_APP.version) g.WCC_APP.version = version;
    });
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', syncSafeArea, { once: true });
  } else {
    syncSafeArea();
  }
})(window);
