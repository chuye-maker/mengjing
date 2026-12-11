/* 商城 / 外卖 / 礼物 · 公共交互层（第十二轮）
   结算、充值、地址、订单、上传、发送对象选择，全部做成可复用的浮层，
   三个页面只负责自己的列表，付款与售后流程保持一致。 */
(function(){
  'use strict';
  var M = window.WCCMall;
  var fmt = M.fmt, esc = M.esc;
  var live = [];

  function injectStyle(){
    if(document.getElementById('muiStyle')) return;
    var st = document.createElement('style');
    st.id = 'muiStyle';
    st.textContent = [
      '.mui-mask{position:fixed;inset:0;z-index:120;background:rgba(0,0,0,.66);display:flex;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;transition:opacity .18s}',
      '.mui-mask.on{opacity:1}',
      '.mui-sheet{width:100%;max-width:520px;max-height:90vh;overflow:auto;background:#17181b;border-radius:20px 20px 0 0;border-top:.5px solid rgba(255,255,255,.1);padding:8px 0 calc(16px + env(safe-area-inset-bottom,0px));transform:translateY(24px);transition:transform .2s cubic-bezier(.2,.8,.2,1)}',
      '.mui-mask.on .mui-sheet{transform:none}',
      '.mui-sheet::-webkit-scrollbar{width:0}',
      '.mui-grab{width:36px;height:4px;border-radius:3px;background:#3a3d43;margin:4px auto 6px}',
      '.mui-h{display:flex;align-items:center;gap:8px;padding:10px 18px 6px}',
      '.mui-h h3{font-size:17px;font-weight:650;flex:1;letter-spacing:.2px}',
      '.mui-x{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:#8f939b;background:rgba(255,255,255,.05)}',
      '.mui-x svg{width:15px;height:15px}',
      '.mui-p{font-size:11.5px;color:#7b7f87;line-height:1.7;padding:2px 18px 12px}',
      '.mui-line{display:flex;gap:11px;padding:11px 18px;align-items:center}',
      '.mui-line+.mui-line{border-top:.5px solid rgba(255,255,255,.06)}',
      '.mui-thumb{width:56px;height:56px;border-radius:10px;object-fit:cover;background:#24262b;flex:0 0 auto}',
      '.mui-thumb.ph{display:grid;place-items:center;color:#5d6168;font-size:18px}',
      '.mui-lm{flex:1;min-width:0}',
      '.mui-ln{font-size:13.5px;line-height:1.4;font-weight:550;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.mui-ls{font-size:10.5px;color:#7b7f87;margin-top:4px}',
      '.mui-lp{text-align:right;flex:0 0 auto;font-variant-numeric:tabular-nums}',
      '.mui-lp b{display:block;font-size:14px;color:#ff9f8e;font-weight:650}',
      '.mui-lp span{font-size:10px;color:#6e727a}',
      '.mui-field{padding:11px 18px;border-top:.5px solid rgba(255,255,255,.06)}',
      '.mui-field label{display:flex;align-items:center;gap:6px;font-size:11px;color:#7b7f87;margin-bottom:8px}',
      '.mui-field label .tag{font-size:9.5px;color:#ffb27a;background:rgba(245,166,35,.14);padding:1px 5px;border-radius:4px}',
      '.mui-input,.mui-textarea,.mui-select{width:100%;background:#23252a;border:.5px solid rgba(255,255,255,.08);border-radius:10px;padding:11px 12px;font-size:13px;color:#e9eaed;line-height:1.5;outline:none;font-family:inherit}',
      '.mui-input:focus,.mui-textarea:focus{border-color:rgba(7,193,96,.5)}',
      '.mui-textarea{min-height:64px;resize:none}',
      '.mui-row{display:flex;align-items:center;gap:9px;padding:12px 18px;border-top:.5px solid rgba(255,255,255,.06);font-size:12.5px}',
      '.mui-row .t{flex:1;color:#c9ccd2}',
      '.mui-row .v{color:#8f939b;font-size:11.5px;max-width:56%;text-align:right}',
      '.mui-seg{display:flex;gap:8px;padding:4px 18px 10px;flex-wrap:wrap}',
      '.mui-seg button{height:36px;padding:0 14px;border-radius:10px;background:#23252a;border:.5px solid rgba(255,255,255,.08);font-size:12.5px;color:#b9bcc2;display:flex;align-items:center;gap:7px;max-width:100%}',
      '.mui-seg button.on{background:rgba(7,193,96,.13);border-color:rgba(7,193,96,.5);color:#7fe0a8}',
      '.mui-seg .av{width:22px;height:22px;border-radius:6px;display:grid;place-items:center;font-size:10px;color:#fff;background:linear-gradient(135deg,#7f7fd5,#86a8e7);overflow:hidden;flex:0 0 auto}',
      '.mui-seg .av img{width:100%;height:100%;object-fit:cover}',
      '.mui-foot{padding:12px 16px 2px;position:sticky;bottom:0;background:linear-gradient(180deg,rgba(23,24,27,0),#17181b 34%)}',
      '.mui-sum{display:flex;align-items:baseline;justify-content:flex-end;gap:8px;padding:2px 4px 10px;font-size:11.5px;color:#8f939b}',
      '.mui-sum b{font-size:23px;color:#ff9f8e;font-weight:700;font-variant-numeric:tabular-nums}',
      '.mui-acts{display:flex;gap:9px}',
      '.mui-btn{flex:1;height:47px;border-radius:12px;font-size:14px;font-weight:650;background:var(--c-brand);color:#fff}',
      '.mui-btn:active{background:#04964a}',
      '.mui-btn.ghost{background:#23252a;color:#e9eaed;border:.5px solid rgba(255,255,255,.08)}',
      '.mui-btn.orange{background:linear-gradient(135deg,#ff8a3d,#ff5f2e)}',
      '.mui-btn.sm{height:36px;font-size:12.5px;border-radius:9px;flex:0 0 auto;padding:0 14px}',
      '.mui-btn:disabled{opacity:.5}',
      '.mui-ok{text-align:center;padding:22px 22px 6px}',
      '.mui-ok .ring{width:62px;height:62px;border-radius:50%;margin:0 auto 14px;display:grid;place-items:center;background:rgba(7,193,96,.12);color:#5be39a;border:.5px solid rgba(7,193,96,.35)}',
      '.mui-ok .ring svg{width:28px;height:28px}',
      '.mui-ok h4{font-size:17px;font-weight:650}',
      '.mui-ok .sub{font-size:11.5px;color:#7b7f87;margin-top:6px}',
      '.mui-reply{margin:14px 18px 4px;padding:13px 14px;border-radius:13px;background:rgba(7,193,96,.07);border:.5px solid rgba(7,193,96,.18);font-size:12.5px;line-height:1.8;color:#cfe9d8;text-align:left}',
      '.mui-reply .who{font-size:10.5px;color:#79c79b;margin-bottom:6px}',
      '.mui-chips{display:flex;flex-wrap:wrap;gap:8px;padding:6px 18px 12px}',
      '.mui-chips button{height:33px;padding:0 13px;border-radius:17px;background:rgba(255,255,255,.055);border:.5px solid rgba(255,255,255,.08);font-size:12px;color:#c6c9cf}',
      '.mui-chips button.on{background:rgba(7,193,96,.12);border-color:rgba(7,193,96,.45);color:#7fe0a8}',
      '.mui-cart-line{display:flex;gap:10px;align-items:center;padding:11px 16px;border-top:.5px solid rgba(255,255,255,.06)}',
      '.mui-cart-line .ck{width:21px;height:21px;border-radius:50%;border:1px solid rgba(255,255,255,.22);display:grid;place-items:center;flex:0 0 auto;color:transparent}',
      '.mui-cart-line .ck.on{background:var(--c-brand);border-color:var(--c-brand);color:#fff}',
      '.mui-cart-line .ck svg{width:12px;height:12px}',
      '.mui-cart-head{display:flex;align-items:center;gap:8px;padding:10px 16px;border-top:.5px solid rgba(255,255,255,.06)}',
      '.mui-cart-head .ck{width:21px;height:21px;border-radius:50%;border:1px solid rgba(255,255,255,.22);display:grid;place-items:center;flex:0 0 auto;color:transparent}',
      '.mui-cart-head .ck.on{background:var(--c-brand);border-color:var(--c-brand);color:#fff}',
      '.mui-cart-head .ck svg{width:12px;height:12px}',
      '.mui-cart-head .lb{font-size:12px;color:#d6d8dc}',
      '.mui-cart-head .tt{margin-left:auto;font-size:10.5px;color:#7d818a}',
      '.mui-stepper{display:flex;align-items:center;gap:0;height:27px;border:.5px solid rgba(255,255,255,.12);border-radius:8px;overflow:hidden;flex:0 0 auto}',
      '.mui-stepper button{width:26px;height:100%;font-size:14px;color:#b9bcc2}',
      '.mui-stepper span{min-width:24px;text-align:center;font-size:12px;font-variant-numeric:tabular-nums}',
      '.mui-del{font-size:11px;color:#ff8a8a;padding:5px 8px;border-radius:7px;background:rgba(250,81,81,.1)}',
      '.mui-empty{text-align:center;color:#6e727a;font-size:12.5px;padding:36px 20px;line-height:1.9}',
      '.mui-ghost{font-size:11px;color:#8f939b;text-decoration:underline;text-underline-offset:3px}',
      '.mui-order{padding:12px 18px;border-top:.5px solid rgba(255,255,255,.06)}',
      '.mui-order .top{display:flex;align-items:center;gap:8px;font-size:11px;color:#8f939b}',
      '.mui-order .top .st{margin-left:auto;color:#7fe0a8}',
      '.mui-order .nm{font-size:12.5px;margin-top:7px;line-height:1.6;color:#dfe1e5}',
      '.mui-order .bt{display:flex;align-items:baseline;gap:8px;margin-top:6px;font-size:11px;color:#6e727a}',
      /* 第61轮：订单按归属分组的小标题（我自己新增的类，不改原有 .mui-order 样式） */
      '.mui-ogroup{padding:14px 18px 4px;font-size:11.5px;color:#8f939b;letter-spacing:.4px}',
      '.mui-order .bt b{color:#ff9f8e;font-size:14px;margin-left:auto;font-variant-numeric:tabular-nums}',
      '.mui-upload-prev{width:100%;height:150px;border-radius:12px;background:#23252a center/cover no-repeat;display:grid;place-items:center;color:#656a72;font-size:12px;margin:0 0 10px;overflow:hidden;border:.5px dashed rgba(255,255,255,.14);position:relative}',
      '.mui-upload-prev img{width:100%;height:100%;object-fit:cover}',
      '.mui-foot-note{font-size:10px;color:#6b6f77;text-align:center;padding:9px 18px 0;line-height:1.6}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function toast(msg){
    var el = document.querySelector('.toast');
    if(el){
      el.textContent = msg; el.classList.add('on');
      clearTimeout(el.__t);
      el.__t = setTimeout(function(){ el.classList.remove('on'); }, 1900);
      return;
    }
    el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;bottom:100px;transform:translateX(-50%);z-index:200;background:rgba(0,0,0,.85);color:#fff;font-size:12.5px;padding:9px 15px;border-radius:9px;max-width:80vw;text-align:center';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function(){ el.remove(); }, 1900);
  }

  function open(html, opt){
    opt = opt || {};
    injectStyle();
    var mask = document.createElement('div');
    mask.className = 'mui-mask';
    mask.innerHTML = '<div class="mui-sheet">' + html + '</div>';
    document.body.appendChild(mask);
    requestAnimationFrame(function(){ mask.classList.add('on'); });
    var api = {
      el: mask,
      sheet: mask.querySelector('.mui-sheet'),
      close: function(){
        mask.classList.remove('on');
        setTimeout(function(){ mask.remove(); }, 200);
        live = live.filter(function(x){ return x !== api; });
      },
      set: function(inner){ mask.querySelector('.mui-sheet').innerHTML = inner; if(opt.onUpdate) try{ opt.onUpdate(api); }catch(e){} }
    };
    function bind(){ if(opt.onMount) try{ opt.onMount(api); }catch(e){} }
    mask.addEventListener('click', function(e){
      if(e.target === mask && !opt.locked) api.close();
      var x = e.target.closest('[data-mui-close]');
      if(x) api.close();
    });
    live.push(api);
    bind();
    return api;
  }

  function closeAll(){ live.slice().forEach(function(a){ a.close(); }); }

  function thumb(item){
    var img = item && item.img;
    if(img) return '<img class="mui-thumb" src="' + esc(img) + '" alt="" onerror="this.style.display=\'none\'">';
    return '<div class="mui-thumb ph">◻</div>';
  }

  var PAY_BUSY = false;

  /* ---------- 结算 ---------- */
  function checkout(opt){
    opt = opt || {};
    var mode = opt.mode || 'mall';
    var lines = (opt.lines || []).slice();
    if(!lines.length){ toast('没有可结算的商品'); return; }
    var dream = opt.dream || M.currentDream();
    var to = opt.to || (mode === 'gift' ? 'dream' : 'me');
    if(mode === 'gift') to = 'dream';
    /* 第二十三轮：一个梦角都没有时，别把订单记在一个不存在的收件人身上
       （原来会落到「示例梦角」这种假名字）。直接提示去添加。 */
    if(to === 'dream' && (!dream || dream.empty)){
      toast('还没有梦角，先去「通讯录 → 添加」建一个再来');
      return;
    }
    var me = window.WCCMe ? WCCMe.get() : { name:'我', address:'' };
    var addr = opt.addr || me.address || '';
    var note = opt.note || '';
    var total = M.sum(lines);
    var merchant = opt.merchant || null;
    var couponList = M.couponsFor(mode, total);
    var coupon = couponList.length ? couponList[0] : null;
    var discount = coupon ? coupon.off : 0;
    var payable = M.money(total - discount);
    function couponText(){
      return coupon ? ('已减 ¥' + fmt(coupon.off) + ' · ' + coupon.name) : '暂无可用券';
    }
    function moneyLine(){
      return coupon ? ('券已减 ¥' + fmt(discount)) : '';
    }

    var itemsHtml = lines.map(function(l){
      return '<div class="mui-line">' + thumb(l.item) +
        '<div class="mui-lm"><div class="mui-ln">' + esc(l.item.name) + '</div>' +
        '<div class="mui-ls">' + esc((l.item.short || l.item.cat || '') + (merchant ? ' · ' + merchant.name : '')) + '</div></div>' +
        '<div class="mui-lp"><b>¥' + fmt(l.item.price * l.qty) + '</b><span>x' + l.qty + '</span></div></div>';
    }).join('');

    var segHtml = '';
    if(mode !== 'gift'){
      segHtml = '<div class="mui-field"><label>这份给谁</label><div class="mui-seg" style="padding:0">' +
        seg('me', '自己', '我', to === 'me') +
        seg('dream', esc(dream.name), esc((dream.name || '梦').slice(-1)), to === 'dream') +
        '</div></div>';
    }else{
      segHtml = '<div class="mui-field"><label>送给谁</label><div class="mui-seg" style="padding:0">' +
        seg('dream', esc(dream.name), esc((dream.name || '梦').slice(-1)), true) +
        '</div></div>';
    }

    var html =
      '<div class="mui-grab"></div>' +
      '<div class="mui-h"><h3>' + (mode === 'gift' ? '确认送出' : '确认订单') + '</h3>' +
      '<button class="mui-x" data-mui-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="mui-p">' + (mode === 'gift' ? '付款后会直接送到 TA 的聊天窗口，TA 会回你。' : (mode === 'takeout' ? '下单后从零钱扣款，配送信息会同步到聊天。' : '从零钱扣款，可选择自己留下或直接送给 TA。')) + '</div>' +
      itemsHtml +
      '<div class="mui-row" data-coupon-row><div class="t">优惠券</div><div class="v" data-couponv>' + couponText() + '</div><button class="mui-btn sm ghost" data-coupon-toggle>选择</button></div>' +
      '<div data-coupon-list style="display:none;padding:0 16px 4px"></div>' +
      segHtml +
      (mode !== 'gift' ? '<div class="mui-row"><div class="t">收货地址</div><div class="v" data-addr>' + esc(addr || '未填写，点击填写') + '</div><button class="mui-btn sm ghost" data-edit-addr>修改</button></div>' : '') +
      '<div class="mui-field"><label>祝福语 <span class="tag">' + (mode === 'gift' ? '建议写一句' : '选填') + '</span></label>' +
      '<textarea class="mui-textarea" data-note maxlength="80" placeholder="' + (mode === 'takeout' ? '例如：趁热吃，别熬夜。' : '例如：看到它就想到你。') + '">' + esc(note) + '</textarea></div>' +
      '<div class="mui-row"><div class="t">零钱余额</div><div class="v" data-bal>¥' + fmt(window.WCCWallet ? WCCWallet.balance() : 0) + '</div><button class="mui-btn sm ghost" data-recharge>充值</button></div>' +
      '<div class="mui-foot"><div class="mui-sum">' + (coupon ? '<span style="font-size:10px;color:#7fe0a8;margin-right:6px" data-money-line>券已减 ¥' + fmt(discount) + '</span>' : '<span style="font-size:10px;color:#7fe0a8;margin-right:6px" data-money-line></span>') + '合计 <b data-pay-total>¥' + fmt(payable) + '</b></div>' +
      '<div class="mui-acts"><button class="mui-btn ghost" data-mui-close>再想想</button>' +
      '<button class="mui-btn ' + (mode === 'gift' ? 'orange' : '') + '" data-pay>' + (mode === 'gift' ? '付款并送出' : '确认支付') + '</button></div></div>';

    var ui = open(html, {
      onMount: function(api){
        var noteEl = api.sheet.querySelector('[data-note]');
        var addrEl = api.sheet.querySelector('[data-addr]');
        var cV = api.sheet.querySelector('[data-couponv]');
        var cList = api.sheet.querySelector('[data-coupon-list]');
        var cBtn = api.sheet.querySelector('[data-coupon-toggle]');
        var cLine = api.sheet.querySelector('[data-money-line]');
        var cTotal = api.sheet.querySelector('[data-pay-total]');
        function paintCoupon(){
          if(cV) cV.textContent = couponText();
          if(cLine) cLine.textContent = coupon ? ('券已减 ¥' + fmt(discount)) : '';
          if(cTotal) cTotal.textContent = '¥' + fmt(M.money(total - discount));
          if(cBtn) cBtn.textContent = coupon ? '更换' : '选择';
        }
        if(cBtn) cBtn.addEventListener('click', function(){
          if(cList.style.display !== 'none'){ cList.style.display = 'none'; return; }
          var rows = '<div class="mui-line" style="align-items:center"><div class="mui-lm"><div class="mui-ln">不使用优惠券</div><div class="mui-ls">按原价结算</div></div>' +
            '<button class="mui-btn sm ghost" data-use-coupon="">不用</button></div>';
          rows += couponList.map(function(c){
            return '<div class="mui-line" style="align-items:center"><div class="mui-lm"><div class="mui-ln">' + esc(c.name) + '</div><div class="mui-ls">' + esc(c.short) + '</div></div>' +
              '<button class="mui-btn sm" data-use-coupon="' + esc(c.id) + '">使用</button></div>';
          }).join('');
          if(!couponList.length) rows += '<div class="mui-p" style="padding:8px 0">当前没有满足门槛的券，先去商城卡包领取。</div>';
          cList.innerHTML = rows;
          cList.style.display = 'block';
          cList.querySelectorAll('[data-use-coupon]').forEach(function(b){
            b.addEventListener('click', function(){
              var id = b.getAttribute('data-use-coupon');
              coupon = id ? M.coupon(id) : null;
              discount = coupon ? coupon.off : 0;
              cList.style.display = 'none';
              paintCoupon();
            });
          });
        });
        api.sheet.querySelectorAll('.mui-seg button').forEach(function(b){
          b.addEventListener('click', function(){
            api.sheet.querySelectorAll('.mui-seg button').forEach(function(x){ x.classList.toggle('on', x === b); });
            to = b.getAttribute('data-to');
          });
        });
        var edit = api.sheet.querySelector('[data-edit-addr]');
        if(edit) edit.addEventListener('click', function(){
          address(function(v){
            addr = v;
            if(addrEl) addrEl.textContent = addr || '未填写，点击填写';
          });
        });
        api.sheet.querySelector('[data-recharge]').addEventListener('click', function(){
          recharge(function(){
            var b = api.sheet.querySelector('[data-bal]');
            if(b) b.textContent = '¥' + fmt(WCCWallet.balance());
          });
        });
        api.sheet.querySelector('[data-pay]').addEventListener('click', function(){
          if(PAY_BUSY) return;
          var btn = this;
          if(noteEl) note = noteEl.value.trim();
          if(mode !== 'gift' && !addr){
            toast('先填一个收货地址');
            address(function(v){ addr = v; if(addrEl) addrEl.textContent = v; });
            return;
          }
          if(mode === 'gift' && !note){ note = '愿你今天顺心。'; }
          if(mode !== 'gift'){ to = api.sheet.querySelector('.mui-seg button.on').getAttribute('data-to'); }
          PAY_BUSY = true;
          btn.disabled = true; btn.textContent = '处理中…';
          var res = M.pay({
            mode: mode, lines: lines, to: to, dream: dream, note: note, addr: addr,
            merchant: merchant, fromCart: !!opt.fromCart,
            discount: discount, couponId: coupon ? coupon.id : '', couponName: coupon ? coupon.name : ''
          });
          PAY_BUSY = false;
          if(!res.ok){
            btn.disabled = false;
            btn.textContent = mode === 'gift' ? '付款并送出' : '确认支付';
            if(res.insufficient){
              toast('余额不足，还差 ¥' + fmt(res.need));
              recharge(function(){
                var b = api.sheet.querySelector('[data-bal]');
                if(b) b.textContent = '¥' + fmt(WCCWallet.balance());
              });
            }else{
              toast(res.message || '支付失败');
            }
            return;
          }
          /* 支付成功页 */
          var okHtml =
            '<div class="mui-grab"></div>' +
            '<div class="mui-ok"><div class="ring"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4.5 12.5l5 5L20 6.5"/></svg></div>' +
            '<h4>' + (to === 'dream' ? (mode === 'gift' ? '礼物已经送到 TA 手里' : '已经送到 TA 那边') : '支付成功') + '</h4>' +
            '<div class="sub">订单号 ' + esc(res.order.id) + ' · 共 ¥' + fmt(res.total) + '</div></div>' +
            (res.reply ? '<div class="mui-reply"><div class="who">' + esc(dream.name) + ' 回你</div>' + esc(res.reply) + '</div>' : '') +
            (to === 'dream' ? '<div class="mui-p" style="text-align:center">这条消息已经放进 TA 的聊天窗口，回去就能看到。</div>' : '') +
            '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-back>继续逛</button>' +
            (to === 'dream' ? '<button class="mui-btn" data-gochat>回聊天</button>' : '<button class="mui-btn" data-orders>看订单</button>') +
            '</div></div>';
          api.set(okHtml);
          api.sheet.querySelector('[data-back]').addEventListener('click', function(){ api.close(); if(opt.onDone) opt.onDone(res); });
          var go = api.sheet.querySelector('[data-gochat]');
          if(go) go.addEventListener('click', function(){
            /* 第61轮修复（doc1 第㉑条：礼物签收后跳到未添加梦角的私聊）：
               原来用 page 顶部的 dream 变量拼链接，dream 可能来自 M.currentDream() 的兜底
               （list[0] 或 {key:'',name:'TA',empty:true}），于是会跳到不存在的 key、
               或干脆跳到「另一个」梦角。改为优先取这一笔订单实际落库的 dreamKey/dreamName，
               订单里也没有 key 时直接回首页，绝不拼出 chat.html?name=（空 key）。 */
            var o = (res && res.order) || {};
            var k = o.dreamKey || (dream && !dream.empty ? dream.key : '');
            var nm = o.dreamName || (dream && !dream.empty ? dream.name : '');
            if(!k){
              try{ if(window.WCCNav && WCCNav.home) WCCNav.home(); else location.href = 'wechat-page1-v7.html'; }
              catch(e){ location.href = 'wechat-page1-v7.html'; }
              return;
            }
            var q = 'chat.html?name=' + encodeURIComponent(k) + '&nm=' + encodeURIComponent(nm);
            try{ if(window.WCCNav && WCCNav.go) WCCNav.go(q); else location.href = q; }
            catch(e){ location.href = q; }
          });
          var od = api.sheet.querySelector('[data-orders]');
          if(od) od.addEventListener('click', function(){ api.close(); orders(mode); });
          window.dispatchEvent(new CustomEvent('wcc-mall-paid', { detail: res }));
        });
      }
    });
    return ui;
  }

  function seg(to, name, ch, on){
    return '<button class="' + (on ? 'on' : '') + '" data-to="' + to + '"><span class="av">' + ch + '</span>' + name + '</button>';
  }

  /* ---------- 收货地址 ---------- */
  function address(cb){
    var me = window.WCCMe ? WCCMe.get() : { address:'' };
    var ui = open(
      '<div class="mui-grab"></div>' +
      '<div class="mui-h"><h3>收货地址</h3><button class="mui-x" data-mui-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="mui-p">只保存在本机，用于商城与外卖的配送展示。</div>' +
      '<div class="mui-field"><label>详细地址</label><input class="mui-input" data-addr-in maxlength="80" placeholder="例如：云栖路 7 号 二单元 301" value="' + esc(me.address || '') + '"></div>' +
      '<div class="mui-field"><label>联系人</label><input class="mui-input" data-name-in maxlength="20" placeholder="收件人" value="' + esc(me.name || '') + '"></div>' +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>取消</button><button class="mui-btn" data-save-addr>保存</button></div></div>',
      {
        onMount: function(api){
          api.sheet.querySelector('[data-save-addr]').addEventListener('click', function(){
            var a = api.sheet.querySelector('[data-addr-in]').value.trim();
            var n = api.sheet.querySelector('[data-name-in]').value.trim();
            if(!a){ toast('地址不能为空'); return; }
            if(window.WCCMe) WCCMe.save({ address:a, name: n || WCCMe.get().name });
            toast('地址已保存');
            api.close();
            if(cb) cb(a);
          });
        }
      }
    );
    return ui;
  }

  /* ---------- 充值 ---------- */
  function recharge(cb){
    var AMTS = [520, 1314, 5200, 13140];
    var ui = open(
      '<div class="mui-grab"></div>' +
      '<div class="mui-h"><h3>零钱充值</h3><button class="mui-x" data-mui-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="mui-p">演示用充值，不产生任何真实支付。当前余额 <b style="color:#7fe0a8">¥' + fmt(WCCWallet.balance()) + '</b></div>' +
      '<div class="mui-chips" style="padding-bottom:6px">' +
      AMTS.map(function(a, i){ return '<button class="' + (i === 1 ? 'on' : '') + '" data-amt="' + a + '">¥' + a + '</button>'; }).join('') +
      '</div>' +
      '<div class="mui-field"><label>自定义金额</label><input class="mui-input" data-custom type="number" min="1" step="1" placeholder="输入金额"></div>' +
      '<div class="mui-foot"><div class="mui-sum">充值后 <b data-after>¥' + fmt(WCCWallet.balance() + 1314) + '</b></div>' +
      '<div class="mui-acts"><button class="mui-btn ghost" data-mui-close>取消</button><button class="mui-btn" data-do>确认充值</button></div></div>',
      {
        onMount: function(api){
          var amount = 1314;
          var after = api.sheet.querySelector('[data-after]');
          var custom = api.sheet.querySelector('[data-custom]');
          function sync(v){
            amount = v;
            after.textContent = '¥' + fmt(WCCWallet.balance() + amount);
          }
          api.sheet.querySelectorAll('[data-amt]').forEach(function(b){
            b.addEventListener('click', function(){
              api.sheet.querySelectorAll('[data-amt]').forEach(function(x){ x.classList.toggle('on', x === b); });
              custom.value = '';
              sync(Number(b.getAttribute('data-amt')));
            });
          });
          custom.addEventListener('input', function(){
            api.sheet.querySelectorAll('[data-amt]').forEach(function(x){ x.classList.remove('on'); });
            sync(Math.max(0, Number(custom.value) || 0));
          });
          api.sheet.querySelector('[data-do]').addEventListener('click', function(){
            if(!amount || amount <= 0){ toast('先选一个金额'); return; }
            var r = WCCWallet.recharge(amount, '零钱充值');
            if(!r.ok){ toast(r.message); return; }
            toast('充值成功，余额 ¥' + fmt(r.balance));
            api.close();
            if(cb) cb(r.balance);
          });
        }
      }
    );
    return ui;
  }

  /* ---------- 购物车浮层（商城右上角三点） ---------- */
  function cartSheet(opt){
    opt = opt || {};
    var checked = {};
    var ui = open('<div class="mui-grab"></div><div class="mui-h"><h3>购物车</h3><button class="mui-x" data-mui-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="mui-p" data-sub></div><div data-body></div><div class="mui-foot" data-foot></div>', {
      onMount: function(api){ renderCart(api); }
    });
    function lines(){ return M.cartLines(); }
    function renderCart(api){
      var ls = lines();
      var body = api.sheet.querySelector('[data-body]');
      var foot = api.sheet.querySelector('[data-foot]');
      var sub = api.sheet.querySelector('[data-sub]');
      if(!ls.length){
        body.innerHTML = '<div class="mui-empty">购物车还是空的。<br>去商品页点「加入购物车」，或者直接点「立即购买」。</div>';
        foot.innerHTML = '<div class="mui-acts"><button class="mui-btn ghost" data-mui-close>去逛逛</button></div>';
        sub.textContent = '本机购物车 · 不会上传';
        return;
      }
      ls.forEach(function(l){ if(checked[l.id] == null) checked[l.id] = true; });
      sub.textContent = '共 ' + ls.length + ' 件 · 勾选后可以一起结算或一起删掉';
      var allOn = ls.every(function(l){ return checked[l.id]; });
      body.innerHTML = '<div class="mui-cart-head"><button class="ck ' + (allOn ? 'on' : '') + '" data-all><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></button>' +
        '<span class="lb">全选</span><span class="tt">共 ' + ls.length + ' 件</span></div>' +
        ls.map(function(l){
        return '<div class="mui-cart-line" data-id="' + esc(l.id) + '">' +
          '<button class="ck ' + (checked[l.id] ? 'on' : '') + '" data-ck><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></button>' +
          thumb(l.item) +
          '<div class="mui-lm"><div class="mui-ln">' + esc(l.item.name) + '</div><div class="mui-ls">¥' + fmt(l.item.price) + ' · ' + esc(l.item.cat || '') + '</div></div>' +
          '<div class="mui-stepper"><button data-minus>−</button><span>' + l.qty + '</span><button data-plus>＋</button></div>' +
          '<button class="mui-del" data-del>删除</button></div>';
      }).join('');
      var sel = ls.filter(function(l){ return checked[l.id]; });
      var total = M.sum(sel);
      foot.innerHTML = '<div class="mui-sum">已选 ' + sel.length + ' 件 <b>¥' + fmt(total) + '</b></div>' +
        '<div class="mui-acts"><button class="mui-btn ghost" data-del-sel>删除选中</button>' +
        '<button class="mui-btn" data-buy-sel' + (sel.length ? '' : ' disabled') + '>结算选中</button></div>';
      var allBtn = body.querySelector('[data-all]');
      if(allBtn) allBtn.addEventListener('click', function(){
        var next = !ls.every(function(l){ return checked[l.id]; });
        ls.forEach(function(l){ checked[l.id] = next; });
        renderCart(api);
      });
      body.querySelectorAll('[data-ck]').forEach(function(b){
        b.addEventListener('click', function(){
          var id = b.closest('.mui-cart-line').getAttribute('data-id');
          checked[id] = !checked[id];
          renderCart(api);
        });
      });
      body.querySelectorAll('[data-minus],[data-plus]').forEach(function(b){
        b.addEventListener('click', function(){
          var id = b.closest('.mui-cart-line').getAttribute('data-id');
          var row = M.cart().filter(function(c){ return c.id === id; })[0];
          var q = (Number(row && row.qty) || 1) + (b.hasAttribute('data-plus') ? 1 : -1);
          if(q < 1){ M.cartRemove([id]); delete checked[id]; }
          else M.cartQty(id, q);
          renderCart(api);
        });
      });
      body.querySelectorAll('[data-del]').forEach(function(b){
        b.addEventListener('click', function(){
          var id = b.closest('.mui-cart-line').getAttribute('data-id');
          M.cartRemove([id]); delete checked[id]; renderCart(api); toast('已移出购物车');
        });
      });
      foot.querySelector('[data-del-sel]').addEventListener('click', function(){
        var ids = ls.filter(function(l){ return checked[l.id]; }).map(function(l){ return l.id; });
        if(!ids.length){ toast('先勾选要删除的商品'); return; }
        M.cartRemove(ids); ids.forEach(function(i){ delete checked[i]; });
        renderCart(api); toast('已删除 ' + ids.length + ' 件');
      });
      foot.querySelector('[data-buy-sel]').addEventListener('click', function(){
        var selLines = ls.filter(function(l){ return checked[l.id]; });
        if(!selLines.length){ toast('先勾选要结算的商品'); return; }
        var bad = selLines.filter(function(l){ return l.item.kind !== 'mall'; });
        var mallLines = selLines.filter(function(l){ return l.item.kind === 'mall'; });
        if(!mallLines.length){ toast('购物车里只有商城的商品可以一起结算'); return; }
        api.close();
        checkout({
          mode:'mall', lines: mallLines, fromCart:true, to:'me',
          dream: M.currentDream(opt.toKey, opt.toName),
          onDone: function(){ if(opt.onDone) opt.onDone(); }
        });
        if(bad.length) toast(bad.length + ' 件非商城商品请到对应页面下单');
      });
    }
    return ui;
  }

  /* ---------- 订单 ---------- */
  function orders(mode){
    var list = M.orders().filter(function(o){ return !mode || o.mode === mode; });
    /* 第61轮（doc1 第⑪条：他送的=他下单，要和我送的分开看）：
       by 字段是新增的，老订单没有，按老字段回推：
       direction==='in'（TA 主动买给我）→ 'dream'；to==='dream' → 'me'；其余 → 'me'。 */
    function ownerOf(o){
      if(o.by === 'dream' || o.by === 'me') return o.by;
      return o.direction === 'in' ? 'dream' : 'me';
    }
    var groups = [
      { k:'me',   lb:'我送的 / 我买的' },
      { k:'dream',lb:'TA 送的 / TA 买的' }
    ];
    var html = '<div class="mui-grab"></div><div class="mui-h"><h3>我的订单</h3><button class="mui-x" data-mui-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="mui-p">只显示本机产生的记录。共 ' + list.length + ' 笔。</div>';
    if(!list.length){
      html += '<div class="mui-empty">还没有订单。<br>买点什么，记录会出现在这里。</div>';
    }else{
      groups.forEach(function(g){
        var sub = list.filter(function(o){ return ownerOf(o) === g.k; });
        if(!sub.length) return;
        html += '<div class="mui-ogroup">' + esc(g.lb) + ' · ' + sub.length + ' 笔</div>';
        html += sub.map(function(o){
          var names = o.items.map(function(i){ return i.name + (i.qty > 1 ? ' x' + i.qty : ''); }).join('、');
          var t = new Date(o.ts);
          var ds = (t.getMonth()+1) + '/' + t.getDate() + ' ' + String(t.getHours()).padStart(2,'0') + ':' + String(t.getMinutes()).padStart(2,'0');
          return '<div class="mui-order"><div class="top"><span>' + esc(ds) + ' · ' + esc(({mall:'商城',takeout:'外卖',gift:'梦境礼物'})[o.mode] || '订单') + '</span>' +
            '<span class="st">' + esc(o.status) + '</span></div>' +
            '<div class="nm">' + esc(names) + (o.merchant ? ' · ' + esc(o.merchant) : '') + '</div>' +
            '<div class="bt">' + (ownerOf(o) === 'dream'
              ? '来自 ' + esc(o.fromDreamName || o.dreamName || 'TA') + (o.note ? ' · “' + esc(o.note) + '”' : '')
              : (o.to === 'dream' ? '送给 ' + esc(o.dreamName) : '给自己') + (o.note ? ' · “' + esc(o.note) + '”' : '')) +
            '<b>¥' + fmt(o.total) + '</b></div></div>';
        }).join('');
      });
    }
    html += '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>关闭</button></div></div>';
    return open(html);
  }

  /* ---------- 自定义上传 ---------- */
  function upload(kind, cb){
    var CATS = kind === 'gift' ? ['珠宝','饰品','包袋','香氛','花礼','器物','其他'] :
      (kind === 'takeout' ? ['热食','日料','甜点','饮品','花礼','其他'] : ['居家','食品','香氛','配饰','礼品','其他']);
    var file = null, preview = '';
    var ui = open(
      '<div class="mui-grab"></div>' +
      '<div class="mui-h"><h3>自己上架一件</h3><button class="mui-x" data-mui-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="mui-p">图片会压缩后只存在这台设备上，不会上传到任何服务器。</div>' +
      '<div class="mui-field"><div class="mui-upload-prev" data-prev>点下面选择一张商品图</div>' +
      '<input type="file" accept="image/*" data-file style="display:none">' +
      '<button class="mui-btn ghost sm" data-pick style="width:100%">选择图片</button></div>' +
      '<div class="mui-field"><label>商品名称</label><input class="mui-input" data-name maxlength="24" placeholder="例如：手写体字卡收纳册"></div>' +
      '<div class="mui-field"><label>价格（元）</label><input class="mui-input" data-price type="number" min="0.01" step="0.01" placeholder="例如：128"></div>' +
      '<div class="mui-field"><label>分类</label><select class="mui-select" data-cat>' + CATS.map(function(c){ return '<option>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="mui-field"><label>介绍</label><textarea class="mui-textarea" data-desc maxlength="120" placeholder="一两句话，说清它是什么、为什么想放上来。"></textarea></div>' +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>取消</button><button class="mui-btn" data-save>上架</button></div></div>' +
      '<div class="mui-foot-note">上架后可以在「我的上架」里找到，也能直接买或送给 TA。</div>',
      {
        onMount: function(api){
          var input = api.sheet.querySelector('[data-file]');
          var prev = api.sheet.querySelector('[data-prev]');
          api.sheet.querySelector('[data-pick]').addEventListener('click', function(){ input.click(); });
          prev.addEventListener('click', function(){ input.click(); });
          input.addEventListener('change', function(){
            var f = input.files && input.files[0];
            if(!f) return;
            file = f;
            var url = URL.createObjectURL(f);
            prev.innerHTML = '<img src="' + url + '" alt="">';
          });
          api.sheet.querySelector('[data-save]').addEventListener('click', function(){
            var name = api.sheet.querySelector('[data-name]').value.trim();
            var price = Number(api.sheet.querySelector('[data-price]').value);
            var desc = api.sheet.querySelector('[data-desc]').value.trim();
            var cat = api.sheet.querySelector('[data-cat]').value;
            if(!file){ toast('先选一张商品图'); return; }
            if(!name){ toast('给商品起个名字'); return; }
            if(!price || price <= 0){ toast('价格要大于 0'); return; }
            var btn = this; btn.disabled = true; btn.textContent = '压缩中…';
            M.upload({ kind:kind, name:name, desc:desc, price:price, cat:cat }, file).then(function(p){
              toast('已上架：' + p.name);
              ui.close();
              if(cb) cb(p);
            }).catch(function(e){
              btn.disabled = false; btn.textContent = '上架';
              toast('图片处理失败，换一张试试');
            });
          });
        }
      }
    );
    return ui;
  }

  /* ---------- 编辑已上架的商品（第61轮，doc1 第⑯条） ----------
     功能说明：给「我的上架」商品换图 / 改名 / 改价 / 改分类 / 改介绍。
              只在商品详情页对 custom 商品展示入口，内置与联网商品不显示。
     参数：item 商品对象；cb 保存成功回调
     返回：无（弹层）
     作者：Tabbit   日期：2026-12-10                                     */
  function editCustom(item, cb){
    if(!item || !item.custom){ toast('只能修改自己上架的商品'); return; }
    var CATS = (item.kind === 'gift') ? ['珠宝','饰品','包袋','香氛','花礼','器物','其他'] :
      ((item.kind === 'takeout') ? ['热食','日料','甜点','饮品','花礼','其他'] :
        ['居家','食品','香氛','配饰','礼品','生活用品','服饰','数码','鞋帽','包','美妆护肤','其他']);
    var file = null, newImg = '';
    var ui = open(
      '<div class="mui-grab"></div>' +
      '<div class="mui-h"><h3>修改这件商品</h3><button class="mui-x" data-mui-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="mui-p">只改你自己的这件商品，其他商品不受影响。</div>' +
      '<div class="mui-field"><div class="mui-upload-prev" data-prev>' +
        (item.img ? '<img src="' + esc(item.img) + '" alt="">' : '点下面换一张商品图') + '</div>' +
      '<input type="file" accept="image/*" data-file style="display:none">' +
      '<button class="mui-btn ghost sm" data-pick style="width:100%">更换图片</button></div>' +
      '<div class="mui-field"><label>商品名称</label><input class="mui-input" data-name maxlength="24" value="' + esc(item.name) + '"></div>' +
      '<div class="mui-field"><label>价格（元）</label><input class="mui-input" data-price type="number" min="0.01" step="0.01" value="' + esc(item.price) + '"></div>' +
      '<div class="mui-field"><label>分类</label><select class="mui-select" data-cat>' +
        CATS.map(function(c){ return '<option' + (c === item.cat ? ' selected' : '') + '>' + c + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="mui-field"><label>介绍</label><textarea class="mui-textarea" data-desc maxlength="120">' + esc(item.desc || '') + '</textarea></div>' +
      '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>取消</button>' +
      '<button class="mui-btn" data-save>保存修改</button></div></div>',
      {
        onMount: function(api){
          var input = api.sheet.querySelector('[data-file]');
          var prev = api.sheet.querySelector('[data-prev]');
          api.sheet.querySelector('[data-pick]').addEventListener('click', function(){ input.click(); });
          prev.addEventListener('click', function(){ input.click(); });
          input.addEventListener('change', function(){
            var f = input.files && input.files[0];
            if(!f) return;
            file = f;
            prev.innerHTML = '<img src="' + URL.createObjectURL(f) + '" alt="">';
          });
          api.sheet.querySelector('[data-save]').addEventListener('click', function(){
            var name = api.sheet.querySelector('[data-name]').value.trim();
            var price = Number(api.sheet.querySelector('[data-price]').value);
            var cat = api.sheet.querySelector('[data-cat]').value;
            var desc = api.sheet.querySelector('[data-desc]').value.trim();
            if(!name){ toast('给商品起个名字'); return; }
            if(!price || price <= 0){ toast('价格要大于 0'); return; }
            var btn = this; btn.disabled = true; btn.textContent = '保存中…';
            function done(dataUrl){
              var r = M.updateCustom(item.id, { name:name, price:price, cat:cat, desc:desc, img:dataUrl || '' });
              btn.disabled = false; btn.textContent = '保存修改';
              if(!r.ok){ toast(r.message || '保存失败'); return; }
              toast('已保存');
              ui.close();
              if(cb) cb(r.item);
            }
            if(file){
              /* 复用 mall-store 的压缩逻辑：用 M.upload 的同一套 canvas 缩放口径 */
              var fr = new FileReader();
              fr.onload = function(){
                var img = new Image();
                img.onload = function(){
                  var w = img.width, h = img.height, sc = Math.min(1, 760 / Math.max(w, h));
                  var c = document.createElement('canvas');
                  c.width = Math.round(w * sc); c.height = Math.round(h * sc);
                  var ctx = c.getContext('2d');
                  ctx.fillStyle = '#111'; ctx.fillRect(0, 0, c.width, c.height);
                  ctx.drawImage(img, 0, 0, c.width, c.height);
                  try{ done(c.toDataURL('image/jpeg', 0.72)); }
                  catch(e){ done(''); }
                };
                img.onerror = function(){ done(''); };
                img.src = fr.result;
              };
              fr.onerror = function(){ done(''); };
              fr.readAsDataURL(file);
            }else{
              done('');
            }
          });
        }
      }
    );
    return ui;
  }

  /* ---------- 选择梦角 ---------- */
  function dreamPicker(cb, currentKey){
    var list = M.dreams();
    var html = '<div class="mui-grab"></div><div class="mui-h"><h3>送给谁</h3><button class="mui-x" data-mui-close><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<div class="mui-p">从你的通讯录里选一个梦角。</div>';
    if(!list.length){
      html += '<div class="mui-empty">通讯录里还没有梦角。<br>先去「通讯录」添加一个，再回来送礼物。</div>';
    }else{
      html += list.map(function(d, i){
        return '<button class="mui-line" data-pick="' + i + '" style="width:100%;text-align:left">' +
          '<span class="mui-thumb' + (d.avatar ? '' : ' ph') + '" style="width:44px;height:44px;border-radius:9px">' + (d.avatar ? '<img src="' + esc(d.avatar) + '" style="width:100%;height:100%;object-fit:cover">' : esc((d.name||'梦').slice(-1))) + '</span>' +
          '<div class="mui-lm"><div class="mui-ln">' + esc(d.name) + '</div><div class="mui-ls">' + (d.key === currentKey ? '当前会话' : '点一下选中') + '</div></div>' +
          '<span style="color:' + (d.key === currentKey ? '#7fe0a8' : '#5d6168') + ';font-size:12px">' + (d.key === currentKey ? '已选' : '选择') + '</span></button>';
      }).join('');
    }
    html += '<div class="mui-foot"><div class="mui-acts"><button class="mui-btn ghost" data-mui-close>取消</button></div></div>';
    var ui = open(html, {
      onMount: function(api){
        api.sheet.querySelectorAll('[data-pick]').forEach(function(b){
          b.addEventListener('click', function(){
            var d = list[Number(b.getAttribute('data-pick'))];
            api.close();
            if(cb) cb(d);
          });
        });
      }
    });
    return ui;
  }

  function addUploaded(kind, cb){
    return upload(kind, cb);
  }

  window.WCCMallUI = {
    toast: toast, open: open, closeAll: closeAll,
    checkout: checkout, address: address, recharge: recharge,
    cartSheet: cartSheet, orders: orders, upload: addUploaded,
    editCustom: editCustom,
    dreamPicker: dreamPicker
  };
})();

