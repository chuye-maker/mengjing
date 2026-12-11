/* ============================================================
   msg-core.js —— 第十八轮：消息卡片唯一入口
   ------------------------------------------------------------
   目标：同一种卡片，无论「我发」还是「梦角发」，字段结构与渲染完全一致。
   以前的问题：
     · 我这边的转账/红包有卡片，梦角那边只有一句「[红包] 给你的」纯文本；
     · 商城/外卖投递只写进 inbox，聊天页开着时不会实时出现，要退出重进；
     · 各页面各写一套 push，字段名不一致（amount/amt、status/state）。

   现在：
     WCCMsg.build(m)   → 补齐字段、默认状态、时间戳、唯一 id
     WCCMsg.send(key, m|msgs) → 投递到该会话（inbox）+ 广播 wcc:msg
     WCCMsg.read(key)  → 读取该会话的待并入队列
   聊天页监听 wcc:msg 即时并入；没开着的会话等下次进入时并入。
   ============================================================ */
(function () {
  'use strict';

  var INBOX = 'wcc_mall_inbox_';
  var seq = 0;

  function uid() {
    seq = (seq + 1) % 1000;
    return 'm' + Date.now().toString(36) + seq.toString(36);
  }
  function num(v, dflt) {
    var n = Number(String(v == null ? '' : v).replace(/[^\d.\-]/g, ''));
    return isFinite(n) ? n : dflt;
  }

  /* 字段归一：每一种卡片都有一份「必须有」的字段 */
  function build(m) {
    m = m || {};
    if (!m.ts) m.ts = Date.now();
    if (!m.id) m.id = uid();
    if (!m.side) m.side = 'in';
    switch (m.type) {
      case 'transfer':
        m.amount = num(m.amount, 0).toFixed(2);
        m.status = m.status || '待收款';
        m.sentAt = m.sentAt || m.ts;
        break;
      case 'redpacket':
        m.title = m.title || '恭喜发财，大吉大利';
        m.amount = num(m.amount, 0).toFixed(2);
        m.status = m.status || '待领取';
        m.sentAt = m.sentAt || m.ts;
        break;
      case 'gift':
        m.mode = m.mode || 'gift';
        m.title = m.title || '送你一份礼物';
        m.status = m.status || '待签收';
        if (m.etaAt == null) m.etaAt = 0;
        break;
      case 'text':
        m.text = m.text == null ? '' : String(m.text);
        break;
      default:
        break;
    }
    return m;
  }

  function read(key) {
    if (!key) return [];
    try {
      var a = JSON.parse(localStorage.getItem(INBOX + key) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function clear(key) {
    try { localStorage.removeItem(INBOX + key); } catch (e) {}
  }

  /* 投递：写入队列 + 广播。若聊天页正开着这个会话，它会立即并入。 */
  function send(key, msgs) {
    if (!key) return [];
    var list = (Array.isArray(msgs) ? msgs : [msgs]).filter(Boolean).map(build);
    if (!list.length) return [];
    try {
      var arr = read(key).concat(list).slice(-80);
      localStorage.setItem(INBOX + key, JSON.stringify(arr));
    } catch (e) {}
    try {
      window.dispatchEvent(new CustomEvent('wcc:msg', { detail: { key: key, msgs: list } }));
    } catch (e) {}
    return list;
  }

  /* 直接落到正式聊天记录（聊天页不在时也能立刻看到） */
  function append(key, msgs) {
    if (!key) return [];
    var list = (Array.isArray(msgs) ? msgs : [msgs]).filter(Boolean).map(build);
    try {
      var k = 'wechat_msgs_' + key;
      var arr = JSON.parse(localStorage.getItem(k) || '[]');
      if (!Array.isArray(arr)) arr = [];
      arr = arr.concat(list).slice(-400);
      localStorage.setItem(k, JSON.stringify(arr));
    } catch (e) {}
    try {
      window.dispatchEvent(new CustomEvent('wcc:msg', { detail: { key: key, msgs: list, committed: true } }));
    } catch (e) {}
    return list;
  }

  window.WCCMsg = {
    INBOX_KEY: INBOX,
    build: build,
    send: send,
    append: append,
    read: read,
    clear: clear,
    amount: function (m) { return Number(num((m || {}).amount, 0)).toFixed(2); }
  };
})();