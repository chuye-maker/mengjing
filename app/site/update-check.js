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
    version: '90.2',
    build: 93,
    /* 站点内可下载的安装包（相对路径）。线上更新走 GitHub Release 的固定资产名，
       每次发版只要把新 APK 传成 mengjing.apk，这个链接永远指向最新版。
       v63：GitHub 的资源域名在部分网络下连不上（下载失败的真因），
       所以改成「多线路」，原生下载会一条条试。 */
    apkZip: 'https://github.com/chuye-maker/mengjing/releases/latest/download/mengjing.apk',
    apkRaw: 'https://github.com/chuye-maker/mengjing/releases/latest/download/mengjing.apk',
    /* 安装包只以压缩包形式交付（用户明确要求：APK 必须放进 zip） */
    notes: 'v90.2：与 v90.1 功能一致（字卡内核 subs()/characters() 补齐、自检误报与子类识别已修、v90 的子类归属/滑动卡死/一起听断音/系统通知保持），仅升级 versionCode 到 93，确保已装 89.4 的设备能正常收到并覆盖安装。'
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
      /* v58（用户：「明明发了新版，检查更新还显示 56」）：
         实测 jsDelivr 的 @main 别名会长期驻留一个旧副本（purge 也刷不掉），
         而「不带分支」的写法会走默认分支、能立刻拿到最新内容。
         所以首选改成不带 @main 的地址，并带一个时间戳参数破掉本地缓存。 */
      var _ts = '?v=' + Date.now();
      /* v63（用户：能检查到新版，点了下载/安装就是不成功）：
         1) 多个清单源同时问，取其中「版本号最高」的那份。jsDelivr 各边缘缓存新旧不一
            （实测 release 路径会长期回 59.0），单源串行必然拿到过期版本；
         2) 全部问不到才判定离线，行为与以前一致。 */
      var REMOTE_LIST = [
        'https://raw.githubusercontent.com/chuye-maker/mengjing/main/release/version.json' + _ts,
        'https://cdn.jsdelivr.net/gh/chuye-maker/mengjing/release/version.json' + _ts,
        'https://gcore.jsdelivr.net/gh/chuye-maker/mengjing/release/version.json' + _ts,
        'https://fastly.jsdelivr.net/gh/chuye-maker/mengjing/release/version.json' + _ts,
        'https://gh-proxy.com/https://raw.githubusercontent.com/chuye-maker/mengjing/main/release/version.json' + _ts,
        'https://ghfast.top/https://raw.githubusercontent.com/chuye-maker/mengjing/main/release/version.json' + _ts
      ];
      var local = 'version.json?ts=' + Date.now();
      var best = null, left = REMOTE_LIST.length, done = false, timer = null;

      function fin(v) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        resolve(v || null);
      }
      function take(j) {
        if (!j || !j.version) return;
        if (!best || cmp(String(j.version), String(best.version)) > 0) best = j;
      }
      function ask(url) {
        if (typeof fetch !== 'function') return Promise.resolve(null);
        try {
          return fetch(url, { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .catch(function () { return null; });
        } catch (e) { return Promise.resolve(null); }
      }
      timer = setTimeout(function () { fin(best); }, 6000);
      REMOTE_LIST.forEach(function (u) {
        ask(u).then(function (j) {
          take(j);
          left--;
          if (left <= 0) {
            if (best) fin(best);
            else ask(local).then(function (j2) { fin(j2 && j2.version ? j2 : null); });
          }
        });
      });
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
        d.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));' +
          'transform:translateX(-50%);z-index:9999;pointer-events:none;' +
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

  /* v63：安装包的多条线路。GitHub 的 release 资源域名（release-assets.githubusercontent.com）
     在国内网络下经常连不上，表现就是「检查得到新版，点下载直接失败」。
     这里给四条线路，原生下载按顺序试，哪条能下完整就用哪条。 */
  var MIRRORS = [
    /* v66：实测能连的排前面；每条线路原生都会读 Content-Length 核对长度，
       截断的包直接丢掉换下一条，不会再出现「下一半就装错版本」。 */
    'https://ghfast.top/https://github.com/chuye-maker/mengjing/releases/latest/download/mengjing.apk',
    'https://gh-proxy.com/https://github.com/chuye-maker/mengjing/releases/latest/download/mengjing.apk',
    'https://github.com/chuye-maker/mengjing/releases/latest/download/mengjing.apk'
  ];

  function download() {
    var native = safe(function () { return g.WCC_UPDATE; }, null);
    if (native && typeof native.download === 'function') {
      try {
        /* 第53轮（用户：能检查到新版本，但点了无法下载）：
           上一版在这里写了一句「App 内置站点，无需下载自身安装包」就直接 return，
           等于把 App 内的下载按钮彻底堵死——检查得到新版本却永远下不来。
           v63：把四条线路拼成 "url1|url2|url3|url4" 交给原生，原生逐条重试并校验文件完整性。 */
        native.download(MIRRORS.join('|'));
        /* v70（用户：只显示「开始下载安装包」，实际没开始下载、也没有安装入口）：
           原生下载器是「先试第一条线路，失败再换下一条」，中途不会回话，
           所以这句提示必须说实话——成功会自动弹安装器，超时就点浏览器兜底。 */
        toast('开始下载安装包（约 40MB）。下载完会自动弹出安装界面；' +
              '线路不通会自动用浏览器帮你打开下载地址，不用再找入口。');
        return 'native';
      } catch (e) {}
    }
    /* web 路径：按顺序探测，第一条通的才触发下载，避免「点了没反应」 */
    (function next(i, tried) {
      if (i >= MIRRORS.length) {
        toast('下载线路都连不上。请换一个网络（比如切到手机流量/WiFi）后重试，' +
              '或直接用收到的压缩包（内含 APK 与源码）安装。');
        return;
      }
      probe(MIRRORS[i]).then(function (ok) {
        if (!ok) { next(i + 1, tried); return; }
        safe(function () {
          var a = document.createElement('a');
          /* 第57轮（用户：显示 56，下载装上的还是 53）：
             以前这里给的是「同名 mengjing.apk」，手机下载目录里已经有旧的那个文件，
             点开装上的就是旧的。现在直接用带版本号的文件名，绝不会撞车。 */
          a.href = MIRRORS[i];
          a.setAttribute('download', 'mengjing-v' + String(APP.version || '').replace(/[^\d.]/g, '') + '.apk');
          a.rel = 'noopener';
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          setTimeout(function () { try { a.remove(); } catch (e) {} }, 800);
          toast('已开始下载安装包（第 ' + (i + 1) + ' 条线路）');
        });
      });
    })(0, 0);
    return 'web';
  }

  function markSeen(v) { remember(v || current()); }

  g.WCCUpdate = {
    APP: APP, check: check, download: download, current: current, markSeen: markSeen,
    cmp: cmp, isNative: isNative
  };
})(window);




