/* ============================================================
   media-guard.js —— 摄像头 / 麦克风统一诊断与降级（第36轮新增）
   ------------------------------------------------------------
   为什么需要它：
     用户反馈「打包成 App 后内核不支持摄像头/录音，以前能用」。
     实机上真正的失败原因有三类，页面以前只会笼统报一句「不支持」，看不出是哪一类：
       A. 非安全上下文：http 页面（含 WebView 里的 http://dreams.localhost）
          浏览器直接不暴露 navigator.mediaDevices，现象和「设备没有摄像头」一样；
       B. 系统/浏览器权限被拒（NotAllowedError）——MIUI / 鸿蒙 / 荣耀的
          「仅本次允许 / 禁止」开关、以及 App 的系统权限没给到；
       C. 设备被占用或参数不支持（NotReadableError / OverconstrainedError）。
     本模块只做三件事：统一判定、给出能看懂的原因、在拿不到流时提供可用降级。
     不改任何页面的 UI 结构与业务逻辑。
   ============================================================ */
(function (g) {
  'use strict';

  var ERR = {
    NotSupported:      '当前环境没有提供摄像头/麦克风接口（页面不是 https 或被内核禁用）。',
    SecurityError:     '当前页面不是安全上下文，浏览器禁止调用摄像头与麦克风。',
    NotAllowedError:   '权限被拒绝。请在系统设置里允许本应用的「相机 / 麦克风」，然后重新打开页面。',
    PermissionDenied:  '权限被拒绝。请在系统设置里允许本应用的「相机 / 麦克风」，然后重新打开页面。',
    NotFoundError:     '没有找到可用设备（可能是摄像头/麦克风被占用，或设备本身没有）。',
    DevicesNotFound:   '没有找到可用设备（可能是摄像头/麦克风被占用，或设备本身没有）。',
    NotReadableError:  '设备被其它应用占用，先关掉相机/录音类应用再试。',
    TrackStartError:   '设备被其它应用占用，先关掉相机/录音类应用再试。',
    OverconstrainedError: '当前设备不支持所请求的分辨率/声道，已尝试降低要求。',
    ConstraintNotSatisfied: '当前设备不支持所请求的分辨率/声道，已尝试降低要求。',
    AbortError:        '设备启动被中断，重试一次通常就好了。',
    TypeError:         '调用参数不被当前内核接受，已尝试改用最简参数。'
  };

  function secure() {
    try {
      if (window.isSecureContext === true) return true;
    } catch (e) {}
    /* 兜底：localhost / 127.0.0.1 / *.localhost 允许 http */
    try {
      var h = String(location.hostname || '').toLowerCase();
      if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
      if (/\.localhost$/.test(h)) return true;
    } catch (e) {}
    return false;
  }

  function hasApi(kind) {
    kind = kind || 'av';
    if (!navigator.mediaDevices) return false;
    if (kind === 'audio') return typeof navigator.mediaDevices.getUserMedia === 'function';
    return typeof navigator.mediaDevices.getUserMedia === 'function';
  }

  /* 统一的「为什么用不了」判定，返回 { ok, code, text } */
  function diagnose(err, kind) {
    var what = kind === 'audio' ? '麦克风' : (kind === 'video' ? '摄像头' : '摄像头与麦克风');
    if (err) {
      var n = String((err && err.name) || '');
      if (ERR[n]) return { ok: false, code: n, text: what + '：' + ERR[n] };
      return { ok: false, code: n || 'Unknown', text: what + '启动失败：' + ((err && err.message) || '未知原因') };
    }
    if (!secure()) return { ok: false, code: 'SecurityError', text: what + '：' + ERR.SecurityError };
    if (!navigator.mediaDevices) {
      /* WebView 里最常见的两种：内核太老、或 host 不是安全上下文 */
      return { ok: false, code: 'NotSupported', text: what + '：' + ERR.NotSupported };
    }
    if (typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return { ok: false, code: 'NotSupported', text: what + '：' + ERR.NotSupported };
    }
    return { ok: true, code: '', text: '' };
  }

  /* 带降级的取流：先按调用方给的约束，失败后逐步退到最简约束再试一次。
     只处理 Overconstrained / TypeError 这类「参数不被接受」的情况，
     权限类错误不重试（重试只会再弹一次系统权限框）。 */
  function getStream(constraints, kind) {
    return new Promise(function (resolve, reject) {
      var d = diagnose(null, kind);
      if (!d.ok) {
        var e0 = new Error(d.text);
        e0.name = d.code;
        e0.wccText = d.text;
        reject(e0);
        return;
      }
      navigator.mediaDevices.getUserMedia(constraints).then(resolve).catch(function (err) {
        var n = String((err && err.name) || '');
        var retryable = n === 'OverconstrainedError' || n === 'ConstraintNotSatisfied' || n === 'TypeError';
        if (!retryable) {
          try { err.wccText = diagnose(err, kind).text; } catch (e) {}
          reject(err);
          return;
        }
        var simple = {};
        if (constraints && constraints.video) simple.video = true;
        if (constraints && constraints.audio) simple.audio = true;
        if (!simple.video && !simple.audio) { reject(err); return; }
        navigator.mediaDevices.getUserMedia(simple).then(resolve).catch(function (err2) {
          try { err2.wccText = diagnose(err2, kind).text; } catch (e) {}
          reject(err2);
        });
      });
    });
  }

  /* 取不到摄像头时的降级：用系统相机拍一张。
     WebView 的 onShowFileChooser 是通的（APK 已实现），所以这条路在 App 里可用。 */
  function capturePhoto(cb) {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.setAttribute('capture', 'environment');
    inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      try { inp.remove(); } catch (e) {}
      cb(f || null);
    });
    document.body.appendChild(inp);
    inp.click();
  }
  function captureVideo(cb) {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'video/*';
    inp.setAttribute('capture', 'camcorder');
    inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      try { inp.remove(); } catch (e) {}
      cb(f || null);
    });
    document.body.appendChild(inp);
    inp.click();
  }

  g.WCCMedia = {
    secure: secure,
    hasApi: hasApi,
    diagnose: diagnose,
    getStream: getStream,
    capturePhoto: capturePhoto,
    captureVideo: captureVideo,
    text: function (err, kind) { return diagnose(err, kind).text; }
  };
})(window);
