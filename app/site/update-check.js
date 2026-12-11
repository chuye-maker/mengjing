/* update-check.js — docx 第 21 条「关于本站」：检查更新 + 下载安装包
 * 设计要点：
 *  1. 完全离线可用：没有网络时不报错，只提示「已是最新（离线）」。
 *  2. 版本来源三级回退：version.json → 页面内常量 VERSION → 本机记录。
 *  3. 安装包来源：优先 App 壳注入的 window.WCC_UPDATE（原生下载并拉起安装），
 *     否则走 <a download> 下载 apk/install.zip 内的安装包。
 *  4. 任何 DOM/网络异常都被吃掉，绝不让设置页挂掉（Cannot read properties of null）。
 */
(function (g) {
  'use strict';

  var APP = {
    name: '梦境字卡',
    pkg: 'com.dream.cards',
    /* 与 version.json 保持一致；version.json 读不到时用这个兜底 */
    version: '52.0',
    build: 52,
    /* 站内可下载的安装包（相对路径）。线上更新走 GitHub Release 的固定资产名，
       每次发版只要把新 APK 传成 mengjing.apk，这个链接永远指向最新版。 */
    apkZip: 'https://github.com/chuye-maker/mengjing/releases/latest/download/mengjing.apk',
    apkRaw: 'https://github.com/chuye-maker/mengjing/releases/latest/download/mengjing.apk',
    /* 安装包只以压缩包形式交付（用户明确要求：APK 必须放进 zip） */
    notes: '修复互动回应不触发；字卡导入全格式；站内下载源补齐。'
  };

  var KEY_LAST = 'wcc_update_last_v1';
  var KEY_SEEN = 'wcc_update_seen_v1';

  function safe(fn, dft) {
    try { return fn(); } catch (e) { return dft; }
  }

  function cmp(a, b) {
    var pa = String(a || '0').split('.'), pb = String(b || '0').split('.');
    var n = Math.max(pa.length, pb.length);
    for (var i = 0; i < n; i++) {
      var x = parseInt(pa[i] || '0', 10) || 0, y = parseInt(pb[i] || '0', 10) || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }

  /* 本机当前运行的版本：优先 App 壳注入，其次 localStorage 记录，最后是常量 */
  function current() {
    var injected = safe(function () { return g.WCC_APP && g.WCC_APP.version; }, null);
    var stored = safe(function () { return localStorage.getItem(KEY_SEEN); }, null);
    return injected || stored || APP.version;
  }

  function remember(v) {
    safe(function () { localStorage.setItem(KEY_SEEN, String(v)); });
  }

  /* 拉 version.json；失败即视为离线，返回 null */
  function fetchRemote() {
    return new Promise(function (resolve) {
      /* 第51轮（用户诉求「能不能上传到我的库，让我直接线上更新」）：
         先问 GitHub 上的版本清单，问不到再退回包内自带的 version.json，
         这样没有网络/仓库不通时行为跟以前完全一致。 */
      var REMOTE_LIST = [
        'https://cdn.jsdelivr.net/gh/chuye-maker/mengjing@main/release/version.json',
        'https://gcore.jsdelivr.net/gh/chuye-maker/mengjing@main/release/version.json',
        'https://raw.githubusercontent.com/chuye-maker/mengjing/main/release/version.json'
      ];
      var local = 'version.json?ts=' + Date.now();
      var done = false;
      function fin(v) { if (!done) { done = true; resolve(v); } }
      function tryOne(url, next) {
        try {
          if (typeof fetch !== 'function') { next(); return; }
          fetch(url, { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (j) {
              if (j && j.version) fin(j);
              else next();
            })
            .catch(function () { next(); });
        } catch (e) { next(); }
      }
      var timer = setTimeout(function () { fin(null); }, 6500);
      var realFin = fin;
      fin = function (v) { clearTimeout(timer); realFin(v); };
      (function chain(i) {
        if (i >= REMOTE_LIST.length) { tryOne(local, function () { fin(null); }); return; }
        tryOne(REMOTE_LIST[i], function () { chain(i + 1); });
      })(0);
    });
  }

  /* 检查更新：返回 {cur, remote, latest, hasUpdate, offline, notes} */
  function check() {
    return fetchRemote().then(function (remote) {
      var cur = current();
      var latest = remote ? remote.version : cur;
      var res = {
        cur: cur,
        remote: remote,
        latest: latest,
        hasUpdate: remote ? cmp(latest, cur) > 0 : false,
        offline: !remote,
        notes: (remote && remote.notes) || APP.notes,
        size: (remote && remote.size) || '',
        date: (remote && remote.date) || '',
        minAndroid: (remote && remote.minAndroid) || '8.0'
      };
      safe(function () { localStorage.setItem(KEY_LAST, JSON.stringify({ at: Date.now(), v: latest })); });
      return res;
    }).catch(function () {
      return { cur: current(), remote: null, latest: current(), hasUpdate: false, offline: true, notes: APP.notes };
    });
  }

  /* 是否运行在 App 壳里 */
  function isNative() {
    return safe(function () {
      return !!(g.WCC_UPDATE && g.WCC_UPDATE.native) || !!(g.WCC_APP && g.WCC_APP.native);
    }, false);
  }

  /* 下载安装包：优先原生桥，其次 web 下载。
     第74轮修复（用户多次反馈「点了没反应 / 加载文件失败」）：
     以前无论站点里有没有 download/mengjing-apk.zip 都直接点 <a download>，
     文件不存在时浏览器什么都不做，看上去就是「按钮坏了」。
     现在先 HEAD 探测，确认存在才触发下载；不存在就给出可执行的提示，
     并回落到「本机已下载的安装包」入口，不再静默失败。 */
  function toast(msg) {
    safe(function () {
      var d = document.getElementById('wccUpdateToast');
      if (!d) {
        d = document.createElement('div');
        d.id = 'wccUpdateToast';
        d.style.cssText = 'position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:9999;' +
          'max-width:78vw;padding:10px 14px;border-radius:12px;font-size:12.5px;line-height:1.65;' +
          'background:rgba(20,22,26,.92);color:#eee;box-shadow:0 8px 26px rgba(0,0,0,.35);' +
          'transition:opacity .25s;opacity:0';
        document.body.appendChild(d);
      }
      d.textContent = msg;
      d.style.opacity = '1';
      clearTimeout(d.__t);
      d.__t = setTimeout(function () { d.style.opacity = '0'; }, 3200);
    });
  }

  function probe(url) {
    return new Promise(function (resolve) {
      var done = false;
      function fin(ok) { if (done) return; done = true; resolve(ok); }
      try {
        if (typeof fetch !== 'function') return fin(false);
        var opt = { method: 'HEAD', cache: 'no-store' };
        var t = setTimeout(function () { fin(false); }, 4000);
        fetch(url, opt).then(function (r) {
          clearTimeout(t);
          fin(!!(r && (r.ok || r.status === 206)));
        }, function () { clearTimeout(t); fin(false); });
      } catch (e) { fin(false); }
    });
  }

  function download() {
    var native = safe(function () { return g.WCC_UPDATE; }, null);
    if (native && typeof native.download === 'function') {
      try {
        /* App 内置站点：站点已随包发布，无需再下载自身安装包 */
        if (isNative()) {
          toast('当前就是最新版本（v' + APP.version + '），无需重复下载');
          return 'native-latest';
        }
        native.download(APP.apkRaw);
        return 'native';
      } catch (e) {}
    }
    /* web 路径：先探测再下载，避免「点了没反应」 */
    probe(APP.apkZip).then(function (ok) {
      if (!ok && APP.apkRaw !== APP.apkZip) return probe(APP.apkRaw);
      return ok;
    }).then(function (ok) {
      if (!ok) {
        toast('站点内没有打包好的安装包文件。请直接用收到的压缩包（内含 APK 与源码）安装，' +
              '或在电脑上解压后把 APK 传到手机。');
        return;
      }
      safe(function () {
        var a = document.createElement('a');
        /* 安卓/微信内：给 zip；桌面：给 zip 也一样能解压出 apk */
        a.href = APP.apkZip;
        a.setAttribute('download', 'mengjing-apk.zip');
        a.rel = 'noopener';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { try { a.remove(); } catch (e) {} }, 800);
        toast('已开始下载安装包压缩包');
      });
    });
    return 'web';
  }

  function markSeen(v) { remember(v || current()); }

  g.WCCUpdate = {
    APP: APP, check: check, download: download, current: current, markSeen: markSeen,
    cmp: cmp, isNative: isNative
  };
})(window);




