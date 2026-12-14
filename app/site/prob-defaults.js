/* ============================================================================
   prob-defaults.js —— 概率旋钮「单一默认值源」（P6 / 修 BUG-07 双源）
   ---------------------------------------------------------------------------
   背景：interact.js 里的 DEF 与 settings.html 里的 ROWS 各自定义了一份默认值，
        改一处不改另一处就会出现「设置页显示 18%，实际按 20% 跑」。
   契约：本文件是唯一默认值定义。任何页面要用概率，一律读 WCCProb.defs()，
        不要在自己文件里再写一份数字。
   存储：wcc_prob_v1（只存用户改过的键，未改的落回默认值）
   ==========================================================================*/
(function (g) {
  'use strict';
  var KEY = 'wcc_prob_v1';

  /* 32 个旋钮。字段：k 键名 / n 名称 / d 说明 / v 默认 / t 分组
     分组顺序 = 设置页展示顺序 */
  var ROWS = [
    ['grp', '主动消息'],
    ['burst_p',   '连发概率',        '每次主动消息之后，有多大机会连着再发几条（%）', 55],
    ['burst',     '一次连发条数',    '连发时最多连着发几条（1–10 条）',        3],
    ['logic',     '触发词命中优先',  '听懂了你的话时，优先用对得上话的字卡（%）', 90],
    ['idle',      '主动闲聊',        '没事找你说两句',                        55],
    ['card',      '发字卡',          '从字卡库里挑一张发过来',                45],
    ['sticker',   '发表情',          '只丢一个表情不说话',                    30],
    ['pickup',    '捡取原话',        '把你半年前那句原话翻出来',              18],
    ['repeat',    '复述',            '把你说过的话复述一遍，语气学你',        22],

    ['grp', '通话'],
    ['voice',     '拨语音电话',      '他想听你声音时，直接给你打语音',        18],
    ['video',     '拨视频电话',      '想看看你的时候打视频',                  12],
    ['vmsg',      '主动语音消息',    '不发文字，直接一条语音',                25],
    ['callcard',  '通话中语音卡',    '通话接通后再补一张字卡',                20],

    ['grp', '查岗与关怀'],
    ['check',     '查岗',            '你不回消息时，过来问一句',              40],
    ['care',      '心情关怀',        '察觉你情绪低，主动接住',                35],
    ['pat',       '主动拍一拍',      '从他的互动字卡库里挑一句碰你一下',      20],

    ['grp', '金钱往来'],
    ['redpack',   '发红包',          '随手一个红包丢过来',                    12],
    ['transfer',  '转账',            '给你转点零花钱',                        8],
    ['gift',      '送礼物',          '看到像你的东西就买',                    10],
    ['food',      '点外卖',          '直接点了你爱吃的那家',                  8],
    ['shop',      '主动购物',        '替你把购物车结了',                      6],
    ['ticket',    '主动购票',        '把你提过的那个演出买好',                5],
    ['ride',      '代叫车',          '下雨了就替你叫好车',                    7],

    ['grp', '邀约'],
    ['listen',    '邀请一起听',      '丢一首歌过来，约你一起听',              25],
    ['watch',     '邀请一起看',      '开房间邀你一起看片',                    18],
    ['room',      '邀请同住',        '问你搬不搬进他的房间',                  9],
    ['tarot',     '塔罗邀约',        '抽到牌想让你也抽一张',                  14],

    ['grp', '朋友圈'],
    ['moments',   '发朋友圈',        '他自己发一条动态',                      30],
    ['like',      '点赞评论',        '给你的动态点赞、留句话',                45],
    ['moment_n',  '朋友圈条数',      '一轮里最多连发几条',                    2],

    ['grp', '信箱'],
    ['letter',    '主动写信',        '给你写一封新的信，进「信箱」里看',      12],

    ['grp', '关系变化'],
    ['del',       '删除好友',        '直接把你删掉，需要重新发朋友验证',      2],
    ['readd',     '重新加好友',      '删过之后又申请回来',                    4],
    ['block',     '拉黑',            '气到极点时把你拉黑，消息一律拒收',      6],
    ['unblock',   '解除拉黑',        '自己想通了，把你好友加回来或放出黑名单', 12],

    ['grp', '感应'],
    ['sense',     '方位感应',        '走近你身边，或在你身后站了一会儿',      30],
    ['feel',      '一起听感想',      '听完一首歌，说一句他的想法',            28]
  ];

  /* 互斥组：同一次 tick 里只能命中一个 */
  var EXCLUSIVE = [
    ['idle', 'card', 'sticker', 'pickup', 'repeat'],       /* 主动消息组 */
    ['voice', 'video'],                                     /* 通话组：语音 / 视频互斥 */
    ['redpack', 'transfer', 'gift', 'shop']                 /* 金钱组 */
  ];

  /* 非百分比旋钮：这些键是「条数」，不是概率，读写都要按 1–10 的整数处理 */
  var COUNTS = { burst: [1, 10], moment_n: [1, 10] };

  /* 每日上限（0 = 不限）。第十九轮修：原来红包/转账/礼物都是 1 条/天，
     用户把概率调到 100% 也只发一条，看起来像「概率没生效」。
     现在默认给足（5 条/天），并且可以在设置页里改。 */
  var CAPS_KEY = 'wcc_prob_caps_v1';
  var DAILY = { redpack: 5, transfer: 5, gift: 5, food: 5, shop: 3, ticket: 3, ride: 5, room: 3, block: 1, del: 1, readd: 2 };
  /* v90：block / del / readd 以前在 caps() 里被硬赋值，用户在设置页改不了、
     也看不到；现在一并纳入可调上限（0 = 不限），settings-prob.html 会自动渲染输入框。 */
  var CAP_KEYS = ['redpack', 'transfer', 'gift', 'food', 'shop', 'ticket', 'ride', 'room', 'block', 'del', 'readd'];
  function caps() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(CAPS_KEY) || '{}') || {}; } catch (e) { o = {}; }
    var out = {};
    CAP_KEYS.forEach(function (k) {
      var v = o[k];
      out[k] = (v === undefined || v === null || v === '') ? DAILY[k] : Math.max(0, Math.min(99, Number(v) || 0));
    });
    return out;
  }
  function setCap(k, v) {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(CAPS_KEY) || '{}') || {}; } catch (e) { o = {}; }
    o[k] = Math.max(0, Math.min(99, Number(v) || 0));
    try { localStorage.setItem(CAPS_KEY, JSON.stringify(o)); } catch (e) {}
  }

  var D = (function () {
    var o = {};
    for (var i = 0; i < ROWS.length; i++) if (ROWS[i][0] !== 'grp') o[ROWS[i][0]] = ROWS[i][3];
    return o;
  })();

  function rd() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && typeof v === 'object') return v; } catch (e) {}
    return {};
  }
  function defs() { return Object.assign({}, D); }
  function clampKey(k, v) {
    v = Number(v) || 0;
    var c = COUNTS[k];
    if (c) return Math.max(c[0], Math.min(c[1], Math.round(v)));
    return Math.max(0, Math.min(100, v));
  }
  function get(k) { var u = rd(); return u[k] === undefined ? D[k] : clampKey(k, u[k]); }
  function all() {
    var u = rd(), o = {};
    Object.keys(D).forEach(function (k) { o[k] = u[k] === undefined ? D[k] : clampKey(k, u[k]); });
    return o;
  }
  function set(k, v) {
    var u = rd(); u[k] = clampKey(k, v);
    try { localStorage.setItem(KEY, JSON.stringify(u)); } catch (e) {}
  }
  function reset() { try { localStorage.removeItem(KEY); } catch (e) {} }

  /* 每日计数：wcc_prob_daily_v1 = { date:'2026-12-04', n:{redpack:1} } */
  var DKEY = 'wcc_prob_daily_v1';
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function dailyState() {
    var s = rd2(DKEY);
    if (!s || s.date !== today()) s = { date: today(), n: {} };
    return s;
  }
  function rd2(k) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } }
  function bumpDaily(k) {
    var s = dailyState(); s.n[k] = (s.n[k] || 0) + 1;
    try { localStorage.setItem(DKEY, JSON.stringify(s)); } catch (e) {}
  }
  function dailyLeft(k) {
    var cap = caps()[k]; if (!cap) return Infinity;
    return Math.max(0, cap - (dailyState().n[k] || 0));
  }
  function dailyUsed(k) { return dailyState().n[k] || 0; }
  function dailyReset() {
    try { localStorage.removeItem(DKEY); } catch (e) {}
  }
  /* 按组挑一个：同组里随机，尊重概率与每日上限；返回键名或空串 */
  function rollGroup(keys, probs) {
    var pool = keys.filter(function (k) { return (probs[k] || 0) > 0 && dailyLeft(k) > 0; });
    if (!pool.length) return '';
    var hit = pool.filter(function (k) { return Math.random() * 100 < probs[k]; });
    if (!hit.length) return '';
    return hit[Math.floor(Math.random() * hit.length)];
  }

  g.WCCProb = {
    KEY: KEY, ROWS: ROWS, D: D, EXCLUSIVE: EXCLUSIVE, DAILY: DAILY, COUNTS: COUNTS,
    defs: defs, get: get, all: all, set: set, reset: reset,
    caps: caps, setCap: setCap, CAP_KEYS: CAP_KEYS,
    dailyLeft: dailyLeft, dailyUsed: dailyUsed, dailyReset: dailyReset,
    bumpDaily: bumpDaily, rollGroup: rollGroup
  };
})(window);
