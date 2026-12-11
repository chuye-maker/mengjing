/* 本地音乐仓库：把上传的音频文件存进 IndexedDB，
   页面跳转后仍然能通过 idb://key 取回，不会再出现 blob: 失效导致跨页停播。 */
(function(){
  'use strict';
  var DB_NAME = 'wcc_music_db_v1', STORE = 'files', dbp = null;
  function open(){
    if (dbp) return dbp;
    dbp = new Promise(function(resolve, reject){
      if (!window.indexedDB) { reject(new Error('no indexeddb')); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function(){
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function(){ resolve(req.result); };
      req.onerror = function(){ reject(req.error || new Error('indexeddb error')); };
    });
    return dbp;
  }
  function tx(mode, fn){
    return open().then(function(db){
      return new Promise(function(resolve, reject){
        var t = db.transaction(STORE, mode);
        var s = t.objectStore(STORE);
        var r = fn(s);
        t.oncomplete = function(){ resolve(r && r.result !== undefined ? r.result : true); };
        t.onerror = function(){ reject(t.error || new Error('tx error')); };
      });
    });
  }
  var M = {
    available: !!window.indexedDB,
    put: function(key, blob){ return tx('readwrite', function(s){ return s.put(blob, key); }); },
    get: function(key){ return tx('readonly', function(s){ return s.get(key); }); },
    del: function(key){ return tx('readwrite', function(s){ return s.delete(key); }); },
    key: function(id){ return 'local_' + id; },
    /* 把卡里的 src 还原成浏览器能播的 URL；成功时带上 revoke 回调 */
    resolve: function(song){
      if (!song) return Promise.resolve({ src: '', revoke: null });
      var src = String(song.src || '');
      if (src.indexOf('idb://') !== 0) return Promise.resolve({ src: src, revoke: null });
      var key = src.slice(6);
      return M.get(key).then(function(blob){
        if (!blob) throw new Error('missing');
        var url = URL.createObjectURL(blob);
        return { src: url, revoke: function(){ try{ URL.revokeObjectURL(url); }catch(e){} } };
      });
    }
  };
  window.WCCMusicDB = M;
})();
