/* 本地音乐元信息：优先读 MP3 ID3v2（标题/歌手/专辑/封面/歌词），
   读不到时退回文件名；页面再拿标题去在线匹配封面和歌词。 */
(function(){
  'use strict';
  function syncsafe(n){ return ((n & 0x7f) << 21) | (((n >> 8) & 0x7f) << 14) | (((n >> 16) & 0x7f) << 7) | ((n >> 24) & 0x7f); }
  function u32(b, o){ return (b[o] << 24) | (b[o+1] << 16) | (b[o+2] << 8) | b[o+3]; }
  function decodeText(bytes, enc){
    if (!bytes || !bytes.length) return '';
    try{
      if (enc === 1) {
        var be = bytes[0] === 0xFE && bytes[1] === 0xFF;
        var codes = [];
        for (var i = 0; i + 1 < bytes.length; i += 2) {
          codes.push(be ? (bytes[i] << 8 | bytes[i+1]) : (bytes[i+1] << 8 | bytes[i]));
        }
        return String.fromCharCode.apply(null, codes);
      }
      if (enc === 2) {
        var codes2 = [];
        for (var j = 0; j + 1 < bytes.length; j += 2) codes2.push(bytes[j] << 8 | bytes[j+1]);
        return String.fromCharCode.apply(null, codes2);
      }
      if (enc === 3) return new TextDecoder('utf-8').decode(bytes);
      return new TextDecoder('iso-8859-1').decode(bytes);
    }catch(e){
      try{ return new TextDecoder('utf-8').decode(bytes); }catch(e2){ return ''; }
    }
  }
  function splitNull(bytes, start){
    var i = start;
    while (i < bytes.length && bytes[i] !== 0) i++;
    return { head: bytes.subarray(start, i), next: i + 1 };
  }
  function readId3(buf){
    var b = new Uint8Array(buf);
    if (b.length < 10 || String.fromCharCode(b[0], b[1], b[2]) !== 'ID3') return null;
    var ver = b[3];
    var flags = b[5];
    var size = syncsafe(u32(b, 6));
    var end = Math.min(b.length, 10 + size);
    var p = 10;
    if (flags & 0x40) p += 4 + u32(b, p); /* extended header */
    var out = { title:'', artist:'', album:'', cover:null, lyrics:'' };
    function readFrame(id, data, frameVer){
      if (!id) return;
      var enc = data[0];
      var body = data.subarray(1);
      if (id === 'TIT2' || id === 'TT2') out.title = decodeText(body, enc);
      else if (id === 'TPE1' || id === 'TP1') out.artist = decodeText(body, enc);
      else if (id === 'TALB' || id === 'TAL') out.album = decodeText(body, enc);
      else if (id === 'USLT' || id === 'ULT') {
        var lang = body.subarray(0, 3);
        var d = splitNull(body, 3);
        out.lyrics = decodeText(body.subarray(d.next), enc);
      } else if (id === 'APIC' || id === 'PIC') {
        var m = splitNull(body, 0); /* mime */
        var mime = decodeText(m.head, 0) || 'image/jpeg';
        var rest;
        if (id === 'PIC') {
          rest = body.subarray(6);
          mime = 'image/' + (decodeText(body.subarray(1, 4), 0).toLowerCase() || 'jpeg');
        } else {
          var dsc = splitNull(body, m.next);
          rest = body.subarray(dsc.next);
        }
        out.cover = { mime: mime, bytes: rest };
      }
    }
    while (p + (ver === 2 ? 6 : 10) < end) {
      var id, fsize, fflags = 0;
      if (ver === 2) {
        id = String.fromCharCode(b[p], b[p+1], b[p+2]);
        fsize = b[p+3] << 16 | b[p+4] << 8 | b[p+5];
        p += 6;
      } else {
        id = String.fromCharCode(b[p], b[p+1], b[p+2], b[p+3]);
        if (!/^[A-Z0-9]{4}$/.test(id)) break;
        fsize = ver >= 4 ? syncsafe(u32(b, p + 4)) : u32(b, p + 4);
        fflags = b[p+9];
        p += 10;
      }
      if (!fsize || p + fsize > end) break;
      var data = b.subarray(p, p + fsize);
      p += fsize;
      if (id === 'APIC' || id === 'PIC' || id === 'TIT2' || id === 'TT2' || id === 'TPE1' || id === 'TP1' || id === 'TALB' || id === 'TAL' || id === 'USLT' || id === 'ULT') {
        try{ readFrame(id, data, ver); }catch(e){}
      }
    }
    if ((!out.title || !out.artist) && b.length > 128) {
      var v1 = b.subarray(b.length - 128);
      if (String.fromCharCode(v1[0], v1[1], v1[2]) === 'TAG') {
        if (!out.title) out.title = decodeText(v1.subarray(3, 33), 0).trim();
        if (!out.artist) out.artist = decodeText(v1.subarray(33, 63), 0).trim();
        if (!out.album) out.album = decodeText(v1.subarray(63, 93), 0).trim();
      }
    }
    return out;
  }
  function coverData(cover){
    if (!cover || !cover.bytes || !cover.bytes.length) return Promise.resolve('');
    var blob;
    try{ blob = new Blob([cover.bytes], { type: cover.mime || 'image/jpeg' }); }catch(e){ return Promise.resolve(''); }
    var url = URL.createObjectURL(blob);
    return new Promise(function(resolve){
      var img = new Image();
      img.onload = function(){
        try{
          var max = 360, w = img.width, h = img.height;
          var s = Math.min(1, max / Math.max(w, h));
          var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.82));
        }catch(e){ resolve(''); }
        URL.revokeObjectURL(url);
      };
      img.onerror = function(){ URL.revokeObjectURL(url); resolve(''); };
      img.src = url;
    });
  }
  function parse(file){
    var name = String(file && file.name || '本地音乐').replace(/\.[^.]+$/, '');
    if (!file || !/\.mp3$/i.test(file.name || '') || !file.arrayBuffer) {
      return Promise.resolve({ title:name, artist:'本地音乐', album:'', cover:'', lyrics:'', hasTag:false });
    }
    return file.arrayBuffer().then(function(buf){
      var tag = readId3(buf) || {};
      return coverData(tag.cover).then(function(cover){
        return {
          title: String(tag.title || name).trim(),
          artist: String(tag.artist || '本地音乐').trim(),
          album: String(tag.album || '').trim(),
          cover: cover || '',
          lyrics: String(tag.lyrics || '').trim(),
          hasTag: !!(tag.title || tag.artist || tag.cover || tag.lyrics)
        };
      });
    }).catch(function(){ return { title:name, artist:'本地音乐', album:'', cover:'', lyrics:'', hasTag:false }; });
  }
  window.WCCLocalMeta = { parse: parse, readId3: function(file){
    return file.arrayBuffer().then(function(b){ var t = readId3(b) || {}; return { title:t.title, artist:t.artist, album:t.album, lyrics:t.lyrics, hasCover:!!t.cover }; });
  } };
})();
