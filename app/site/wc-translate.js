/* 字卡翻译库 · 联网翻译（第52轮重写）
   上一版把 Google 端点放在第一位，而它在国内经常是直接黑洞（不等 20 秒超时不会降级），
   结果就是「翻译全部」半天没反应、自动翻译看着像没生效。
   这一版：
     1) MyMemory（国内可通）放第一，Google 放第二，两边都限时 5 秒，绝不长时间挂住；
     2) 语言对按源语言自动拼（zh-CN|en 还是 en|zh-CN），不再把英文当中文翻；
     3) 结果质量闸门 + 本地缓存，烂结果直接丢弃，由调用方决定是否手写。 */
(function () {
  'use strict';

  var NAME = { en:'英语', ja:'日语', ko:'韩语', fr:'法语', de:'德语', es:'西班牙语', ru:'俄语' };
  var MM = { en:'en', ja:'ja', ko:'ko', fr:'fr', de:'de', es:'es', ru:'ru', zh:'zh-CN' };
  var CACHE_KEY = 'wcc_tx_cache';
  var mem = null;

  function cjkCount(s) { return (String(s || '').match(/[\u4e00-\u9fa5]/g) || []).length; }
  function kanaCount(s) { return (String(s || '').match(/[\u3040-\u30ff]/g) || []).length; }
  function hangulCount(s) { return (String(s || '').match(/[\uac00-\ud7af]/g) || []).length; }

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
    if (keys.length > 1200) keys.slice(0, 300).forEach(function (x) { delete c[x]; });
    c[k] = v;
    cacheDirty = true;
    clearTimeout(cacheSet._t);
    cacheSet._t = setTimeout(function () {
      if (!cacheDirty) return;
      cacheDirty = false;
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch (e) {}
    }, 600);
  }

  /* 第52轮：用户手改过的译文要能「记一辈子」。
     说明：公共免费翻译源只剩 MyMemory 一家（Google 国内不通、有道旧接口已废、几个第三方站全挂），
     机器译文难免生硬；所以这里再叠一层「用户记忆库」——凡是你在翻译库里手改过的一句，
     以后这句再生出来，直接用你改过的版本，不会再被机器覆盖成乱七八糟的样子。 */
  var UTM_KEY = 'wcc_utx';
  var utmMem = null;
  function utmLoad() {
    if (utmMem) return utmMem;
    utmMem = {};
    try { var raw = localStorage.getItem(UTM_KEY); if (raw) utmMem = JSON.parse(raw) || {}; } catch (e) { utmMem = {}; }
    return utmMem;
  }
  function utmKey(t) {
    return String(t == null ? '' : t).trim().replace(/\s+/g, ' ').replace(/[.!?。！？]+$/, '').toLowerCase();
  }
  function utmGet(text, lang) {
    var m = utmLoad(), k = utmKey(text);
    if (!k) return '';
    var e = m[k];
    return (e && e[lang]) ? String(e[lang]) : '';
  }
  function utmSet(text, lang, out) {
    var k = utmKey(text), v = String(out == null ? '' : out).trim();
    if (!k || !v || !lang) return;
    var m = utmLoad();
    m[k] = m[k] || {};
    m[k][lang] = v;
    var ks = Object.keys(m);
    if (ks.length > 1500) { ks.slice(0, 300).forEach(function (x) { delete m[x]; }); }
    try { localStorage.setItem(UTM_KEY, JSON.stringify(m)); } catch (e) {}
  }

  /* 质量闸门：目标语言里混进大量汉字/假名/谚文，或原样返回，一律判不合格 */
  function accept(src, out, lang) {
    var o = String(out || '').trim();
    if (!o) return false;
    if (o === String(src || '').trim()) return false;
    if (lang !== 'zh') {
      var cn = cjkCount(o), kn = kanaCount(o), hg = hangulCount(o);
      var bad = lang === 'ja' ? (cn + hg) : lang === 'ko' ? (cn + kn) : (cn + kn + hg);
      if (bad > 2 && bad / o.length > 0.15) return false;
    }
    if (o.length > Math.max(60, String(src).length * 8)) return false;
    return true;
  }

  function unescapeHtml(s) {
    return String(s || '')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  }

  /* 单个请求限时，避免某个域被墙时一直挂着 */
  function timedFetch(url, ms) {
    return new Promise(function (resolve, reject) {
      var ctrl = null;
      try { ctrl = new AbortController(); } catch (e) { ctrl = null; }
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        try { if (ctrl) ctrl.abort(); } catch (e) {}
        reject(new Error('timeout'));
      }, ms || 5000);
      var opt = { cache: 'no-store' };
      if (ctrl) opt.signal = ctrl.signal;
      fetch(url, opt).then(function (r) {
        if (done) return;
        clearTimeout(timer);
        done = true;
        resolve(r);
      }, function (e) {
        if (done) return;
        clearTimeout(timer);
        done = true;
        reject(e);
      });
    });
  }

  function viaMyMemory(text, from, to) {
    var pair = (MM[from] || 'zh-CN') + '|' + (MM[to] || 'en');
    var u = 'https://api.mymemory.translated.net/get?q=' +
      encodeURIComponent(String(text).slice(0, 480)) + '&langpair=' + encodeURIComponent(pair);
    return timedFetch(u, 5000).then(function (r) {
      if (!r.ok) throw new Error('mm ' + r.status);
      return r.json();
    }).then(function (j) {
      var t = j && j.responseData && j.responseData.translatedText;
      if (!t || j.responseStatus !== 200) throw new Error('empty');
      return unescapeHtml(t);
    });
  }

  function viaGoogle(text, from, to) {
    var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t' +
      '&sl=' + encodeURIComponent(MM[from] || 'auto') + '&tl=' + encodeURIComponent(MM[to] || 'en') +
      '&q=' + encodeURIComponent(String(text).slice(0, 1800));
    return timedFetch(url, 5000).then(function (r) {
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

  /**
   * 单条翻译：自动识别源语言，中文↔外语双向。
   * 全部引擎都不合格时 reject，由调用方决定（留白 / 手写 / 本地兜底）。
   */
  function online(text, lang) {
    var src = String(text == null ? '' : text).trim();
    var target = lang === 'zh' ? 'zh' : lang;
    if (!src) return Promise.resolve('');
    if (/^\[[^\]]+\]$/.test(src)) return Promise.resolve(src);

    var from = detectLang(src);
    if (from === target) return Promise.resolve(src);

    /* 你自己改过的译文优先于任何机器结果 */
    var mine = utmGet(src, target);
    if (mine) return Promise.resolve(mine);

    var ck = from + '>' + target + '|' + src;
    var hit = cacheGet(ck);
    if (hit) return Promise.resolve(hit);

    function ok(v) {
      if (!accept(src, v, target)) throw new Error('bad result');
      cacheSet(ck, v);
      return v;
    }
    return viaMyMemory(src, from, target)
      .then(ok)
      .catch(function () {
        return viaGoogle(src, from, target).then(ok);
      });
  }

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
    detect: detectLang,
    online: online,
    onlineBatch: onlineBatch,
    utmGet: utmGet,
    utmSet: utmSet,
    async: async function (text, lang, fallback) {
      try { return await online(text, lang); }
      catch (e) {
        if (typeof fallback === 'function') return fallback(text, lang);
        throw e;
      }
    }
  };
})();