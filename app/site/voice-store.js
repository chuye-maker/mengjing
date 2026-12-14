/* 本地音色仓库：元信息放 localStorage，音频样本与合成结果放 IndexedDB
   每个角色可以保存多条音色，默认音色只克隆一次，后续反复复用。 */
(function () {
  'use strict';
  var DB = 'wcc_voice_db_v1';
  var STORE = 'assets';
  var PROFILE_KEY = 'wcc_voice_profiles_v1';

  function open() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function lsKey(key) { return 'wcc_voice_blob_' + key; }
  function putLS(key, blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        try { localStorage.setItem(lsKey(key), fr.result); resolve(key); }
        catch (e) { reject(e); }
      };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }
  function getLS(key) {
    var data = null;
    try { data = localStorage.getItem(lsKey(key)); } catch (e) {}
    if (!data) return Promise.resolve(null);
    return fetch(data).then(function (r) { return r.blob(); }).catch(function () { return null; });
  }
  function put(key, blob) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(blob, key);
        tx.oncomplete = function () { resolve(key); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      /* file:// 或隐私模式禁用 IndexedDB 时，退回 localStorage 的 dataURL 存储 */
      return putLS(key, blob);
    });
  }
  function get(key) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readonly');
        var req = tx.objectStore(STORE).get(key);
        req.onsuccess = function () {
          if (req.result) return resolve(req.result);
          getLS(key).then(resolve);
        };
        req.onerror = function () { getLS(key).then(resolve); };
      });
    }).catch(function () { return getLS(key); });
  }
  function del(key) {
    return Promise.all([
      open().then(function (db) {
        return new Promise(function (resolve) {
          var tx = db.transaction(STORE, 'readwrite');
          tx.objectStore(STORE).delete(key);
          tx.oncomplete = function () { resolve(); };
        });
      }).catch(function () {}),
      getLS(key).then(function () { try { localStorage.removeItem(lsKey(key)); } catch (e) {} })
    ]);
  }

  function profiles() {
    try { var v = JSON.parse(localStorage.getItem(PROFILE_KEY) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function saveProfiles(list) {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(list || [])); } catch (e) {}
  }

  function list(charKey) {
    return listProfiles(charKey);
  }
  function listProfiles(charKey) {
    var all = profiles();
    if (!charKey) return all;
    return all.filter(function (p) { return p.charKey === charKey; });
  }
  function remove(profileId) {
    var arr = profiles();
    var victim = arr.filter(function (p) { return p.id === profileId; })[0];
    if (victim && victim.sampleKey) del(victim.sampleKey);
    var rest = arr.filter(function (p) { return p.id !== profileId; });
    /* 删掉默认音色后，把同角色的下一条补成默认，避免选择器没有默认项 */
    if (victim && victim.isDefault) {
      var next = rest.filter(function (p) { return p.charKey === victim.charKey; })[0];
      if (next) next.isDefault = true;
    }
    saveProfiles(rest);
  }
  function upsert(p) {
    var arr = profiles();
    var i = arr.findIndex(function (x) { return x.id === p.id; });
    if (i > -1) arr[i] = p; else arr.push(p);
    saveProfiles(arr);
  }

  /* 统一转成 16k 单声道 WAV，IndexTTS 对参考音频更稳 */
  function toWav(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var a = new Audio();
      a.preload = 'metadata';
      a.src = url;
      a.onerror = function () { URL.revokeObjectURL(url); reject(new Error('音频解码失败')); };
      a.onloadedmetadata = function () {
        var actx = new (window.AudioContext || window.webkitAudioContext)();
        fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
          return actx.decodeAudioData(buf);
        }).then(function (audioBuf) {
          var ch = audioBuf.numberOfChannels > 1 ? 2 : 1;
          var len = audioBuf.length;
          var mono = new Float32Array(len);
          var c0 = audioBuf.getChannelData(0);
          if (ch === 2) {
            var c1 = audioBuf.getChannelData(1);
            for (var i = 0; i < len; i++) mono[i] = (c0[i] + c1[i]) / 2;
          } else {
            mono.set(c0);
          }
          var sr = audioBuf.sampleRate || 48000;
          var out = new ArrayBuffer(44 + len * 2);
          var view = new DataView(out);
          function str(off, s) { for (var j = 0; j < s.length; j++) view.setUint8(off + j, s.charCodeAt(j)); }
          str(0, 'RIFF'); view.setUint32(4, 36 + len * 2, true); str(8, 'WAVE');
          str(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
          view.setUint16(22, 1, true); view.setUint32(24, sr, true);
          view.setUint32(28, sr * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
          str(36, 'data'); view.setUint32(40, len * 2, true);
          var off = 44;
          for (var k = 0; k < len; k++, off += 2) {
            var s = Math.max(-1, Math.min(1, mono[k]));
            view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
          }
          URL.revokeObjectURL(url);
          actx.close();
          resolve(new Blob([view], { type: 'audio/wav' }));
        }).catch(function (e) { URL.revokeObjectURL(url); reject(e); });
      };
    });
  }

  window.VoiceDB = { put: put, get: get, del: del, toWav: toWav };
  window.VoiceProfiles = {
    KEY: PROFILE_KEY,
    all: profiles,
    list: listProfiles,
    byChar: listProfiles,
    save: saveProfiles,
    upsert: upsert,
    remove: remove
  };
})();
