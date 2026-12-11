/* 第二十二轮：翻译偏好 + 译文口吻（口语化 / 方言）
   只做三件事：
   1) 存「自动翻译 / 译成哪种语言 / 译文口吻」三项偏好（wcc_translate_v1）
   2) 把中文译文改写成口语、或带地方味的说法（styleText）
   3) 简→繁 常用字转换（toTrad），供「繁體中文（台灣 / 香港）」使用
   不改动任何已有翻译词表与字卡引擎。 */
(function () {
  'use strict';
  var KEY = 'wcc_translate_v1';

  var LANGS = [
    { id: 'zh-CN', name: '简体中文' },
    { id: 'zh-TW', name: '繁體中文（台灣）' },
    { id: 'zh-HK', name: '繁體中文（香港）' },
    { id: 'en',    name: 'English' },
    { id: 'ja',    name: '日本語' },
    { id: 'ko',    name: '한국어' }
  ];

  var STYLES = [
    { id: 'plain',  name: '标准译文', desc: '意思准确，书面一点' },
    { id: 'spoken', name: '口语化',   desc: '像朋友聊天那样说，不用书面词' },
    { id: 'ne',     name: '东北话',   desc: '整明白、老得劲了、咋整' },
    { id: 'sc',     name: '四川话',   desc: '巴适、要得、莫得、噻' },
    { id: 'yue',    name: '粤语',     desc: '嘅、咗、唔、冇、睇' },
    { id: 'tw',     name: '台湾腔',   desc: '好啦、超…的、欸、喔' }
  ];

  function rd() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
      return {
        auto: o.auto !== false,
        target: o.target || 'zh-CN',
        style: o.style || 'spoken'
      };
    } catch (e) {
      return { auto: true, target: 'zh-CN', style: 'spoken' };
    }
  }
  function save(patch) {
    var c = rd();
    if (patch) for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) c[k] = patch[k];
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
    return c;
  }
  function reset() { try { localStorage.removeItem(KEY); } catch (e) {} return rd(); }

  function langName(id) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].id === id) return LANGS[i].name;
    return '简体中文';
  }
  function styleName(id) {
    for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === id) return STYLES[i].name;
    return '口语化';
  }
  function isCn(t) { return t === 'zh-CN' || t === 'zh-TW' || t === 'zh-HK'; }

  /* ---------- 1. 通用书面 → 口语 ---------- */
  var SPEAK = [
    ['并非', '不是'], ['因此', '所以'], ['然而', '不过'], ['此外', '还有'],
    ['十分', '特别'], ['非常', '特别'], ['已经', '都'], ['但是', '可是'],
    ['如果', '要是'], ['立刻', '马上'], ['或许', '也许'], ['并未', '没'],
    ['是否', '是不是'], ['如何', '怎么'], ['大约', '差不多'], ['仍然', '还是'],
    ['逐渐', '慢慢'], ['之前', '以前'], ['之后', '以后'], ['目前', '现在'],
    ['应当', '应该'], ['无法', '没法'], ['给予', '给'], ['拥有', '有'],
    ['前往', '去'], ['询问', '问'], ['告知', '告诉'], ['帮助', '帮'],
    ['购买', '买'], ['选择', '挑'], ['完成', '弄完'], ['开始', '开始'],
    ['持续', '一直'], ['极其', '特别'], ['些许', '一点'], ['务必', '一定']
  ];

  /* ---------- 2. 方言改写 ---------- */
  var DIALECT = {
    ne: {
      words: [['什么', '啥'], ['怎么', '咋'], ['很', '老'], ['特别', '老'], ['非常', '老'],
        ['一起', '一块儿'], ['聊天', '唠嗑'], ['吃饭', '造饭'], ['舒服', '得劲'],
        ['难看', '磕碜'], ['全部', '整个'], ['这里', '这儿'], ['地方', '地儿'],
        ['知道', '知道'], ['一下', '一下下']],
      tails: ['呗', '嗷', '哈']
    },
    sc: {
      words: [['什么', '啥子'], ['怎么', '咋个'], ['知道', '晓得'], ['没有', '莫得'],
        ['可以', '要得'], ['舒服', '巴适'], ['聊天', '摆龙门阵'], ['这里', '这儿'],
        ['一下', '一哈'], ['很', '好'], ['非常', '好']],
      tails: ['噻', '嘛', '哦']
    },
    yue: {
      words: [['的', '嘅'], ['了', '咗'], ['他', '佢'], ['她', '佢'], ['不', '唔'],
        ['没有', '冇'], ['看', '睇'], ['吃', '食'], ['是', '係'], ['谢谢', '唔该'],
        ['什么', '乜'], ['现在', '而家'], ['很', '好'], ['知道', '知']],
      tails: ['啦', '嘅', '呀']
    },
    tw: {
      words: [['很', '超'], ['非常', '超'], ['什么', '什麼'], ['这里', '這裡'],
        ['一点点', '一点点'], ['一起', '一起'], ['知道', '知道']],
      tails: ['啦', '喔', '耶', '欸']
    }
  };

  function applyPairs(s, pairs) {
    for (var i = 0; i < pairs.length; i++) {
      if (!pairs[i][0] || pairs[i][0] === pairs[i][1]) continue;
      s = s.split(pairs[i][0]).join(pairs[i][1]);
    }
    return s;
  }

  /* 按句加语气词：句号/感叹号/问号前插一个，长句才加，避免一句三个语气词 */
  function addTails(s, tails, seed) {
    if (!tails || !tails.length) return s;
    var out = '', buf = '', n = 0;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === '。' || ch === '！' || ch === '？' || ch === '，') {
        if (ch === '，') { out += buf + ch; buf = ''; continue; }
        var body = buf;
        if (body.length >= 2 && !/[呗嗷哈噻嘛哦啦嘅呀耶欸喔]$/.test(body)) {
          body += tails[(seed + n) % tails.length];
          n++;
        }
        out += body + ch;
        buf = '';
      } else {
        buf += ch;
      }
    }
    out += buf;
    return out;
  }

  /* 第二十三轮：粤语的「的 → 嘅」不能整句替换。
     原来 applyPairs 会把「真的」「目的」「的确」统统改成「真嘅」「目嘅」「嘅确」，
     实测译文出现「我真嘅好想你嘅」。改成只在这三种位置替换：
       ① 代词后（我的 → 我嘅 / 你的 → 你嘅）
       ② 「好的 / 是的 / 对的」这种应答词尾
       ③ 句末的「…的。」
     其余「的」一律保留。 */
  function yueDe(s) {
    s = s.replace(/([我你他她它們们])的/g, '$1嘅');
    s = s.replace(/(好|是|對|对|行|可以)的(?=[，。！？、\s]|$)/g, '$1嘅');
    s = s.replace(/的(?=[。！？])/g, '嘅');
    /* 第二十三轮：粤语里「咗吗 / 咗啦」都不成话：疑问用「咗未」，
       陈述的语气词用「喇」。只在「咗」后面这条最窄的位置改，不动别处。 */
    s = s.replace(/咗吗(?=[？?]|$)/g, '咗未');
    s = s.replace(/咗啦/g, '咗喇');
    s = s.replace(/咗嘅/g, '咗嘅');
    return s;
  }

  function styleText(txt, style) {
    var s = String(txt || '');
    if (!s) return s;
    if (!style || style === 'plain') return s;
    s = applyPairs(s, SPEAK);
    var d = DIALECT[style];
    if (!d) return s;                        /* spoken：只做书面词口语化 */
    var words = d.words;
    if (style === 'yue') {
      /* 交给 yueDe 受控处理，跳过表里那条会误伤的 ['的','嘅'] */
      words = words.filter(function (p) { return p[0] !== '的'; });
    }
    s = applyPairs(s, words);
    if (style === 'yue') s = yueDe(s);
    return addTails(s, d.tails, s.length);
  }

  /* ---------- 3. 常用字 简 → 繁 ----------
     只收「一字一繁、不会误伤」的常用字；面/里/台/干/只 这类多义字不转，
     宁可留简体，也不要把「见面」写成「見麵」。 */
  var S2T_MAP = {
    '个': '個', '这': '這', '说': '說', '话': '話', '时': '時',
    '现': '現', '对': '對', '开': '開', '关': '關', '门': '門',
    '问': '問', '间': '間', '听': '聽', '见': '見', '觉': '覺',
    '学': '學', '习': '習', '会': '會', '来': '來', '过': '過',
    '还': '還', '进': '進', '后': '後', '发': '發', '电': '電',
    '车': '車', '东': '東', '马': '馬', '鱼': '魚', '风': '風',
    '飞': '飛', '头': '頭', '买': '買', '卖': '賣', '钱': '錢',
    '长': '長', '张': '張', '们': '們', '没': '沒', '谢': '謝',
    '请': '請', '谁': '誰', '认': '認', '识': '識', '语': '語',
    '读': '讀', '写': '寫', '书': '書', '记': '記', '让': '讓',
    '该': '該', '应': '應', '么': '麼', '样': '樣', '点': '點',
    '儿': '兒', '爱': '愛', '欢': '歡', '乐': '樂', '伤': '傷',
    '烦': '煩', '远': '遠', '边': '邊', '无': '無', '数': '數',
    '处': '處', '别': '別', '结': '結', '给': '給', '经': '經',
    '历': '歷', '变': '變', '实': '實', '际': '際', '条': '條',
    '类': '類', '种': '種', '题': '題', '难': '難', '简': '簡',
    '单': '單', '专': '專', '业': '業', '务': '務', '员': '員',
    '资': '資', '讯': '訊', '网': '網', '络': '絡', '设': '設',
    '备': '備', '脸': '臉', '脑': '腦', '惊': '驚', '热': '熱',
    '汤': '湯', '饭': '飯', '药': '藥', '医': '醫', '护': '護',
    /* 第二十三轮：伞、觉、面（见）等常用字原先漏收，繁体译文会留简体 */
    '伞': '傘', '袜': '襪', '围': '圍', '将': '將', '尽': '盡', '恼': '惱',
    '坏': '壞', '岁': '歲', '万': '萬', '传': '傳', '从': '從',
    '优': '優', '体': '體', '内': '內', '军': '軍', '农': '農',
    '决': '決', '净': '淨', '减': '減', '刚': '剛', '创': '創',
    '动': '動', '劳': '勞', '区': '區', '协': '協', '卫': '衛',
    '压': '壓', '双': '雙', '号': '號', '吗': '嗎', '响': '響',
    '团': '團', '园': '園', '图': '圖', '圆': '圓', '场': '場',
    '块': '塊', '坚': '堅', '声': '聲', '够': '夠', '夹': '夾',
    '奖': '獎', '妆': '妝', '妇': '婦', '妈': '媽', '孙': '孫',
    '宁': '寧', '宝': '寶', '审': '審', '宽': '寬', '寻': '尋',
    '导': '導', '将': '將', '尔': '爾', '尘': '塵', '尝': '嘗',
    '层': '層', '属': '屬', '岛': '島', '币': '幣', '师': '師',
    '带': '帶', '帮': '幫', '广': '廣', '庆': '慶', '库': '庫',
    '废': '廢', '异': '異', '弃': '棄', '弹': '彈', '归': '歸',
    '录': '錄', '彻': '徹', '忆': '憶', '态': '態', '怀': '懷',
    '总': '總', '恋': '戀', '恶': '惡', '悦': '悅', '惧': '懼',
    '惨': '慘', '愿': '願', '戏': '戲', '战': '戰', '户': '戶',
    '执': '執', '扩': '擴', '扫': '掃', '扬': '揚', '报': '報',
    '担': '擔', '挂': '掛', '挤': '擠', '挥': '揮', '损': '損',
    '换': '換', '据': '據', '摄': '攝', '摆': '擺', '摇': '搖',
    '撑': '撐', '敌': '敵', '旧': '舊', '显': '顯', '晓': '曉',
    '晕': '暈', '暂': '暫', '术': '術', '机': '機', '杀': '殺',
    '权': '權', '极': '極', '构': '構', '枪': '槍', '柜': '櫃',
    '标': '標', '栋': '棟', '栏': '欄', '树': '樹', '桥': '橋',
    '梦': '夢', '检': '檢', '楼': '樓', '横': '橫', '欧': '歐',
    '残': '殘', '毁': '毀', '毕': '畢', '气': '氣', '汇': '匯',
    '汉': '漢', '沟': '溝', '泪': '淚', '泼': '潑', '泽': '澤',
    '洁': '潔', '浅': '淺', '测': '測', '济': '濟', '浑': '渾',
    '浓': '濃', '涂': '塗', '涛': '濤', '润': '潤', '涨': '漲',
    '温': '溫', '湿': '濕', '满': '滿', '滨': '濱', '滩': '灘',
    '滚': '滾', '潜': '潛', '云': '雲', '雾': '霧', '霜': '霜'
  };

  function toTrad(txt, target) {
    var s = String(txt || '');
    if (!s) return s;
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      out += S2T_MAP[ch] || ch;
    }
    /* zh-HK 与 zh-TW 共用常用字转换；港式用语交给「译文口吻 · 粤语」，
       不做「的→嘅」这种全局替换，免得把「目的」写成「目嘅」 */
    return out;
  }

  /* ---------- 4. 英文口语固定搭配 ----------
     词典引擎是逐词硬翻的，"take your time" 这种会被拆成「拿你的时间」。
     这里先把整句里认识的搭配换成中文，剩下的再交给词典。 */
  var IDIOM = [
    [/don'?t rush( to explain)?/gi, '别急'],
    /* 第二十三轮：must be before the shorter 'miss you tonight' rule,
       otherwise 'miss you tonight' eats the tail and leaves 'I really' to
       the word-by-word dictionary, producing '我真 今晚想你了'。 */
    [/\bi really miss you( so much)?( tonight)?/gi, '我真的好想你'],
    [/miss you tonight/gi, '今晚想你了'],
    [/did you bring an umbrella/gi, '你带伞了吗'],
    [/but i'?m fine/gi, '不过我没事'],
    /* 第二十三轮：这两句在「搭配替换」阶段只吃掉了一半（but i'm fine 命中、
       i'm a bit tired 没命中），残下的实词就漏到译文里。补上整句口径。
       注意 i'?m 要连「I」一起吃掉，否则前面那个 I 会被逐词词典再翻成「我」，
       得到「我我有点累」。 */
    [/\bi['’]?m (a )?(bit|little|kind of|sort of) tired/gi, '我有点累'],
    [/sleep well/gi, '睡个好觉'],
    /* 第二十三轮：it's raining here / so much 这类半句，原表只认后半截，
       前面的 It / so 会漏成「它这边下雨了」「这么很多」。 */
    [/\bit['’]?s raining here/gi, '这边下雨了'],
    [/\bi['’]?m really tired( tonight| today)?/gi, '我今晚真的很累'],
    [/\bi miss you so much/gi, '我好想你'],
    [/so much/gi, '好多'],
    [/'?s raining here/gi, '这边下雨了'],
    [/take your time/gi, '慢慢来'],
    [/i'?m listening/gi, '我在听'],
    [/i'?m here( for you)?/gi, '我在'],
    [/are you (ok|okay|all right)/gi, '你还好吗'],
    [/what'?s wrong/gi, '怎么了'],
    [/don'?t worry/gi, '别担心'],
    [/no worries/gi, '没事'],
    [/i (really )?miss you/gi, '我想你了'],
    [/good night/gi, '晚安'],
    [/see you/gi, '回头见'],
    [/i'?m sorry/gi, '对不起'],
    [/i love you/gi, '喜欢你'],
    [/thank you|thanks/gi, '谢谢'],
    [/it'?s raining/gi, '下雨了'],
    [/i'?m (a little )?tired/gi, '我有点累'],
    [/i'?m fine/gi, '我没事'],
    [/tonight/gi, '今晚'], [/today/gi, '今天'], [/tomorrow/gi, '明天'],
    [/umbrella/gi, '伞'], [/bring/gi, '带'], [/because/gi, '因为'],
    [/maybe/gi, '可能'], [/always/gi, '总是'], [/never/gi, '从来不会'],
    [/but/gi, '不过'], [/and/gi, '还有']
  ];
  function idioms(txt) {
    var s = String(txt || '');
    for (var i = 0; i < IDIOM.length; i++) s = s.replace(IDIOM[i][0], IDIOM[i][1]);
    return s;
  }

  /* 英文标点 / 空格 → 中文排版；方言语气词要接在中文标点前，所以先规整一遍 */
  function norm(s) {
    var t = String(s || '');
    t = t.replace(/\s*\.\s*/g, '。').replace(/\s*,\s*/g, '，')
         .replace(/\s*\?\s*/g, '？').replace(/\s*!\s*/g, '！')
         .replace(/\s*;\s*/g, '；').replace(/\s*:\s*/g, '：');
    t = t.replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2');
    t = t.replace(/\s+/g, ' ');
    t = t.replace(/。{2,}/g, '。').replace(/，{2,}/g, '，').replace(/^[，。；：、\s]+/, '');
    /* 中文译文补一个句末标点：方言语气词要挂在标点前，没标点就挂不上 */
    if (/[\u4e00-\u9fff]/.test(t) && !/[。！？…～]$/.test(t)) t += '。';
    return t.trim();
  }

  /* 词典翻不掉的英文虚词（I / really / it…）直接擦掉，别留在译文里 */
  var SCRUB = /\b(i|you|it|we|they|he|she|me|my|your|his|her|its|really|very|just|so|quite|too|also|still|again|please|the|a|an|is|are|am|was|were|be|been|do|does|did|will|would|can|could|should|have|has|had|of|to|for|in|on|at|with|that|this|and|but|or|if|then|well|ok|okay|oh|ah|hmm)\b/gi;

  /* ---------- 第二十三轮：词典外的实词兜底 ----------
     第二十二轮的 scrub 只擦虚词，像 tired / sleep / bit 这种「实词」擦不掉，
     于是译文里会留下「'm bit tired，不过我没事。」「晚安，sleep啦。」这类中英混杂。
     这里补一张常用实词表：先按表中译，再交给 scrub 擦剩余虚词，最后才丢弃残余英文。
     —— 只加表，不改原有英文词表与句式模板。 */
  var EN_WORDS = {
    tired:'累', sleepy:'困', sleep:'睡', sleeping:'睡', asleep:'睡着', awake:'醒着',
    bit:'一点', little:'一点', kind:'有点', sort:'有点', well:'好', good:'好',
    bad:'不好', fine:'还好', great:'很好', nice:'不错', better:'好一些', worse:'更糟',
    happy:'开心', sad:'难过', upset:'难过', angry:'生气', lonely:'孤单', glad:'高兴',
    worried:'担心', afraid:'害怕', scared:'害怕', nervous:'紧张', excited:'激动',
    hungry:'饿', thirsty:'渴', cold:'冷', hot:'热', warm:'暖和', sick:'不舒服',
    busy:'忙', free:'有空', ready:'准备好', late:'晚', early:'早', long:'长',
    work:'工作', working:'上班', rest:'休息', break:'休息', home:'家', outside:'外面',
    night:'夜', nights:'夜里', morning:'早上', afternoon:'下午', evening:'晚上',
    today:'今天', tomorrow:'明天', yesterday:'昨天', tonight:'今晚', now:'现在',
    soon:'马上', later:'待会儿', again:'再', always:'一直', never:'从不', often:'常常',
    sometimes:'有时', ever:'曾经', already:'已经', almost:'差点', maybe:'可能',
    rain:'下雨', raining:'下雨', rainy:'下雨', sunny:'晴', snow:'下雪', windy:'刮风',
    umbrella:'伞', coat:'外套', jacket:'外套', water:'水', tea:'茶', coffee:'咖啡',
    food:'吃的', dinner:'晚饭', lunch:'午饭', breakfast:'早饭', meal:'饭',
    think:'觉得', thought:'想', know:'知道', knew:'知道', feel:'感觉', felt:'感觉',
    want:'想要', need:'需要', hope:'希望', wish:'希望', guess:'猜', mean:'意思',
    say:'说', said:'说', tell:'告诉', told:'告诉', talk:'聊', speak:'说', ask:'问',
    answer:'回答', reply:'回', wait:'等', waiting:'等', stay:'待着', leave:'走',
    leaving:'走', come:'来', coming:'来', go:'去', going:'去', back:'回来', return:'回来',
    call:'打电话', text:'发消息', write:'写', read:'看', listen:'听', hear:'听见',
    heard:'听见', look:'看', see:'看见', saw:'看见', watch:'看', meet:'见面',
    miss:'想', missed:'想', love:'喜欢', like:'喜欢', hate:'讨厌', care:'在乎',
    sorry:'对不起', thanks:'谢谢', thank:'谢谢', welcome:'不用谢', bye:'再见',
    goodbye:'再见', hello:'你好', hi:'嗨', hey:'嗨', yes:'嗯', yeah:'嗯', nope:'不',
    sure:'当然', course:'当然', right:'对', wrong:'不对', true:'真的', real:'真的',
    really:'真', sure2:'确定', ok2:'好', alright:'行', fine2:'还行',
    much:'很多', many:'很多', more:'更', less:'少一点', enough:'够', lot:'很多',
    thing:'事', things:'事', something:'点什么', nothing:'没什么', anything:'什么',
    everything:'一切', someone:'有人', anyone:'谁', everyone:'大家', nobody:'没人',
    people:'人', person:'人', friend:'朋友', family:'家人', mom:'妈妈', dad:'爸爸',
    baby:'宝贝', dear:'亲爱的', darling:'亲爱的', honey:'亲爱的', sweetheart:'亲爱的',
    heart:'心', hand:'手', hands:'手', eye:'眼睛', eyes:'眼睛', face:'脸', head:'头',
    body:'身体', voice:'声音', sound:'声音', word:'话', words:'话', language:'语言',
    time:'时间', minute:'分钟', minutes:'分钟', hour:'小时', hours:'小时', day:'天',
    days:'天', week:'周', month:'月', year:'年', life:'命', world:'世界', place:'地方',
    here:'这里', there:'那里', where:'哪里', everywhere:'到处', home2:'家',
    because:'因为', cos:'因为', cause:'因为', though:'不过', although:'虽然',
    however:'不过', yet:'还', unless:'除非', while:'一边', until:'直到', since:'自从',
    about:'关于', around:'大概', over:'过了', under:'下面', between:'之间',
    before:'之前', after:'之后', during:'期间', without:'没有', within:'以内',
    miss2:'错过', keep:'留着', kept:'留着', hold:'抱住', held:'抱着', hug:'抱',
    kiss:'亲', touch:'碰', smile:'笑', laugh:'笑', cry:'哭', crying:'哭', tears:'眼泪',
    breath:'呼吸', breathe:'呼吸', dream:'梦', dreams:'梦', remember:'记得',
    forget:'忘', forgive:'原谅', trust:'相信', believe:'相信', promise:'答应',
    sorry2:'抱歉', problem:'问题', question:'问题', idea:'想法', plan:'计划',
    money:'钱', pay:'付', buy:'买', bought:'买了', sell:'卖', price:'价钱',
    phone:'手机', message:'消息', email:'邮件', news:'消息', photo:'照片', picture:'照片',
    music:'音乐', song:'歌', movie:'电影', film:'电影', book:'书', story:'故事',
    car:'车', train:'火车', bus:'公车', plane:'飞机', road:'路', street:'街',
    city:'城市', country:'国家', room:'房间', house:'房子', door:'门', window:'窗',
    light:'灯', dark:'黑', sun:'太阳', moon:'月亮', star:'星星', stars:'星星',
    sky:'天空', sea:'海', ocean:'海', river:'河', mountain:'山', tree:'树', flower:'花',
    dog:'狗', cat:'猫', bird:'鸟', fire:'火', ice:'冰', air:'空气', earth:'大地',
    sick2:'病', medicine:'药', doctor:'医生', hospital:'医院', sleep2:'睡眠',
    shower:'洗澡', bath:'洗澡', dress:'裙子', shoes:'鞋', bag:'包', gift:'礼物',
    present:'礼物', card:'卡片', letter:'信', number:'号码', name:'名字', age:'年纪',
    old:'老', young:'年轻', big:'大', small:'小', tall:'高', short:'矮', fast:'快',
    slow:'慢', hard:'难', easy:'容易', difficult:'不容易', important:'重要',
    different:'不一样', same:'一样', special:'特别', beautiful:'好看', pretty:'漂亮',
    cute:'可爱', lovely:'可爱', perfect:'完美', quiet:'安静', loud:'吵', safe:'安全',
    dangerous:'危险', strange:'奇怪', funny:'好笑', boring:'无聊', interesting:'有意思'
  };
  /* 长词优先，避免 'sleep' 抢掉 'sleeping'、'well' 抢掉 'well…' 之类 */
  var EN_KEYS = (function(){
    var a = [];
    for (var k in EN_WORDS) if (Object.prototype.hasOwnProperty.call(EN_WORDS, k)) a.push(k);
    a.sort(function (x, y) { return y.length - x.length; });
    return a;
  })();
  function fillEn(txt) {
    var s = String(txt || '');
    if (!s) return s;
    /* 用词边界替换，保持原句里已有的中文不动 */
    for (var i = 0; i < EN_KEYS.length; i++) {
      var w = EN_KEYS[i];
      if (w.length < 2) continue;
      var re = new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
      if (re.test(s)) s = s.replace(re, EN_WORDS[w]);
    }
    return s;
  }
  function scrub(txt) {
    var t = fillEn(txt);                       /* ① 实词先中译 */
    t = t.replace(SCRUB, ' ');                 /* ② 再擦虚词 */
    /* ③ 最后清掉词典外的残余英文单词（含缩写残留，如 'm / 's / 've），
         否则译文会留下半句英文。中文与标点不受影响。 */
    t = t.replace(/(^|[\s，。！？；：、（])([A-Za-z][A-Za-z'’\-]*)/g, '$1');
    t = t.replace(/[A-Za-z][A-Za-z'’\-]*/g, '');
    t = t.replace(/\s{2,}/g, ' ').replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2');
    t = t.replace(/^[\s，。；：、]+/, '').replace(/\s+([。！？，；：])/g, '$1');
    t = t.replace(/[，。；：、]{2,}/g, function (m) { return m.charAt(0); });
    /* 第二十三轮：去掉「我我你你」这类叠字（逐词替换时 I 与 I'm 各翻一次造成）。
       只收代词，不动「慢慢 / 看看 / 想想」这类本来就该重复的词。 */
    t = t.replace(/([我你他她它])\1+/g, '$1');
    t = t.replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, '$1');
    t = t.replace(/\s+([。！？，；：、])/g, '$1');
    return t.trim();
  }

  window.WCCTrans = {
    KEY: KEY,
    LANGS: LANGS,
    STYLES: STYLES,
    cfg: rd,
    save: save,
    reset: reset,
    langName: langName,
    styleName: styleName,
    isCn: isCn,
    styleText: styleText,
    toTrad: toTrad,
    idioms: idioms,
    norm: norm,
    scrub: scrub
  };
})();