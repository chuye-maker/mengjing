/* 本站钱包 · 统一账本
   余额、充值、消费、红包/转账记录都落在这里。所有页面共用 wcc_wallet_v1。 */
(function(){
  'use strict';
  var KEY = 'wcc_wallet_v1';
  /* 第49轮：梦角独立账本（与用户钱包隔离） */
  var DREAM_KEY = 'wcc_dream_wallet_v1';
  var DREAM_INIT = 200000;   /* 梦角默认自有额度 */
  var DREAM_TOPUP = 100000;  /* 额度见底时自动补足的数额 */
  var listeners = [];

  function now(){ return Date.now(); }
  function money(n){ n = Number(n) || 0; return Math.round(n * 100) / 100; }
  function fmt(n){ return money(n).toFixed(2); }
  function uid(p){ return (p || 'tx') + '_' + now() + '_' + Math.random().toString(36).slice(2, 6); }
  function load(){
    try{
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && typeof v.balance === 'number') {
        if (!Array.isArray(v.ledger)) v.ledger = [];
        /* 旧版默认 26.49：只迁移还没动过账的初始账户，保留历史消费 */
        if (Math.abs(v.balance - 26.49) < 0.005 && v.ledger.length <= 1 && (v.ledger[0] || {}).type === 'init') {
          v.balance = 5000;
          v.ledger[0].amount = 5000;
          v.ledger[0].title = '初始余额';
          v.updated = now();
          localStorage.setItem(KEY, JSON.stringify(v));
        }
        return v;
      }
    }catch(e){}
    var init = { balance: 5000, ledger: [{ id: uid('init'), type: 'init', title: '初始余额', amount: 5000, ts: now() }], updated: now() };
    try{ localStorage.setItem(KEY, JSON.stringify(init)); }catch(e){}
    return init;
  }
  function save(s){
    s.updated = now();
    try{ localStorage.setItem(KEY, JSON.stringify(s)); }catch(e){}
    try{ window.dispatchEvent(new CustomEvent('wcc-wallet-change', { detail: { balance: s.balance } })); }catch(e){}
    listeners.forEach(function(fn){ try{ fn(s); }catch(e){} });
  }
  function addEntry(s, type, title, amount, meta){
    s.ledger.unshift({
      id: uid(type), type: type, title: title, amount: money(amount), ts: now(),
      meta: meta || null,
      balance: money(s.balance)
    });
    if (s.ledger.length > 200) s.ledger.length = 200;
  }

  /* ---------- 第49轮：梦角账本存取（按 dreamKey 分账） ---------- */
  function dreamStore(){
    try{ var v = JSON.parse(localStorage.getItem(DREAM_KEY) || 'null'); return (v && typeof v === 'object') ? v : {}; }catch(e){ return {}; }
  }
  function loadDream(key){
    var k = String(key || 'default');
    var store = dreamStore();
    var s = store[k];
    if (!s || typeof s.balance !== 'number') {
      s = { balance: DREAM_INIT, ledger: [{ id: uid('dinit'), type: 'init', title: 'TA 的自有资金', amount: DREAM_INIT, ts: now() }], updated: now() };
      store[k] = s;
      try{ localStorage.setItem(DREAM_KEY, JSON.stringify(store)); }catch(e){}
    }
    if (!Array.isArray(s.ledger)) s.ledger = [];
    return s;
  }
  function saveDream(s, key){
    var k = String(key || 'default');
    s.updated = now();
    var store = dreamStore(); store[k] = s;
    try{ localStorage.setItem(DREAM_KEY, JSON.stringify(store)); }catch(e){}
    try{ window.dispatchEvent(new CustomEvent('wcc-dream-wallet-change', { detail: { key: k, balance: s.balance } })); }catch(e){}
  }
  function addDreamEntry(s, type, title, amount, meta){
    s.ledger.unshift({ id: uid(type), type: type, title: title, amount: money(amount), ts: now(), meta: meta || null, balance: money(s.balance) });
    if (s.ledger.length > 200) s.ledger.length = 200;
  }
  var W = {
    KEY: KEY,
    get: function(){ return load(); },
    balance: function(){ return load().balance; },
    format: fmt,
    recharge: function(amount, title, meta){
      amount = money(amount);
      if (amount <= 0) return { ok: false, message: '充值金额要大于 0' };
      var s = load(); s.balance = money(s.balance + amount);
      addEntry(s, 'recharge', title || '充值', amount, meta);
      save(s);
      return { ok: true, balance: s.balance, amount: amount };
    },
    spend: function(amount, title, type, meta){
      amount = money(amount);
      if (amount <= 0) return { ok: false, message: '金额要大于 0' };
      var s = load();
      if (s.balance + 0.0001 < amount) {
        return { ok: false, insufficient: true, balance: s.balance, need: money(amount - s.balance), message: '余额不足，还差 ¥' + fmt(amount - s.balance) };
      }
      s.balance = money(s.balance - amount);
      addEntry(s, type || 'spend', title || '消费', -amount, meta);
      save(s);
      return { ok: true, balance: s.balance, amount: amount };
    },
    credit: function(amount, title, type, meta){
      amount = money(amount);
      if (amount <= 0) return { ok: false, message: '金额要大于 0' };
      var s = load(); s.balance = money(s.balance + amount);
      addEntry(s, type || 'income', title || '收款', amount, meta);
      save(s);
      return { ok: true, balance: s.balance, amount: amount };
    },
    transfer: function(amount, toName, direction){
      amount = money(amount);
      if (direction === 'in') return W.credit(amount, '转账 · 来自 ' + (toName || '对方'), 'transfer_in', { peer: toName || '' });
      return W.spend(amount, '转账 · 给 ' + (toName || '对方'), 'transfer_out', { peer: toName || '' });
    },
    redPacket: function(amount, toName, direction){
      amount = money(amount);
      if (direction === 'in') return W.credit(amount, '红包 · 来自 ' + (toName || '对方'), 'red_in', { peer: toName || '' });
      return W.spend(amount, '红包 · 发给 ' + (toName || '对方'), 'red_out', { peer: toName || '' });
    },
    onChange: function(fn){ if (typeof fn === 'function') listeners.push(fn); },
    /* ---------- 第49轮：梦角自己的钱包 ----------
       用户要求：「梦角帮打车、订酒店、买礼物等等所有他的消费，都不会花用户钱包里的钱，用梦角自己的钱。」
       实现：梦角单独一份账本（wcc_dream_wallet_v1），与用户钱包 wcc_wallet_v1 完全隔离。
       默认额度 200000（高端礼物/酒店/机票都够用），梦角消费只扣这里，绝不触碰用户余额。 */
    DREAM_KEY: DREAM_KEY,
    dream: function(key){
      return loadDream(key);
    },
    dreamBalance: function(key){ return loadDream(key).balance; },
    dreamSpend: function(amount, title, type, key, meta){
      amount = money(amount);
      if (amount <= 0) return { ok: false, message: '金额要大于 0' };
      var s = loadDream(key);
      /* 梦角额度不足时自动补足，对用户表现为「TA 自己付了」，不打断流程 */
      if (s.balance + 0.0001 < amount) {
        s.balance = money(s.balance + Math.max(amount - s.balance, DREAM_TOPUP));
        addDreamEntry(s, 'recharge', '梦角自有资金', Math.max(amount - s.balance, 0) || DREAM_TOPUP);
      }
      s.balance = money(s.balance - amount);
      addDreamEntry(s, type || 'spend', title || '梦角消费', -amount, meta);
      saveDream(s, key);
      return { ok: true, balance: s.balance, amount: amount, paidBy: 'dream' };
    },
    dreamCredit: function(amount, title, key){
      amount = money(amount);
      var s = loadDream(key);
      s.balance = money(s.balance + amount);
      addDreamEntry(s, 'income', title || '梦角进账', amount);
      saveDream(s, key);
      return { ok: true, balance: s.balance };
    },
    label: function(t){
      return ({ recharge:'充值', spend:'消费', transfer_out:'转账', transfer_in:'转账', red_out:'红包', red_in:'红包', init:'初始', mall:'商城', takeout:'外卖', gift:'礼物', travel:'出行' })[t] || '收支';
    }
  };
  window.WCCWallet = W;
})();
