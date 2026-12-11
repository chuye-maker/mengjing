/* 字卡翻译库 · 联网翻译（第51轮重写）
   原来的实现只有 MyMemory 一个免费接口，中文短句经常被它翻得莫名其妙。
   现在改成多引擎串联：
     1) Google 免费端点（translate_a/single）——质量最好，逐句自然
     2) MyMemory —— Google 不通时兜底
     3) 都失败由调用方回落到本地意译（C.translateEx）
   同时加了：源语言自动识别、结果质量闸门、内存 + 本地缓存（批量导入/批量翻译不再重复请求）。 */
(function () {
  'use strict';

  var PAIR = {
    en: 'zh-CN|en', ja: 'zh-CN|ja', ko: 'zh-CN|ko',
    fr: 'zh-CN|fr', de: 'zh-CN|de', es: 'zh-CN|es', ru: 'zh-CN|ru'
  };
  var NAME = { en:'英语', ja:'日语', ko:'韩语', fr:'法语', de:'德语', es:'西班牙语', ru:'俄语' };
  var GT = { en:'en', ja:'ja', ko:'ko', fr:'fr', de:'de', es:'es', ru:'ru', zh:'zh-CN' };
  var CACHE_KEY = 'wcc_tx_cache';
  var mem = null;

  function cjkCount(s) { return (String(s || '').match(/[\u4e00-\u9fa5]/g) || []).length; }
  function kanaCount(s) { return (String(s || '').match(/[\u3040-\u30ff]/g) || []).length; }
  function hangulCount(s) { return (String(s || '').match(/[\uac00-\ud7af]/g) || []).length; }

  /* 源语言粗判：中文 / 日文 / 韩文 / 其它（按拉丁处理） */
  function detectLang(s) {
    var t = String(s || '');
    if (!t) return 'zh';
    var cn = cjkCount(t), kn = kanaCount(t), hg = hangulCount(t);
    if (kn > 0 && kn >= cn) return 'ja';
    if (hg > 0 && hg >= cn) return 'ko';
    if (cn > 0) return 'zh';
    return 'en';
  }

  function loadCache() {
    if (mem) return mem;
    mem = {};
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (raw) mem = JSON.parse(raw) || {};
    } catch (e) { mem = {}; }
    return mem;
  }
  var cacheDirty = false;
  function cacheGet(k) { var c = loadCache(); return c[k]; }
  function cacheSet(k, v) {
    var c = loadCache();
    var keys = Object.keys(c);
    if (keys.length > 1200) {            /* 简单淘汰，别把 localStorage 撑爆 */
      keys.slice(0, 300).forEach(function (x) { delete c[x]; });
    }
    c[k] = v;
    cacheDirty = true;
    clearTimeout(cacheSet._t);
    cacheSet._t = setTimeout(function () {
      if (!cacheDirty) return;
      cacheDirty = false;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) {}
    }, 500);
  }

  /* 结果质量闸门：明显坏结果宁可报错让上层兜底，也不写进字卡库 */
  function accept(src, out, lang) {
    var o = String(out || '').trim();
    if (!o) return false;
    if (o === String(src || '').trim()) return false;
    if (lang !== 'zh') {
      var cn = cjkCount(o), kn = kanaCount(o), hg = hangulCount(o);
      var bad = lang === 'ja' ? (cn + hg) : lang === 'ko' ? (cn + kn) : (cn + kn + hg);
      if (bad > 2 && bad / o.length > 0.15) return false;      /* 目标语言里混进大量中日韩汉字，视为没翻 */
    }
    if (o.length > Math.max(60, String(src).length * 8)) return false;
    return true;
  }

  function unescapeHtml(s) {
    return String(s || '')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  }

  /* 引擎一：Google 免费端点 */
  function viaGoogle(text, from, to) {
    var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t' +
      '&sl=' + encodeURIComponent(from) + '&tl=' + encodeURIComponent(to) +
      '&q=' + encodeURIComponent(String(text).slice(0, 1800));
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('gt ' + r.status);
      return r.json();
    }).then(function (j) {
      if (!Array.isArray(j) || !Array.isArray(j[0])) throw new Error('gt shape');
      var s = '';
      j[0].forEach(function (seg) { if (seg && seg[0]) s += seg[0]; });
      if (!s) throw new Error('gt empty');
      return unescapeHtml(s);
    });
  }

  /* 引擎二：MyMemory */
  function viaMyMemory(text, lang) {
    var pair = PAIR[lang] || PAIR.en;
    var u = 'https://api.mymemory.translated.net/get?q=' +
      encodeURIComponent(String(text).slice(0, 480)) + '&langpair=' + encodeURIComponent(pair);
    return fetch(u, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var t = j && j.responseData && j.responseData.translatedText;
      if (!t || j.responseStatus !== 200) throw new Error('empty');
      return unescapeHtml(t);
    });
  }

  /**
   * 单条翻译。自动识别源语言，支持中文→外语、外语→中文。
   * 返回 Promise<string>；所有引擎都不合格时 reject，由调用方走本地兜底。
   */
  function online(text, lang) {
    var src = String(text == null ? '' : text).trim();
    var target = lang === 'zh' ? 'zh' : lang;
    if (!src) return Promise.resolve('');
    if (/^\[[^\]]+\]$/.test(src)) return Promise.resolve(src);

    var from = detectLang(src);
    if (from === target) return Promise.resolve(src);

    var ck = from + '>' + target + '|' + src;
    var hit = cacheGet(ck);
    if (hit) return Promise.resolve(hit);

    function ok(v) {
      if (!accept(src, v, target)) throw new Error('bad result');
      cacheSet(ck, v);
      return v;
    }
    return viaGoogle(src, GT[from] || 'auto', GT[target] || 'en')
      .then(ok)
      .catch(function () {
        return viaMyMemory(src, target === 'zh' ? 'en' : target).then(ok);
      });
  }

  /* 批量：并发 3，逐条给出结果，单条失败不影响其它 */
  function onlineBatch(list, lang) {
    var arr = (list || []).slice();
    var out = new Array(arr.length);
    var i = 0;
    function next() {
      if (i >= arr.length) return Promise.resolve(out);
      var k = i++;
      return online(arr[k], lang).then(function (v) {
        out[k] = v;
        return next();
      }, function () {
        out[k] = null;
        return next();
      });
    }
    var workers = [];
    for (var w = 0; w < 3; w++) workers.push(next());
    return Promise.all(workers).then(function () { return out; });
  }

  window.WCCTx = {
    LANGS: ['en','ja','ko','fr','de','es','ru'],
    NAME: NAME,
    PAIR: PAIR,
    detect: detectLang,
    online: online,
    onlineBatch: onlineBatch,
    async: async function (text, lang, fallback) {
      try { return await online(text, lang); }
      catch (e) {
        if (typeof fallback === 'function') return fallback(text, lang);
        throw e;
      }
    }
  };
})();