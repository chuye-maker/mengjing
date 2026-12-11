/* 拍一拍动作库
   wcc_pat_v1 = { me: ["我摸了摸他的头发", ...], dreams: { "梦角key": ["我摸了摸他的头发", ...] } }
   me   = 我的字卡库：我拍梦角时抽；
   dream= 梦角的字卡库：梦角拍我时抽。
   句子里的「我 / 他 / 你」会按发起方自动转换人称。 */
(function(){
  'use strict';
  var KEY = 'wcc_pat_v1';
  var DEFAULT = [
    '我摸了摸他的头发',
    '我轻轻碰了碰他的肩膀',
    '我拍了拍他的脸颊',
    '我把手放在他的后颈',
    '我拽了拽他的衣角',
    '我揉了揉他的发梢',
    '我靠在他的肩上',
    '我碰了碰他的指尖',
    '我摸了摸他的头',
    '我环住他的腰',
    '我亲了亲他的额头',
    '我拍了拍他的背'
  ];
  function load(){
    try{
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && typeof v === 'object') {
        if (!Array.isArray(v.me)) v.me = DEFAULT.slice();
        if (!v.dreams || typeof v.dreams !== 'object') v.dreams = {};
        return v;
      }
    }catch(e){}
    var init = { me: DEFAULT.slice(), dreams: {} };
    try{ localStorage.setItem(KEY, JSON.stringify(init)); }catch(e){}
    return init;
  }
  function save(v){ try{ localStorage.setItem(KEY, JSON.stringify(v)); }catch(e){} }
  function clean(arr){
    var out = [], seen = {};
    (arr || []).forEach(function(x){
      var s = String(x == null ? '' : x).trim().replace(/\s+/g, ' ').slice(0, 48);
      if (!s || seen[s]) return;
      seen[s] = 1; out.push(s);
    });
    return out.slice(0, 60);
  }
  function render(text, side, name){
    var s = String(text == null ? '' : text).trim();
    var dn = String(name || '梦角');
    if (!s) return '';
    if (!/我|你|他|她|TA|ta/.test(s)) {
      /* 只有部位词时也照原样补主语，不硬塞「拍了拍」 */
      return side === 'me' ? ('我' + s) : ('「' + dn + '」' + s);
    }
    if (side === 'me') {
      s = s.replace(/他|她|TA|ta/g, '「' + dn + '」');
      s = s.replace(/你/g, '「' + dn + '」');
    } else {
      s = s.replace(/我/g, '「' + dn + '」');
      s = s.replace(/他|她|TA|ta/g, '你');
    }
    return s;
  }
  var P = {
    KEY: KEY,
    DEFAULT: DEFAULT.slice(),
    get: function(who, name){
      var v = load();
      if (who === 'dream') {
        var k = String(name || '');
        if (!Array.isArray(v.dreams[k]) || !v.dreams[k].length) v.dreams[k] = DEFAULT.slice();
        return { list: v.dreams[k].slice(), fallback: !localStorage.getItem(KEY) };
      }
      return { list: v.me.slice() };
    },
    set: function(who, name, list){
      var v = load();
      var arr = clean(list);
      if (!arr.length) arr = DEFAULT.slice();
      if (who === 'dream') v.dreams[String(name || '')] = arr;
      else v.me = arr;
      save(v);
      return arr;
    },
    add: function(who, name, word){
      var v = load();
      var arr = (who === 'dream' ? (v.dreams[String(name || '')] || DEFAULT.slice()) : v.me).slice();
      var s = String(word || '').trim().replace(/\s+/g, ' ').slice(0, 48);
      if (!s) return { ok:false, message:'先写一句动作' };
      if (arr.indexOf(s) >= 0) return { ok:false, message:'这个动作已经在库里了' };
      if (arr.length >= 60) return { ok:false, message:'最多 60 句动作' };
      arr.push(s);
      if (who === 'dream') v.dreams[String(name || '')] = arr; else v.me = arr;
      save(v);
      return { ok:true, list: arr };
    },
    remove: function(who, name, word){
      var v = load();
      var arr = (who === 'dream' ? (v.dreams[String(name || '')] || DEFAULT.slice()) : v.me).slice();
      arr = arr.filter(function(x){ return x !== word; });
      if (!arr.length) return { ok:false, message:'至少保留一个动作' };
      if (who === 'dream') v.dreams[String(name || '')] = arr; else v.me = arr;
      save(v);
      return { ok:true, list: arr };
    },
    reset: function(who, name){
      var v = load();
      if (who === 'dream') v.dreams[String(name || '')] = DEFAULT.slice();
      else v.me = DEFAULT.slice();
      save(v);
      return DEFAULT.slice();
    },
    count: function(who, name){
      return P.get(who, name).list.length;
    },
    render: render
  };
  window.WCCPat = P;
})();
