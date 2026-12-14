/* 商城 / 外卖 / 礼物 · 共享数据层（第十二轮）
   一套商品库、一个购物车、一份订单簿；三个页面共用同一份本地存储。
   所有商品图都是站外 CDN 直链，离线加载失败时由页面兜底成渐变底。 */
(function(){
  'use strict';
  var KEY = 'wcc_mall_v12';
  var INBOX = 'wcc_mall_inbox_';
  var $ = function(s){ return document.querySelector(s); };

  function money(n){ n = Number(n) || 0; return Math.round(n * 100) / 100; }
  function fmt(n){ return money(n).toFixed(2); }
  function uid(p){ return (p||'x') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2,5); }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function pick(a){ return a[Math.floor(Math.random()*a.length)]; }

  /* ---------- 商品库 ---------- */
  var IMG = {
    necklace : 'https://aka.doubaocdn.com/l/KmqZOimkns',
    necklaceG: 'https://aka.doubaocdn.com/l/LoLjdvkkDj',
    bangle   : 'https://aka.doubaocdn.com/l/aFvUmbvMIV',
    bangle2  : 'https://aka.doubaocdn.com/l/3Uekzuq1rr',
    watch    : 'https://aka.doubaocdn.com/l/5ndJONKEUJ',
    bag      : 'https://aka.doubaocdn.com/l/8hVoiCW3td',
    bag2     : 'https://aka.doubaocdn.com/l/Q0dquWVlj5',
    scarf    : 'https://aka.doubaocdn.com/l/DQnEYnmzFm',
    no5      : 'https://aka.doubaocdn.com/l/WRUNUyfkKj',
    coco     : 'https://aka.doubaocdn.com/l/yDn32VCJ41',
    chance   : 'https://aka.doubaocdn.com/l/snKGD5sCX4',
    flowerA  : 'https://aka.doubaocdn.com/l/o3U9GP3BSd',
    flowerB  : 'https://aka.doubaocdn.com/l/bmGXurNS1L',
    flowerC  : 'https://aka.doubaocdn.com/l/CKi72HL5BB',
    flowerD  : 'https://aka.doubaocdn.com/l/P2VY2aq7Wm',
    china    : 'https://aka.doubaocdn.com/l/TCdn2JHUB5',
    china2   : 'https://aka.doubaocdn.com/l/azytUvZyNe',
    china3   : 'https://aka.doubaocdn.com/l/QLCmZKP9ev',
    china4   : 'https://aka.doubaocdn.com/l/z7S6zUbPsR',
    sushi    : 'https://aka.doubaocdn.com/l/MZttWmVjHg',
    sushi2   : 'https://aka.doubaocdn.com/l/AFHyoVgtFt',
    steak    : 'https://aka.doubaocdn.com/l/b2pO2f7Y54',
    steak2   : 'https://aka.doubaocdn.com/l/KS7DdQecwQ',
    cake     : 'https://aka.doubaocdn.com/l/vASpNwBgPA',
    cake2    : 'https://aka.doubaocdn.com/l/X6N9UUqfNF',
    latte    : 'https://aka.doubaocdn.com/l/NJ3VLIrMMp',
    pour     : 'https://aka.doubaocdn.com/l/7FBpBn2zL4',
    bagYsl   : 'https://aka.doubaocdn.com/l/DVocH8ubz8',
    bagHermes: 'https://aka.doubaocdn.com/l/bHZx2Ps7r4',
    bagCroc  : 'https://aka.doubaocdn.com/l/a4FRXpDFV9',
    bagCream : 'https://aka.doubaocdn.com/l/cBYMaXMjmN',
    bagWhite : 'https://aka.doubaocdn.com/l/yhrvFQG5eY',
    neckDiamond:'https://aka.doubaocdn.com/l/nj7ZVSbed9',
    neckRuby : 'https://aka.doubaocdn.com/l/7MjLNM5dOZ',
    neckPend : 'https://aka.doubaocdn.com/l/jpyzVurP7H',
    neckGold : 'https://aka.doubaocdn.com/l/PTDQON5qpf',
    neckBow  : 'https://aka.doubaocdn.com/l/zXXkVvCdNm',
    neckGem  : 'https://aka.doubaocdn.com/l/BgPTNANASI',
    watchSilver:'https://aka.doubaocdn.com/l/QmanVLOz0A',
    watchClassic:'https://aka.doubaocdn.com/l/rOxVnW6oec',
    watchSquare:'https://aka.doubaocdn.com/l/1j6KTVR3mw',
    scarfWhite:'https://aka.doubaocdn.com/l/rKHgoDMgLV',
    scarfBox : 'https://aka.doubaocdn.com/l/Z0X0VzbwxT',
    scarfGeo : 'https://aka.doubaocdn.com/l/zoGGsZGxOE',
    scarfDot : 'https://aka.doubaocdn.com/l/FeQEECmlYY',
    perfume  : 'https://aka.doubaocdn.com/l/UTNNlFMLRU',
    perfume2 : 'https://aka.doubaocdn.com/l/vspRxvTn4D',
    perfumeByredo:'https://aka.doubaocdn.com/l/VW5WlNbGvK',
    perfumeMen:'https://aka.doubaocdn.com/l/cnVphapYcy',
    chinaCup : 'https://aka.doubaocdn.com/l/CJ49QBLcOD',
    chinaBowl: 'https://aka.doubaocdn.com/l/k83BV06XLF',
    chinaTea : 'https://aka.doubaocdn.com/l/wU8uvAQOx0',
    chinaPlate:'https://aka.doubaocdn.com/l/UJJ9N1mjJR',
    chinaBowl2:'https://aka.doubaocdn.com/l/VsUQ6pRIVZ',
    coffeeBean:'https://aka.doubaocdn.com/l/5ZzcJnYAZt',
    coffeeCup: 'https://aka.doubaocdn.com/l/uKaUOh83aU',
    rosesWhite:'https://aka.doubaocdn.com/l/DWW8RIjFWW',
    peony    : 'https://aka.doubaocdn.com/l/3PSRGFcrdA',
    flowersMix:'https://aka.doubaocdn.com/l/eBU7s349xQ',
    flowersPink:'https://aka.doubaocdn.com/l/ZPVoXWL1Me'
  };

  var CATALOG = [
    /* —— 商城（自用 / 送人都可以） —— */
    { id:'m_china',  kind:'mall', name:'景德镇金边骨瓷 60 头', short:'整套餐具 · 金边描纹', cat:'居家', price:1288, was:1580,
      img:IMG.china, sold:'1204', rating:'4.9', reviews:326,
      desc:'景德镇高白泥骨瓷，金水手描边，碗身压了很浅的玫瑰暗纹。60 头整套餐具，日常也用得上，来客人时摆出来更像样。可进微波炉、洗碗机。',
      tags:['官方补贴 ¥80','顺丰包邮','破损包赔'] },
    { id:'m_china2', kind:'mall', name:'欧式纯白骨瓷 57 件', short:'婚宴级 · 纯白浮雕', cat:'居家', price:968, was:1180,
      img:IMG.china3, sold:'762', rating:'4.8', reviews:188,
      desc:'纯白骨瓷，盘沿是手工浮雕的细齿纹，光下会有一圈很淡的影。适合两个人的日常，也适合当成乔迁礼物。',
      tags:['新客补贴 ¥40','7 天无理由'] },
    { id:'m_flower', kind:'mall', name:'香槟玫瑰礼盒 · 微光', short:'当日现扎 · 含贺卡', cat:'礼品', price:399, was:468,
      img:IMG.flowerB, sold:'862', rating:'4.9', reviews:512,
      desc:'香槟色玫瑰 11 枝，配尤加利与白色小雏菊，灰粉纸盒包装。下单后由同城花店当日现扎，可代写贺卡。',
      tags:['当日达','可代写贺卡'] },
    { id:'m_flower2', kind:'mall', name:'白玫瑰香氛花盒', short:'花 + 香氛二合一', cat:'礼品', price:468, was:520,
      img:IMG.flowerC, sold:'456', rating:'4.8', reviews:143,
      desc:'白玫瑰与满天星围成一圈，中间藏了一支木质调香氛。花谢之后，盒子还能留着放首饰。',
      tags:['限量','同城 2 小时达'] },
    { id:'m_coffee', kind:'mall', name:'手冲咖啡礼盒 · 三支装', short:'耶加 / 曼特宁 / 花魁', cat:'食品', price:288, was:328,
      img:IMG.pour, sold:'2310', rating:'4.9', reviews:864,
      desc:'三支 100g 浅中烘豆子，附手冲滤杯与 20 张滤纸。盒子是深绿的，送人不会显得随便。',
      tags:['新客补贴 ¥20','满 2 件包邮'] },
    { id:'m_drip', kind:'mall', name:'燕麦拿铁挂耳 12 袋', short:'办公室常备', cat:'食品', price:96, was:128,
      img:IMG.latte, sold:'5621', rating:'4.7', reviews:1206,
      desc:'中深烘拼配豆，挂耳包充氮保鲜。热水一冲就有坚果和黑巧的尾韵，加燕麦奶更顺。',
      tags:['新客补贴 ¥8','次日达'] },
    { id:'m_no5', kind:'mall', name:'CHANEL N°5 Eau Première', short:'100ml · 清透版', cat:'香氛', price:1580, was:1720,
      img:IMG.no5, sold:'128', rating:'4.9', reviews:96,
      desc:'比经典 N°5 更轻的一版，橙花与茉莉在前，尾调是柔和的香草与檀木。适合白天。',
      tags:['专柜正品','礼盒包装'] },
    { id:'m_scarf', kind:'mall', name:'HERMÈS 真丝方巾 90', short:'桑蚕丝 · 白底', cat:'配饰', price:3680, was:3980,
      img:IMG.scarf, sold:'36', rating:'4.9', reviews:28,
      desc:'90×90 桑蚕丝，手工卷边。白底配橙与墨绿的马具纹样，系在包上或颈间都压得住。',
      tags:['中古 95 新','附防尘袋'] },
    { id:'m_neck', kind:'mall', name:'Tiffany T Smile 项链', short:'18K 白金镶钻', cat:'配饰', price:7400, was:8200,
      img:IMG.necklace, sold:'22', rating:'5.0', reviews:41,
      desc:'T 字两端镶钻，弧线刚好落在锁骨上。链长可调 40 / 45cm，日常戴也不夸张。',
      tags:['专柜验货','顺丰保价'] },
    { id:'m_bangle', kind:'mall', name:'Cartier LOVE 手镯', short:'18K 玫瑰金', cat:'配饰', price:34500, was:36800,
      img:IMG.bangle, sold:'12', rating:'5.0', reviews:19,
      desc:'经典螺钉款，玫瑰金宽版。附原盒、证书与螺丝刀，可到专柜复核。',
      tags:['专柜验货','顺丰保价'] },
    { id:'m_bag', kind:'mall', name:'CHANEL CF 口盖包 中号', short:'黑金 · 鱼子酱牛皮', cat:'配饰', price:39419, was:42000,
      img:IMG.bag2, sold:'8', rating:'4.9', reviews:11,
      desc:'中号 25cm，鱼子酱牛皮压菱格，金扣。链条可单肩可斜挎，通勤和晚宴都不出错。',
      tags:['中古 95 新','附防尘袋'] },
    { id:'m_cake', kind:'mall', name:'法式树莓慕斯 6 枚', short:'镜面淋面 · 冷链', cat:'食品', price:238, was:268,
      img:IMG.cake, sold:'998', rating:'4.8', reviews:277,
      desc:'树莓果茸夹心，白巧镜面淋面，顶上点一颗鲜果。冷链发出，收到后冷藏 2 小时再吃。',
      tags:['冷链配送','当日现做'] },
    { id:'m_cake2', kind:'mall', name:'开心果慕斯 4 枚', short:'低糖 · 坚果香', cat:'食品', price:168, was:198,
      img:IMG.cake2, sold:'642', rating:'4.7', reviews:158,
      desc:'西西里开心果酱做的慕斯，底是薄薄一层榛子脆。甜度压得低，配黑咖啡刚好。',
      tags:['冷链配送','低糖'] },
    { id:'m_rosebox', kind:'mall', name:'永生玫瑰礼盒 · 暮色', short:'厄瓜多尔玫瑰', cat:'礼品', price:520, was:588,
      img:IMG.flowerA, sold:'1320', rating:'4.9', reviews:398,
      desc:'厄瓜多尔大朵玫瑰，脱水定色后能放三年。灰调礼盒配丝带，适合纪念日。',
      tags:['可代写贺卡','顺丰包邮'] },

    /* —— 礼物（梦境礼物：只用来送人） —— */
    { id:'g_neck',  kind:'gift', name:'Tiffany T Smile 项链', short:'18K 白金镶钻 · 锁骨链', cat:'珠宝', price:12800, was:14200,
      img:IMG.necklace, sold:'86', rating:'5.0', reviews:64,
      desc:'T 字两端镶碎钻，弧线落在锁骨正中。附原装蓝盒、证书与拭银布。礼物卡可代写一句祝福。',
      tags:['专柜正品','顺丰保价','蓝盒包装'] },
    { id:'g_neckg', kind:'gift', name:'Tiffany T Smile 金款', short:'18K 玫瑰金 · 无钻', cat:'珠宝', price:8600, was:9400,
      img:IMG.necklaceG, sold:'54', rating:'4.9', reviews:37,
      desc:'不带钻的素圈版本，玫瑰金更衬肤色。链长 40 / 45cm 两档，日常戴不用摘。',
      tags:['专柜正品','蓝盒包装'] },
    { id:'g_bangle', kind:'gift', name:'Cartier LOVE 玫瑰金手镯', short:'经典螺钉款 · 宽版', cat:'珠宝', price:34500, was:36800,
      img:IMG.bangle, sold:'31', rating:'5.0', reviews:22,
      desc:'18K 玫瑰金，宽版螺钉。附原盒、证书、螺丝刀，可到专柜复核尺寸。',
      tags:['专柜验货','顺丰保价','可刻字'] },
    { id:'g_bangle2', kind:'gift', name:'Cartier C de 双色金手镯', short:'镶钻 · 白金 + 黄金', cat:'珠宝', price:42800, was:45600,
      img:IMG.bangle2, sold:'9', rating:'5.0', reviews:8,
      desc:'双色金交叠的 C 字，两端碎钻。比 LOVE 更少人戴，适合不想撞款的人。',
      tags:['专柜验货','顺丰保价'] },
    { id:'g_watch', kind:'gift', name:'OMEGA 碟飞名典女士腕表', short:'精钢 · 蓝皮表带', cat:'饰品', price:22800, was:24800,
      img:IMG.watch, sold:'17', rating:'4.9', reviews:14,
      desc:'36mm 精钢表壳，表圈镶一圈钻，蓝色罗马数字。石英机芯，日常防水 30 米。',
      tags:['全球联保','表盒齐全'] },
    { id:'g_bag', kind:'gift', name:'CHANEL CF 经典口盖包', short:'中号 · 黑金鱼子酱', cat:'包袋', price:42000, was:44800,
      img:IMG.bag, sold:'12', rating:'4.9', reviews:15,
      desc:'25cm 中号，鱼子酱牛皮菱格，金扣与皮穿链。附防尘袋、保卡。',
      tags:['中古 95 新','附防尘袋','可验货'] },
    { id:'g_scarf', kind:'gift', name:'HERMÈS 真丝方巾 90', short:'桑蚕丝 · 手工卷边', cat:'饰品', price:3680, was:3980,
      img:IMG.scarf, sold:'63', rating:'4.9', reviews:42,
      desc:'90×90 桑蚕丝，白底橙纹的马具图案。可以系颈、系包，也可以裱起来。',
      tags:['附防尘袋','礼盒包装'] },
    { id:'g_no5', kind:'gift', name:'CHANEL N°5 Eau Première', short:'100ml · 清透版', cat:'香氛', price:1580, was:1720,
      img:IMG.no5, sold:'204', rating:'4.9', reviews:131,
      desc:'橙花与茉莉在前，尾调香草与檀木。比经典版轻，白天也压得住。',
      tags:['专柜正品','礼盒包装'] },
    { id:'g_coco', kind:'gift', name:'COCO MADEMOISELLE', short:'100ml · 浓香', cat:'香氛', price:1650, was:1780,
      img:IMG.coco, sold:'176', rating:'4.8', reviews:108,
      desc:'苦橙与广藿香打底，玫瑰和茉莉在中段慢慢浮上来。适合夜里。',
      tags:['专柜正品','礼盒包装'] },
    { id:'g_chance', kind:'gift', name:'CHANEL Chance Eau Tendre', short:'粉瓶 · 50ml', cat:'香氛', price:980, was:1120,
      img:IMG.chance, sold:'312', rating:'4.8', reviews:206,
      desc:'葡萄柚与温柏的清爽前调，中段是小苍兰和茉莉。很干净的一支，适合第一次送香水。',
      tags:['专柜正品','新手友好'] },
    { id:'g_flower', kind:'gift', name:'永生玫瑰礼盒 · 暮色', short:'厄瓜多尔玫瑰 · 三年不谢', cat:'花礼', price:520, was:588,
      img:IMG.flowerA, sold:'1520', rating:'4.9', reviews:468,
      desc:'大朵厄瓜多尔玫瑰，定色后能放三年。灰调盒子配缎带，打开时花是满的。',
      tags:['当日达','可代写贺卡'] },
    { id:'g_flower2', kind:'gift', name:'香槟玫瑰手捧花盒', short:'11 枝 · 当日现扎', cat:'花礼', price:399, was:468,
      img:IMG.flowerD, sold:'906', rating:'4.9', reviews:531,
      desc:'11 枝香槟玫瑰，配尤加利与白色小花，抱在怀里刚好。可代写贺卡。',
      tags:['同城 2 小时达','可代写贺卡'] },
    { id:'g_china', kind:'gift', name:'景德镇金边骨瓷 60 头', short:'乔迁 / 婚宴礼物', cat:'器物', price:1288, was:1580,
      img:IMG.china, sold:'208', rating:'4.8', reviews:96,
      desc:'景德镇高白泥骨瓷，金水手描边。60 头整套餐具，装箱有泡沫分格，适合直接送人。',
      tags:['顺丰包邮','破损包赔','乔迁首选'] },

    /* —— 外卖（按商家归类） —— */
    { id:'t_steak', kind:'takeout', merchant:'mt_grill', name:'炭烤战斧牛排', short:'500g · 五分熟', cat:'热食', price:168, was:198,
      img:IMG.steak, sold:'920', rating:'4.7', reviews:214,
      desc:'澳洲谷饲战斧，炭火直烤，静置后切片。配黑椒汁与烤时蔬，建议五分熟。',
      tags:['月售 900+','招牌'] },
    { id:'t_grill', kind:'takeout', merchant:'mt_grill', name:'和牛小串 10 串', short:'炭火 · 现烤', cat:'热食', price:78, was:88,
      img:IMG.steak2, sold:'760', rating:'4.7', reviews:168,
      desc:'和牛肋条切小块，炭火快烤，只撒海盐和黑胡椒。趁热吃。',
      tags:['现烤','微辣可选'] },
    { id:'t_sushi', kind:'takeout', merchant:'mt_sushi', name:'主厨寿司拼盘', short:'18 贯 · 当日鲜鱼', cat:'日料', price:238, was:268,
      img:IMG.sushi, sold:'486', rating:'4.9', reviews:132,
      desc:'当日到店的蓝鳍赤身、三文鱼腩、甜虾与玉子，主厨现捏。附wasabi与姜片。',
      tags:['板前现做','4.9 分'] },
    { id:'t_sashimi', kind:'takeout', merchant:'mt_sushi', name:'三文鱼腩刺身', short:'8 片 · 厚切', cat:'日料', price:118, was:138,
      img:IMG.sushi2, sold:'352', rating:'4.9', reviews:96,
      desc:'挪威三文鱼腩厚切 8 片，配紫苏与现磨山葵。冷链箱配送。',
      tags:['冷链','厚切'] },
    { id:'t_cake', kind:'takeout', merchant:'mt_dessert', name:'树莓镜面慕斯', short:'单枚 · 冷链', cat:'甜点', price:58, was:68,
      img:IMG.cake, sold:'612', rating:'4.8', reviews:204,
      desc:'树莓果茸夹心，白巧镜面。冷链送到，冷藏半小时口感最好。',
      tags:['当日现做','冷链'] },
    { id:'t_cake2', kind:'takeout', merchant:'mt_dessert', name:'开心果慕斯', short:'单枚 · 低糖', cat:'甜点', price:62, was:72,
      img:IMG.cake2, sold:'388', rating:'4.8', reviews:118,
      desc:'西西里开心果酱，甜度压得低。底是榛子脆，配黑咖啡刚好。',
      tags:['低糖','冷链'] },
    { id:'t_latte', kind:'takeout', merchant:'mt_coffee', name:'燕麦拿铁', short:'中杯 · 热', cat:'饮品', price:32, was:36,
      img:IMG.latte, sold:'2300', rating:'4.8', reviews:642,
      desc:'双份浓缩配燕麦奶，拉花是叶形。可以选热 / 冰、少糖。',
      tags:['20 分钟','月售 2000+'] },
    { id:'t_pour', kind:'takeout', merchant:'mt_coffee', name:'单品手冲 · 耶加雪菲', short:'中杯 · 浅烘', cat:'饮品', price:45, was:52,
      img:IMG.pour, sold:'860', rating:'4.9', reviews:231,
      desc:'埃塞俄比亚耶加雪菲，浅烘，柑橘与白花的香。现冲，不加奶。',
      tags:['现冲','浅烘'] },
    { id:'t_flower', kind:'takeout', merchant:'mt_flower', name:'香槟玫瑰花盒', short:'11 枝 · 2 小时达', cat:'花礼', price:399, was:468,
      img:IMG.flowerB, sold:'512', rating:'4.9', reviews:186,
      desc:'11 枝香槟玫瑰，灰粉纸盒，附一张空白卡。骑手 2 小时内送到。',
      tags:['2 小时达','可代写'] },
    { id:'t_flower2', kind:'takeout', merchant:'mt_flower', name:'永生玫瑰礼盒', short:'暮色 · 三年不谢', cat:'花礼', price:520, was:588,
      img:IMG.flowerA, sold:'296', rating:'4.9', reviews:102,
      desc:'厄瓜多尔永生玫瑰，灰调礼盒。不会凋，适合当纪念日的小心思。',
      tags:['永生花','礼盒'] }
  ];

  /* 第二货架：把三个页面各自撑满，商城走日用与轻奢，礼物走珠宝/包袋/花礼，外卖补齐菜单 */
  CATALOG = CATALOG.concat([
    /* —— 商城新增 —— */
    { id:'m_cup', kind:'mall', name:'法式骨瓷杯碟 2 件套', short:'蓝花 · 金边 · 礼盒', cat:'居家', price:688, was:788,
      img:IMG.chinaCup, sold:'486', rating:'4.9', reviews:126, desc:'骨瓷薄胎，杯口描一圈金。蓝花是手工贴花，每一只都略有不同。两件套带礼盒。', tags:['新客补贴 ¥30','礼盒'] },
    { id:'m_plate', kind:'mall', name:'金边骨瓷平盘 8 寸', short:'两枚 · 可进洗碗机', cat:'居家', price:398, was:468,
      img:IMG.chinaPlate, sold:'720', rating:'4.8', reviews:204, desc:'白瓷底，盘沿一圈细金，中间压了很浅的 H 纹。8 寸，装牛排或点心都合适。', tags:['破损包赔','顺丰包邮'] },
    { id:'m_bowl', kind:'mall', name:'骨瓷对碗 · 白底绣球', short:'两只 · 家用', cat:'居家', price:298, was:358,
      img:IMG.chinaBowl2, sold:'638', rating:'4.8', reviews:172, desc:'两只面碗，碗身是浅粉绣球花。釉面很润，装热汤不烫手。', tags:['新客补贴 ¥15','次日达'] },
    { id:'m_tea', kind:'mall', name:'骨瓷下午茶 6 杯碟', short:'奶壶 + 糖罐 · 礼盒', cat:'居家', price:1288, was:1488,
      img:IMG.chinaTea, sold:'212', rating:'4.9', reviews:68, desc:'六杯六碟，配奶壶与糖罐。蓝花和金边都很克制，摆出来不显旧。', tags:['官方补贴 ¥80','乔迁首选'] },
    { id:'m_scent', kind:'mall', name:'乌木沉香淡香精', short:'50ml · 木质东方调', cat:'香氛', price:980, was:1180,
      img:IMG.perfumeByredo, sold:'318', rating:'4.8', reviews:96, desc:'沉香、乌木与一点皮革，尾调很暖。适合夜里或冬天，留香约 6 小时。', tags:['礼盒包装','专柜小样'] },
    { id:'m_iris', kind:'mall', name:'白鸢尾香薰烛 220g', short:'双烛芯 · 木质花香', cat:'香氛', price:268, was:308,
      img:IMG.flowerC, sold:'612', rating:'4.8', reviews:188, desc:'白鸢尾与雪松，点燃后是很干净的粉感。大豆蜡，烧完约 45 小时。', tags:['新客补贴 ¥8','礼盒'] },
    { id:'m_perfume', kind:'mall', name:'男士淡香精 · 黑瓶', short:'50ml · 雪松与香根草', cat:'香氛', price:1080, was:1280,
      img:IMG.perfumeMen, sold:'246', rating:'4.7', reviews:74, desc:'前调佛手柑，中段雪松，尾调香根草。不甜，穿衬衫时很稳。', tags:['专柜正品','礼盒包装'] },
    { id:'m_silk', kind:'mall', name:'桑蚕丝小方巾 · 白马', short:'53cm · 手工卷边', cat:'配饰', price:1180, was:1380,
      img:IMG.scarfWhite, sold:'188', rating:'4.8', reviews:52, desc:'白底黑线的小马图案，53×53cm。可以系颈、绑包，也可以当发带。', tags:['真丝','礼盒'] },
    { id:'m_silk2', kind:'mall', name:'黑白几何真丝方巾', short:'70cm · 斜纹绸', cat:'配饰', price:980, was:1180,
      img:IMG.scarfGeo, sold:'132', rating:'4.7', reviews:38, desc:'黑白方块纹，边缘是手卷的。斜纹绸有一点骨感，系起来不会软塌。', tags:['真丝','一件包邮'] },
    { id:'m_watch', kind:'mall', name:'简约银钢机械腕表', short:'40mm · 蓝针', cat:'配饰', price:1798, was:1998,
      img:IMG.watchSilver, sold:'96', rating:'4.8', reviews:42, desc:'白面银钢，蓝色秒针是唯一的重色。自动机械，日常防水 30 米。', tags:['两年联保','表盒'] },
    { id:'m_watch2', kind:'mall', name:'复古白面机械表', short:'38mm · 钢带', cat:'配饰', price:2280, was:2580,
      img:IMG.watchClassic, sold:'64', rating:'4.7', reviews:28, desc:'偏复古的白面与条钉刻度，钢带做了拉丝。配西装或针织都好看。', tags:['两年联保','表盒'] },
    { id:'m_bagw', kind:'mall', name:'奶油白结构手提包', short:'中号 · 可放 13 寸', cat:'配饰', price:1680, was:1980,
      img:IMG.bagWhite, sold:'78', rating:'4.8', reviews:24, desc:'硬挺的奶油白，单手柄，内里两层。通勤装电脑刚好，不显笨。', tags:['新客补贴 ¥40','防尘袋'] },
    { id:'m_coffeebean', kind:'mall', name:'精品咖啡豆礼盒 4 支', short:'4×125g · 单一产区', cat:'食品', price:268, was:318,
      img:IMG.coffeeBean, sold:'864', rating:'4.9', reviews:206, desc:'印度、安提瓜、西达摩、黄波旁四支各 125g。附冲煮建议卡。', tags:['新客补贴 ¥20','礼盒'] },
    { id:'m_coldbrew', kind:'mall', name:'冷萃咖啡液 10 条', short:'0 糖 · 冷热皆可', cat:'食品', price:118, was:138,
      img:IMG.coffeeCup, sold:'3021', rating:'4.7', reviews:712, desc:'十条装，兑水或牛奶都行。冷藏保存，开袋后当天喝完。', tags:['新客补贴 ¥8','次日达'] },
    { id:'m_rose', kind:'mall', name:'白玫瑰手捧 19 枝', short:'当日现扎 · 含贺卡', cat:'礼品', price:399, was:468,
      img:IMG.rosesWhite, sold:'526', rating:'4.9', reviews:188, desc:'19 枝白玫瑰，配尤加利，米白纸包。花店当日现扎，可代写卡片。', tags:['当日达','可代写贺卡'] },
    { id:'m_peony', kind:'mall', name:'芍药瓶花 · 粉白', short:'10 枝 · 含玻璃瓶', cat:'礼品', price:468, was:528,
      img:IMG.peony, sold:'318', rating:'4.8', reviews:96, desc:'粉白芍药十枝，配一个方形玻璃瓶。收到后剪根换水，能开三到五天。', tags:['同城 2 小时达','含花瓶'] },
    { id:'m_mix', kind:'mall', name:'混花手捧 · 暖色', short:'当季花材 · 纸包', cat:'礼品', price:328, was:388,
      img:IMG.flowersMix, sold:'642', rating:'4.8', reviews:214, desc:'玫瑰、非洲菊与洋桔梗混扎，暖色系。花材随季节微调，不下架。', tags:['当日达','可代写贺卡'] },
    { id:'m_candle', kind:'mall', name:'大马士革玫瑰香薰烛', short:'200g · 木质花香', cat:'香氛', price:228, was:268,
      img:IMG.flowerC, sold:'412', rating:'4.8', reviews:132, desc:'玫瑰与一点点胡椒，烧起来不甜腻。玻璃杯可以留着装化妆刷。', tags:['新客补贴 ¥8','礼盒'] },

    /* —— 第49轮（用户：商城品类也不够多，多一些生活用品、服饰、数码、鞋帽、包、美妆护肤） —— */
    /* 生活用品 */
    { id:'m_life1', kind:'mall', name:'埃及长绒棉浴巾 2 条', short:'600g · 强吸水', cat:'生活用品', price:198, was:238,
      img:IMG.scarfWhite, sold:'3260', rating:'4.8', reviews:642, desc:'长绒棉双股捻线，厚实吸水，洗过几次反而更软。两条装，白与驼各一。', tags:['官方补贴 ¥10','7 天无理由'] },
    { id:'m_life2', kind:'mall', name:'香樟木收纳箱 3 件', short:'实木 · 可叠放', cat:'生活用品', price:368, was:428,
      img:IMG.china2, sold:'1204', rating:'4.7', reviews:236, desc:'香樟木拼接，盖沿留了透气缝。三个尺寸可以叠起来放衣柜。', tags:['顺丰包邮'] },
    { id:'m_life3', kind:'mall', name:'亚麻四件套 · 燕麦色', short:'1.8m 床 · 水洗', cat:'生活用品', price:688, was:798,
      img:IMG.scarf, sold:'862', rating:'4.8', reviews:188, desc:'水洗亚麻，摸起来有一点粗，但越睡越服帖。夏天透气，冬天不冰。', tags:['顺丰包邮','7 天无理由'] },
    { id:'m_life4', kind:'mall', name:'浓缩洗衣凝珠 40 颗', short:'留香 · 除菌', cat:'生活用品', price:88, was:108,
      img:IMG.pour, sold:'5420', rating:'4.7', reviews:1204, desc:'一颗一次，遇水即溶。留香能撑到下次换洗。冷水也能化开。', tags:['满 99 减 10'] },
    /* 服饰 */
    { id:'m_cloth1', kind:'mall', name:'羊绒混纺针织开衫', short:'驼色 · 落肩', cat:'服饰', price:1280, was:1480,
      img:IMG.scarfBox, sold:'642', rating:'4.8', reviews:142, desc:'羊绒混纺，落肩版型，里面配衬衫或吊带都行。不扎，起球也很少。', tags:['官方补贴 ¥60','7 天无理由'] },
    { id:'m_cloth2', kind:'mall', name:'真丝质感衬衫 · 象牙白', short:'19 姆米 · 微垂', cat:'服饰', price:898, was:1080,
      img:IMG.scarfGeo, sold:'486', rating:'4.8', reviews:96, desc:'十九姆米真丝，光下有一层很淡的哑光。领口不硬，解开一颗扣最好看。', tags:['顺丰包邮'] },
    { id:'m_cloth3', kind:'mall', name:'羊毛阔腿西裤', short:'高腰 · 直筒', cat:'服饰', price:768, was:888,
      img:IMG.scarfDot, sold:'324', rating:'4.7', reviews:64, desc:'薄羊毛，垂感足，走路不会贴腿。高腰直筒，配短上衣比例很好。', tags:['7 天无理由'] },
    /* 数码 */
    { id:'m_digi1', kind:'mall', name:'主动降噪真无线耳机', short:'42dB · 双设备', cat:'数码', price:1299, was:1499,
      img:IMG.watchSilver, sold:'2860', rating:'4.8', reviews:642, desc:'42dB 主动降噪，两只耳朵可以分开连不同设备。开盖即连，续航 30 小时。', tags:['官方补贴 ¥120','一年保修'] },
    { id:'m_digi2', kind:'mall', name:'智能手表 · 银壳', short:'心率 / 血氧 · 7 天', cat:'数码', price:2499, was:2799,
      img:IMG.watchSquare, sold:'1264', rating:'4.8', reviews:286, desc:'银钢表壳配氟橡胶带。心率、血氧、睡眠都测，正常用一周充一次。', tags:['一年保修','支持 NFC'] },
    { id:'m_digi3', kind:'mall', name:'便携照片打印机', short:'手掌大小 · 免墨', cat:'数码', price:699, was:799,
      img:IMG.watchClassic, sold:'862', rating:'4.7', reviews:142, desc:'热升华免墨打印，一张出片约 50 秒。背面可以撕下来贴在本子上。', tags:['含 20 张相纸'] },
    { id:'m_digi4', kind:'mall', name:'桌面氛围灯 · 落日', short:'可调色温 · USB-C', cat:'数码', price:238, was:268,
      img:IMG.flowerC, sold:'3420', rating:'4.7', reviews:604, desc:'投在墙上是一整片橘色的黄昏。三档亮度，一档几乎只有轮廓。', tags:['满 199 减 20'] },
    /* 鞋帽 */
    { id:'m_shoe1', kind:'mall', name:'小牛皮乐福鞋', short:'方头 · 3cm 跟', cat:'鞋帽', price:2280, was:2580,
      img:IMG.bag2, sold:'426', rating:'4.8', reviews:92, desc:'意大利小牛皮，方头，三厘米粗跟。走一天不磨脚，磨砂款更耐看。', tags:['正品保障','顺丰包邮'] },
    { id:'m_shoe2', kind:'mall', name:'羊毛贝雷帽', short:'可调节内围', cat:'鞋帽', price:398, was:468,
      img:IMG.scarfDot, sold:'1620', rating:'4.7', reviews:286, desc:'纯羊毛毡，帽型挺，压下刘海也不塌。内围有抽绳可以收。', tags:['7 天无理由'] },
    { id:'m_shoe3', kind:'mall', name:'复古方跟短靴', short:'头层牛皮 · 5cm', cat:'鞋帽', price:1580, was:1780,
      img:IMG.bagCroc, sold:'312', rating:'4.7', reviews:68, desc:'头层牛皮，五厘米方跟，走起来稳。靴筒刚好到脚踝上面一点。', tags:['顺丰包邮'] },
    /* 包 */
    { id:'m_bag1', kind:'mall', name:'小牛皮通勤托特', short:'可放 13 寸 · 米白', cat:'包', price:3980, was:4480,
      img:IMG.bagCream, sold:'624', rating:'4.8', reviews:142, desc:'粒面小牛皮，能塞下 13 寸电脑和一本书。内袋两个，找钥匙不用翻。', tags:['正品保障','顺丰保价'] },
    { id:'m_bag2', kind:'mall', name:'鳄纹手提单肩两用', short:'中号 · 焦糖', cat:'包', price:5680, was:6280,
      img:IMG.bagCroc, sold:'182', rating:'4.9', reviews:36, desc:'鳄纹压花，焦糖色。手提与长肩带都配，通勤和晚饭都撑得住。', tags:['正品保障','可刻字'] },
    { id:'m_bag3', kind:'mall', name:'腋下包 · 奶油白', short:'小号 · 可拆链条', cat:'包', price:2680, was:2980,
      img:IMG.bagWhite, sold:'846', rating:'4.8', reviews:196, desc:'奶油白小号腋下包，链条可拆。装手机、口红、钥匙刚好。', tags:['官方补贴 ¥80'] },
    /* 美妆护肤 */
    { id:'m_skin1', kind:'mall', name:'神经酰胺修护面霜', short:'50ml · 无香', cat:'美妆护肤', price:428, was:498,
      img:IMG.perfume2, sold:'8620', rating:'4.8', reviews:1842, desc:'神经酰胺加角鲨烷，无香精。换季泛红时薄薄一层就够，不搓泥。', tags:['官方补贴 ¥40','敏感肌可用'] },
    { id:'m_skin2', kind:'mall', name:'氨基酸洁面泡沫', short:'150ml · 弱酸性', cat:'美妆护肤', price:158, was:188,
      img:IMG.perfume, sold:'6420', rating:'4.7', reviews:1204, desc:'弱酸性氨基酸表活，洗完不紧。泡沫细，一泵够全脸。', tags:['满 199 减 20'] },
    { id:'m_skin3', kind:'mall', name:'丝绒雾面唇膏 · 豆沙', short:'3.5g · 不拔干', cat:'美妆护肤', price:328, was:368,
      img:IMG.coco, sold:'4260', rating:'4.8', reviews:862, desc:'豆沙调，薄涂偏裸，厚涂偏玫瑰。雾面但不拔干，喝水不太掉。', tags:['专柜正品','可试色'] },
    { id:'m_skin4', kind:'mall', name:'香氛身体乳 · 白鸢尾', short:'250ml · 木质花香', cat:'美妆护肤', price:398, was:458,
      img:IMG.perfumeByredo, sold:'2860', rating:'4.8', reviews:604, desc:'白鸢尾配一点点麝香，涂完被子都会有味道。吸收快，不黏。', tags:['礼盒装','可刻字'] },

    /* —— 礼物新增 —— */
    { id:'g_diamond', kind:'gift', name:'钻石花丝项链', short:'18K 白金 · 群镶', cat:'珠宝', price:26800, was:29800,
      img:IMG.neckDiamond, sold:'18', rating:'5.0', reviews:12, desc:'花丝托着一颗主钻，周围碎钻铺成藤蔓。链长 45cm，附证书。', tags:['专柜正品','顺丰保价','可刻字'] },
    { id:'g_ruby', kind:'gift', name:'红宝石网球项链', short:'18K 金 · 渐变红宝', cat:'珠宝', price:19800, was:22800,
      img:IMG.neckRuby, sold:'24', rating:'4.9', reviews:16, desc:'一圈渐变红宝石，扣在锁骨上。光下会有一条很细的红线。', tags:['专柜验货','顺丰保价'] },
    { id:'g_pend', kind:'gift', name:'白金钻石吊坠', short:'祖母绿切割 · 40cm', cat:'珠宝', price:9800, was:11200,
      img:IMG.neckPend, sold:'36', rating:'4.9', reviews:21, desc:'两颗阶梯切钻石上下叠，链子很细。适合每天戴，不挑衣服。', tags:['专柜正品','蓝盒包装'] },
    { id:'g_gold', kind:'gift', name:'金钻四叶草项链', short:'18K 金 · 单钻', cat:'珠宝', price:6800, was:7600,
      img:IMG.neckGold, sold:'58', rating:'4.8', reviews:34, desc:'四叶草外圈碎钻，中间一颗主钻。链长可调，金面做了拉丝。', tags:['专柜正品','礼盒'] },
    { id:'g_bow', kind:'gift', name:'蝴蝶结钻石项链', short:'18K 白金 · 满钻', cat:'珠宝', price:8800, was:9800,
      img:IMG.neckBow, sold:'42', rating:'4.9', reviews:26, desc:'蝴蝶结造型满钻，链子从结心穿过。很小，但光很足。', tags:['专柜正品','可刻字'] },
    { id:'g_gem', kind:'gift', name:'香槟宝石项链', short:'复古垂坠 · 18K 金', cat:'珠宝', price:12800, was:14200,
      img:IMG.neckGem, sold:'16', rating:'4.8', reviews:9, desc:'香槟色宝石垂坠，配复古金链。适合晚宴或一件很素的裙子。', tags:['中古 95 新','附证书'] },
    { id:'g_silkwhite', kind:'gift', name:'白马真丝方巾', short:'53cm · 桑蚕丝', cat:'饰品', price:1980, was:2180,
      img:IMG.scarfWhite, sold:'96', rating:'4.9', reviews:48, desc:'白底黑线的小马，手工卷边。系在包柄上最好看。', tags:['真丝','礼盒包装'] },
    { id:'g_silkbox', kind:'gift', name:'黑白蝴蝶结长巾', short:'145cm · 礼盒', cat:'饰品', price:1680, was:1880,
      img:IMG.scarfBox, sold:'72', rating:'4.8', reviews:31, desc:'黑白蝴蝶结印花长巾，可以绕两圈。盒子是硬质的，送得出手。', tags:['真丝','礼盒'] },
    { id:'g_silkgeo', kind:'gift', name:'黑白几何真丝方巾', short:'70cm · 斜纹绸', cat:'饰品', price:1280, was:1480,
      img:IMG.scarfGeo, sold:'84', rating:'4.8', reviews:27, desc:'黑白方块纹，边缘手卷。搭白衬衫或黑裙都压得住。', tags:['真丝','一件包邮'] },
    { id:'g_silkdot', kind:'gift', name:'波点真丝小方巾', short:'100×75cm · 薄纱', cat:'饰品', price:980, was:1180,
      img:IMG.scarfDot, sold:'118', rating:'4.7', reviews:36, desc:'黑底白波点的薄纱真丝，轻，但不透。春秋当围巾刚好。', tags:['真丝','轻礼'] },
    { id:'g_watch_s', kind:'gift', name:'银钢机械腕表 · 蓝针', short:'40mm · 自动上链', cat:'饰品', price:5800, was:6480,
      img:IMG.watchSilver, sold:'32', rating:'4.8', reviews:18, desc:'白面银钢，蓝钢秒针。表壳很薄，袖口不会卡。附表盒与两年联保。', tags:['两年联保','表盒齐全'] },
    { id:'g_watch_c', kind:'gift', name:'复古白面机械表', short:'38mm · 拉丝钢带', cat:'饰品', price:4200, was:4800,
      img:IMG.watchClassic, sold:'41', rating:'4.8', reviews:22, desc:'条钉刻度，拉丝钢带，偏九十年代的味道。日常戴很稳。', tags:['两年联保','表盒'] },
    { id:'g_bag_ysl', kind:'gift', name:'YSL 白色链条托特包', short:'小号 · 银链', cat:'包袋', price:18800, was:20800,
      img:IMG.bagYsl, sold:'14', rating:'4.9', reviews:8, desc:'奶油白粒面皮，银链双股。能装手机、卡包和一支口红。', tags:['专柜正品','防尘袋'] },
    { id:'g_bag_hermes', kind:'gift', name:'HERMÈS BIRKIN 25', short:'冰川白 · Togo', cat:'包袋', price:68000, was:72800,
      img:IMG.bagHermes, sold:'6', rating:'5.0', reviews:5, desc:'25cm 冰川白 Togo 皮，金扣。附防尘袋、雨衣与购买凭证。', tags:['专柜验货','顺丰保价','可面交'] },
    { id:'g_bag_croc', kind:'gift', name:'BALENCIAGA Hourglass XS', short:'白色鳄鱼纹 · 银扣', cat:'包袋', price:16800, was:18800,
      img:IMG.bagCroc, sold:'11', rating:'4.8', reviews:7, desc:' Hourglass 的沙漏廓形，白色压鳄鱼纹。斜挎链可拆。', tags:['中古 95 新','防尘袋'] },
    { id:'g_bag_cream', kind:'gift', name:'奶油白手提包', short:'中号 · 金扣', cat:'包袋', price:9800, was:11200,
      img:IMG.bagCream, sold:'19', rating:'4.7', reviews:10, desc:'奶油白压花皮革，金色五金。手柄高度刚好能挽在臂弯。', tags:['防尘袋','可验货'] },
    { id:'g_perfume', kind:'gift', name:'透明瓶淡香精', short:'50ml · 白花与麝香', cat:'香氛', price:1280, was:1480,
      img:IMG.perfume, sold:'186', rating:'4.8', reviews:92, desc:'很干净的皂感白花，尾调是软麝香。像刚洗完澡的皮肤。', tags:['礼盒包装','专柜小样'] },
    { id:'g_perfume2', kind:'gift', name:'BYREDO 黑藏红花', short:'50ml · 东方木质', cat:'香氛', price:1680, was:1880,
      img:IMG.perfumeByredo, sold:'142', rating:'4.9', reviews:64, desc:'藏红花、黑葡萄与皮革，有一点药感。适合秋冬，留香很久。', tags:['专柜正品','礼盒'] },
    { id:'g_rosewhite', kind:'gift', name:'白玫瑰手捧 33 枝', short:'新娘级 · 当日现扎', cat:'花礼', price:680, was:788,
      img:IMG.rosesWhite, sold:'208', rating:'4.9', reviews:72, desc:'33 枝白玫瑰，配少量尤加利，米白缎带。花头很紧，抱在怀里是满的。', tags:['当日达','可代写贺卡'] },
    { id:'g_peony', kind:'gift', name:'芍药瓶花 · 粉白', short:'10 枝 · 含玻璃瓶', cat:'花礼', price:520, was:588,
      img:IMG.peony, sold:'164', rating:'4.8', reviews:41, desc:'粉白芍药十枝，配方形玻璃瓶。收到后剪根换水，能开三到五天。', tags:['同城 2 小时达','含花瓶'] },
    { id:'g_mix', kind:'gift', name:'混花手捧 · 暖色', short:'当季花材 · 纸包', cat:'花礼', price:480, was:540,
      img:IMG.flowersMix, sold:'232', rating:'4.8', reviews:58, desc:'玫瑰、非洲菊、洋桔梗混扎，暖色。花材随季节微调，但不会降级。', tags:['当日达','可代写贺卡'] },
    { id:'g_pink', kind:'gift', name:'粉白花束 · 芍药与郁金香', short:'粉白 · 缎带', cat:'花礼', price:620, was:698,
      img:IMG.flowersPink, sold:'142', rating:'4.9', reviews:36, desc:'粉芍药与白郁金香，很轻的一束。适合日常，不隆重。', tags:['同城 2 小时达','可代写'] },
    { id:'g_bowl', kind:'gift', name:'金边骨瓷碗 2 只', short:'手描金 · 礼盒', cat:'器物', price:680, was:788,
      img:IMG.chinaBowl, sold:'96', rating:'4.8', reviews:24, desc:'两只高脚碗，碗口一圈手描金。装汤、装甜品都好看，礼盒装。', tags:['礼盒','破损包赔'] },
    { id:'g_teaset', kind:'gift', name:'骨瓷下午茶 6 杯碟', short:'奶壶 + 糖罐 · 乔迁礼', cat:'器物', price:1280, was:1480,
      img:IMG.chinaTea, sold:'74', rating:'4.9', reviews:22, desc:'六杯六碟，配奶壶与糖罐。蓝花和金边，整套摆在桌上很完整。', tags:['顺丰包邮','乔迁首选'] },
    { id:'g_plate', kind:'gift', name:'金边骨瓷平盘 2 枚', short:'8 寸 · 礼盒', cat:'器物', price:580, was:668,
      img:IMG.chinaPlate, sold:'88', rating:'4.7', reviews:19, desc:'两枚 8 寸平盘，盘沿细金。装牛排或茶点都合适。', tags:['礼盒','破损包赔'] },
    { id:'g_teapot', kind:'gift', name:'欧式骨瓷茶具 15 件', short:'金纹 · 全套礼盒', cat:'器物', price:1980, was:2280,
      img:IMG.chinaTea, sold:'42', rating:'4.9', reviews:14, desc:'十五件套，茶壶、奶壶、糖罐与六杯六碟。金纹很密，适合正式一点的场合。', tags:['全套礼盒','顺丰保价'] },

    /* —— 第49轮（用户：礼物不能只有女性商品，增加男士高端品类）——
       男士珍珠白/黑卡/丝缎领带、袖扣、领带夹、胸针、男士腕表、男士包袋、
       男士皮鞋、黄金、男女礼服。价格按高端品牌区间设定。 */
    /* 男士 · 领带 / 领结 */
    { id:'g_tie1', kind:'gift', who:'man', name:'真丝提花领带 · 深藏青', short:'8cm · 手工缝边', cat:'领带', price:1880, was:2180,
      img:IMG.bag2, sold:'186', rating:'4.9', reviews:42, desc:'全真丝提花，八厘米标准宽度，手工卷边。深藏青配白衬衫最稳，正式场合也不会太张扬。', tags:['专柜正品','礼盒装','可刻字'] },
    { id:'g_tie2', kind:'gift', who:'man', name:'斜纹真丝领带 · 酒红', short:'7.5cm · 商务', cat:'领带', price:1680, was:1980,
      img:IMG.bagCroc, sold:'142', rating:'4.8', reviews:36, desc:'酒红斜纹，比纯色多一点层次。七点五厘米略窄，配窄驳领西装更好看。', tags:['专柜正品','礼盒装'] },
    { id:'g_tie3', kind:'gift', who:'man', name:'真丝领结 · 黑色缎面', short:'可调 · 婚礼', cat:'领带', price:980, was:1180,
      img:IMG.bagWhite, sold:'96', rating:'4.9', reviews:28, desc:'黑色缎面，手工打结款，后可调节。正式晚宴或婚礼都合适。', tags:['礼盒装','可刻字'] },
    /* 男士 · 袖扣 / 领带夹 */
    { id:'g_cuff1', kind:'gift', who:'man', name:'白金镶钻袖扣', short:'18K 白金 · 一对', cat:'袖扣', price:8600, was:9800,
      img:IMG.neckDiamond, sold:'48', rating:'5.0', reviews:16, desc:'十八K白金山形底座，正中一颗小钻。配法式衬衫，光下只有一点点亮。', tags:['专柜正品','顺丰保价','可刻字'] },
    { id:'g_cuff2', kind:'gift', who:'man', name:'黑玛瑙银质袖扣', short:'925 银 · 哑光', cat:'袖扣', price:3280, was:3680,
      img:IMG.watchSilver, sold:'86', rating:'4.8', reviews:24, desc:'黑玛瑙嵌在哑光银里，不反光。日常穿西装也能用，不会太正式。', tags:['专柜正品','礼盒装'] },
    { id:'g_clip1', kind:'gift', who:'man', name:'铂金领带夹', short:'极简一字 · 5cm', cat:'领带夹', price:4680, was:5280,
      img:IMG.watchClassic, sold:'62', rating:'4.9', reviews:18, desc:'铂金一字型，五厘米，只在中间留一条很细的亮线。夹在第三与第四颗扣之间最合适。', tags:['专柜正品','可刻字'] },
    { id:'g_clip2', kind:'gift', who:'man', name:'黄铜镀金领带夹', short:'麦穗纹 · 6cm', cat:'领带夹', price:1280, was:1480,
      img:IMG.china4, sold:'124', rating:'4.7', reviews:32, desc:'麦穗细纹压花，镀金。比一字款多一点细节，配深色领带最明显。', tags:['礼盒装'] },
    /* 男士 · 胸针 */
    { id:'g_pin1', kind:'gift', who:'man', name:'银质橄榄枝胸针', short:'925 银 · 手工錾刻', cat:'胸针', price:2680, was:2980,
      img:IMG.neckPend, sold:'74', rating:'4.9', reviews:22, desc:'橄榄枝造型，叶片一片片錾出来。别在西装领上很小，但近看有东西。', tags:['手工制作','礼盒装','可刻字'] },
    { id:'g_pin2', kind:'gift', who:'man', name:'黑曜石镶金胸针', short:'18K 金托 · 圆盘', cat:'胸针', price:5980, was:6680,
      img:IMG.neckRuby, sold:'36', rating:'4.9', reviews:12, desc:'黑曜石打磨成圆盘，边缘一圈十八K金。适合晚宴，白天太亮。', tags:['专柜正品','顺丰保价'] },
    /* 男士 · 腕表 */
    { id:'g_watch1', kind:'gift', who:'man', name:'机械腕表 · 银灰盘', short:'40mm · 自动上链', cat:'腕表', price:26800, was:29800,
      img:IMG.watchSilver, sold:'52', rating:'4.9', reviews:18, desc:'四十毫米银灰表盘，自动上链机芯，透底能看到摆轮。皮带与钢带各一。', tags:['专柜正品','全球联保','顺丰保价'] },
    { id:'g_watch2', kind:'gift', who:'man', name:'金壳日历腕表', short:'38mm · 鳄鱼皮', cat:'腕表', price:46800, was:52000,
      img:IMG.watchClassic, sold:'24', rating:'5.0', reviews:9, desc:'十八K金表壳，三十八毫米偏小一点，更斯文。深棕鳄鱼皮带，带日历窗。', tags:['专柜正品','全球联保','可刻字'] },
    { id:'g_watch3', kind:'gift', who:'man', name:'方形钢带腕表', short:'36×36mm · 蓝盘', cat:'腕表', price:12800, was:14800,
      img:IMG.watchSquare, sold:'86', rating:'4.8', reviews:26, desc:'方形表壳，蓝盘拉丝。一体式钢带，拆节很方便。', tags:['专柜正品','一年保修'] },
    /* 男士 · 包 / 鞋 */
    { id:'g_mbag1', kind:'gift', who:'man', name:'男士公文包 · 黑色牛皮', short:'可放 15 寸', cat:'包袋', price:9800, was:11200,
      img:IMG.bag, sold:'68', rating:'4.9', reviews:20, desc:'整张小牛皮，能放十五寸电脑与 A4 文件。有锁扣，肩带可拆。', tags:['正品保障','顺丰保价','可刻字'] },
    { id:'g_mbag2', kind:'gift', who:'man', name:'男士手拿包 · 深棕', short:'牛皮 · 拉链', cat:'包袋', price:3280, was:3680,
      img:IMG.bag2, sold:'142', rating:'4.8', reviews:38, desc:'深棕牛皮，拉链主袋，能放手机、卡包、车钥匙。握在手里不显笨。', tags:['正品保障','礼盒装'] },
    { id:'g_mshoe1', kind:'gift', who:'man', name:'男士牛津鞋 · 手工擦色', short:'头层牛皮 · 42 码起', cat:'鞋', price:6800, was:7680,
      img:IMG.bagCroc, sold:'56', rating:'4.9', reviews:16, desc:'固特异缝制，手工擦色，从鞋头往鞋跟渐深。穿久了会更贴脚。', tags:['手工制作','正品保障','顺丰包邮'] },
    { id:'g_mshoe2', kind:'gift', who:'man', name:'男士乐福鞋 · 绒面', short:'麂皮 · 轻便', cat:'鞋', price:4280, was:4880,
      img:IMG.bagWhite, sold:'96', rating:'4.8', reviews:24, desc:'麂皮绒面，无鞋带，套上就走。夏天配九分西裤很好看。', tags:['正品保障'] },
    /* 男士 · 珠宝 / 黄金 */
    { id:'g_mgold1', kind:'gift', who:'man', name:'足金男士素圈戒指', short:'5G 工艺 · 20g 起', cat:'黄金', price:16800, was:17800,
      img:IMG.bangle2, sold:'38', rating:'4.9', reviews:11, desc:'足金素圈，5G 工艺做得比传统足金硬，日常佩戴不易变形。按当日金价计价。', tags:['足金 999','可刻字','支持回购'] },
    { id:'g_mgold2', kind:'gift', who:'man', name:'足金貔貅手串', short:'3D 硬金 · 编绳', cat:'黄金', price:8800, was:9480,
      img:IMG.bangle, sold:'124', rating:'4.8', reviews:32, desc:'3D 硬金貔貅，中空但结实，编绳可调。戴在右手更常见。', tags:['足金 999','支持回购'] },
    { id:'g_mgold3', kind:'gift', who:'man', name:'足金古法吊牌', short:'无事牌 · 双面', cat:'黄金', price:12800, was:13800,
      img:IMG.neckGold, sold:'52', rating:'4.9', reviews:14, desc:'古法磨砂金面，双面留白，正面刻一枚很小的印。挂绳是深棕编绳。', tags:['足金 999','可刻字','支持回购'] },
    /* 男女 · 高端礼服 / 服装 */
    { id:'g_suit1', kind:'gift', who:'man', name:'男士真丝混纺礼服西装', short:'双排扣 · 塔士多', cat:'服装', price:36800, was:39800,
      img:IMG.bag, sold:'18', rating:'5.0', reviews:8, desc:'塔士多版型，双排扣，驳领包缎。真丝混纺，垂感和哑光刚好。含西裤。', tags:['高定量体','顺丰保价'] },
    { id:'g_suit2', kind:'gift', who:'man', name:'男士羊绒大衣 · 驼色', short:'双面呢 · 及膝', cat:'服装', price:19800, was:22800,
      img:IMG.scarfBox, sold:'36', rating:'4.9', reviews:12, desc:'双面羊绒，不用里子，边都是手工缝的。驼色及膝，里面穿西装也不显厚。', tags:['高定量体','顺丰保价'] },
    { id:'g_dress1', kind:'gift', name:'女士缎面长礼服', short:'一字肩 · 及地', cat:'服装', price:16800, was:18800,
      img:IMG.bagYsl, sold:'42', rating:'4.9', reviews:16, desc:'真丝缎面，一字肩，裙摆及地。腰线收得刚好，走动时有水一样的反光。', tags:['高定量体','可改尺码'] },
    { id:'g_dress2', kind:'gift', name:'女士丝绒晚礼裙', short:'深酒红 · 长袖', cat:'服装', price:12800, was:14800,
      img:IMG.bagHermes, sold:'28', rating:'4.9', reviews:11, desc:'深酒红丝绒，长袖，后背开一个很低的 V。丝绒会吸光，灯下最好看。', tags:['高定量体','可改尺码'] },

    /* —— 外卖新增菜单 —— */
    { id:'t_grill2', kind:'takeout', merchant:'mt_grill', name:'炭烤五花肉 8 串', short:'厚切 · 苏子叶', cat:'热食', price:58, was:68,
      img:IMG.steak2, sold:'1320', rating:'4.7', reviews:302, desc:'厚切五花，炭火逼出油，配苏子叶和蒜片。趁热吃。', tags:['现烤','招牌'] },
    { id:'t_grill3', kind:'takeout', merchant:'mt_grill', name:'烤时蔬拼盘', short:'西葫芦 / 香菇 / 彩椒', cat:'热食', price:38, was:45,
      img:IMG.steak, sold:'642', rating:'4.6', reviews:88, desc:'当日蔬菜，刷薄酱，烤到边角微焦。解腻。', tags:['素食友好'] },
    { id:'t_grill4', kind:'takeout', merchant:'mt_grill', name:'延吉冷面', short:'酸甜 · 冰碗', cat:'热食', price:32, was:38,
      img:IMG.steak2, sold:'486', rating:'4.7', reviews:102, desc:'荞麦冷面，牛肉汤底，配梨片与溏心蛋。冰碗发出。', tags:['冰碗','解腻'] },
    { id:'t_sushi2', kind:'takeout', merchant:'mt_sushi', name:'特上寿司 12 贯', short:'蓝鳍 / 海胆 / 甜虾', cat:'日料', price:328, was:368,
      img:IMG.sushi, sold:'208', rating:'4.9', reviews:48, desc:'当日特上拼盘，十二贯，主厨按到店鱼获搭配。附现磨山葵。', tags:['板前现做','限量'] },
    { id:'t_sushi3', kind:'takeout', merchant:'mt_sushi', name:'刺身拼盘 · 五种', short:'18 片 · 厚切', cat:'日料', price:198, was:228,
      img:IMG.sushi2, sold:'286', rating:'4.9', reviews:72, desc:'三文鱼、金枪鱼、鲷鱼、甜虾与北极贝，各三到四片。冷链箱。', tags:['冷链','厚切'] },
    { id:'t_sushi4', kind:'takeout', merchant:'mt_sushi', name:'茶碗蒸', short:'蟹肉 · 银杏', cat:'日料', price:38, was:42,
      img:IMG.sushi, sold:'412', rating:'4.8', reviews:86, desc:'蛋液过筛两次，蒸到没有气孔。上面放蟹肉、银杏和一点柚子皮。', tags:['现蒸','热食'] },
    { id:'t_dessert3', kind:'takeout', merchant:'mt_dessert', name:'巴斯克芝士蛋糕', short:'4 寸 · 焦香', cat:'甜点', price:48, was:56,
      img:IMG.cake2, sold:'728', rating:'4.8', reviews:212, desc:'高温烤到表面焦黑，里面还是半流心。冷藏后更浓。', tags:['当日现做','冷链'] },
    { id:'t_dessert4', kind:'takeout', merchant:'mt_dessert', name:'马卡龙 6 枚', short:'低糖 · 礼盒', cat:'甜点', price:88, was:98,
      img:IMG.cake, sold:'342', rating:'4.7', reviews:96, desc:'六种口味，壳脆、馅不甜。盒子是白的，可以直送。', tags:['礼盒','低糖'] },
    { id:'t_dessert5', kind:'takeout', merchant:'mt_dessert', name:'可露丽 4 枚', short:'外脆内软 · 当日烤', cat:'甜点', price:68, was:78,
      img:IMG.cake2, sold:'286', rating:'4.8', reviews:74, desc:'当天烤，外壳是深焦糖色，里面蜂窝很密。最好当天吃。', tags:['当日现烤','冷链'] },
    { id:'t_coffee2', kind:'takeout', merchant:'mt_coffee', name:'冰滴美式', short:'中杯 · 少冰', cat:'饮品', price:36, was:42,
      img:IMG.pour, sold:'1802', rating:'4.7', reviews:486, desc:'冰滴八小时，风味比普通美式更干净。默认少冰。', tags:['15分钟','冰饮'] },
    { id:'t_coffee3', kind:'takeout', merchant:'mt_coffee', name:'黄油可颂', short:'当日烤 · 18 层', cat:'饮品', price:28, was:32,
      img:IMG.cake, sold:'962', rating:'4.8', reviews:214, desc:'法国黄油，18 层折叠。早上十点前出炉，卖完就下架。', tags:['当日烤','早餐'] },
    { id:'t_coffee4', kind:'takeout', merchant:'mt_coffee', name:'冰博客拿铁', short:'中杯 · 厚乳', cat:'饮品', price:32, was:38,
      img:IMG.latte, sold:'2140', rating:'4.9', reviews:612, desc:'冰博客提纯乳，甜感很足。双份浓缩，不加糖也好喝。', tags:['神券','月售 2000+'] },
    { id:'t_flower3', kind:'takeout', merchant:'mt_flower', name:'白玫瑰花束 19 枝', short:'当日现扎 · 贺卡', cat:'花礼', price:680, was:788,
      img:IMG.rosesWhite, sold:'168', rating:'4.9', reviews:52, desc:'19 枝白玫瑰，米白纸包。可代写贺卡，两小时送到。', tags:['2 小时达','可代写'] },
    { id:'t_flower4', kind:'takeout', merchant:'mt_flower', name:'芍药花束 · 粉白', short:'10 枝 · 含瓶', cat:'花礼', price:520, was:588,
      img:IMG.peony, sold:'142', rating:'4.8', reviews:38, desc:'粉白芍药十枝，含方形玻璃瓶。收到后剪根换水。', tags:['2 小时达','含花瓶'] },
    { id:'t_flower5', kind:'takeout', merchant:'mt_flower', name:'混花手捧 · 暖色', short:'当季 · 纸包', cat:'花礼', price:480, was:540,
      img:IMG.flowersMix, sold:'196', rating:'4.8', reviews:46, desc:'玫瑰、非洲菊与洋桔梗，暖色系。花材随季节微调。', tags:['2 小时达','可代写'] },

    /* —— 第49轮新增：奶茶 / 蛋糕 / 炸鸡汉堡 / 咖啡 / 烘焙 / 火锅 / 轻食 / 面食 —— */
    { id:'t_tea1', kind:'takeout', merchant:'mt_tea', name:'黑糖珍珠鲜奶茶', short:'大杯 · 三分糖 · 温', cat:'奶茶', price:22, was:26,
      img:IMG.latte, sold:'8600', rating:'4.8', reviews:1204, desc:'现煮黑糖珍珠，鲜奶打底，茶底用锡兰。建议两小时内喝完。', tags:['招牌','神券可用'] },
    { id:'t_tea2', kind:'takeout', merchant:'mt_tea', name:'茉莉初雪 · 奶盖茶', short:'大杯 · 少冰 · 半糖', cat:'奶茶', price:24, was:28,
      img:IMG.coffeeCup, sold:'5640', rating:'4.8', reviews:762, desc:'茉莉绿茶打底，上面一层海盐奶盖，先喝一口再拌开。', tags:['当季限定'] },
    { id:'t_tea3', kind:'takeout', merchant:'mt_tea', name:'四季春 · 纯茶无糖', short:'大杯 · 去冰 · 无糖', cat:'奶茶', price:16, was:18,
      img:IMG.pour, sold:'3120', rating:'4.7', reviews:402, desc:'单一茶底，不加糖不加奶。适合配油腻的饭。', tags:['0 糖','低卡'] },
    { id:'t_cake1', kind:'takeout', merchant:'mt_cake', name:'草莓生乳蛋糕 6 寸', short:'当日现做 · 冷链', cat:'蛋糕', price:228, was:268,
      img:IMG.cake, sold:'820', rating:'4.9', reviews:186, desc:'海绵蛋糕夹生乳与当季草莓，奶油不甜腻。可写祝福语，随单附蜡烛。', tags:['当日现做','可写祝福'] },
    { id:'t_cake_lava', kind:'takeout', merchant:'mt_cake', name:'巧克力熔岩 4 寸', short:'微苦 · 双层夹心', cat:'蛋糕', price:168, was:198,
      img:IMG.cake2, sold:'546', rating:'4.8', reviews:112, desc:'70% 黑巧甘纳许，切开有流心。建议微波 10 秒再吃。', tags:['冷链配送','低糖'] },
    { id:'t_cake3', kind:'takeout', merchant:'mt_cake', name:'生日奶油蛋糕 8 寸', short:'可定制文字 · 附餐具', cat:'蛋糕', price:328, was:378,
      img:IMG.cake, sold:'412', rating:'4.9', reviews:98, desc:'八寸圆模，奶油裱花，可定制祝福文字。附蜡烛与餐具。', tags:['生日首选','可写祝福'] },
    { id:'t_fried1', kind:'takeout', merchant:'mt_fried', name:'脆皮炸鸡桶 8 块', short:'原味 + 辣味各半', cat:'炸鸡汉堡', price:88, was:108,
      img:IMG.steak, sold:'4200', rating:'4.7', reviews:684, desc:'八块带骨炸鸡，外皮脆，肉汁锁得住。原味与辣味各四块。', tags:['招牌','现炸'] },
    { id:'t_fried2', kind:'takeout', merchant:'mt_fried', name:'双层芝士牛肉堡', short:'单层牛肉 ×2 · 芝士', cat:'炸鸡汉堡', price:38, was:45,
      img:IMG.steak2, sold:'2860', rating:'4.7', reviews:512, desc:'两片手打牛肉饼，双层芝士，配酸黄瓜与洋葱。附薯条。', tags:['含薯条','招牌'] },
    { id:'t_fried3', kind:'takeout', merchant:'mt_fried', name:'香辣鸡腿堡 + 可乐', short:'中薯 + 中可', cat:'炸鸡汉堡', price:32, was:38,
      img:IMG.steak, sold:'3400', rating:'4.6', reviews:428, desc:'辣味鸡腿排，中薯一份，中杯可乐。一个人吃刚好。', tags:['套餐','超值'] },
    { id:'t_coffee5', kind:'takeout', merchant:'mt_coffee2', name:'深夜美式', short:'大杯 · 冰 · 双份浓缩', cat:'咖啡', price:26, was:30,
      img:IMG.latte, sold:'1840', rating:'4.8', reviews:286, desc:'双份浓缩加冰水，苦得干净。适合赶稿的夜里。', tags:['24 小时','双份浓缩'] },
    { id:'t_coffee6', kind:'takeout', merchant:'mt_coffee2', name:'海盐焦糖拿铁', short:'大杯 · 热 · 半糖', cat:'咖啡', price:32, was:38,
      img:IMG.coffeeCup, sold:'1260', rating:'4.8', reviews:198, desc:'焦糖酱挂在杯壁，海盐提味。甜但不腻。', tags:['人气'] },
    { id:'t_bake1', kind:'takeout', merchant:'mt_bake', name:'酸种欧包 1 只', short:'400g · 当日现烤', cat:'烘焙', price:42, was:48,
      img:IMG.cake2, sold:'960', rating:'4.8', reviews:142, desc:'天然酵母发酵 18 小时，壳脆内软。切片配黄油最好。', tags:['当日现烤','无添加'] },
    { id:'t_bake2', kind:'takeout', merchant:'mt_bake', name:'黄油可颂 2 只', short:'32 层 · 酥', cat:'烘焙', price:26, was:30,
      img:IMG.cake2, sold:'1420', rating:'4.8', reviews:236, desc:'三折三次，三十多层。烤箱回温 3 分钟更香。', tags:['当日现烤'] },
    { id:'t_hotpot1', kind:'takeout', merchant:'mt_hotpot', name:'冒菜小火锅 · 荤素双拼', short:'微辣 · 一人食', cat:'火锅', price:68, was:78,
      img:IMG.steak, sold:'2160', rating:'4.7', reviews:362, desc:'荤素双拼，汤底分装。收到后倒入锅中煮开即可。', tags:['汤底分装','一人食'] },
    { id:'t_hotpot2', kind:'takeout', merchant:'mt_hotpot', name:'番茄牛腩锅', short:'不辣 · 可加面', cat:'火锅', price:88, was:98,
      img:IMG.steak2, sold:'980', rating:'4.8', reviews:164, desc:'番茄熬到起沙，牛腩炖够两小时。可加一份手擀面。', tags:['不辣','可加面'] },
    { id:'t_salad1', kind:'takeout', merchant:'mt_salad', name:'油醋鸡胸沙拉', short:'低卡 · 酱汁分装', cat:'轻食', price:48, was:56,
      img:IMG.sushi2, sold:'640', rating:'4.9', reviews:98, desc:'低温慢煮鸡胸，配混合生菜与小番茄。油醋汁单独包装。', tags:['低卡','冷链'] },
    { id:'t_salad2', kind:'takeout', merchant:'mt_salad', name:'牛油果藜麦碗', short:'全素 · 高纤', cat:'轻食', price:56, was:64,
      img:IMG.sushi2, sold:'420', rating:'4.8', reviews:76, desc:'藜麦打底，半颗牛油果，配鹰嘴豆与烤南瓜。', tags:['素食友好','高纤'] },
    { id:'t_noodle1', kind:'takeout', merchant:'mt_noodle', name:'红烧牛肉面', short:'手擀 · 面汤分装', cat:'面食', price:38, was:44,
      img:IMG.pour, sold:'1880', rating:'4.8', reviews:324, desc:'牛骨汤炖六小时，牛肉块厚实。面与汤分装，收到后倒入。', tags:['面汤分装','招牌'] },
    { id:'t_noodle2', kind:'takeout', merchant:'mt_noodle', name:'葱油拌面', short:'手擀 · 现熬葱油', cat:'面食', price:26, was:30,
      img:IMG.pour, sold:'1240', rating:'4.7', reviews:186, desc:'小葱慢熬到焦香，拌开就吃。可加一份溏心蛋。', tags:['现熬葱油'] }
  ]);

  var MERCHANTS = [
    { id:'mt_grill', name:'炭火匠人 · 烧烤 · 江湖', cat:'烧烤', cover:IMG.steak,
      monthly:'月售 900+', rating:'4.7', per:'¥25 起送', deliver:'免配送费', dist:'3.0km', eta:'30 分钟',
      tags:['堂食店','明厨亮灶','口碑推荐'], coupon:'收藏领 5 元券', notice:'炭火现烤，出餐约 18 分钟。' },
    { id:'mt_sushi', name:'鮨青木 · 板前料理', cat:'日料', cover:IMG.sushi,
      monthly:'月售 480+', rating:'4.9', per:'¥40 起送', deliver:'配送约 ¥2', dist:'2.6km', eta:'35 分钟',
      tags:['堂食店','板前现做','冷链'], coupon:'新客立减 12 元', notice:'生食请尽快食用，不建议隔夜。' },
    { id:'mt_dessert', name:'白日梦甜 · 法式甜品', cat:'甜品', cover:IMG.cake,
      monthly:'月售 600+', rating:'4.8', per:'¥20 起送', deliver:'配送约 ¥1', dist:'1.8km', eta:'25 分钟',
      tags:['无明厨亮灶','冷链配送','当日现做'], coupon:'满 88 减 10', notice:'冷链配送，收到后冷藏 30 分钟再吃。' },
    { id:'mt_coffee', name:'拾光咖啡 · 手冲专门', cat:'咖啡', cover:IMG.latte,
      monthly:'月售 2300+', rating:'4.8', per:'¥15 起送', deliver:'配送约 ¥0.5', dist:'1.2km', eta:'20 分钟',
      tags:['15分钟','堂食店','神券商家'], coupon:'神券满 30 减 6', notice:'现磨现冲，冰饮默认少冰。' },
    { id:'mt_flower', name:'花与月 · 花礼速递', cat:'花礼', cover:IMG.flowerB,
      monthly:'月售 300+', rating:'4.9', per:'¥60 起送', deliver:'专人直送', dist:'4.1km', eta:'2 小时',
      tags:['专人直送','可代写贺卡'], coupon:'新客立减 20 元', notice:'花材当日现扎，可备注贺卡内容。' },
    /* 第49轮（用户：外卖再多增加一些品类和商家，例如奶茶、蛋糕、咖啡、炸鸡汉堡） */
    { id:'mt_tea', name:'茶山令 · 手作鲜奶茶', cat:'奶茶', cover:IMG.latte,
      monthly:'月售 5400+', rating:'4.8', per:'¥12 起送', deliver:'配送约 ¥0.5', dist:'0.9km', eta:'18 分钟',
      tags:['15分钟','神券商家','新客立减'], coupon:'神券满 25 减 5', notice:'现煮茶底，建议 2 小时内饮用。' },
    { id:'mt_cake', name:'拾贰月 · 手作蛋糕工坊', cat:'蛋糕', cover:IMG.cake,
      monthly:'月售 820+', rating:'4.9', per:'¥50 起送', deliver:'冷链配送', dist:'2.2km', eta:'40 分钟',
      tags:['冷链配送','当日现做','可写祝福语'], coupon:'新客立减 15 元', notice:'奶油蛋糕需冷藏，建议 4 小时内食用。' },
    { id:'mt_fried', name:'脆皮研究所 · 炸鸡汉堡', cat:'炸鸡汉堡', cover:IMG.steak2,
      monthly:'月售 3100+', rating:'4.7', per:'¥20 起送', deliver:'免配送费', dist:'1.6km', eta:'25 分钟',
      tags:['15分钟','明厨亮灶','口碑推荐'], coupon:'满 45 减 8', notice:'现炸出餐，建议趁热吃。' },
    { id:'mt_coffee2', name:'夜航 · 深夜咖啡站', cat:'咖啡', cover:IMG.coffeeCup,
      monthly:'月售 1200+', rating:'4.8', per:'¥18 起送', deliver:'配送约 ¥1', dist:'2.0km', eta:'22 分钟',
      tags:['24小时','神券商家'], coupon:'满 35 减 7', notice:'深夜现磨，冰饮默认少冰。' },
    { id:'mt_bake', name:'麦田 · 欧包烘焙所', cat:'烘焙', cover:IMG.cake2,
      monthly:'月售 960+', rating:'4.8', per:'¥25 起送', deliver:'配送约 ¥1', dist:'2.4km', eta:'28 分钟',
      tags:['当日现烤','无添加'], coupon:'新客立减 10 元', notice:'每日 7 点出炉，售完即止。' },
    { id:'mt_hotpot', name:'一锅山海 · 冒菜小火锅', cat:'火锅', cover:IMG.steak,
      monthly:'月售 2100+', rating:'4.7', per:'¥30 起送', deliver:'配送约 ¥2', dist:'2.8km', eta:'32 分钟',
      tags:['堂食店','明厨亮灶'], coupon:'满 60 减 12', notice:'汤底分装，收到后请二次加热。' },
    { id:'mt_salad', name:'青屿 · 轻食沙拉', cat:'轻食', cover:IMG.sushi2,
      monthly:'月售 640+', rating:'4.9', per:'¥28 起送', deliver:'配送约 ¥1.5', dist:'1.9km', eta:'24 分钟',
      tags:['冷链','低卡'], coupon:'新客立减 8 元', notice:'酱汁单独包装，食用前再淋。' },
    { id:'mt_noodle', name:'老巷 · 手擀面馆', cat:'面食', cover:IMG.pour,
      monthly:'月售 1800+', rating:'4.8', per:'¥18 起送', deliver:'免配送费', dist:'1.4km', eta:'22 分钟',
      tags:['堂食店','15分钟'], coupon:'满 30 减 5', notice:'面与汤分装，收到后请倒入汤中。' }
  ];

/* ================================================================
   第82轮：商城 / 礼物 品类补货
   ----------------------------------------------------------------
   用户反馈「商城的品类也不够多，多一些生活用品，服饰，数码，鞋帽，
   包，美妆护肤等等」「礼物怎么只有女性商品，男士的高端产品类也要，
   包包、饰品、帽子、鞋子、领带、胸针、袖扣、领带夹、珠宝类、黄金类、
   男女服装都要，以高端礼服、高端品牌为主」。
   本段只做「往目录里追加商品」，不改任何既有商品、价格、分类名，
   也不动页面 UI 结构；分类 chip 早已存在于 shop-page.js。
   ================================================================ */
  CATALOG = CATALOG.concat([
    /* ---------- 生活用品 ---------- */
    { id:'m_towel', kind:'mall', name:'长绒棉浴巾两件套', short:'600g 加厚 · 白灰', cat:'生活用品', price:169, was:219,
      img:IMG.chinaBowl, sold:'3280', rating:'4.8', reviews:940,
      desc:'新疆长绒棉，600g 克重，吸水快也不掉毛。两条装，白与浅灰各一。',
      tags:['新客补贴 ¥10','次日达'] },
    { id:'m_pillow', kind:'mall', name:'乳胶护颈枕 · 中高', short:'93% 乳胶 · 附内胆', cat:'生活用品', price:398, was:498,
      img:IMG.chinaBowl2, sold:'1520', rating:'4.9', reviews:416,
      desc:'泰国乳胶含量 93%，中高型适合侧睡。附可拆洗针织内胆，透气不闷。',
      tags:['官方补贴 ¥30','7 天无理由'] },
    { id:'m_aroma', kind:'mall', name:'超声波香薰加湿器', short:'300ml · 静音 · 暖光', cat:'生活用品', price:228, was:298,
      img:IMG.chinaCup, sold:'2160', rating:'4.7', reviews:588,
      desc:'雾化细腻，夜里开几乎听不见声音。底部一圈暖光，可单独当小夜灯用。',
      tags:['新客补贴 ¥15','一年换新'] },
    { id:'m_diffuser', kind:'mall', name:'无火藤条香薰 200ml', short:'雪松与鼠尾草', cat:'生活用品', price:198, was:248,
      img:IMG.chinaTea, sold:'1840', rating:'4.8', reviews:462,
      desc:'木质感很干净的雪松与鼠尾草，藤条八支，一瓶可用三个月左右。',
      tags:['礼盒','一件包邮'] },
    { id:'m_organizer', kind:'mall', name:'胡桃木桌面收纳盒', short:'三格 · 实木', cat:'生活用品', price:268, was:328,
      img:IMG.chinaPlate, sold:'920', rating:'4.8', reviews:236,
      desc:'胡桃木实木，三格分层，放笔、眼镜、手表刚好。内衬是浅灰绒面。',
      tags:['实木','破损包赔'] },
    { id:'m_bedding', kind:'mall', name:'天丝四件套 · 雾蓝', short:'1.8m 床 · 60 支', cat:'生活用品', price:688, was:828,
      img:IMG.china, sold:'1180', rating:'4.9', reviews:328,
      desc:'莱赛尔天丝，60 支，夏天贴身是凉的。雾蓝色不发灰，配白墙很好看。',
      tags:['官方补贴 ¥60','顺丰包邮'] },

    /* ---------- 服饰 ---------- */
    { id:'m_shirt', kind:'mall', name:'埃及棉白衬衫', short:'120 支 · 免烫', cat:'服饰', price:598, was:698,
      img:IMG.scarfWhite, sold:'860', rating:'4.8', reviews:224,
      desc:'埃及长绒棉 120 支，织得很密，光下有一点点缎感。免烫，出差塞箱子也不皱。',
      tags:['免烫','新客补贴 ¥30'] },
    { id:'m_knit', kind:'mall', name:'山羊绒圆领毛衣', short:'100% 羊绒 · 燕麦色', cat:'服饰', price:1280, was:1480,
      img:IMG.scarfBox, sold:'420', rating:'4.9', reviews:118,
      desc:'内蒙古山羊绒，细度 15.5 微米，很轻但暖。燕麦色比纯白好搭。',
      tags:['100% 羊绒','顺丰包邮'] },
    { id:'m_dress', kind:'mall', name:'缎面吊带长裙', short:'真丝混纺 · 墨绿', cat:'服饰', price:1580, was:1880,
      img:IMG.scarfDot, sold:'268', rating:'4.8', reviews:76,
      desc:'真丝混纺缎面，垂感很好，走动时有一层柔光。可调肩带，配外搭也成立。',
      tags:['真丝混纺','礼盒'] },
    { id:'m_coat', kind:'mall', name:'双面呢大衣 · 驼色', short:'羊毛双面 · 中长', cat:'服饰', price:2380, was:2780,
      img:IMG.scarfGeo, sold:'186', rating:'4.9', reviews:58,
      desc:'双面呢工艺，没有里衬也不塌。驼色偏冷，不显老气。中长款过膝。',
      tags:['羊毛','免费改衣'] },

    /* ---------- 数码 ---------- */
    { id:'m_earbuds', kind:'mall', name:'主动降噪真无线耳机', short:'-42dB · 30 小时', cat:'数码', price:1288, was:1488,
      img:IMG.watchSquare, sold:'2460', rating:'4.8', reviews:684,
      desc:'混合主动降噪最深 -42dB，通勤地铁里通话也清楚。单次 8 小时，带盒 30 小时。',
      tags:['官方补贴 ¥80','一年保修'] },
    { id:'m_speaker', kind:'mall', name:'便携蓝牙音箱 · 胡桃木', short:'360° 出声 · 20h', cat:'数码', price:898, was:1080,
      img:IMG.coffeeCup, sold:'1120', rating:'4.8', reviews:318,
      desc:'胡桃木面板配织物网罩，360° 出声。续航 20 小时，能两台组立体声。',
      tags:['新客补贴 ¥40','一年保修'] },
    { id:'m_reader', kind:'mall', name:'电子墨水阅读器 7 寸', short:'300ppi · 暖光', cat:'数码', price:1580, was:1780,
      img:IMG.watch, sold:'640', rating:'4.9', reviews:196,
      desc:'300ppi 墨水屏，冷暖双色温可调。7 寸单手握得住，一次充电用三周。',
      tags:['官方补贴 ¥100','两年保修'] },
    { id:'m_watchband', kind:'mall', name:'智能手表 · 钛金属', short:'46mm · 血氧心率', cat:'数码', price:2680, was:2980,
      img:IMG.watchSilver, sold:'520', rating:'4.8', reviews:142,
      desc:'钛金属表壳，蓝宝石镜面。心率、血氧、睡眠都有，续航 14 天。',
      tags:['官方补贴 ¥150','两年保修'] },
    { id:'m_charger', kind:'mall', name:'三合一无线充电座', short:'手机 / 表 / 耳机', cat:'数码', price:398, was:468,
      img:IMG.watchClassic, sold:'1860', rating:'4.7', reviews:492,
      desc:'一个底座同时充手机、手表和耳机，桌面能少三根线。金属底座，不打滑。',
      tags:['新客补贴 ¥20','一年换新'] },

    /* ---------- 鞋帽 ---------- */
    { id:'m_sneaker', kind:'mall', name:'小白鞋 · 头层牛皮', short:'低帮 · 橡胶底', cat:'鞋帽', price:698, was:828,
      img:IMG.scarfBox, sold:'2240', rating:'4.8', reviews:610,
      desc:'头层牛皮，鞋型偏瘦不显脚大。橡胶大底做了防滑纹，走一天脚不累。',
      tags:['新客补贴 ¥30','7 天无理由'] },
    { id:'m_loafer', kind:'mall', name:'乐福鞋 · 软牛皮', short:'马衔扣 · 深棕', cat:'鞋帽', price:1180, was:1380,
      img:IMG.scarfWhite, sold:'680', rating:'4.8', reviews:186,
      desc:'软牛皮一脚蹬，马衔扣是磨砂金。鞋头偏方，比圆头更利落。',
      tags:['真皮','顺丰包邮'] },
    { id:'m_hat', kind:'mall', name:'羊毛宽檐礼帽', short:'100% 羊毛 · 可调', cat:'鞋帽', price:498, was:598,
      img:IMG.scarfGeo, sold:'420', rating:'4.7', reviews:112,
      desc:'100% 羊毛毡，帽檐 7cm。内侧有可调汗带，风大也戴得住。',
      tags:['羊毛','礼盒'] },
    { id:'m_cap', kind:'mall', name:'纯棉棒球帽 · 洗水', short:'可调 · 藏青', cat:'鞋帽', price:168, was:198,
      img:IMG.scarfDot, sold:'3160', rating:'4.7', reviews:848,
      desc:'洗水纯棉，帽型不塌。后扣可调，头围 54–60 都能戴。',
      tags:['新客补贴 ¥10','一件包邮'] },

    /* ---------- 包 ---------- */
    { id:'m_tote', kind:'mall', name:'植鞣革托特包 · 棕', short:'大容量 · 可放 A4', cat:'包', price:2280, was:2580,
      img:IMG.bagCream, sold:'320', rating:'4.8', reviews:94,
      desc:'意大利植鞣革，用久了会有一层自己的油光。能放 A4 与 14 寸笔电。',
      tags:['真皮','防尘袋'] },
    { id:'m_crossbody', kind:'mall', name:'小牛皮斜挎包', short:'黑金 · 可拆肩带', cat:'包', price:3680, was:3980,
      img:IMG.bagYsl, sold:'186', rating:'4.9', reviews:52,
      desc:'小牛皮压细纹，五金是哑光金。肩带可拆，能当手拿包用。',
      tags:['专柜验货','防尘袋'] },
    { id:'m_backpack', kind:'mall', name:'通勤双肩包 · 防泼水', short:'15.6 寸 · 藏青', cat:'包', price:898, was:1080,
      img:IMG.bagWhite, sold:'1420', rating:'4.8', reviews:398,
      desc:'防泼水尼龙，独立笔电仓能放 15.6 寸。背板有透气槽，夏天不闷。',
      tags:['新客补贴 ¥40','一年保修'] },
    { id:'m_clutch', kind:'mall', name:'缎面晚宴手拿包', short:'真丝缎 · 金扣', cat:'包', price:1580, was:1780,
      img:IMG.bagCroc, sold:'96', rating:'4.8', reviews:28,
      desc:'真丝缎面，光下有水波一样的暗纹。附细链条，可斜挎。',
      tags:['礼盒','限量'] },

    /* ---------- 美妆护肤 ---------- */
    { id:'m_serum', kind:'mall', name:'烟酰胺精华 30ml', short:'10% · 提亮', cat:'美妆护肤', price:428, was:498,
      img:IMG.perfume2, sold:'4260', rating:'4.8', reviews:1120,
      desc:'10% 烟酰胺配泛醇，质地很薄，上脸不搓泥。早晚各一次，一个月见变化。',
      tags:['官方补贴 ¥30','正品保障'] },
    { id:'m_cream', kind:'mall', name:'神经酰胺面霜 50g', short:'屏障修护 · 无香', cat:'美妆护肤', price:368, was:428,
      img:IMG.coco, sold:'3180', rating:'4.9', reviews:862,
      desc:'神经酰胺加角鲨烷，无香精无酒精。换季泛红时厚涂一层，第二天就稳。',
      tags:['新客补贴 ¥20','无香精'] },
    { id:'m_lipstick', kind:'mall', name:'丝绒唇膏 · 豆沙棕', short:'3.5g · 雾面', cat:'美妆护肤', price:328, was:368,
      img:IMG.chance, sold:'2860', rating:'4.8', reviews:724,
      desc:'雾面但不拔干，豆沙棕很日常。薄涂是伪素颜，厚涂显气色。',
      tags:['专柜正品','礼盒'] },
    { id:'m_mask', kind:'mall', name:'玻尿酸补水面膜 10 片', short:'医用级 · 无香', cat:'美妆护肤', price:198, was:238,
      img:IMG.no5, sold:'5640', rating:'4.8', reviews:1420,
      desc:'医用级玻尿酸原液，膜布很薄贴得住。无香精，敏感期也能用。',
      tags:['新客补贴 ¥15','正品保障'] },
    { id:'m_sunscreen', kind:'mall', name:'轻透防晒乳 SPF50+', short:'50ml · 不假白', cat:'美妆护肤', price:268, was:318,
      img:IMG.perfume, sold:'3920', rating:'4.7', reviews:986,
      desc:'化学防晒，成膜快，不假白也不搓泥。可以直接上妆，不用等太久。',
      tags:['新客补贴 ¥20','一件包邮'] },

    /* ---------- 礼物：男士高端（梦角基本只买女士款送用户，这批供她自己用/自选） ---------- */
    { id:'g_tie_hermes', kind:'gift', name:'HERMÈS 真丝领带 · 斜纹', short:'8cm · 手工卷边', cat:'领带', price:2280, was:2580,
      img:IMG.scarfGeo, sold:'86', rating:'4.9', reviews:24,
      desc:'真丝斜纹，8cm 标准宽。手工卷边，打完结不塌。深蓝配银灰细条。',
      tags:['专柜验货','礼盒'] },
    { id:'g_tie_bow', kind:'gift', name:'真丝领结 · 黑色', short:'可调 · 礼服款', cat:'领带', price:1280, was:1480,
      img:IMG.scarfDot, sold:'42', rating:'4.8', reviews:12,
      desc:'黑色真丝领结，可调扣。配燕尾服或黑西装，正式场合很稳。',
      tags:['真丝','礼盒'] },
    { id:'g_tie_lv', kind:'gift', name:'LV 老花真丝领带', short:'7cm · 棕金', cat:'领带', price:2680, was:2980,
      img:IMG.scarfBox, sold:'38', rating:'4.9', reviews:9,
      desc:'经典老花配棕金底，7cm 略窄，年轻一点。真丝提花，手感很实。',
      tags:['专柜验货','礼盒'] },
    { id:'g_cuff_gold', kind:'gift', name:'18K 金袖扣 · 圆面', short:'一对 · 刻字', cat:'袖扣', price:4680, was:5200,
      img:IMG.neckGold, sold:'26', rating:'4.9', reviews:7,
      desc:'18K 黄金圆面，可免费激光刻字。法式衬衫的袖口才用得上。',
      tags:['18K 金','免费刻字'] },
    { id:'g_cuff_onyx', kind:'gift', name:'黑玛瑙银袖扣', short:'一对 · 925 银', cat:'袖扣', price:1680, was:1880,
      img:IMG.neckGem, sold:'64', rating:'4.8', reviews:18,
      desc:'925 银托镶黑玛瑙，哑光处理。比亮面低调，配深色西装刚好。',
      tags:['925 银','礼盒'] },
    { id:'g_cuff_tie', kind:'gift', name:'领带夹 · 白金镶钻', short:'5.5cm · 极简', cat:'领带夹', price:2880, was:3200,
      img:IMG.neckDiamond, sold:'32', rating:'4.9', reviews:11,
      desc:'白金细条，中间嵌三颗小钻。5.5cm 长度，夹在第三四颗扣之间。',
      tags:['白金镶钻','礼盒'] },
    { id:'g_cuff_tie2', kind:'gift', name:'黄铜镀金领带夹', short:'6cm · 拉丝', cat:'领带夹', price:880, was:1080,
      img:IMG.bangle2, sold:'96', rating:'4.7', reviews:28,
      desc:'黄铜基材镀 18K 金，表面拉丝。日常用不挑衣服，也不显张扬。',
      tags:['镀 18K 金','礼盒'] },
    { id:'g_brooch_pearl', kind:'gift', name:'南洋珍珠胸针', short:'11mm · 18K 金托', cat:'胸针', price:6800, was:7800,
      img:IMG.peony, sold:'18', rating:'4.9', reviews:6,
      desc:'11mm 南洋白珠，18K 金竹节托。配西装翻领或大衣都压得住。',
      tags:['南洋珠','18K 金'] },
    { id:'g_brooch_jade', kind:'gift', name:'和田玉平安扣胸针', short:'羊脂白 · 银镀金', cat:'胸针', price:3280, was:3680,
      img:IMG.flowersMix, sold:'34', rating:'4.8', reviews:10,
      desc:'和田羊脂白玉平安扣，银镀金包边。玉质细，光下有一层脂感。',
      tags:['和田玉','附鉴定书'] },
    { id:'g_hat_felt', kind:'gift', name:'兔毛毡礼帽 · 烟灰', short:'100% 兔毛 · 手工', cat:'饰品', price:1680, was:1880,
      img:IMG.scarfGeo, sold:'52', rating:'4.8', reviews:16,
      desc:'100% 兔毛毡，手工定型。烟灰色带一点蓝调，配大衣很出挑。',
      tags:['手工定型','礼盒'] },
    { id:'g_shoe_oxford', kind:'gift', name:'手工牛津鞋 · 深棕', short:'固特异 · 牛皮', cat:'鞋', price:4280, was:4680,
      img:IMG.bagCream, sold:'44', rating:'4.9', reviews:13,
      desc:'固特异工艺，可换底。深棕小牛皮，越穿越贴脚。附木鞋撑。',
      tags:['固特异','附鞋撑'] },
    { id:'g_shoe_loafer', kind:'gift', name:'漆皮乐福鞋 · 黑', short:'马衔扣 · 便士款', cat:'鞋', price:5280, was:5680,
      img:IMG.bagYsl, sold:'28', rating:'4.9', reviews:8,
      desc:'黑色漆皮，马衔扣是亮金。正式场合能穿，配牛仔也不违和。',
      tags:['专柜验货','附鞋撑'] },
    { id:'g_suit_tux', kind:'gift', name:'羊毛塔士多礼服', short:'戗驳领 · 一扣', cat:'服装', price:12800, was:14800,
      img:IMG.bagHermes, sold:'12', rating:'5.0', reviews:5,
      desc:'Super 130s 羊毛，戗驳领包缎。一扣合身剪裁，配领结就是标准晚宴装。',
      tags:['定制剪裁','免费改衣'] },
    { id:'g_suit_velvet', kind:'gift', name:'丝绒晚宴西装 · 墨绿', short:'青果领 · 天鹅绒', cat:'服装', price:9800, was:11200,
      img:IMG.bagCroc, sold:'16', rating:'4.9', reviews:6,
      desc:'意大利天鹅绒，墨绿在灯下会泛金。青果领，配黑西裤很稳。',
      tags:['天鹅绒','免费改衣'] },
    { id:'g_dress_gown', kind:'gift', name:'真丝缎面晚礼服 · 香槟', short:'一字肩 · 拖尾', cat:'服装', price:15800, was:17800,
      img:IMG.flowerA, sold:'20', rating:'5.0', reviews:9,
      desc:'重磅真丝缎，香槟色偏暖。一字肩配小拖尾，走动时有流水一样的光。',
      tags:['重磅真丝','定制剪裁'] },
    { id:'g_jewel_emerald', kind:'gift', name:'祖母绿镶钻戒指', short:'1.2ct · 18K 白金', cat:'珠宝', price:36800, was:39800,
      img:IMG.neckRuby, sold:'9', rating:'5.0', reviews:4,
      desc:'1.2ct 哥伦比亚祖母绿，四周群镶碎钻。附国际证书，可复检。',
      tags:['附国际证书','专柜验货'] },
    { id:'g_jewel_sapphire', kind:'gift', name:'蓝宝石吊坠项链', short:'2.1ct · 18K 白金', cat:'珠宝', price:26800, was:29800,
      img:IMG.neckPend, sold:'14', rating:'4.9', reviews:6,
      desc:'2.1ct 皇家蓝，四周一圈小钻做光环。链长可调 40/45cm。',
      tags:['附国际证书','顺丰保价'] },
    { id:'g_gold_bar', kind:'gift', name:'投资金条 50g', short:'Au9999 · 附证书', cat:'黄金', price:39800, was:41200,
      img:IMG.bangle, sold:'22', rating:'4.9', reviews:8,
      desc:'Au9999 投资金条 50g，附回购证书。可随时按当日金价回购。',
      tags:['Au9999','附回购证书'] },
    { id:'g_gold_bracelet', kind:'gift', name:'古法黄金手镯 · 素圈', short:'足金 · 实心', cat:'黄金', price:22800, was:24800,
      img:IMG.bangle2, sold:'36', rating:'4.8', reviews:12,
      desc:'足金 999，古法工艺哑光。素圈实心，戴着有分量但不硌手。',
      tags:['足金 999','附证书'] },
    { id:'g_bag_birkin', kind:'gift', name:'HERMÈS Birkin 25 黑金', short:'Togo 皮 · 金扣', cat:'包袋', price:128000, was:138000,
      img:IMG.bagHermes, sold:'4', rating:'5.0', reviews:3,
      desc:'Togo 小牛皮，25cm 黑金。附原盒、雨衣、锁与钥匙，可专柜复核。',
      tags:['专柜验货','附全套'] },
    { id:'g_bag_lady', kind:'gift', name:'Dior Lady Dior 中号', short:'藤格纹 · 银扣', cat:'包袋', price:42800, was:45800,
      img:IMG.bagYsl, sold:'7', rating:'4.9', reviews:5,
      desc:'藤格纹羊皮，银扣配宽肩带。中号能放手机、口红和小本子。',
      tags:['专柜验货','防尘袋'] }
  ]);

  /* 联网“云端货架”：离线演示用的内置商品池，按品类追加 */
  var CLOUD = {
    mall: [
      { name:'大马士革玫瑰香薰烛', short:'200g · 木质花香', cat:'香氛', price:268, was:308, img:IMG.flowerC, sold:'612', rating:'4.8' },
      { name:'手作黄铜餐具四件套', short:'刀叉勺 · 哑光', cat:'居家', price:596, was:668, img:IMG.china4, sold:'188', rating:'4.7' },
      { name:'冷萃咖啡液 10 条', short:'0 糖 · 冷热皆可', cat:'食品', price:118, was:138, img:IMG.pour, sold:'3021', rating:'4.7' },
      { name:'桑蚕丝睡眠眼罩', short:'真丝 · 遮光', cat:'居家', price:168, was:198, img:IMG.scarf, sold:'876', rating:'4.8' }
    ],
    gift: [
      { name:'南洋珍珠耳坠', short:'18K 金托 · 正圆', cat:'珠宝', price:4680, was:5280, img:IMG.necklaceG, sold:'42', rating:'4.9' },
      { name:'手工小羊皮手套', short:'羊绒内里 · 黑', cat:'饰品', price:1280, was:1480, img:IMG.bag2, sold:'96', rating:'4.8' },
      { name:'沉香木首饰盒', short:'实木 · 绒里', cat:'器物', price:880, was:980, img:IMG.china2, sold:'130', rating:'4.8' },
      { name:'白色蝴蝶兰礼盆', short:'双杆 · 含盆', cat:'花礼', price:680, was:760, img:IMG.flowerA, sold:'220', rating:'4.9' }
    ],
    takeout: [
      { name:'厚切和牛饭', short:'温泉蛋 · 黑椒汁', cat:'热食', price:88, was:98, img:IMG.steak2, sold:'960', rating:'4.8', merchant:'mt_grill' },
      { name:'海胆军舰 4 贯', short:'当日海胆', cat:'日料', price:128, was:148, img:IMG.sushi, sold:'210', rating:'4.9', merchant:'mt_sushi' },
      { name:'伯爵茶千层', short:'低糖 · 冷链', cat:'甜点', price:68, was:78, img:IMG.cake2, sold:'432', rating:'4.8', merchant:'mt_dessert' },
      { name:'冰滴美式', short:'中杯 · 少冰', cat:'饮品', price:36, was:42, img:IMG.latte, sold:'1802', rating:'4.7', merchant:'mt_coffee' }
    ]
  };

  /* 按品类联网时，云端货架没有现货就按品类生成候选，保证"选什么品类就补什么" */
  var TPL = {
    '珠宝': [
      { name:'18K 金镶钻锁骨链', short:'0.9 分碎钻 · 40+5cm', img:IMG.necklaceG, price:3680, was:4280, sold:'42', rating:'4.9' },
      { name:'海水珍珠耳钉', short:'8mm 正圆 · 18K 金托', img:IMG.necklace, price:4280, was:4980, sold:'36', rating:'4.8' }
    ],
    '饰品': [
      { name:'真丝 Twilly 丝巾', short:'90×5cm · 手工卷边', img:IMG.scarf, price:1180, was:1380, sold:'208', rating:'4.8' },
      { name:'小羊皮卡包', short:'烫金压纹 · 6 卡位', img:IMG.bag2, price:1580, was:1880, sold:'96', rating:'4.7' }
    ],
    '包袋': [
      { name:'小牛皮托特包', short:'中号 · 可放 13 寸', img:IMG.bag, price:16800, was:18800, sold:'28', rating:'4.9' },
      { name:'缎面晚宴手袋', short:'真丝缎 · 可拆链条', img:IMG.bag2, price:9600, was:11200, sold:'41', rating:'4.8' }
    ],
    '香氛': [
      { name:'乌木沉香淡香精', short:'50ml · 木质东方调', img:IMG.no5, price:2680, was:2980, sold:'184', rating:'4.8' },
      { name:'白鸢尾香薰烛', short:'220g · 双烛芯', img:IMG.flowerC, price:680, was:780, sold:'326', rating:'4.9' }
    ],
    '花礼': [
      { name:'奥斯汀玫瑰礼盒', short:'33 枝 · 雾面纸', img:IMG.flowerA, price:1280, was:1480, sold:'412', rating:'4.9' },
      { name:'白色蝴蝶兰礼盆', short:'双杆 · 含陶瓷盆', img:IMG.flowerD, price:880, was:980, sold:'220', rating:'4.8' }
    ],
    '器物': [
      { name:'手作骨瓷对杯', short:'金边 · 礼盒装', img:IMG.china2, price:980, was:1180, sold:'76', rating:'4.8' },
      { name:'黄铜六角托盘', short:'拉丝 · 28cm', img:IMG.china4, price:1380, was:1580, sold:'54', rating:'4.7' }
    ],
    '居家': [
      { name:'高支棉四件套', short:'100 支 · 月白', img:IMG.scarf, price:1288, was:1488, sold:'362', rating:'4.8' },
      { name:'手作黄铜餐具四件套', short:'刀叉勺 · 哑光', img:IMG.china4, price:596, was:668, sold:'188', rating:'4.7' }
    ],
    '食品': [
      { name:'冷萃咖啡液 10 条', short:'0 糖 · 冷热皆可', img:IMG.pour, price:118, was:138, sold:'3021', rating:'4.7' },
      { name:'手冲咖啡礼盒', short:'耶加雪菲 · 三支装', img:IMG.latte, price:288, was:328, sold:'684', rating:'4.8' }
    ],
    '配饰': [
      { name:'桑蚕丝睡眠眼罩', short:'真丝 · 遮光', img:IMG.scarf, price:168, was:198, sold:'876', rating:'4.8' },
      { name:'小牛皮腰带', short:'3cm · 哑光金扣', img:IMG.bag2, price:1280, was:1480, sold:'142', rating:'4.7' }
    ],
    '礼品': [
      { name:'大马士革玫瑰香薰烛', short:'200g · 木质花香', img:IMG.flowerC, price:268, was:308, sold:'612', rating:'4.8' },
      { name:'骨瓷茶杯两件套', short:'金边 · 礼盒', img:IMG.china2, price:398, was:468, sold:'240', rating:'4.9' }
    ],
    /* 第49轮：商城新增品类（生活用品 / 服饰 / 数码 / 鞋帽 / 包 / 美妆护肤）的联网候选 */
    '生活用品': [
      { name:'埃及长绒棉毛巾 3 条', short:'强吸水 · 无捻', img:IMG.scarfWhite, price:128, was:158, sold:'4210', rating:'4.8' },
      { name:'纯棉水洗被套 · 月白', short:'1.5m 床 · 60 支', img:IMG.scarf, price:428, was:498, sold:'962', rating:'4.8' }
    ],
    '服饰': [
      { name:'高支棉白衬衫', short:'长绒棉 · 直身', img:IMG.scarfGeo, price:598, was:698, sold:'1240', rating:'4.8' },
      { name:'羊毛针织背心', short:'圆领 · 驼色', img:IMG.scarfBox, price:688, was:788, sold:'412', rating:'4.7' }
    ],
    '数码': [
      { name:'便携蓝牙音箱', short:'IPX7 · 20 小时', img:IMG.watchClassic, price:898, was:998, sold:'1620', rating:'4.8' },
      { name:'磁吸无线充电板', short:'15W · 铝合金', img:IMG.watchSilver, price:268, was:318, sold:'3240', rating:'4.7' }
    ],
    '鞋帽': [
      { name:'小白鞋 · 头层牛皮', short:'轻底 · 圆头', img:IMG.bagWhite, price:1280, was:1480, sold:'862', rating:'4.8' },
      { name:'羊毛围巾 · 灰', short:'200×35cm · 双面', img:IMG.scarfWhite, price:488, was:568, sold:'1320', rating:'4.8' }
    ],
    '包': [
      { name:'牛皮水桶包', short:'中号 · 抽绳', img:IMG.bag2, price:3280, was:3680, sold:'412', rating:'4.8' },
      { name:'尼龙斜挎小方包', short:'轻量 · 可拆带', img:IMG.bagWhite, price:1280, was:1480, sold:'968', rating:'4.7' }
    ],
    '美妆护肤': [
      { name:'玻尿酸精华 30ml', short:'补水 · 无香', img:IMG.perfume2, price:368, was:428, sold:'6420', rating:'4.8' },
      { name:'矿物防晒乳 SPF50', short:'不假白 · 50ml', img:IMG.perfume, price:268, was:318, sold:'4120', rating:'4.7' }
    ],
    /* 第49轮：礼物新增男士高端品类的联网候选 */
    '领带': [
      { name:'真丝印花领带 · 墨绿', short:'8cm · 手工缝边', img:IMG.bag2, price:1680, was:1980, sold:'142', rating:'4.9' },
      { name:'羊毛混纺领带 · 灰', short:'7cm · 哑光', img:IMG.bagCroc, price:1280, was:1480, sold:'96', rating:'4.8' }
    ],
    '袖扣': [
      { name:'贝母银质袖扣', short:'925 银 · 一对', img:IMG.watchSilver, price:2680, was:2980, sold:'62', rating:'4.9' },
      { name:'珐琅彩袖扣 · 深蓝', short:'黄铜镀铑 · 一对', img:IMG.neckPend, price:1880, was:2180, sold:'86', rating:'4.8' }
    ],
    '领带夹': [
      { name:'钛钢磨砂领带夹', short:'5cm · 一字', img:IMG.watchClassic, price:880, was:1080, sold:'142', rating:'4.7' },
      { name:'银质雕花领带夹', short:'6cm · 手工錾刻', img:IMG.china4, price:2280, was:2580, sold:'54', rating:'4.9' }
    ],
    '胸针': [
      { name:'银质月桂胸针', short:'925 银 · 手工', img:IMG.neckPend, price:1980, was:2280, sold:'86', rating:'4.8' },
      { name:'蓝宝石胸针', short:'18K 金托 · 圆盘', img:IMG.neckRuby, price:8600, was:9480, sold:'24', rating:'5.0' }
    ],
    '腕表': [
      { name:'机械腕表 · 黑盘', short:'38mm · 自动上链', img:IMG.watchClassic, price:18800, was:20800, sold:'42', rating:'4.9' },
      { name:'超薄石英腕表', short:'36mm · 蓝宝石镜面', img:IMG.watchSquare, price:6800, was:7680, sold:'86', rating:'4.8' }
    ],
    '黄金': [
      { name:'足金转运珠手链', short:'3D 硬金 · 编绳', img:IMG.bangle, price:3980, was:4280, sold:'186', rating:'4.8' },
      { name:'足金福字吊坠', short:'古法磨砂 · 双面', img:IMG.neckGold, price:9800, was:10600, sold:'62', rating:'4.9' }
    ],
    '服装': [
      { name:'男士羊绒西装外套', short:'单排扣 · 深灰', img:IMG.bag, price:26800, was:29800, sold:'16', rating:'5.0' },
      { name:'女士真丝吊带长裙', short:'缎面 · 及地', img:IMG.bagYsl, price:9800, was:11200, sold:'38', rating:'4.9' }
    ],
    /* 第49轮：外卖新品类（奶茶 / 蛋糕 / 炸鸡汉堡 / 咖啡 / 烘焙 / 火锅 / 轻食 / 面食） */
    '奶茶': [
      { name:'桂花乌龙鲜奶茶', short:'大杯 · 半糖 · 温', img:IMG.latte, price:24, was:28, sold:'3200', rating:'4.8' },
      { name:'生椰拿铁 · 茶底', short:'大杯 · 少冰', img:IMG.coffeeCup, price:26, was:30, sold:'2860', rating:'4.8' }
    ],
    '蛋糕': [
      { name:'巴斯克芝士 6 寸', short:'焦香 · 冷链', img:IMG.cake2, price:198, was:228, sold:'620', rating:'4.9' },
      { name:'芒果千层 6 寸', short:'当日现做 · 低糖', img:IMG.cake, price:228, was:268, sold:'480', rating:'4.8' }
    ],
    '炸鸡汉堡': [
      { name:'香辣鸡翅 6 只', short:'现炸 · 附酱', img:IMG.steak2, price:42, was:48, sold:'3800', rating:'4.7' },
      { name:'鳕鱼堡 + 薯条', short:'套餐 · 中薯', img:IMG.steak, price:36, was:42, sold:'1620', rating:'4.7' }
    ],
    '咖啡': [
      { name:'燕麦澳白', short:'中杯 · 双份', img:IMG.latte, price:34, was:38, sold:'2400', rating:'4.8' },
      { name:'冷萃美式', short:'大杯 · 冰', img:IMG.pour, price:30, was:34, sold:'1860', rating:'4.8' }
    ],
    '烘焙': [
      { name:'全麦贝果 4 只', short:'当日现烤 · 无糖', img:IMG.cake2, price:32, was:38, sold:'1240', rating:'4.8' },
      { name:'肉桂卷 2 只', short:'焦糖 · 现烤', img:IMG.cake, price:28, was:32, sold:'960', rating:'4.7' }
    ],
    '火锅': [
      { name:'番茄肥牛锅', short:'不辣 · 一人食', img:IMG.steak2, price:78, was:88, sold:'1420', rating:'4.8' },
      { name:'菌汤蔬菜锅', short:'清汤 · 素食', img:IMG.sushi2, price:58, was:68, sold:'860', rating:'4.7' }
    ],
    '轻食': [
      { name:'藜麦鸡胸碗', short:'低卡 · 高蛋白', img:IMG.sushi2, price:52, was:60, sold:'620', rating:'4.9' },
      { name:'三文鱼牛油果饭', short:'冷链 · 附酱', img:IMG.sushi, price:68, was:78, sold:'480', rating:'4.8' }
    ],
    '面食': [
      { name:'香菇鸡汤面', short:'手擀 · 汤面分装', img:IMG.pour, price:32, was:38, sold:'1620', rating:'4.8' },
      { name:'担担面', short:'微辣 · 芝麻酱', img:IMG.pour, price:28, was:32, sold:'1240', rating:'4.7' }
    ]
  };

  /* ---------- 状态 ---------- */
  function read(){
    var s = null;
    try{ s = JSON.parse(localStorage.getItem(KEY) || 'null'); }catch(e){}
    if(!s || typeof s !== 'object') s = {};
    if(!Array.isArray(s.custom)) s.custom = [];
    if(!Array.isArray(s.online)) s.online = [];
    if(!Array.isArray(s.cart)) s.cart = [];
    if(!Array.isArray(s.orders)) s.orders = [];
    if(!s.auto || typeof s.auto !== 'object') s.auto = {};
    return s;
  }
  function save(s){
    try{ localStorage.setItem(KEY, JSON.stringify(s)); }catch(e){}
    try{ window.dispatchEvent(new CustomEvent('wcc-mall-change')); }catch(e){}
  }
  function persist(){ save(read()); }

  function all(kind){
    var s = read();
    var base = CATALOG.filter(function(p){ return kind ? p.kind === kind : true; });
    var extra = s.online.filter(function(p){ return !kind || p.kind === kind; });
    var mine = s.custom.filter(function(p){ return !kind || p.kind === kind; });
    return mine.concat(extra, base);
  }
  function find(id){ return all().filter(function(p){ return p.id === id; })[0] || null; }
  function merchants(){ return MERCHANTS.slice(); }
  function merchant(id){ return MERCHANTS.filter(function(m){ return m.id === id; })[0] || null; }

  /* ---------- 梦角 ---------- */
  function dreams(){
    var arr = [];
    try{ arr = JSON.parse(localStorage.getItem('wechat_dreams') || '[]'); }catch(e){ arr = []; }
    arr = (Array.isArray(arr) ? arr : []).filter(function(d){ return d && !d.isGroup; }).map(function(d){
      return { key: d.key || d.name, name: d.name || d.key || '梦角', avatar: d.avatar || '', grad: d.grad == null ? 3 : d.grad };
    });
    return arr;
  }
  function currentDream(toKey, toName){
    var list = dreams();
    if(toKey){
      var hit = list.filter(function(d){ return d.key === toKey; })[0];
      if(hit) return hit;
      return { key: toKey, name: toName || toKey, avatar:'', grad:3 };
    }
    /* 第二十三轮：一条 dream 都没有时，原来兜底成「示例梦角」，
       订单/礼物记录里就会写出一个用户不认识的收件人。
       改成按「当前梦角」口径给出中性兜底，且不再冒用示例名。 */
    /* 第61轮：兜底沿用「列表第一个梦角」，但补 auto 标记，
       让调用方（回聊天 / 收件人展示）能区分「用户明确选的」和「系统猜的」，
       避免系统猜出来的收件人被当成真实意图，跳到不相干的私聊。 */
    if(list[0]){ var d0 = {}; for(var k in list[0]) d0[k] = list[0][k]; d0.auto = true; return d0; }
    return { key:'', name:'TA', avatar:'', grad:3, empty:true };
  }

  /* ---------- 购物车 ---------- */
  function cart(){ return read().cart; }
  function cartCount(){
    return cart().reduce(function(a,c){ return a + (Number(c.qty)||1); }, 0);
  }
  function cartAdd(id, qty){
    var p = find(id); if(!p) return { ok:false, message:'商品不存在' };
    var s = read();
    var row = s.cart.filter(function(c){ return c.id === id; })[0];
    if(row) row.qty = Math.min(99, (Number(row.qty)||1) + (qty||1));
    else s.cart.unshift({ id:id, qty: Math.max(1, Math.min(99, qty||1)), ts: Date.now() });
    save(s);
    return { ok:true, count: cartCount() };
  }
  function cartQty(id, qty){
    var s = read();
    var row = s.cart.filter(function(c){ return c.id === id; })[0];
    if(!row) return;
    row.qty = Math.max(1, Math.min(99, Number(qty)||1));
    save(s);
  }
  function cartRemove(ids){
    var s = read();
    s.cart = s.cart.filter(function(c){ return ids.indexOf(c.id) < 0; });
    save(s);
  }
  function cartClear(){ var s = read(); s.cart = []; save(s); }
  function cartLines(ids){
    var list = cart();
    return list.filter(function(c){ return !ids || ids.indexOf(c.id) >= 0; }).map(function(c){
      var p = find(c.id);
      return p ? { id:c.id, item:p, qty:Number(c.qty)||1 } : null;
    }).filter(Boolean);
  }
  function sum(lines){
    return money(lines.reduce(function(a,l){ return a + l.item.price * l.qty; }, 0));
  }

  /* ---------- 券：三张虚拟券，领取后在本站结算真抵扣 ---------- */
  var COUPONS = {
    new:  { id:'new',  key:'wcc_coupon_new',  name:'新客立减 8 元', short:'满 100 可用 · 商城通用', mode:'mall',    min:100, off:8 },
    food: { id:'food', key:'wcc_coupon_food', name:'外卖神券 6 元', short:'满 30 可用 · 外卖通用',  mode:'takeout', min:30,  off:6 },
    gift: { id:'gift', key:'wcc_coupon_gift', name:'心意立减 20 元', short:'满 500 可用 · 礼物专用', mode:'gift',    min:500, off:20 }
  };
  function coupon(id){ return COUPONS[id] || null; }
  function couponClaimed(c){ return !!c && localStorage.getItem(c.key) === '1'; }
  function claimCoupon(id){
    var c = COUPONS[id]; if(!c) return false;
    localStorage.setItem(c.key, '1');
    return true;
  }
  function couponsFor(mode, total){
    return Object.keys(COUPONS).map(function(k){ return COUPONS[k]; }).filter(function(c){
      return c.mode === (mode || 'mall') && couponClaimed(c) && Number(total) >= c.min;
    }).sort(function(a, b){ return b.off - a.off; });
  }
  function useCoupon(id){ var c = COUPONS[id]; if(c) localStorage.removeItem(c.key); }

  /* ---------- 下单 ---------- */
  function lineOf(id, qty){
    var p = find(id); return p ? { id:id, item:p, qty: Math.max(1, Number(qty)||1) } : null;
  }

  var REPLY = {
    gift: [
      '拆开了。盒子一打开我就笑了——你怎么会挑得这么准。',
      '我把它放在床头了。灯一关，还是会忍不住看一眼。',
      '收到的时候愣了一下。原来你记得我随口说过的那句话。',
      '谢谢你。真的。今天本来有点糟，现在不那么糟了。'
    ],
    takeout: [
      '外卖到了，还热着。你先别忙，等会儿也吃点。',
      '刚吃完。味道比我想的好，你是不是偷偷问过我的口味？',
      '汤没洒，骑手很稳。你点的这份，我吃得很慢。',
      '收到了。下次换我给你点，你别总顾着我。'
    ],
    mall: [
      '东西收到了。包装很仔细，我拆了半天没舍得弄坏。',
      '刚好缺这个。你怎么什么都知道。',
      '放在桌上了，越看越喜欢。谢谢你。',
      '收到了，比图片好看。下次别乱花钱了……不过这次我很喜欢。'
    ]
  };
  function replyFor(mode, item, note, dreamName){
    var base = pick(REPLY[mode] || REPLY.gift);
    if(note) base = '「' + note + '」……我读了两遍。' + base;
    return base;
  }
  /* 第55轮：把「固定一定会回一句」换成「按概率回一句，且句子来自会去重的语料池」。
     用户原话：「我们发送过去的所有互动，都要有回应或者不回应的可能，这是活性状态的一部分」。
     语义映射：mode(gift/takeout/mall) → WCCReact 的 kind(gift/takeout/mall)。
     原来 REPLY 里的句子不删，作为 extra 候选继续参与挑选。 */
  function reactKindOf(mode){
    return mode === 'takeout' ? 'takeout' : (mode === 'gift' ? 'gift' : 'mall');
  }

  function pushInbox(key, msgs){
    if(!key) return;
    /* 第十八轮：统一交给 WCCMsg —— 聊天页开着时会立即并入，不再需要退出重进 */
    try{
      if(window.WCCMsg){ window.WCCMsg.send(key, msgs); return; }
    }catch(e){}
    try{
      var k = INBOX + key;
      var arr = JSON.parse(localStorage.getItem(k) || '[]');
      if(!Array.isArray(arr)) arr = [];
      arr = arr.concat(msgs).slice(-80);
      localStorage.setItem(k, JSON.stringify(arr));
    }catch(e){}
  }

  /* 我买东西 → 送到梦角那边：礼物卡 + TA 的回信 */
  function deliverToDream(opt){
    var d = opt.dream || {};
    if(!d.key) return [];
    var item = opt.item;
    var lines = opt.lines || [];
    var msgs = [];
    var ts = Date.now();
    if(opt.mode === 'gift'){
      msgs.push({ type:'gift', side:'out', title:item.name, status:'礼物已送出 · 待领取', note:opt.note || '', mode:'gift', pid:item.id, img:item.img, ts:ts });
    }else if(opt.mode === 'takeout'){
      msgs.push({ type:'gift', side:'out', title:'给你点了一份 · ' + (item.name || '外卖'), status:'预计 ' + (opt.eta || '30 分钟') + ' 送达', note:opt.note || '', mode:'takeout', pid:item.id, img:item.img, ts:ts });
    }else{
      msgs.push({ type:'gift', side:'out', title:item.name, status:'已下单 · 正在配送', note:opt.note || '', mode:'mall', pid:item.id, img:item.img, ts:ts });
    }
    if(lines.length > 1){
      msgs.push({ type:'text', side:'out', text:'还有 ' + (lines.length - 1) + ' 件一起，记得收。', ts:ts + 1000 });
    }
    /* 第55轮：回信改成「有概率」。命中就把话一起塞进队列；没命中就只送卡不回话。
       没有 WCCReact（老壳/未加载）时退回原来的「必定回一句」，保证不倒退。 */
    var kind = reactKindOf(opt.mode === 'gift' ? 'gift' : (opt.mode === 'takeout' ? 'takeout' : 'mall'));
    var said = '';
    try{
      if(window.WCCReact){
        if(WCCReact.roll(kind)) said = WCCReact.line(kind);
      }else{
        said = replyFor(opt.mode === 'gift' ? 'gift' : (opt.mode === 'takeout' ? 'takeout' : 'mall'), item, opt.note, d.name);
      }
    }catch(e){ said = ''; }
    if(said) msgs.push({ type:'text', side:'in', text: said, ts:ts + 3000 });
    pushInbox(d.key, msgs);
    /* 第62轮（用户第⑪条后半：我送的礼物他会收藏）
       送出去的礼物记进「梦角收藏」，礼物类必收（他确实收下了），
       商城/外卖类按 45% 收，避免收藏夹被日常订单塞满。 */
    try{
      if(window.WCCFav && WCCFav.add){
        var _kind = opt.mode === 'gift' ? 'gift' : opt.mode;
        if(_kind === 'gift' || Math.random() <= 0.45){
          WCCFav.add({
            type: 'card',
            dreamKey: d.key, dreamName: d.name || d.key,
            title: item.name || '你送我的礼物',
            subtitle: (opt.mode === 'gift' ? '你送我的礼物' : (opt.mode === 'takeout' ? '你点给我的外卖' : '你买给我的')),
            text: (opt.note ? (opt.note + ' · ') : '') + (item.name || ''),
            meta: { src:'from_me', kind:_kind, orderMode: opt.mode }
          });
        }
      }
    }catch(e){}
    return msgs;
  }

  function pay(opt){
    opt = opt || {};
    var lines = opt.lines || [];
    if(!lines.length) return { ok:false, message:'没有要结算的商品' };
    var total = sum(lines);
    var discount = Math.max(0, Math.min(total, Number(opt.discount) || 0));
    var payable = money(total - discount);
    var title = opt.mode === 'takeout'
      ? '外卖 · ' + ((opt.merchant && opt.merchant.name) || '一份外卖')
      : (opt.mode === 'gift' ? '礼物 · ' + lines[0].item.name : '商城 · ' + (lines.length > 1 ? (lines[0].item.name + ' 等 ' + lines.length + ' 件') : lines[0].item.name));
    var spend = WCCWallet.spend(payable, title, opt.mode || 'mall', { to: opt.to || 'me', dream: (opt.dream||{}).name || '' });
    if(!spend.ok) return spend;

    var s = read();
    var order = {
      id: uid('o'), mode: opt.mode || 'mall', ts: Date.now(),
      items: lines.map(function(l){ return { id:l.id, name:l.item.name, img:l.item.img, price:l.item.price, qty:l.qty }; }),
      total: payable, original: total, discount: discount, coupon: opt.couponName || '', to: opt.to || 'me',
      dreamKey: (opt.dream||{}).key || '', dreamName: (opt.dream||{}).name || '',
      /* 第61轮（doc1 第⑪条：礼物订单归属要分开）：
         by 记录「谁下的单」。用户自己结算的一律 by:'me'，
         梦角主动买的一律 by:'dream'（见 payIn）。老的订单没有该字段，
         由 mall-ui 的 orders() 按 direction/to 回推，不影响历史数据。 */
      by: opt.by || 'me',
      note: opt.note || '', addr: opt.addr || '',
      merchant: (opt.merchant && opt.merchant.name) || '',
      status: opt.mode === 'gift' ? '已送出' : (opt.mode === 'takeout' ? '商家已接单' : '配送中')
    };
    if(opt.mode === 'takeout'){
      var etaText = (opt.merchant && opt.merchant.eta) || '30 分钟';
      var mins = parseInt(String(etaText).replace(/[^\d]/g, ''), 10);
      if(!mins || mins < 5) mins = 30;
      order.eta = etaText;
      order.etaAt = order.ts + mins * 60000;
      order.merchantId = (opt.merchant && opt.merchant.id) || '';
    }
    if(opt.mode === 'mall'){
      order.eta = '30 分钟';
      order.etaAt = order.ts + 30 * 60000;
    }
    if(discount > 0 && opt.couponId) useCoupon(opt.couponId);
    s.orders.unshift(order);
    if(s.orders.length > 80) s.orders.length = 80;
    /* 购物车结算的，把已下单行摘掉 */
    if(opt.fromCart){
      var ids = lines.map(function(l){ return l.id; });
      s.cart = s.cart.filter(function(c){ return ids.indexOf(c.id) < 0; });
    }
    save(s);

    var reply = '';
    if((opt.to || 'me') === 'dream' && opt.dream && opt.dream.key){
      deliverToDream({ mode: order.mode, item: lines[0].item, lines: lines, note: order.note, dream: opt.dream, eta: (opt.merchant && opt.merchant.eta) || '30 分钟' });
      reply = replyFor(order.mode === 'gift' ? 'gift' : (order.mode === 'takeout' ? 'takeout' : 'mall'), lines[0].item, order.note, opt.dream.name);
    }
    return { ok:true, order: order, total: payable, original: total, discount: discount, balance: spend.balance, reply: reply };
  }

  /* ---------- 自定义上传 ---------- */
  function readImage(file, maxSide, quality){
    return new Promise(function(resolve, reject){
      var fr = new FileReader();
      fr.onload = function(){
        var img = new Image();
        img.onload = function(){
          var w = img.width, h = img.height, scale = Math.min(1, (maxSide || 720) / Math.max(w, h));
          var c = document.createElement('canvas');
          c.width = Math.round(w * scale); c.height = Math.round(h * scale);
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#111'; ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          try{ resolve(c.toDataURL('image/jpeg', quality || 0.72)); }catch(e){ reject(e); }
        };
        img.onerror = function(){ reject(new Error('图片解析失败')); };
        img.src = fr.result;
      };
      fr.onerror = function(){ reject(new Error('读不到这张图')); };
      fr.readAsDataURL(file);
    });
  }

  function upload(meta, file){
    return readImage(file, 760, 0.72).then(function(dataUrl){
      var s = read();
      var p = {
        id: uid('c'), kind: meta.kind || 'mall', name: meta.name || '我上传的商品',
        short: meta.short || '自己上架', cat: meta.cat || '我的上传', price: money(meta.price || 1),
        was: 0, img: dataUrl, sold: '0', rating:'5.0', reviews:0,
        desc: meta.desc || '这件是我自己放上来的。', tags:['我的上架'], custom:true, ts: Date.now()
      };
      s.custom.unshift(p);
      if(s.custom.length > 24) s.custom.length = 24;
      save(s);
      return p;
    });
  }

  /* ---------- 编辑自己上架的商品（第61轮，doc1 第⑯条：允许改已上架商品的图/名） ----------
     功能说明：只允许修改 custom:true 的自上传商品；内置/联网商品不可改，防止改到货架数据。
     参数：id 商品 id；meta {name, price, cat, desc, img(dataURL 可选)}
     返回：{ok:true, item} 或 {ok:false, message}
     作者：Tabbit   日期：2026-12-10                                        */
  function updateCustom(id, meta){
    meta = meta || {};
    var s = read();
    var p = s.custom.filter(function(c){ return c.id === id; })[0];
    if(!p) return { ok:false, message:'只能修改自己上架的商品' };
    /* 逐字段覆盖，未传的字段保持原值 */
    if(meta.name)  p.name  = String(meta.name).slice(0, 24);
    if(meta.cat)   p.cat   = String(meta.cat);
    if(meta.desc != null) p.desc = String(meta.desc).slice(0, 120);
    if(meta.price) p.price = money(meta.price);
    if(meta.img)   p.img   = meta.img;
    p.ts = Date.now();
    save(s);
    return { ok:true, item: p };
  }

  /* ---------- 联网补货（内置云端货架模拟） ---------- */
  function online(kind, cat){
    return new Promise(function(resolve){
      setTimeout(function(){
        var s = read();
        var pool = (CLOUD[kind] || CLOUD.mall).filter(function(c){
          return (!cat || c.cat === cat) && !s.online.some(function(o){ return o.name === c.name; });
        });
        /* 云端没有这个品类的现货，就按品类现生成两件候选，避免"补了但列表里看不到" */
        if(cat && TPL[cat]){
          TPL[cat].forEach(function(t){
            if(s.online.some(function(o){ return o.name === t.name; })) return;
            if(pool.some(function(o){ return o.name === t.name; })) return;
            pool.push({ name:t.name, short:t.short, img:t.img, price:t.price, was:t.was,
              sold:t.sold, rating:t.rating, cat:cat, merchant:null, generated:true });
          });
        }
        var add = pool.slice(0, 2);
        if(!add.length){ resolve({ ok:true, added: [], cat:cat||'', message:'「' + (cat || '全部') + '」已经是最新货架了' }); return; }
        add.forEach(function(c, i){
          s.online.push({
            ts: Date.now() + i, addedAt: Date.now(),
            id: uid('n'), kind: kind || 'mall', name: c.name, short: c.short, cat: c.cat,
            price: c.price, was: c.was, img: c.img, sold: c.sold, rating: c.rating, reviews: 0,
            desc: '联网按「' + c.cat + '」品类匹配到的商品，货源信息来自云端货架。',
            tags:['联网上新'], merchant: c.merchant || null, online:true
          });
        });
        if(s.online.length > 40) s.online = s.online.slice(-40);
        save(s);
        resolve({ ok:true, added: add });
      }, 1100 + Math.random() * 600);
    });
  }

  /* ---------- 梦角反向：TA 也会买、点外卖、送礼 ---------- */
  function dreamAct(kind, dream){
    var d = dream || currentDream();
    var mode = kind === 'takeout' ? 'takeout' : (kind === 'mall' ? 'mall' : 'gift');
    /* 第49轮（用户：梦角基本只会购买女士品类送给用户）：
       礼物场景下排除标记 who==='man' 的男士品类，不会出现「梦角送男士领带给你」这种错配。 */
    /* 第54轮（用户：「他应该能选我上架到商城和梦境礼物里的任意商品，主要权重放在梦境礼物」）：
       选品不再只从内置 gift 目录里抓，而是四路合并后再按权重抽：
         自己上架的商品 / 梦境礼物（最高权重） / 联网候选 / 商城常规商品；
       男士品类仍然排除（不会出现梦角送男款给你），外卖品类也不进礼物池。 */
    var source;
    if(mode === 'gift'){
      var s0 = read();
      var cand = [];
      var put = function(arr, w){
        (arr || []).forEach(function(p){
          if(!p || !p.name) return;
          if(p.who === 'man') return;
          if(p.kind === 'takeout') return;
          cand.push({ p: p, w: w });
        });
      };
      put(s0.custom.filter(function(p){ return p.kind !== 'takeout'; }), 3);
      put(CATALOG.filter(function(p){ return p.kind === 'gift'; }), 6);
      put(s0.online.filter(function(p){ return p.kind !== 'takeout'; }), 2);
      put(CATALOG.filter(function(p){ return p.kind === 'mall'; }), 1.5);
      /* 上一件送过的先剔除，避免连着两次一模一样 */
      var lastId = '';
      try{ lastId = localStorage.getItem('wcc_last_gift_id_' + (d.key || 'd')) || ''; }catch(e){}
      var usable = cand.filter(function(x){ return x.p.id !== lastId; });
      if(!usable.length) usable = cand;
      var total = 0;
      usable.forEach(function(x){ total += x.w; });
      var chosen = null;
      if(total > 0){
        var r = Math.random() * total, acc = 0;
        for(var ci = 0; ci < usable.length; ci++){
          acc += usable[ci].w;
          if(r <= acc){ chosen = usable[ci].p; break; }
        }
        if(!chosen) chosen = usable[usable.length - 1].p;
      }
      if(chosen){
        try{ localStorage.setItem('wcc_last_gift_id_' + (d.key || 'd'), chosen.id); }catch(e){}
      }
      source = chosen ? [chosen] : [];
    }else{
      source = all(mode).filter(function(p){
        if(p.who === 'man') return false;
        return true;
      });
    }
    var item = pick(source);
    if(!item) return null;
    var text, title, status, note, etaMin = 0, etaAt = 0;
    if(mode === 'takeout'){
      text = pick(['给你点了一份，别又不吃。', '今天路过这家，想着你可能喜欢。', '到楼下了记得接一下。']);
      title = '给你点的外卖 · ' + item.name;
      status = '骑手已取餐 · 正在路上';
      note = (window.DreamLib && DreamLib.line('pro_care')) || '';
      etaMin = 12 + Math.floor(Math.random() * 15);
      etaAt = Date.now() + etaMin * 60000;
    }else if(mode === 'mall'){
      text = pick(['看到这个就想到你，顺手买了。', '你上次说想要，我记着了。', '别嫌我乱花钱，收着。']);
      title = '给你买的 · ' + item.name;
      status = '已下单 · 正在配送';
      note = (window.DreamLib && DreamLib.line('pro_gift')) || '';
      etaMin = 18 + Math.floor(Math.random() * 18);
      etaAt = Date.now() + etaMin * 60000;
    }else{
      text = pick(['看到这个就想到你。', '不知道你喜不喜欢，但我还是买了。', '先别问价格，收下就好。']);
      title = '送给你 · ' + item.name;
      status = '待签收';
      note = (window.DreamLib && DreamLib.line('pro_gift')) || '';
    }
    var mer = item.merchant ? merchant(item.merchant) : null;
    var now = Date.now();
    var orderId = 'in_' + now.toString(36) + Math.floor(Math.random() * 90 + 10);
    var order = {
      id: orderId, mode: mode, direction: 'in', ts: now,
      items: [{ id:item.id, name:item.name, img:item.img, price:item.price, qty:1 }],
      total: item.price, original: item.price, discount: 0, coupon: '', to: 'me',
      fromDreamKey: d.key, dreamKey: d.key, fromDreamName: d.name, dreamName: d.name,
      by: 'dream',
      note: note, addr: '', merchant: mer ? mer.name : '',
      status: mode === 'gift' ? '待签收' : '配送中', etaAt: etaAt, etaMin: etaMin
    };
    /* 第49轮（用户：梦角的花费都用梦角自己的钱，不花用户钱包）：
       从梦角独立账本扣款，用户 wcc_wallet_v1 完全不动。 */
    try{
      if(window.WCCWallet && window.WCCWallet.dreamSpend){
        window.WCCWallet.dreamSpend(item.price, title, mode, d.key, { orderId: orderId, mode: mode });
      }
    }catch(e){}
    var s = read();
    s.orders.unshift(order);
    if(s.orders.length > 80) s.orders.length = 80;
    save(s);
    var msgs = [
      { type:'text', side:'in', text: text, ts: now },
      { type:'gift', side:'in', title: title, status: status, note: note,
        mode: mode, pid: item.id, img: item.img, orderId: orderId,
        etaAt: etaAt, etaMin: etaMin, fromDreamKey: d.key, fromDreamName: d.name, ts: now + 900 }
    ];
    pushInbox(d.key, msgs);
    return { dream:d, item:item, text:text, title:title, order:order };
  }

  var AUTO_GAP = 3 * 60 * 60 * 1000;
  function autoDream(kind, dream){
    var s = read();
    var last = s.auto[kind] || 0;
    if(Date.now() - last < AUTO_GAP) return null;
    var chance = 0.34;
    try{
      var pr = JSON.parse(localStorage.getItem('wcc_prob_v1') || 'null');
      if(pr && (kind === 'takeout' ? pr.food : pr.gift) != null){
        var v = Number(kind === 'takeout' ? pr.food : pr.gift);
        if(!isNaN(v)) chance = Math.max(0.12, Math.min(0.85, v / 100));
      }
    }catch(e){}
    if(Math.random() > chance) return null;
    s.auto[kind] = Date.now(); save(s);
    return dreamAct(kind, dream);
  }

  window.WCCMall = {
    KEY: KEY,
    IMG: IMG,
    fmt: fmt, money: money, esc: esc,
    all: all, find: find, merchants: merchants, merchant: merchant,
    dreams: dreams, currentDream: currentDream, replyFor: replyFor,
    cart: cart, cartCount: cartCount, cartAdd: cartAdd, cartQty: cartQty,
    cartRemove: cartRemove, cartClear: cartClear, cartLines: cartLines, sum: sum, lineOf: lineOf,
    pay: pay, orders: function(){ return read().orders; },
    couponsFor: couponsFor, coupon: coupon, couponClaimed: couponClaimed, claimCoupon: claimCoupon,
    upload: upload, online: online, dreamAct: dreamAct, autoDream: autoDream,
    updateCustom: updateCustom,
  };
  try{ window.dispatchEvent(new CustomEvent('wcc-mall-ready')); }catch(e){}
})();
