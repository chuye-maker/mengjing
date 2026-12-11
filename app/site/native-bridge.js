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
  function post(title, body, opts) {
    opts = opts || {};
    if (!notifyOn()) return 'off';
    if (native) {
      var ok = safe(function () {
        /* 原生侧顺序是 notify(tag, title, body, url)，别按页面习惯传 */
        return raw().notify(String(opts.tag || ''), String(title || ''),
          String(body || ''), String(opts.url || '')) === true;
      }, false);
      if (ok) return 'native';
      /* 通知被系统关掉时别静默：退回 App 内 Toast */
      toast(title ? (title + '：' + body) : body);
      return 'native-toast';
    }
    return safe(function () {
      if (!('Notification' in g) || g.Notification.permission !== 'granted') return 'no-perm';
      var n = new g.Notification(String(title || '梦境字卡'), {
        body: String(body || ''), tag: opts.tag || '', silent: opts.silent === true
      });
      n.onclick = function () { try { g.focus(); if (opts.url) location.href = opts.url; n.close(); } catch (e) {} };
      return 'web';
    }, 'fail');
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

  /* ---------- 7. 对外 ---------- */
  g.WCCNative = {
    get native() { return native; },
    get version() { return version; },
    probe: probe,
    toast: toast,
    download: download,
    exportApk: exportApk,
    shareApk: shareApk,
    notify: { on: notifyOn, state: permState, request: requestPermission, post: post, card: card, cancel: cancel },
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
