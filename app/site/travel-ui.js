/* 第十六轮 · 出行业务共用 UI：Toast / 底部弹层 / 支付失败 / 充值 / 头像 / 酒店封面 */
(function () {
  'use strict';
  var T = window.WCCTravel;
  if (!T) return;
  var toastTimer = null;

  function toast(msg) {
    var el = document.getElementById('tToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tToast';
      el.className = 't-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2100);
  }

  function closeMask(el) {
    if (!el) return;
    el.classList.remove('on');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 250);
  }

  function sheet(html, opt) {
    opt = opt || {};
    var mask = document.createElement('div');
    mask.className = 't-mask' + (opt.cls ? ' ' + opt.cls : '');
    mask.innerHTML = '<div class="t-sheet">' + (opt.grab === false ? '' : '<div class="t-grab"></div>') + html + '</div>';
    document.body.appendChild(mask);
    requestAnimationFrame(function () { mask.classList.add('on'); });
    mask.addEventListener('click', function (e) {
      if (e.target === mask) closeMask(mask);
    });
    mask.querySelectorAll('[data-t-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeMask(mask); });
    });
    if (opt.onOpen) opt.onOpen(mask);
    return mask;
  }

  function confirmBox(o) {
    var mask = document.createElement('div');
    mask.className = 't-mask';
    mask.innerHTML = '<div class="t-dialog">' +
      (o.kicker ? '<div class="t-dialog-kicker">' + T.esc(o.kicker) + '</div>' : '') +
      '<h3>' + T.esc(o.title || '') + '</h3>' +
      '<p>' + (o.html || T.esc(o.text || '')) + '</p>' +
      '<div class="t-dialog-acts">' +
      '<button class="t-btn ghost" data-no>' + T.esc(o.cancel || '取消') + '</button>' +
      '<button class="t-btn' + (o.danger ? ' danger' : '') + '" data-yes>' + T.esc(o.ok || '确定') + '</button>' +
      '</div></div>';
    document.body.appendChild(mask);
    requestAnimationFrame(function () { mask.classList.add('on'); });
    function done(v) { closeMask(mask); if (o.onDone) o.onDone(v); }
    mask.querySelector('[data-no]').addEventListener('click', function () { done(false); });
    mask.querySelector('[data-yes]').addEventListener('click', function () { done(true); });
    return mask;
  }

  function payFail(res, retry) {
    var need = res && res.need != null ? res.need : 0;
    var bal = res && res.balance != null ? res.balance : T.balance();
    var mask = document.createElement('div');
    mask.className = 't-mask';
    mask.innerHTML = '<div class="t-dialog payfail">' +
      '<div class="pf-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3.5" y="6" width="17" height="13" rx="2.2"/><path d="M3.5 10h17M15.5 14.5h2"/></svg><span>!</span></div>' +
      '<h3>支付失败</h3>' +
      '<div class="pf-main">余额不足</div>' +
      '<p>当前钱包余额 <b>¥' + T.fmt(bal) + '</b>，还差 <b class="hl">¥' + T.fmt(need) + '</b>。</p>' +
      '<div class="pf-bar"><span>本次应付 ¥' + T.fmt((res && res.need != null ? bal + need : 0)) + '</span><span>缺口 ¥' + T.fmt(need) + '</span></div>' +
      '<div class="t-dialog-acts"><button class="t-btn ghost" data-cancel>换一种方式</button><button class="t-btn" data-recharge>去充值</button></div>' +
      '<div class="pf-note">充值后可以直接回来重试，订单会保留 15 分钟。</div>' +
      '</div>';
    document.body.appendChild(mask);
    requestAnimationFrame(function () { mask.classList.add('on'); });
    mask.querySelector('[data-cancel]').addEventListener('click', function () { closeMask(mask); });
    mask.querySelector('[data-recharge]').addEventListener('click', function () {
      closeMask(mask);
      recharge(function () { if (retry) retry(); });
    });
  }

  function recharge(onDone) {
    var PRESET = [100, 500, 1000, 5000];
    var mask = document.createElement('div');
    mask.className = 't-mask';
    mask.innerHTML = '<div class="t-sheet">' +
      '<div class="t-grab"></div>' +
      '<div class="t-sheet-h"><h3>充值到零钱</h3><button class="t-x" data-t-close>×</button></div>' +
      '<p class="t-sheet-p">演示环境，充值只写入本机钱包，不连接真实支付。</div>' +
      '<div class="t-recharge">' +
      PRESET.map(function (n) { return '<button data-amt="' + n + '"><b>¥' + n + '</b><span>立即到账</span></button>'; }).join('') +
      '</div>' +
      '<div class="t-amount"><span>¥</span><input id="tRechargeAmt" inputmode="decimal" placeholder="自定义金额"></div>' +
      '<div class="t-sheet-acts"><button class="t-btn ghost" data-t-close>取消</button><button class="t-btn" id="tDoRecharge">确认充值</button></div>' +
      '</div>';
    document.body.appendChild(mask);
    requestAnimationFrame(function () { mask.classList.add('on'); });
    var input = mask.querySelector('#tRechargeAmt');
    mask.querySelectorAll('[data-amt]').forEach(function (b) {
      b.addEventListener('click', function () {
        mask.querySelectorAll('[data-amt]').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        input.value = b.getAttribute('data-amt');
      });
    });
    mask.addEventListener('click', function (e) { if (e.target === mask) closeMask(mask); });
    mask.querySelectorAll('[data-t-close]').forEach(function (b) { b.addEventListener('click', function () { closeMask(mask); }); });
    mask.querySelector('#tDoRecharge').addEventListener('click', function () {
      var n = Number(input.value);
      if (!n || n <= 0) { toast('请输入充值金额'); return; }
      var r = window.WCCWallet.recharge(n, '充值到零钱');
      if (!r.ok) { toast(r.message || '充值失败'); return; }
      closeMask(mask);
      toast('已充值 ¥' + T.fmt(n));
      if (onDone) setTimeout(onDone, 250);
    });
  }

  function avatar(d, cls) {
    if (!d) d = { name: '梦', avatar: '', grad: 3 };
    var g = (Number(d.grad) || 0) % 6;
    var inner = d.avatar ? '<img src="' + T.esc(d.avatar) + '" alt="">' : '<span>' + T.esc(String(d.name || '梦').slice(-1)) + '</span>';
    return '<span class="t-av g' + g + ' ' + (cls || '') + '">' + inner + '</span>';
  }

  function cover(h, opt) {
    opt = opt || {};
    var p = h.palette || ['#1b2430', '#8aa0b8', '#d8b46a'];
    var id = 'cv' + String(h.id).replace(/[^a-z0-9]/gi, '') + (opt.k || '');
    var shape = h.shape || 'tower';
    var w = 360, ht = opt.h || 220;
    var sky = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + p[0] + '"/><stop offset=".62" stop-color="' + mix(p[0], '#000000', .15) + '"/><stop offset="1" stop-color="' + mix(p[0], '#000000', .38) + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + p[1] + '" stop-opacity=".55"/><stop offset="1" stop-color="' + p[1] + '" stop-opacity=".05"/></linearGradient></defs>';
    var stars = '';
    for (var i = 0; i < 18; i++) {
      var x = (i * 73 + h.name.length * 19) % 360, y = (i * 31 + 11) % 120;
      stars += '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 3 === 0 ? 1.2 : .7) + '" fill="#fff" opacity="' + (.25 + (i % 5) * .1) + '"/>';
    }
    var moon = '<circle cx="' + (292 - (h.name.length % 3) * 6) + '" cy="46" r="18" fill="' + p[1] + '" opacity=".28"/><circle cx="' + (292 - (h.name.length % 3) * 6) + '" cy="46" r="11" fill="#fff" opacity=".62"/>';
    var bld = '';
    if (shape === 'tower') {
      bld = '<rect x="104" y="78" width="42" height="142" fill="#0a0c0f" opacity=".9"/><rect x="152" y="52" width="62" height="168" fill="#0b0d11" opacity=".95"/><rect x="220" y="92" width="46" height="128" fill="#090b0e" opacity=".9"/><rect x="152" y="52" width="62" height="3" fill="' + p[2] + '" opacity=".5"/>';
      for (var r = 0; r < 8; r++) for (var c = 0; c < 4; c++) {
        bld += '<rect x="' + (158 + c * 14) + '" y="' + (62 + r * 18) + '" width="7" height="9" fill="' + p[2] + '" opacity="' + ((r + c) % 3 ? .35 : .7) + '"/>';
      }
    } else if (shape === 'mansion') {
      bld = '<path d="M84 220V118l42-30 42 30v102" fill="#0b0d10" opacity=".94"/><path d="M126 220V96l58-36 58 36v124" fill="#0d0f13" opacity=".96"/><rect x="168" y="150" width="30" height="70" fill="' + p[2] + '" opacity=".18"/><path d="M112 120l14-9 14 9M226 128l14-9 14 9" stroke="' + p[2] + '" stroke-opacity=".4" stroke-width="2"/>';
      for (var r2 = 0; r2 < 4; r2++) for (var c2 = 0; c2 < 3; c2++) {
        bld += '<rect x="' + (142 + c2 * 34) + '" y="' + (136 + r2 * 20) + '" width="10" height="12" fill="' + p[2] + '" opacity="' + ((r2 + c2) % 2 ? .28 : .58) + '"/>';
      }
    } else if (shape === 'castle') {
      bld = '<path d="M90 220V110h26V90h20v20h30V78h24v32h22V96h24v124" fill="#0a0c0f" opacity=".95"/><path d="M110 90l8-18 8 18M206 78l8-18 8 18" fill="' + p[2] + '" opacity=".32"/><rect x="160" y="150" width="26" height="70" fill="' + p[2] + '" opacity=".15"/><path d="M86 112h32M198 90h32" stroke="' + p[2] + '" stroke-opacity=".35" stroke-width="2"/>';
      for (var r3 = 0; r3 < 4; r3++) for (var c3 = 0; c3 < 3; c3++) {
        bld += '<rect x="' + (150 + c3 * 30) + '" y="' + (128 + r3 * 22) + '" width="8" height="11" fill="' + p[2] + '" opacity="' + ((r3 + c3) % 2 ? .3 : .62) + '"/>';
      }
    } else if (shape === 'villa') {
      /* 第74轮（用户：不同地区不同风格 / 不同房型不同布局的可视化要分明）：
         独栋别墅 —— 两层小楼 + 侧边泳池 + 棕榈，和塔楼/庄园/城堡一眼可分。 */
      bld = '<path d="M96 220V138h74v-42h76v124" fill="#0a0d10" opacity=".94"/>' +
        '<path d="M96 138h150" stroke="' + p[2] + '" stroke-opacity=".35" stroke-width="2"/>' +
        '<rect x="112" y="152" width="22" height="34" fill="' + p[2] + '" opacity=".42"/>' +
        '<rect x="146" y="152" width="26" height="22" fill="' + p[2] + '" opacity=".3"/>' +
        '<rect x="186" y="112" width="34" height="26" fill="' + p[2] + '" opacity=".38"/>' +
        '<rect x="246" y="176" width="82" height="26" rx="4" fill="#7fd3d0" fill-opacity=".45"/>' +
        '<path d="M250 176c8 5 14-3 22 0s14-3 22 0 14-3 22 0" stroke="#cfeeea" stroke-opacity=".6" stroke-width="1.4" fill="none"/>' +
        '<path d="M70 220V150" stroke="#0b1310" stroke-width="3"/><path d="M58 150c6-10 18-10 24 0z" fill="#0b1310"/>';
    } else if (shape === 'minsu') {
      /* 民宿 —— 矮坡屋顶小院 + 院墙 + 灯笼，强调「整院 / 老房子」。 */
      bld = '<path d="M108 220v-58l44-30 44 30v58" fill="#0a0d10" opacity=".95"/>' +
        '<path d="M204 220v-40l34-24 34 24v40" fill="#0b0e12" opacity=".9"/>' +
        '<rect x="148" y="188" width="10" height="32" fill="' + p[2] + '" opacity=".35"/>' +
        '<rect x="230" y="198" width="8" height="22" fill="' + p[2] + '" opacity=".3"/>' +
        '<path d="M70 220v-26h44v26M290 220v-22h40v22" fill="#0a0c0f" opacity=".7"/>' +
        '<circle cx="132" cy="158" r="5" fill="' + p[2] + '" opacity=".55"/>' +
        '<circle cx="238" cy="170" r="4" fill="' + p[2] + '" opacity=".45"/>' +
        '<path d="M74 194h60M282 198h48" stroke="' + p[2] + '" stroke-opacity=".22"/>';
    } else if (shape === 'exotic') {
      /* 异域 —— 圆顶 + 拱券回廊 + 尖塔，用于曼谷/威尼斯/圣托里尼。 */
      bld = '<path d="M96 220V150h60v-24h56v24h56v70" fill="#0a0d10" opacity=".94"/>' +
        '<path d="M96 126a30 26 0 0160 0z" fill="' + p[2] + '" opacity=".22"/>' +
        '<path d="M150 96a26 24 0 0152 0z" fill="' + p[2] + '" opacity=".3"/>' +
        '<path d="M156 96V72" stroke="' + p[2] + '" stroke-opacity=".45" stroke-width="2"/>' +
        '<circle cx="156" cy="68" r="3" fill="' + p[2] + '" opacity=".6"/>' +
        '<path d="M112 220v-42a10 10 0 0120 0v42M156 220v-42a10 10 0 0120 0v42M200 220v-42a10 10 0 0120 0v42" fill="' + p[2] + '" fill-opacity=".18" stroke="' + p[2] + '" stroke-opacity=".4" stroke-width="1.2"/>';
    } else if (shape === 'seaview') {
      /* 海景 —— 悬崖上的整面玻璃盒子 + 海平线 + 无边泳池，用于三亚/厦门/圣托里尼。 */
      bld = '<rect x="88" y="128" width="196" height="92" rx="4" fill="#0a0d10" opacity=".9"/>' +
        '<rect x="96" y="136" width="180" height="42" fill="' + p[1] + '" fill-opacity=".55"/>' +
        '<path d="M0 182h360" stroke="#7fd3d0" stroke-opacity=".35" stroke-width="2"/>' +
        '<rect y="182" width="360" height="38" fill="#0b2530" opacity=".75"/>' +
        '<path d="M0 196c14 4 22-4 36 0s22-4 36 0 22-4 36 0 22-4 36 0 22-4 36 0 22-4 36 0 22-4 36 0 22-4 36 0" stroke="#9fd8de" stroke-opacity=".5" stroke-width="1.3" fill="none"/>' +
        '<rect x="228" y="196" width="96" height="22" rx="3" fill="#7fd3d0" fill-opacity=".4"/>' +
        '<path d="M120 172h140" stroke="' + p[2] + '" stroke-opacity=".25"/>';
    } else {
      /* onsen / 温泉别院 —— 屋顶 + 汤池热汽 */
      bld = '<path d="M88 220V132h44v-18h36v18h44v88" fill="#0a0d10" opacity=".93"/><path d="M84 132l88-52 88 52" fill="' + p[0] + '" opacity=".62"/><path d="M84 132l88-52 88 52" stroke="' + p[2] + '" stroke-opacity=".42" stroke-width="2"/><rect x="150" y="170" width="60" height="50" fill="' + p[2] + '" opacity=".14"/>';
      bld += '<circle cx="74" cy="164" r="22" fill="#0a1210" opacity=".85"/><circle cx="302" cy="176" r="28" fill="#0a1210" opacity=".8"/><path d="M74 186V148M302 204V150" stroke="#0b1310" stroke-width="3"/>';
      /* 温泉：池面 + 三道热汽（第74轮补，让 onsen 与塔楼区分开） */
      bld += '<rect x="238" y="196" width="72" height="18" rx="4" fill="#c98b5e" fill-opacity=".35"/>';
      bld += '<path d="M254 190c-4-8 2-10 0-16s4-8 0-14M276 190c-4-8 2-10 0-16s4-8 0-14M298 190c-4-8 2-10 0-16s4-8 0-14" stroke="#ffffff" stroke-opacity=".22" stroke-width="1.6" fill="none"/>';
    }
    var ground = '<path d="M0 220h360v30H0z" fill="#07080a" opacity=".9"/><path d="M0 214h360" stroke="' + p[2] + '" stroke-opacity=".18"/>';
    return '<svg viewBox="0 0 360 250" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block">' + sky +
      '<rect width="360" height="250" fill="url(#' + id + ')"/>' + stars + moon +
      '<rect y="150" width="360" height="80" fill="url(#' + id + 'w)" opacity=".5"/>' + bld + ground +
      '<rect y="0" width="360" height="250" fill="url(#' + id + ')" opacity=".16"/></svg>';
  }

  function mix(a, b, t) {
    function p(x) { var s = String(x).replace('#', ''); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; var n = parseInt(s, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
    var pa = p(a), pb = p(b), r = pa.map(function (v, i) { return Math.round(v + (pb[i] - v) * t); });
    return '#' + r.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }

  function money(n) { return '¥' + T.fmt(n); }

  window.WCCTravelUI = {
    toast: toast, sheet: sheet, closeMask: closeMask, confirm: confirmBox, payFail: payFail,
    recharge: recharge, avatar: avatar, cover: cover, money: money
  };
})();
