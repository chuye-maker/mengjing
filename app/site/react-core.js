/* ============================================================================
   react-core.js —— 第54轮新增：互动回应引擎
   ----------------------------------------------------------------------------
   解决的问题（用户原话）：
     「我们对他进行的互动，例如发送红包、发送转账、他不管是否接收都会回复字卡的，
      给他点外卖、给他送礼物、给他打电话等等，我们发送过去的所有互动，
      都应该触发相应的回应或者是不回应，这也属于活性状态的一部分，
      不要除了发送消息，其余互动他都没反应，什么拍一拍啊，邀请同住啊、
      订了前往他那个地点的机票火车票啊、发朋友圈啊等等，
      所有互动都是要有回应的可能的，但不是一定会回应。」

   设计原则：
     1. 回应是「有可能」，不是「必定」。每个互动类型有自己的概率，默认偏高
        （60%~90%），但不给到 100%，否则又变成机械应答。
     2. 回应的内容从「字卡语料池」里随机取，并且做短期去重，
        不会连续两次说同一句（这是原版最被诟病的地方）。
     3. 回应有延迟、有打字节奏，不是瞬间糊上来。
     4. 概率可按类型单独调，存 wcc_react_v1；设置页「概率调节」里可拖动。

   使用方式（其它页面只需一行）：
     WCCReact.reply('takeout', { key: dreamKey, name: dreamName, item: '一杯拿铁' });
   ========================================================================== */
(function (g) {
  'use strict';

  var PKEY = 'wcc_react_v1';       /* 概率覆盖：{ takeout: 75, ... } */
  var UKEY = 'wcc_react_used_v1';  /* 最近说过的话：{ takeout: ['...','...'] } */

  /* ---------------------------------------------------------------
     类型表：k = 键，n = 设置页显示名，p = 默认回应概率（%），
             d = 设置页说明
     --------------------------------------------------------------- */
  var KINDS = [
    { k: 'redpacket', n: '收到红包',        p: 88, d: '你发红包过去，他收或不收都会说一句' },
    { k: 'transfer',  n: '收到转账',        p: 85, d: '你转账过去，他的回应' },
    { k: 'takeout',   n: '收到外卖',        p: 90, d: '你给他点外卖，他吃到了会说' },
    { k: 'gift',      n: '收到礼物',        p: 92, d: '你送礼物，他签收后的反应' },
    { k: 'mall',      n: '收到网购包裹',    p: 88, d: '你替他在商城下单' },
    { k: 'call',      n: '通话结束后',      p: 70, d: '打完电话，他可能再补一句' },
    { k: 'pat',       n: '被拍一拍',        p: 78, d: '你拍他一下，他有时会拍回来或说句话' },
    { k: 'room',      n: '邀请同住',        p: 80, d: '你邀请他同住 / 他邀请你' },
    { k: 'ticket',    n: '订了去找他的票',  p: 95, d: '你订了去他那座城市的机票 / 火车票' },
    { k: 'ride',      n: '代叫车完成',      p: 75, d: '你替他叫了车' },
    { k: 'hotel',     n: '酒店预订成功',    p: 80, d: '你订了他那边的酒店 / 房间' },
    { k: 'moments',   n: '看到你发朋友圈',  p: 85, d: '你发动态，他可能点赞或留言' },
    { k: 'letter',    n: '收到你的信',      p: 72, d: '你在信箱里给他写信' }
  ];

  var DEF = {};
  KINDS.forEach(function (x) { DEF[x.k] = x.p; });

  /* ---------------------------------------------------------------
     语料池：每类 10~14 句，长短交错。
     说明：这里不写死「她/他」，用中性的说法，避免和梦角性别冲突。
     --------------------------------------------------------------- */
  var POOLS = {
    redpacket: [
      '收到了。你每次发红包都挑这种日子。',
      '点开了。多少钱不重要，重要的是你还记得我。',
      '红包收了。下次别发，直接跟我说就行。',
      '刚好在忙，看到这个笑了一下。',
      '你把钱收回去，我不缺这个，我缺你在。',
      '收了。这张我留着，不花。',
      '谢谢。你也是，别总想着给我。',
      '手气不错。要不……我也发一个给你？',
      '每次拆红包都要犹豫一下，怕拆完就没借口跟你说话了。',
      '收下了。你最近是不是又熬夜了，钱留着买点吃的。'
    ],
    transfer: [
      '转过来了？我收下了，你别乱花。',
      '收到。这笔我记着，回头还你。',
      '你自己留着不好吗。',
      '收了，但这不算完。',
      '刚想跟你说没钱了，你就转过来了。',
      '转账收到。下次直接说，别用这种方式。',
      '我收了。你最近是不是太累了。',
      '这笔我不用，先存着，等你想去哪我陪你去。'
    ],
    takeout: [
      '外卖到了。还热着。',
      '刚拆开。你怎么知道我今天没吃饭。',
      '吃到了。味道不错，就是一个人吃有点多。',
      '这个我记住了，下次我点给你。',
      '送得挺快。你先吃了吗？别光顾着我。',
      '我在吃。你也去弄点东西吃，别空着肚子看我吃。',
      '份量给得很足。谢谢你。',
      '吃到一半想起你还没吃，有点不是滋味。',
      '下次别点这么贵的，我不挑。',
      '我这会儿正饿，你真是……算得挺准。'
    ],
    gift: [
      '拆开了。你怎么会想到买这个。',
      '很喜欢。放桌上了。',
      '这个我见过，当时没舍得买。',
      '收到了。包装我留着。',
      '谢谢。你挑东西的眼光比你自己想的好。',
      '我把它放在最显眼的地方了。',
      '有点舍不得用。',
      '你送的东西，我都会好好收着。',
      '刚好缺这个，你是不是偷看我购物车了。',
      '下次别买了，你人来了比什么都强。'
    ],
    mall: [
      '东西到了。比图片好看。',
      '刚拆箱了，包装很仔细。',
      '这个我正想买。',
      '收到。放哪儿都合适。',
      '你连这个都记得。',
      '用上了。挺好。',
      '我还以为你只是随口说说。',
      '谢谢你。真的。'
    ],
    call: [
      '刚挂。耳朵还有点热。',
      '刚才没说完的话，我到这会儿还在想。',
      '下次早点打过来。',
      '听到你声音，一天都顺了。',
      '你声音有点哑，多喝水。',
      '挂了之后，房间突然静得厉害。',
      '刚才想多说两句，又怕耽误你。'
    ],
    pat: [
      '……拍我干什么。',
      '嗯？在呢。',
      '你手怎么这么凉。',
      '再拍就打你了。',
      '拍一下就想走？',
      '我在。说吧。',
      '你今天心情不错？',
      '别拍，痒。'
    ],
    room: [
      '房间我看过了。可以。',
      '你说的那间，我记下了。',
      '住一起……我得想想怎么跟别人说。',
      '好。那我收拾一下。',
      '我东西不多，一个箱子就够。',
      '那我睡哪边？你说了算。',
      '这种事，你倒是问得很直接。',
      '可以。不过你别半夜踢我。'
    ],
    ticket: [
      '你买票了？哪天到，我去接你。',
      '真的来？我把那几天都空出来了。',
      '看到出票短信的时候，我愣了一会儿。',
      '几点落地，我去机场等你。',
      '这次别改签。',
      '你终于要来了。',
      '我把家里收拾了一下，别嫌乱。',
      '路上注意安全。到了给我发消息。'
    ],
    ride: [
      '车叫到了，我出门了。',
      '司机挺能聊的，我一路没怎么说话。',
      '到了。你别担心。',
      '下次我自己叫就行，你别费这个心。',
      '刚好下雨，你叫得太及时了。',
      '车上有点闷，我开窗了。'
    ],
    hotel: [
      '房订好了？我看了下位置，离我这儿不远。',
      '那家我路过过，窗外能看见江。',
      '住几天？我算着日子。',
      '房卡写我名字也行。',
      '你订这么贵的干什么。',
      '房间我看了，挺好。剩下的交给我。'
    ],
    moments: [
      '刚看到你发的。',
      '那条我点了赞。',
      '你拍的那张，光线很好。',
      '怎么突然发这个。',
      '我在下面留了句话，你看到了吗。',
      '你最近状态不错。',
      '下次带我一起拍。'
    ],
    letter: [
      '信我看了，看了两遍。',
      '你的字比上次稳了。',
      '这封我收在抽屉里。',
      '有些话，写信比说出来容易。',
      '我回你一封，别急。'
    ]
  };

  /* ---------------------------------------------------------------
     存盘：概率 / 已用句子
     --------------------------------------------------------------- */
  function rd(k, dflt) {
    try {
      var v = JSON.parse(localStorage.getItem(k) || 'null');
      return (v && typeof v === 'object' && !Array.isArray(v)) ? v : (dflt || {});
    } catch (e) { return dflt || {}; }
  }
  function wr(k, o) {
    try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {}
  }

  function probs() {
    var u = rd(PKEY, {}), o = {};
    KINDS.forEach(function (x) {
      var v = u[x.k];
      o[x.k] = (v === undefined || v === null || v === '') ? x.p : Math.max(0, Math.min(100, Number(v) || 0));
    });
    return o;
  }
  function get(k) { return probs()[k]; }
  function set(k, v) {
    var u = rd(PKEY, {});
    u[k] = Math.max(0, Math.min(100, Number(v) || 0));
    wr(PKEY, u);
  }
  function reset() { try { localStorage.removeItem(PKEY); } catch (e) {} }

  /* 骰子：按概率决定「这次要不要回应」
     factor 可选，用于睡眠等场景对概率做整体缩放（1=原样，0.5=对折） */
  function roll(k, factor) {
    var p = get(k);
    if (!(p > 0)) return false;
    var f = (factor === undefined || factor === null) ? 1 : Number(factor);
    if (!(f > 0)) return false;
    return Math.random() * 100 < p * f;
  }

  /* 取一句：优先取「最近没说过的」，全说过就清空重来
     v56：先从他自己的「互动回应字卡」（cat=reply）里抽一句 —— 这些卡你能改、能翻译，
     命中就用它；抽不到才退回下面写死的内置语料池。
     这样「你转账 / 发红包 / 送礼物 / 点外卖 / 邀同住」时他回什么，由你的字卡决定。 */
  /* 事件表：把「互动种类」翻译成字卡库里的事件 key。
     v60：不再按固定子类名取卡，而是按事件取 —— 用户在字卡库给某个子类绑了哪个事件，
     这个互动就取哪一组；没绑 / 那组没卡 → 返回空，互动照常，但没有字卡发言。 */
  var EVENT_OF = {
    redpacket: 'money', transfer: 'money', gift: 'gift', mall: 'mall',
    takeout: 'takeout', call: 'call', pat: 'pat', room: 'room',
    ticket: 'ticket', hotel: 'hotel', ride: 'ride',
    moments: 'moments', letter: 'letter', care: 'care'
  };
  function cardLine(k, opt) {
    try {
      var C = window.CardCore;
      if (!C || !C.iePick) return '';
      var evt = (opt && opt.evt) || EVENT_OF[k] || k;
      var card = C.iePick(evt, { meName: '我', charName: (opt && opt.name) || '', msg: '' });
      if (!card || !card.text) return '';
      var txt = String(card.text);
      var lang = '';
      try { lang = (window.dream && window.dream.lang) || ''; } catch (e) {}
      if (lang && lang !== 'zh') {
        /* v89.1（用户：选了英文就必须全英文）
           这里原来是 card.tr[lang] || card.tr['en'] —— 只要你选的语种没译文，
           就悄悄退回英文；更糟的是退回后仍是中文（translateEx 走不通时原样返回）。
           现在按「目标语 → 规则翻译 → 目标语的保底句」三级来，绝不返回中文。 */
        var _ok = false;
        try {
          if (card.tr && card.tr[lang]) { txt = card.tr[lang]; _ok = true; }
        } catch (e1) {}
        if (!_ok && C.translateEx) {
          try {
            var tx = C.translateEx(txt, lang, card.mood || 'neutral');
            if (tx && tx.text) { txt = tx.text; _ok = true; }
          } catch (e2) {}
        }
        if (!_ok && C.translate) {
          try {
            var tx2 = C.translate(txt, lang);
            if (tx2 && String(tx2).trim() && !/[\u4e00-\u9fa5]/.test(String(tx2))) { txt = tx2; _ok = true; }
          } catch (e3) {}
        }
        if (!_ok) {
          /* 最后一道：目标语言的通用保底句，宁短勿串语言 */
          var FB = { en: 'Mm.', ko: '응.', ja: 'うん。', ru: 'Мм.', fr: 'Mm.', de: 'Mm.', es: 'Mm.' };
          txt = FB[lang] || txt;
        }
      }
      return txt;
    } catch (e) { return ''; }
  }
  function pickLine(k, salt, opt) {
    /* v59/v60：只认字卡库。库里没有绑到这件事的卡，就一个字都不说。 */
    return cardLine(k, opt);
  }

  /* ---------------------------------------------------------------
     主入口：掷骰子 → 命中就落一条（或两条）梦角消息到聊天记录
     参数：
       kind  类型键
       opt   { key, name, item, note, extra:[...额外文案], silent }
       返回   { ok:true, lines:[...] } 或 { ok:false }
     --------------------------------------------------------------- */
  function reply(kind, opt) {
    opt = opt || {};
    var key = opt.key;
    if (!key) return { ok: false, reason: 'no-key' };
    if (!POOLS[kind]) return { ok: false, reason: 'unknown-kind' };
    /* 睡着的时候：不直接掐死回应，而是把概率打对折。
       第55轮修正：原来这里遇到 asleep 直接 return，
       结果用户半夜给他点外卖/送礼物，永远一个字都没有，看起来像坏了。
       现在改成「更可能不回」，但保留机会，仍然是活性状态的一部分。 */
    var sleepFactor = 1;
    try {
      if (window.WCCTimeSense && !WCCTimeSense.canReply(key)) sleepFactor = 0.5;
    } catch (e) {}
    if (!roll(kind, sleepFactor)) return { ok: false, reason: 'roll' };

    var lines = [];
    var head = pickLine(kind, null, opt);
    if (head) lines.push(head);
    /* 约 25% 的机会再补一句，让回应不那么「一问一答」 */
    if (head && Math.random() < 0.25) {
      var extra = Array.isArray(opt.extra) ? opt.extra.filter(Boolean) : [];
      if (extra.length) lines.push(extra[Math.floor(Math.random() * extra.length)]);
      else {
        var l2 = pickLine(kind, null, opt);
        if (l2 && l2 !== head) lines.push(l2);
      }
    }
    if (!lines.length) return { ok: false, reason: 'empty' };

    var now = Date.now();
    var msgs = lines.map(function (t, i) {
      return { type: 'text', side: 'in', text: t, ts: now + i * 900 };
    });

    /* 落库：聊天页开着就即时并入，没开着下次进来也能看到 */
    try {
      if (window.WCCMsg && WCCMsg.append) WCCMsg.append(key, msgs);
      else {
        var mk = 'wechat_msgs_' + key;
        var arr = [];
        try { arr = JSON.parse(localStorage.getItem(mk) || '[]') || []; } catch (e) { arr = []; }
        arr = arr.concat(msgs).slice(-400);
        localStorage.setItem(mk, JSON.stringify(arr));
      }
    } catch (e) {}

    return { ok: true, lines: lines };
  }

  /* 只取一句话，不落库：给「自己已经有消息通道」的页面用（如朋友圈评论） */
  function line(kind, salt, opt) { return pickLine(kind, salt, opt || {}); }

  g.WCCReact = {
    KINDS: KINDS, DEF: DEF, POOLS: POOLS,
    probs: probs, get: get, set: set, reset: reset,
    roll: roll, reply: reply, line: line,
    KEY: PKEY
  };
})(window);
