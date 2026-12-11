/* 第十六轮 · 梦角收藏库
   每个梦角一份收藏：歌 / 字卡 / 电影。
   “我”页按梦角分组管理，聊天加号栏读取同一份数据发送收藏卡。 */
(function(){
  'use strict';
  var KEY = 'wcc_favorites_v1';

  /* 第44轮：收藏池与推荐曲库同源，旧曲目（夜航星/小幸运/晴天…）一并下架 */
  var SONGS = [
    { title:'If', artist:'丁可' },
    { title:'Only In My Mind', artist:'Kenya Grace' },
    { title:'Cold', artist:'萨吉' },
    { title:'Whatever Happens', artist:'Michael Jackson' },
    { title:'You Are All I Need', artist:'二宮愛' }
  ];
  var MOVIES = [
    { title:'爱在黎明破晓前', note:'火车上聊了一整夜' },
    { title:'海街日记', note:'梅子酒与夏天' },
    { title:'言叶之庭', note:'雨、庭院和鞋' },
    { title:'星际穿越', note:'时间折叠成书架' },
    { title:'花束般的恋爱', note:'同频也会走散' },
    { title:'千与千寻', note:'别忘记自己的名字' }
  ];
  var CARDS = [
    { title:'见字如面', text:'今天风很大，我把窗关了一半。\n写到这儿的时候，忽然想起你说喜欢听纸被翻动的声音。' },
    { title:'给你的第二封信', text:'路过旧书店，看见一本封面磨旧的诗集。\n翻开第一页就是你会喜欢的那句。' },
    { title:'昨夜梦见你', text:'昨夜梦见你站在门口，没有进来。\n醒来以后我在窗边坐了很久。' },
    { title:'一些没什么用的近况', text:'今天洗了两次杯子，煮了一次面，忘了放盐。\n天气转凉，我把厚被子找出来了。' },
    { title:'雨天记事', text:'今天下了很久的雨。\n我把窗开着，听雨落在铁皮上的声音。' },
    { title:'今天想说的一句话', text:'今天想说的其实只有一句。\n谢谢你还在。' }
  ];

  function rd(){
    try{
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(s && typeof s === 'object') return s;
    }catch(e){}
    return { seeded:{}, items:[] };
  }
  function wr(s){
    try{ localStorage.setItem(KEY, JSON.stringify(s)); }catch(e){}
    try{ window.dispatchEvent(new CustomEvent('wcc-favorites-change')); }catch(e){}
  }
  function hash(str){
    var h = 2166136261, s = String(str || '');
    for(var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function dreams(){
    var arr = [];
    try{ arr = JSON.parse(localStorage.getItem('wechat_dreams') || '[]'); }catch(e){}
    arr = (Array.isArray(arr) ? arr : []).filter(function(d){ return d && !d.isGroup; });
    if(arr.length) return arr;
    /* 第24轮：不再用示例梦角占位 */
    return [];
  }
  function ts(offset){ return Date.now() - (offset || 0) * 3600 * 1000; }
  function seedOne(s, d, di){
    var key = String(d.key || d.name || ('d' + di));
    if(s.seeded[key]) return;
    s.seeded[key] = 1;
    var h = hash(key + (d.name || ''));
    var base = di * 5 + 1;
    var song1 = SONGS[h % SONGS.length];
    var song2 = SONGS[(h + 7) % SONGS.length];
    var movie1 = MOVIES[(h + 3) % MOVIES.length];
    var movie2 = MOVIES[(h + 5) % MOVIES.length];
    var card1 = CARDS[(h + 1) % CARDS.length];
    var card2 = CARDS[(h + 4) % CARDS.length];
    if(song1.title === song2.title) song2 = SONGS[(h + 9) % SONGS.length];
    if(movie1.title === movie2.title) movie2 = MOVIES[(h + 8) % MOVIES.length];
    var list = [
      { id:'fv_' + key + '_0', type:'music', dreamKey:key, dreamName:d.name || key,
        title:song1.title, subtitle:song1.artist + ' · 单曲', text:'「' + song1.title + '」— ' + song1.artist,
        meta:{ artist:song1.artist }, ts:ts(base + 2) },
      { id:'fv_' + key + '_1', type:'music', dreamKey:key, dreamName:d.name || key,
        title:song2.title, subtitle:song2.artist + ' · 单曲', text:'「' + song2.title + '」— ' + song2.artist,
        meta:{ artist:song2.artist }, ts:ts(base + 1) },
      { id:'fv_' + key + '_2', type:'card', dreamKey:key, dreamName:d.name || key,
        title:card1.title, subtitle:'手写字卡 · 保存在收藏夹', text:card1.text,
        meta:{}, ts:ts(base + 5) },
      { id:'fv_' + key + '_3', type:'card', dreamKey:key, dreamName:d.name || key,
        title:card2.title, subtitle:'手写字卡 · 保存在收藏夹', text:card2.text,
        meta:{}, ts:ts(base + 4) },
      { id:'fv_' + key + '_4', type:'movie', dreamKey:key, dreamName:d.name || key,
        title:movie1.title, subtitle:movie1.note + ' · 想和你一起看',
        text:'《' + movie1.title + '》 · ' + movie1.note, meta:{}, ts:ts(base + 7) },
      { id:'fv_' + key + '_5', type:'movie', dreamKey:key, dreamName:d.name || key,
        title:movie2.title, subtitle:movie2.note + ' · 想和你一起看',
        text:'《' + movie2.title + '》 · ' + movie2.note, meta:{}, ts:ts(base + 6) }
    ];
    s.items = s.items.concat(list);
  }
  /* 第29轮：清除旧版本预置的初始收藏（seed 条目），一并清掉 seeded 标记 */
  function purgeSeed(s){
    if(!Array.isArray(s.items)) return;
    s.items = s.items.filter(function(it){
      if(!it) return false;
      var id = String(it.id || '');
      return id.indexOf('fv_') !== 0;   /* fv_* 是历史 seedOne 生成的初始收藏 */
    });
    s.seeded = {};
  }
  function ensure(){
    var s = rd();
    if(!Array.isArray(s.items)) s.items = [];
    if(!s.seeded || typeof s.seeded !== 'object') s.seeded = {};
    /* 第29轮（用户第4条）：梦角的相册/音乐/电影一律不得有初始收藏。
       收藏只能在使用过程中随机触发（发送的图片必定收藏）。
       旧版本已经种下的 seed 条目要清掉，避免老用户升级后仍看到。 */
    if(!s.purged29){ purgeSeed(s); s.purged29 = 1; }
    wr(s);
    return s;
  }
  function all(){ return ensure().items.slice(); }
  function forDream(key){
    key = String(key || '');
    return all().filter(function(x){ return x && String(x.dreamKey) === key; });
  }
  function stats(){
    var items = all();
    var out = { total:items.length, music:0, card:0, movie:0, dreams:0, dreamKeys:{} };
    items.forEach(function(x){
      if(!x) return;
      out[x.type] = (out[x.type] || 0) + 1;
      out.dreamKeys[x.dreamKey] = (out.dreamKeys[x.dreamKey] || 0) + 1;
    });
    out.dreams = Object.keys(out.dreamKeys).length;
    return out;
  }
  function add(item){
    if(!item || !item.type) return null;
    var s = rd();
    if(!Array.isArray(s.items)) s.items = [];
    var it = {
      id: item.id || ('fv_' + Date.now().toString(36) + Math.floor(Math.random() * 90 + 10)),
      type:item.type, dreamKey:String(item.dreamKey || ''),
      dreamName:item.dreamName || item.dreamKey || '梦角',
      title:item.title || '未命名收藏', subtitle:item.subtitle || '',
      text:item.text || item.title || '', meta:item.meta || {}, ts:Date.now()
    };
    s.items.unshift(it);
    wr(s);
    return it;
  }
  function remove(id){
    var s = rd();
    s.items = (s.items || []).filter(function(x){ return x && x.id !== id; });
    wr(s);
  }
  function removeMany(ids){
    var del = {};
    (ids || []).forEach(function(id){ del[id] = 1; });
    var s = rd();
    var before = (s.items || []).length;
    s.items = (s.items || []).filter(function(x){ return x && !del[x.id]; });
    wr(s);
    return before - s.items.length;
  }
  function typeLabel(t){
    return ({ music:'歌', card:'字卡', movie:'电影' })[t] || '收藏';
  }
  function typeIcon(t){
    return ({ music:'♪', card:'▤', movie:'▶' })[t] || '•';
  }
  window.WCCFav = {
    KEY: KEY, esc: esc, read: rd, ensure: ensure, all: all, forDream: forDream,
    stats: stats, add: add, remove: remove, removeMany: removeMany,
    label: typeLabel, icon: typeIcon,
    types: [{ k:'all', n:'全部' }, { k:'music', n:'歌' }, { k:'card', n:'字卡' }, { k:'movie', n:'电影' }]
  };
})();
