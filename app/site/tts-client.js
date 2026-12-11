/* 免登录语音通道
   优先用设备自带的系统语音（SpeechSynthesis，不联网、不需要令牌）；
   设备没有中文系统音色时，回落到百度公开朗读接口的远程音频地址。
   注意：这一通道是“标准音色”，不是音色克隆。真克隆仍走 HF 令牌。 */
(function () {
  'use strict';
  var synth = window.speechSynthesis || null;
  var current = null;

  function norm(s) { return String(s == null ? '' : s); }

  function voices() {
    if (!synth) return [];
    var all = [];
    try { all = synth.getVoices() || []; } catch (e) { all = []; }
    if (!all.length) return [];
    return all.map(function (v, i) {
      return {
        name: v.name || ('voice-' + i),
        label: (v.name || '系统音色') + (v.lang ? ' · ' + v.lang : ''),
        lang: v.lang || '',
        local: !!v.localService
      };
    });
  }

  function refreshVoices() {
    if (!synth) return Promise.resolve([]);
    var now = voices();
    if (now.length) return Promise.resolve(now);
    return new Promise(function (resolve) {
      var done = false;
      function finish() { if (done) return; done = true; resolve(voices()); }
      try { synth.addEventListener('voiceschanged', finish, { once: true }); } catch (e) {}
      setTimeout(finish, 800);
    });
  }

  function rawVoices() {
    try { return (synth && synth.getVoices()) || []; } catch (e) { return []; }
  }
  function pickVoice(name, lang) {
    var raw = rawVoices();
    var want = String(lang || 'zh').toLowerCase();
    var byLang = raw.filter(function (v) { return String(v.lang || '').toLowerCase().indexOf(want) === 0; });
    var pool = byLang.length ? byLang : raw.filter(function (v) { return /^zh/i.test(v.lang || ''); });
    if (!pool.length) pool = raw;
    if (name) {
      var hit = pool.filter(function (v) { return (v.name || '') === name; })[0];
      if (hit) return hit;
    }
    return pool[0] || null;
  }

  function stop() {
    if (current) {
      try { current.onend = null; current.onerror = null; } catch (e) {}
      current = null;
    }
    if (synth) { try { synth.cancel(); } catch (e) {} }
  }

  /* 用系统语音朗读；返回 Promise，朗读结束后 resolve */
  function speak(text, opts, onend) {
    opts = opts || {};
    var body = norm(text).trim();
    if (!body) return Promise.reject(new Error('缺少要朗读的文字'));
    if (!synth) return Promise.reject(new Error('当前浏览器没有系统语音'));
    stop();
    return new Promise(function (resolve, reject) {
      var u = new SpeechSynthesisUtterance(body);
      var v = pickVoice(opts.voiceName, opts.lang);
      if (v) { u.voice = v; u.lang = v.lang || 'zh-CN'; }
      else u.lang = ({ en:'en-US', ja:'ja-JP', ko:'ko-KR', yue:'zh-HK' })[String(opts.lang||'zh').toLowerCase()] || 'zh-CN';
      var rate = Number(opts.rate);
      if (!isFinite(rate) || rate <= 0) rate = 1;
      u.rate = Math.max(0.5, Math.min(2, rate));
      var pitch = Number(opts.pitch);
      u.pitch = isFinite(pitch) && pitch > 0 ? Math.max(0.5, Math.min(2, pitch)) : 1;
      current = u;
      var settled = false;
      function done() {
        if (settled) return;
        settled = true;
        if (current === u) current = null;
        if (onend) { try { onend(); } catch (e) {} }
        resolve(true);
      }
      u.onend = done;
      u.onerror = function (e) {
        if (settled) return;
        settled = true;
        if (current === u) current = null;
        if (onend) { try { onend(); } catch (e2) {} }
        reject(new Error('系统语音播放失败：' + ((e && e.error) || 'unknown')));
      };
      try {
        synth.speak(u);
        /* 有些 WebView 会卡在 paused，轻推一下 */
        setTimeout(function () { try { if (synth.paused) synth.resume(); } catch (e) {} }, 120);
      } catch (err) {
        settled = true;
        if (current === u) current = null;
        reject(err);
      }
    });
  }

  /* 百度公开朗读地址：只作为设备没有系统语音时的兜底；可直接交给 <audio> 播放 */
  var BAIDU_VOICES = {
    'baidu-female': { per: 0, label: '温柔女声' },
    'baidu-male': { per: 1, label: '清冷男声' },
    'baidu-story': { per: 3, label: '叙事男声' },
    'baidu-girl': { per: 4, label: '少女音' }
  };
  function baiduUrl(text, opts) {
    opts = opts || {};
    var per = opts.per;
    if (per == null) per = 0;
    var spd = Number(opts.spd);
    if (!isFinite(spd)) spd = 5;
    var lan = String(opts.lan || 'zh').toLowerCase();
    if (lan !== 'zh' && lan !== 'en' && lan !== 'ja' && lan !== 'ko' && lan !== 'yue') lan = 'zh';
    var baiduLan = lan === 'ja' ? 'jp' : (lan === 'ko' ? 'kor' : (lan === 'yue' ? 'yue' : lan));
    return 'https://fanyi.baidu.com/gettts?lan=' + baiduLan + '&text=' + encodeURIComponent(norm(text).trim()) +
      '&spd=' + Math.max(2, Math.min(8, Math.round(spd))) + '&source=web&per=' + per;
  }

  function estimate(text) {
    var n = norm(text).replace(/\s+/g, '').length;
    return Math.max(1, Math.round(n / 4.2));
  }

  /* 从参考音频里估一个基频，用来给系统语音做“音高近似”。
     这不是声纹克隆：只取平均音高，让同一个角色每次听起来更接近样本。 */
  function sampleProfile(blob) {
    return new Promise(function (resolve) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !blob) { resolve(null); return; }
      var ctx = null;
      try { ctx = new AC(); } catch (e) { resolve(null); return; }
      var settled = false;
      var timer = setTimeout(function () { finish(null); }, 3500);
      function finish(res) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { ctx.close(); } catch (e) {}
        resolve(res);
      }
      function fail() { finish(null); }
      function analyse(ab) {
        try {
          var sr = ab.sampleRate, ch = ab.getChannelData(0);
          var dsr = 8000, step = Math.max(1, Math.floor(sr / dsr));
          var seg = Math.min(ch.length, Math.floor(sr * 0.9));
          var start = Math.max(0, Math.floor((ch.length - seg) * 0.45));
          var n = Math.floor(seg / step), x = new Float32Array(n), i;
          for (i = 0; i < n; i++) x[i] = ch[start + i * step] || 0;
          var mean = 0; for (i = 0; i < n; i++) mean += x[i];
          mean /= (n || 1);
          for (i = 0; i < n; i++) x[i] -= mean;
          var fs = 512, hop = 256, f0s = [];
          for (var p = 0; p + fs < n; p += hop) {
            var rms = 0; for (i = 0; i < fs; i++) rms += x[p + i] * x[p + i];
            rms = Math.sqrt(rms / fs);
            if (rms < 0.006) continue;
            var r0 = 0; for (i = 0; i < fs; i++) r0 += x[p + i] * x[p + i];
            if (!r0) continue;
            var best = 0, bestLag = 0, lag;
            for (lag = 20; lag <= 160; lag++) {
              var s = 0;
              for (i = 0; i + lag < fs; i++) s += x[p + i] * x[p + i + lag];
              var score = s / r0;
              if (score > best) { best = score; bestLag = lag; }
            }
            if (best > 0.42 && bestLag) f0s.push(dsr / bestLag);
          }
          if (!f0s.length) { finish(null); return; }
          f0s.sort(function (a, b) { return a - b; });
          var f0 = f0s[Math.floor(f0s.length / 2)];
          var pitch = Math.max(0.7, Math.min(1.45, Math.pow(f0 / 200, 0.36)));
          finish({ f0: Math.round(f0), pitch: Math.round(pitch * 100) / 100, gender: f0 < 165 ? 'male' : 'female' });
        } catch (e) { finish(null); }
      }
      function decode(buf) {
        var p;
        try { p = ctx.decodeAudioData(buf); } catch (e) { fail(); return; }
        if (p && p.then) p.then(analyse, fail);
        else {
          try {
            ctx.decodeAudioData(buf,
              function (ab) { analyse(ab); },
              function () { fail(); });
          } catch (e) { fail(); }
        }
      }
      if (blob.arrayBuffer) blob.arrayBuffer().then(decode, fail);
      else fail();
    });
  }

  /* 生成一份可播放的语音任务：有系统语音用系统语音，否则用百度远程音频 */
  function build(text, opts) {
    opts = opts || {};
    var body = norm(text).trim();
    if (!body) throw new Error('缺少要合成的文字');
    var lang = String(opts.lang || 'zh').toLowerCase();
    var vs = voices();
    var hasLang = vs.some(function (v) { return String(v.lang || '').toLowerCase().indexOf(lang === 'zh' ? 'zh' : lang) === 0; });
    if (synth && (hasLang || opts.forceSystem)) {
      var v = pickVoice(opts.voiceName, lang);
      return {
        engine: 'system',
        text: body,
        lang: lang,
        voiceName: v ? v.name : '',
        voiceLabel: v ? v.label : ('系统默认 ' + lang),
        rate: Number(opts.rate) || 1,
        pitch: Number(opts.pitch) || 1,
        dur: estimate(body)
      };
    }
    var per = opts.per != null ? opts.per : 0;
    return {
      engine: 'baidu',
      text: body,
      lang: lang,
      per: per,
      voiceLabel: (lang === 'zh' ? ((BAIDU_VOICES['baidu-' + (per === 4 ? 'girl' : per === 3 ? 'story' : per === 1 ? 'male' : 'female')] || {}).label || '标准女声') : ({en:'英语朗读',ja:'日语朗读',ko:'韩语朗读',yue:'粤语朗读'}[lang] || '标准女声')),
      spd: Number(opts.spd) || 5,
      url: baiduUrl(body, { per: per, spd: opts.spd, lan: lang }),
      dur: estimate(body)
    };
  }

  /* 播放一份任务（用于试听与聊天里的语音条） */
  function play(job, onend) {
    if (!job) return Promise.reject(new Error('没有语音任务'));
    if (job.engine === 'system' || (!job.url && job.text && synth)) {
      return speak(job.text, { voiceName: job.voiceName, rate: job.rate, pitch: job.pitch, lang: job.lang }, onend);
    }
    var url = job.url || (job.engine === 'baidu' ? baiduUrl(job.text, { per: job.per, spd: job.spd, lan: job.lang }) : '');
    if (!url) return Promise.reject(new Error('没有可播放的语音地址'));
    return new Promise(function (resolve, reject) {
      stop();
      var a = new Audio(url);
      current = a;
      function done() { if (onend) { try { onend(); } catch (e) {} } resolve(true); }
      a.onended = done;
      a.onerror = function () { reject(new Error('语音音频加载失败')); };
      a.play().catch(function (e) { reject(e); });
    });
  }

  window.WCCTTS = {
    available: function () { return !!synth; },
    voices: voices,
    refreshVoices: refreshVoices,
    speak: speak,
    stop: stop,
    baiduUrl: baiduUrl,
    build: build,
    play: play,
    estimate: estimate,
    sampleProfile: sampleProfile,
    BAIDU_VOICES: BAIDU_VOICES
  };
})();
