/* 全站悬浮播放器
   目标：一起听页退出后，音乐不在换页时被“掐死”。
   做法：每个页面启动时读 wcc_player_state_v1，按上次的歌曲/秒数继续播放，
   并在页面底部保留一个微信风的迷你播放条；点它回到一起听。
   注意：静态多页面站点无法让同一个 <audio> 跨文档存活，所以用“状态续播”实现无缝续听。 */
(function () {
  'use strict';
  var KEY = 'wcc_player_state_v1';
  var path = location.pathname.split('/').pop() || 'index.html';
  /* 兼容「去掉 .html 的托管地址」（线上实际是 /music、/chat 这种路径），否则本页也挂播放条 */
  if (path && path.indexOf('.') === -1) path += '.html';
  if (path === 'music.html') return;
  /* 第二十四轮：通话页是全屏通话界面，挂播放条会压在通话控件上，这里不挂 */
  if (path === 'voice-call.html' || path === 'video-call.html') return;

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function write(v) {
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {}
  }
  var state = read() || {};
  /* 第30轮修复「重进 App 就自己开始放歌」：
     只有同一次会话里站内切页才自动续播；冷启动（新开 App / 新标签）只恢复界面，
     不自动发声，等用户点播放键。sessionStorage 在新会话里是空的，正好用来判断。 */
  var sameSession = false;
  try {
    sameSession = sessionStorage.getItem('wcc_site_session') === '1';
    sessionStorage.setItem('wcc_site_session', '1');
  } catch (e) {}
  try {
    var sw = JSON.parse(localStorage.getItem('wcc_discover_switches_v1') || '{}');
    if (sw && sw.listen === false) return;
  } catch (e) {}
  /* 第二十四轮：移除 music-keeper.html 那套「开隐形窗口放歌」的保活。
     那套方式手机上不可用、也不适配需求。现在只按上一页留下的续播状态决定要不要挂迷你播放条。 */
  if (!state.active || !state.track || (!state.track.src && !state.track.title)) return;

  var track = state.track || { title: '', src: '' };
  /* v90（一起听切页卡顿）：歌单不再从 state 里带（那份 state 以前是「整个歌库 + 全部歌词」，
     写/读都上百 KB，换页时同步解析就是卡顿源）。现在统一从一起听自己的歌库键重建：
       · priority 1：wcc_music_lib_v1（music.html 维护的完整歌库，字段齐全、可直接换源播放）
       · priority 2：旧版 state.queue（兼容升级前遗留的 state） */
  var queue = (function () {
    try {
      var lib = JSON.parse(localStorage.getItem('wcc_music_lib_v1') || 'null');
      if (Array.isArray(lib) && lib.length) return lib.slice();
    } catch (e) {}
    return Array.isArray(state.queue) ? state.queue.slice() : [];
  })();
  var qIndex = Number(state.index || 0);
  var audio = new Audio();
  audio.preload = 'auto';
  var srcReady = false, objUrl = '';
  var seekTo = Math.max(0, Number(state.time || 0));
  function applySrc(url) {
    if (!url) return;
    if (objUrl) { try { URL.revokeObjectURL(objUrl); } catch (e) {} objUrl = ''; }
    if (url.indexOf('blob:') === 0) objUrl = url;
    audio.src = url;
    srcReady = true;
    /* 第41轮修复「换页断音卡顿」：
       旧写法在 <audio> 还没拿到 metadata 时就直接 play()，于是先从头播一小段，
       等 loadedmetadata 再把它拽到上次的秒数 —— 听感就是「咔一下、跳一下」。
       现在改成：先把定位做好、等能出声了再开始播，只留一次极短的接续等待。 */
    var located = false;
    function locate() {
      if (located) return;
      located = true;
      if (seekTo > 0.2) { try { audio.currentTime = seekTo; } catch (e) {} }
      startIfNeeded();
    }
    if (audio.readyState >= 1) locate();
    else audio.addEventListener('loadedmetadata', locate, { once: true });
    /* v90：兜底从 1200ms 放宽到 2600ms —— 慢网下 1200ms 时 metadata 还没到，
       locate() 会带着 seekTo 提前跑一次（seek 落空），随后 loadedmetadata 再跳一次，
       听感就是「咔一下、跳一下」。放宽后正常网络一律走 loadedmetadata，只跳一次。 */
    setTimeout(locate, 2600);
    if (state.playing) {
      /* 冷启动不自动播（见上方 sameSession 说明），只把界面摆成「可继续播」 */
      if (sameSession) { desired = true; playing = true; icon(); hint('续播中…'); }
      else { desired = false; playing = false; icon(); hint('点播放继续'); }
    }
  }
  /* 只在「已经定位好 + 缓冲够听」时才真正出声 */
  function startIfNeeded() {
    if (closed || !srcReady || !desired || !audio.src) return;
    function go() {
      if (closed || !desired) return;
      if (!audio.paused) { hint(''); return; }
      var p = audio.play();
      if (p && p.catch) p.catch(function () { hint('点播放继续'); });
      else hint('');
    }
    if (audio.readyState >= 2) go();
    else {
      audio.addEventListener('canplay', function () { go(); }, { once: true });
      setTimeout(function () { if (desired && audio.paused) go(); }, 1500);
    }
  }
  function loadIdb(url) {
    var key = url.replace(/^idb:\/\//, '');
    return new Promise(function (resolve) {
      var req;
      try { req = indexedDB.open('wcc_music_db_v1', 1); } catch (e) { resolve(''); return; }
      req.onupgradeneeded = function () { try { req.result.createObjectStore('files'); } catch (e) {} };
      req.onerror = function () { resolve(''); };
      req.onsuccess = function () {
        var db = req.result;
        try {
          var tx = db.transaction('files', 'readonly');
          var g = tx.objectStore('files').get(key);
          g.onsuccess = function () { resolve(g.result ? URL.createObjectURL(g.result) : ''); };
          g.onerror = function () { resolve(''); };
        } catch (e) { resolve(''); }
      };
    });
  }

  var el = document.createElement('div');
  el.className = 'wcc-gp';
  var cover = track.cover
    ? '<img src="' + esc(track.cover) + '" alt="">'
    : '<span class="gp-ph">' + esc((track.title || '♪').slice(0, 1)) + '</span>';
  el.innerHTML =
    '<div class="gp-main" id="gpMain">' +
      '<div class="gp-cover">' + cover + '</div>' +
      '<div class="gp-txt"><b id="gpTitle">' + esc(track.title || '未命名') + '</b><i id="gpArtist">' + esc(track.artist || '') + '</i></div>' +
      '<span class="gp-hint" id="gpHint"></span>' +
    '</div>' +
    '<button class="gp-btn gp-step" id="gpPrev" aria-label="上一首"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 5v14M18 6l-9 6 9 6z"/></svg></button>' +
    '<button class="gp-btn" id="gpToggle" aria-label="播放/暂停"></button>' +
    '<button class="gp-btn gp-step" id="gpNext" aria-label="下一首"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 5v14M6 6l9 6-9 6z"/></svg></button>' +
    '<button class="gp-close" id="gpClose" aria-label="关闭">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
    '</button>';

  var css = document.createElement('style');
  css.textContent =
    '.wcc-gp{position:fixed;z-index:1100;left:10px;right:10px;display:flex;align-items:center;gap:10px;' +
    'height:54px;padding:6px 8px 6px 6px;border-radius:var(--r-float,14px);' +
    'background:var(--bg-float,rgba(22,26,23,.58));' +
    'border:.5px solid var(--c-line-strong);box-shadow:var(--sh-float), inset 0 1px 0 rgba(255,255,255,.08);' +
    'backdrop-filter:var(--blur-float,blur(24px) saturate(1.35));-webkit-backdrop-filter:var(--blur-float,blur(24px) saturate(1.35));color:var(--c-text);' +
    'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;}' +
    '.wcc-gp .gp-main{display:flex;align-items:center;gap:9px;flex:1;min-width:0;cursor:pointer;}' +
    '.wcc-gp .gp-cover{width:42px;height:42px;border-radius:9px;overflow:hidden;background:#333;flex:0 0 auto;display:flex;align-items:center;justify-content:center;}' +
    '.wcc-gp .gp-cover img{width:100%;height:100%;object-fit:cover;}' +
    '.wcc-gp .gp-ph{font-size:16px;color:#fff;opacity:.8;}' +
    '.wcc-gp .gp-txt{min-width:0;}' +
    '.wcc-gp .gp-txt b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.wcc-gp .gp-txt i{display:block;font-size:10.5px;color:var(--c-text-2,#8d938e);font-style:normal;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.wcc-gp .gp-hint{font-size:10px;color:var(--c-text-2,#8d938e);flex:0 0 auto;margin-left:2px;}' +
    '.wcc-gp .gp-btn{width:38px;height:38px;border:0;background:transparent;color:var(--c-text);display:flex;align-items:center;justify-content:center;flex:0 0 auto;cursor:pointer;}' +
    '.wcc-gp .gp-btn svg{width:22px;height:22px;}' +
    '.wcc-gp .gp-step{width:30px;height:30px;opacity:.78;}' +
    '.wcc-gp .gp-step svg{width:17px;height:17px;}' +
    '.wcc-gp .gp-close{width:28px;height:28px;border:0;background:transparent;color:var(--c-text-3);display:flex;align-items:center;justify-content:center;flex:0 0 auto;cursor:pointer;}' +
    '.wcc-gp .gp-close svg{width:15px;height:15px;}' +
    '.wcc-gp.gp-kb{opacity:0;pointer-events:none;transform:translateY(8px);transition:opacity .16s,transform .16s;}' +
    '.wcc-gl{position:fixed;z-index:1090;left:22px;right:22px;pointer-events:none;text-align:center;' +
    'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;' +
    'filter:drop-shadow(0 2px 8px rgba(0,0,0,.55));display:none;}' +
    '.wcc-gl.show{display:block;}' +
    '.wcc-gl .l0{font-size:11px;color:rgba(255,255,255,.42);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.wcc-gl .l1{font-size:14px;font-weight:600;color:#fff;margin:4px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
    'text-shadow:0 1px 6px rgba(0,0,0,.7);}' +
    '.wcc-gl .l2{font-size:11px;color:rgba(255,255,255,.36);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}';
  document.head.appendChild(css);

  function fmtTime(t) {
    t = Math.max(0, Math.floor(t || 0));
    var m = Math.floor(t / 60), s = t % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  /* ---------- 全站悬浮歌词：所有页面都挂，守护窗模式下也照常走 ---------- */
  var lyricEl = document.createElement('div');
  lyricEl.className = 'wcc-gl';
  lyricEl.innerHTML = '<div class="l0"></div><div class="l1"></div><div class="l2"></div>';
  document.body.appendChild(lyricEl);
  function lyricOnNow() {
    try { return localStorage.getItem('wcc_float_lyrics') === '1'; } catch (e) { return false; }
  }
  function placeLyric(bottom) {
    lyricEl.style.bottom = 'calc(' + (bottom + 58) + 'px + env(safe-area-inset-bottom))';
  }
  function showLyric(arr, t, fallbackTitle) {
    if (!lyricOnNow()) { lyricEl.classList.remove('show'); return; }
    arr = arr && arr.length ? arr : null;
    if (!arr) {
      /* 这首歌没有歌词：退化成歌名浮字，至少让“悬浮歌词”在任何页面都看得见 */
      if (!fallbackTitle) { lyricEl.classList.remove('show'); return; }
      lyricEl.querySelector('.l0').textContent = '';
      lyricEl.querySelector('.l1').textContent = String(fallbackTitle);
      lyricEl.querySelector('.l2').textContent = '';
      lyricEl.classList.add('show');
      return;
    }
    var idx = -1;
    for (var i = 0; i < arr.length; i++) { if (Number(arr[i].t || 0) <= (t || 0) + 0.2) idx = i; else break; }
    if (idx < 0) idx = 0;
    lyricEl.querySelector('.l0').textContent = arr[idx - 1] ? arr[idx - 1].text : '';
    lyricEl.querySelector('.l1').textContent = arr[idx] ? arr[idx].text : '';
    lyricEl.querySelector('.l2').textContent = arr[idx + 1] ? arr[idx + 1].text : '';
    lyricEl.classList.add('show');
  }

  /* 第二十四轮：keeper 遥控条已移除，换页统一走「续播 + 迷你条」。 */

  var barBottom = 14;

  function mount() {
    document.body.appendChild(el);
    var bottom = 14;
    var tab = document.querySelector('.tab-bar') || document.querySelector('.tabbar');
    if (tab) bottom = tab.getBoundingClientRect().height + 8;
    if (path === 'chat.html') {
      bottom = 76;
    }
    /* 悬浮条是覆盖层：给底部内容留出一点滚动余量，别把最后一行/语音气泡挡住 */
    var sc = document.getElementById('ctScroll') || document.getElementById('scroll') || document.querySelector('.scroll') || document.querySelector('.chat-list');
    if (sc && !sc.__gpPad) {
      /* 第64轮：mount() 现在可能被重复调用（键盘收起时复位位置），
         这里记录一次原始 padding，只加一次 64，避免越加越大把列表顶空。 */
      var pb = parseFloat(getComputedStyle(sc).paddingBottom) || 0;
      sc.__gpPad = pb;
      sc.style.paddingBottom = (pb + 64) + 'px';
    }
    if (path === 'watch.html') bottom = 18;
    barBottom = bottom;
    el.style.bottom = 'calc(' + bottom + 'px + env(safe-area-inset-bottom))';
    placeLyric(bottom);
  }

  /* ============================================================
     第64轮修复（docx 第13/14项「没开一起听，打字却跳到一起听」「页面乱跳」）
     ------------------------------------------------------------
     根因（真机专属，桌面 Chromium 复现不出来）：
       安卓 WebView / iOS Safari 弹出软键盘时，visualViewport 变矮，
       chat.html 会把 .app 的高度改成可视高度，输入栏随之上移；
       但悬浮播放条是 position:fixed + bottom:76px，锚在【布局视口】，
       不会跟着上抬。于是它正好落在被顶起的输入栏位置上，
       用户伸手点输入框/键盘区域，实际点到的是播放条的 gpMain，
       而 gpMain 的点击行为就是 WCCNav.go('music.html') —— 表现成
       「没开一起听，打字却自己跳进一起听」「聊天页乱跳」「返回还回不去」。
     处理：键盘弹出期间把悬浮条整体让位（淡出并禁用指针事件），
       键盘收起后原样恢复；页面本身不隐藏、不卸载，播放不受影响。
     ============================================================ */
  (function keyboardDodge(){
    var vv = window.visualViewport;
    if (!vv) return;
    var baseH = 0;
    var hidden = false;
    function apply() {
      var h = Math.round(vv.height || 0);
      if (!h) return;
      if (!baseH) baseH = h;
      /* 可见高度明显变小 = 软键盘弹出 */
      var kb = baseH - h > 120;
      if (kb === hidden) return;   /* 键盘状态没变，无需反复改样式 */
      hidden = kb;
      if (kb) {
        el.classList.add('gp-kb');
        lyricEl.classList.remove('show');
      } else {
        el.classList.remove('gp-kb');
        /* 收起键盘后重新挂一次位置，避免 bottom 被中间过程改坏 */
        mount();
      }
    }
    vv.addEventListener('resize', apply);
    vv.addEventListener('scroll', apply);
    apply();
    /* 兜底：部分老 WebView 不派发 visualViewport 事件，用 focus 状态判断 */
    document.addEventListener('focusin', function (e) {
      if (e.target && e.target.tagName === 'INPUT') setTimeout(apply, 260);
    });
    document.addEventListener('focusout', function () { setTimeout(apply, 220); });
  })();
  /* 第25轮：按钮图标要跟随「用户想不想播」(desired)，而不是当前 audio.paused。
     旧逻辑里切页会销毁 <audio> 触发 pause，把 playing 写死成 false，
     于是刚切到新页面时悬浮窗明明还在播，图标却已经变成「播放」。 */
  var playing = !!state.playing;
  var desired = !!state.playing;
  function hint(t) {
    var h = document.getElementById('gpHint');
    if (h) h.textContent = t || '';
  }
  function paintLyric() {
    var arr = (state.lyrics && state.lyrics.length ? state.lyrics : (track.lyrics || []));
    showLyric(arr, audio.currentTime || state.time || 0, '♪ ' + (track.title || ''));
  }
  function icon() {
    document.getElementById('gpToggle').innerHTML = playing
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5v14M15 5v14"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M8 5.4v13.2L19 12z" fill="currentColor"/></svg>';
  }
  /* v90（一起听切页卡顿 / 断音）：
     这个函数挂在 timeupdate 上，旧实现是「每 250ms 无条件把整份 state 写回 localStorage」，
     而 state 里带着 queue（整个歌库）与 lyrics（整首歌词）—— 手机上就是持续的主线程
     同步写盘，直接把音频缓冲挤掉，听感是断音 + 卡。
     现在：① 1000ms 节流；② 秒数没推进就不写；③ 写出的 state 明确不带 queue/lyrics
     （queue 由上面的 wcc_music_lib_v1 重建，歌词由 track/悬浮层各自取）。 */
  var _lastWrite = 0, _lastSec = -1;
  function save(force) {
    if (closed) return;
    var t = audio.currentTime || 0;
    var now = Date.now();
    if (!force) {
      if (now - _lastWrite < 1000) return;
      if (Math.abs(t - _lastSec) < 1) return;
    }
    _lastWrite = now; _lastSec = t;
    state.time = t;
    state.playing = desired;
    state.active = true;
    state.index = qIndex;
    state.track = track;
    state.updated = now;
    /* 只写轻量定位，绝不回写歌库/歌词 */
    var out = {
      active: true, track: track, index: qIndex, time: t,
      playing: desired, updated: now,
      trackKey: track.id || (String(track.title || '') + '|' + String(track.artist || ''))
    };
    if (track && track.lyrics && track.lyrics.length) out.track = track;
    write(out);
  }
  var closed = false;
  function setPlaying(v) {
    playing = v;
    icon();
    save(true);
  }
  audio.addEventListener('timeupdate', function () { save(false); paintLyric(); });
  audio.addEventListener('seeked', paintLyric);
  audio.addEventListener('play', function () {
    desired = true;
    hint('');
    setPlaying(true);
  });
  audio.addEventListener('pause', function () {
    /* 若 desired 仍为 true，说明这次 pause 只是切页 / 换源 / 自动播放被拦截的副作用，
       不能把「想播」状态和按钮改掉，否则悬浮窗会在换页后错误显示成暂停态。 */
    if (desired) { save(false); return; }
    playing = false;
    icon();
    save(true);
  });
  audio.addEventListener('ended', function () {
    desired = false;
    playing = false;
    icon();
    save(true);
    toast('播放结束，回到一起听继续');
  });
  function toast(t) {
    var d = document.createElement('div');
    d.textContent = t;
    d.style.cssText = 'position:fixed;left:50%;bottom:130px;transform:translateX(-50%);z-index:130;background:rgba(0,0,0,.75);color:#fff;font-size:12px;padding:8px 12px;border-radius:8px;';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 1800);
  }
  function resume() {
    if (!state.playing || !srcReady || !audio.src) return;
    hint('正在续播…');
    var p = audio.play();
    if (p && p.catch) p.catch(function () {
      /* 浏览器拦截自动播放：先静音把时间轴接上，用户轻触页面立刻恢复声音 */
      audio.muted = true;
      var p2 = audio.play();
      if (p2 && p2.catch) p2.catch(function () {
        hint('点播放继续');
        playing = false;
        icon();
      });
      else hint('轻触页面恢复声音');
    });
  }
  function paintMeta() {
    var t = state.track || track;
    var title = document.getElementById('gpTitle');
    var artist = document.getElementById('gpArtist');
    if (title) title.textContent = t.title || '未命名';
    if (artist) artist.textContent = t.artist || '';
    var cv = el.querySelector('.gp-cover');
    if (cv) cv.innerHTML = t.cover ? '<img src="' + esc(t.cover) + '" alt="">' : '<span class="gp-ph">' + esc((t.title || '♪').slice(0, 1)) + '</span>';
  }
  function step(dir) {
    /* 第29轮修复：队列空时原来直接 location.href 跳去音乐页——
       用户在别的页面点一下悬浮窗的下一首，就被顶走。改成只提示，不跳页。 */
    if (!queue.length) { toast('播放列表是空的'); return; }
    qIndex = (qIndex + dir + queue.length) % queue.length;
    state.index = qIndex;
    state.track = queue[qIndex];
    state.time = 0;
    track = state.track;
    seekTo = 0;
    srcReady = false;
    try { audio.pause(); } catch (e) {}
    paintMeta();
    var src = String(track.src || '');
    if (src.indexOf('idb://') === 0) loadIdb(src).then(function (u) { applySrc(u); });
    else applySrc(src);
    state.playing = true;
    desired = true;
    if (srcReady) audio.play().catch(function () { hint('轻触继续'); });
    save(true);
  }

  mount();
  icon();
  paintLyric();
  /* 本地音乐存的是 idb://key，需要在当前页面重新取出 blob 才能播 */
  if (String(track.src).indexOf('idb://') === 0) {
    loadIdb(track.src).then(function (url) { applySrc(url); });
  } else {
    applySrc(track.src);
    try { audio.currentTime = seekTo; } catch (e) {}
  }
  /* 换页后浏览器常拦截自动播放；用户在新页面第一次点/触屏时顺手接上，
     这样大多数人不需要再找播放键 */
  document.addEventListener('pointerdown', function () {
    if (closed || !srcReady || !desired) return;
    if (audio.muted) { audio.muted = false; hint(''); }
    if (!audio.paused) return;
    audio.play().then(function () { hint(''); }).catch(function () { hint('点播放继续'); });
  }, true);
  document.getElementById('gpPrev').addEventListener('click', function (e) { e.stopPropagation(); step(-1); });
  document.getElementById('gpNext').addEventListener('click', function (e) { e.stopPropagation(); step(1); });
  document.getElementById('gpToggle').addEventListener('click', function (e) {
    e.stopPropagation();
    if (!srcReady) { toast('正在读取本地音频…'); return; }
    if (audio.paused) {
      desired = true;
      audio.muted = false;
      hint('正在续播…');
      audio.play().catch(function(){ hint('点播放继续'); toast('再点一次播放键即可开始'); });
    }
    else { desired = false; audio.pause(); hint(''); }
  });
  document.getElementById('gpClose').addEventListener('click', function (e) {
    e.stopPropagation();
    closed = true;
    audio.pause();
    playing = false;
    state.active = false;
    state.playing = false;
    state.time = audio.currentTime || 0;
    state.updated = Date.now();
    write(state);
    el.remove();
    lyricEl.remove();
    if (objUrl) { try { URL.revokeObjectURL(objUrl); } catch (e) {} objUrl = ''; }
  });
  document.getElementById('gpMain').addEventListener('click', function () {
    /* 键盘让位期间即使有点击落到条子上也不跳页（见 keyboardDodge） */
    if (el.classList.contains('gp-kb')) return;
    save(true);
    /* 第30轮修复「乱跳页面」：原来直接 location.href 跳，绕过站点返回栈，
       于是从音乐页返回时跳到首页而不是用户来的那一页。现在优先走 WCCNav。 */
    if (window.WCCNav && typeof WCCNav.go === 'function') WCCNav.go('music.html');
    else location.href = 'music.html';
  });

  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title || '', artist: track.artist || '', album: track.album || '',
        artwork: track.cover ? [{ src: track.cover, sizes: '500x500' }] : []
      });
      navigator.mediaSession.setActionHandler('play', function(){ audio.muted=false; audio.play().catch(function(){}); });
      navigator.mediaSession.setActionHandler('pause', function(){ audio.pause(); });
      navigator.mediaSession.setActionHandler('nexttrack', function(){ step(1); });
      navigator.mediaSession.setActionHandler('previoustrack', function(){ step(-1); });
    } catch (e) {}
  }

  window.addEventListener('pagehide', function () { save(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(true); });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  }
})();
