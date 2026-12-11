/* 梦境字卡 · 梦角相册
   聊天里发给梦角的图片/视频会自动归档；按梦角分类保存到 IndexedDB。
   DB: wcc_album_db / store: items (id keyPath, index char) */
(function () {
  'use strict';
  var DB = null;
  function open() {
    if (DB) return Promise.resolve(DB);
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open('wcc_album_db', 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('items')) {
          var st = db.createObjectStore('items', { keyPath: 'id' });
          st.createIndex('char', 'char', { unique: false });
        }
      };
      req.onsuccess = function () { DB = req.result; resolve(DB); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction('items', mode);
        var st = t.objectStore('items');
        var out = fn(st);
        t.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { reject(t.error); };
      });
    });
  }
  function all() {
    return tx('readonly', function (st) { return st.getAll(); }).catch(function () { return []; });
  }
  function add(char, msg) {
    if (!char || !msg) return Promise.resolve(null);
    var type = msg.type === 'video' ? 'video' : 'image';
    var src = msg.src || msg.url || '';
    if (!src) return Promise.resolve(null);
    var item = {
      id: 'a_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      char: String(char), type: type, name: msg.name || '',
      ts: msg.ts || Date.now(), poster: msg.poster || '', source: msg.source || 'chat'
    };
    if (/^data:/.test(src) || /^http/.test(src)) {
      item.src = src;
    } else {
      /* blob: 地址在刷新后会失效，把真实二进制存进 IndexedDB */
      return fetch(src).then(function (r) { return r.blob(); }).then(function (blob) {
        item.blob = blob;
        return tx('readwrite', function (st) { st.put(item); });
      }).then(function () { return item; }).catch(function () { return null; });
    }
    return tx('readwrite', function (st) { st.put(item); }).then(function () { return item; });
  }
  function remove(id) {
    return tx('readwrite', function (st) { st.delete(id); });
  }
  function clearChar(char) {
    return all().then(function (list) {
      var t = list.filter(function (x) { return x.char === char; });
      return Promise.all(t.map(function (x) { return remove(x.id); }));
    });
  }
  function urlOf(item) {
    if (item.src) return item.src;
    if (item.blob) return URL.createObjectURL(item.blob);
    return '';
  }
  function listBy(char) {
    return all().then(function (list) {
      return list.filter(function (x) { return !char || x.char === char; })
        .sort(function (a, b) { return b.ts - a.ts; })
        .map(function (x) { x.url = urlOf(x); return x; });
    });
  }
  window.WCCAlbum = { add: add, all: all, listBy: listBy, remove: remove, clear: clearChar, urlOf: urlOf };
})();
