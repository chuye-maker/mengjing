/* 全站出行提醒：临近发车 / 登机时弹窗。
   任意页面加载后检查 wcc_tickets_v1，30 分钟内提醒一次，可稍后 10 分钟。 */
(function () {
  'use strict';
  var path = (location.pathname.split('/').pop() || '').toLowerCase();
  /* 兼容「去掉 .html 的托管地址」（线上实际是 /travel 这种路径） */
  if (path && path.indexOf('.') === -1) path += '.html';
  if (path === 'travel.html') return;
  var shownFor = '';
  var cssDone = false;

  function css() {
    if (cssDone) return;
    cssDone = true;
    var st = document.createElement('style');
    st.textContent =
      '.tr-mask{position:fixed;inset:0;z-index:1600;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:0 22px;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);opacity:0;transition:.2s}' +
      '.tr-mask.on{opacity:1}' +
      '.tr-dialog{width:100%;max-width:340px;background:#1a1b1f;border:.5px solid rgba(255,255,255,.11);border-radius:18px;padding:22px 20px 16px;box-shadow:0 24px 70px rgba(0,0,0,.55);transform:scale(.94);opacity:0;transition:.2s}' +
      '.tr-mask.on .tr-dialog{transform:none;opacity:1}' +
      '.tr-k{font-size:10px;letter-spacing:2px;color:#7f858d;text-align:center;margin-bottom:8px}' +
      '.tr-dialog h3{font-size:19px;font-weight:650;text-align:center;color:#f0f2f4}' +
      '.tr-dialog p{font-size:12px;color:#9a9da4;line-height:1.8;text-align:center;margin-top:8px}' +
      '.tr-ticket{margin:14px 0 0;border-radius:10px;background:#202227;border:.5px solid rgba(255,255,255,.07);padding:10px 12px;font-size:11px;color:#b9bdc4;line-height:1.9}' +
      '.tr-ticket b{color:#f2c477;font-weight:600}' +
      '.tr-acts{display:flex;gap:9px;margin-top:16px}' +
      '.tr-acts button{flex:1;height:42px;border-radius:11px;font-size:13px;font-weight:600}' +
      '.tr-acts .later{background:#23252a;color:#b9bdc4;border:.5px solid rgba(255,255,255,.1)}' +
      '.tr-acts .go{background:var(--c-brand);color:#fff}';
    (document.head || document.documentElement).appendChild(st);
  }

  function toast(msg) {
    var el = document.getElementById('wcc-tr-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'wcc-tr-toast';
      el.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:1700;background:rgba(10,11,13,.92);border:.5px solid rgba(255,255,255,.14);color:#fff;font-size:12.5px;padding:10px 15px;border-radius:10px;max-width:84vw;text-align:center;transition:.2s;opacity:0';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = '0'; }, 2000);
  }

  function build(T, t) {
    css();
    var train = t.kind === 'train';
    var seat = t.seat || T.seatFor(t);
    var mask = document.createElement('div');
    mask.className = 'tr-mask';
    mask.innerHTML = '<div class="tr-dialog">' +
      '<div class="tr-k">DEPARTURE SOON</div>' +
      '<h3>' + (train ? '该上车了' : '该登机了') + '</h3>' +
      '<p>现在出发去' + (train ? '车站' : '机场') + '，时间刚好。</p>' +
      '<div class="tr-ticket"><b>' + T.esc(t.no) + '</b> · ' + T.esc(t.from) + ' → ' + T.esc(t.to) + '<br>' +
      T.esc(t.date) + ' ' + T.esc(t.dep) + ' 出发 · 座位 ' + T.esc(seat) + '</div>' +
      '<div class="tr-acts"><button class="later">稍后提醒</button><button class="go">' + (train ? '确认上车' : '确认登机') + '</button></div></div>';
    document.body.appendChild(mask);
    requestAnimationFrame(function () { mask.classList.add('on'); });
    function close() { mask.classList.remove('on'); setTimeout(function () { if (mask.parentNode) mask.parentNode.removeChild(mask); }, 220); }
    mask.querySelector('.later').addEventListener('click', function () {
      T.snoozeTicket(t.id, 10); close(); toast('10 分钟后再提醒你');
    });
    mask.querySelector('.go').addEventListener('click', function () {
      T.updateTicket(t.id, { status: train ? 'boarded' : 'checkedin', boardedAt: Date.now() });
      close(); toast(train ? '已确认上车，一路顺利' : '已确认登机，旅途愉快');
    });
  }

  function tick() {
    var T = window.WCCTravel;
    if (!T) return;
    var t = T.nextTicket();
    if (!t || !t.paid || shownFor === t.id) return;
    var dep = Number(t.depAt) || 0;
    if (!dep) return;
    var sn = T.snoozeUntil()[t.id] || 0;
    var delta = dep - Date.now();
    if (delta <= 30 * 60000 && delta > -10 * 60000 && Date.now() > sn) {
      shownFor = t.id;
      build(T, t);
      setTimeout(function () { shownFor = ''; }, 5 * 60000);
    }
  }

  function boot() {
    if (!window.WCCTravel) {
      if (document.querySelector('script[src*="travel-store.js"]')) return;
      var s = document.createElement('script');
      s.src = 'travel-store.js?v=16';
      s.onload = function () { setTimeout(tick, 500); setInterval(tick, 30000); };
      (document.head || document.documentElement).appendChild(s);
      return;
    }
    setTimeout(tick, 1200);
    setInterval(tick, 30000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
