/* IndexTTS-2.5 客户端（Hugging Face 官方镜像）
   ModelScope Studio 页面会作为“官方工作台”内嵌展示；真正的一键合成走同一个
   IndexTTS-2 Gradio 接口，上传参考音频 → 取回完整 wav。 */
(function () {
  'use strict';
  var BASE = 'https://indexteam-indextts-2-demo.hf.space';
  var TOKEN_KEY = 'wcc_hf_token_v1';

  function token() {
    try { return String(localStorage.getItem(TOKEN_KEY) || '').trim(); } catch (e) { return ''; }
  }
  function authHeaders(extra) {
    var h = extra || {};
    var t = token();
    if (t) h.Authorization = 'Bearer ' + t;
    return h;
  }

  function upload(blob, name) {
    var fd = new FormData();
    fd.append('files', blob, name || 'voice.wav');
    return fetch(BASE + '/gradio_api/upload', { method: 'POST', headers: authHeaders(), body: fd })
      .then(function (r) {
        if (!r.ok) throw new Error('上传失败：' + r.status);
        return r.json();
      })
      .then(function (arr) {
        if (!arr || !arr[0]) throw new Error('上传没有返回文件路径');
        return arr[0];
      });
  }

  function fileData(path, name, blob) {
    return {
      path: path,
      url: BASE + '/gradio_api/file=' + path,
      orig_name: name || 'voice.wav',
      mime_type: 'audio/wav',
      size: blob ? blob.size : 0,
      meta: { _type: 'gradio.FileData' }
    };
  }

  function parseSSE(text) {
    var blocks = String(text || '').split(/\n\n/);
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (/event:\s*error/.test(b)) {
        var em = b.match(/data:\s*(.*)/);
        var raw = (em && em[1]) || '';
        if (!raw || raw === 'null') {
          throw new Error('免费合成额度已用完。请在页面下方填写 Hugging Face 访问令牌，或打开官方工作台手动合成');
        }
        throw new Error('合成失败：' + raw);
      }
      if (/event:\s*complete/.test(b)) {
        var dm = b.match(/data:\s*(.*)/);
        if (!dm) continue;
        return JSON.parse(dm[1]);
      }
    }
    throw new Error('合成超时或没有返回结果');
  }

  function durationOf(blob) {
    return new Promise(function (resolve) {
      var u = URL.createObjectURL(blob);
      var a = new Audio();
      a.preload = 'metadata';
      a.src = u;
      a.onloadedmetadata = function () {
        var d = Math.max(1, Math.round(a.duration || 0));
        URL.revokeObjectURL(u);
        resolve(d);
      };
      a.onerror = function () { URL.revokeObjectURL(u); resolve(1); };
    });
  }

  function generate(blob, text, onStage) {
    if (!blob) return Promise.reject(new Error('缺少参考音频'));
    if (!text || !String(text).trim()) return Promise.reject(new Error('缺少要合成的文字'));
    var name = 'ref_' + Date.now() + '.wav';
    var path = null;
    onStage && onStage('正在上传音色样本…');
    return upload(blob, name)
      .then(function (p) {
        path = p;
        onStage && onStage('音色已就绪，正在合成…');
        var fd = fileData(path, name, blob);
        var data = [
          'Same as the voice reference',
          fd,
          String(text).trim(),
          fd,
          0.8,
          0, 0, 0, 0, 0, 0, 0, 0,
          '',
          false,
          120,
          true,
          0.8, 30, 0.8, 0, 3, 10, 1500
        ];
        return fetch(BASE + '/gradio_api/call/gen_single', {
          method: 'POST',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ data: data })
        });
      })
      .then(function (r) {
        if (!r.ok) throw new Error('创建合成任务失败：' + r.status);
        return r.json();
      })
      .then(function (j) {
        if (!j || !j.event_id) throw new Error('没有拿到合成任务 ID');
        onStage && onStage('模型生成中，通常 15–60 秒…');
        return fetch(BASE + '/gradio_api/call/gen_single/' + j.event_id, { headers: authHeaders() });
      })
      .then(function (r) {
        if (!r.ok) throw new Error('读取合成结果失败：' + r.status);
        return r.text().then(function (txt) {
          return txt;
        });
      })
      .then(function (txt) {
        var rows = parseSSE(txt);
        var out = Array.isArray(rows) && rows.length === 1 ? rows[0] : rows;
        if (Array.isArray(out)) out = out[0];
        if (!out) throw new Error('合成结果为空');
        var path = typeof out === 'string' ? out : (out.path || out.name || '');
        var url = (typeof out === 'object' && out.url) || (path ? BASE + '/gradio_api/file=' + path : '');
        if (!url) throw new Error('没有拿到音频地址');
        onStage && onStage('正在取回音频…');
        return fetch(url, { headers: authHeaders() }).then(function (r2) {
          if (!r2.ok) throw new Error('下载合成音频失败：' + r2.status);
          return r2.blob();
        });
      })
      .then(function (wav) {
        return durationOf(wav).then(function (dur) {
          onStage && onStage('完成');
          return { blob: wav, dur: dur };
        });
      });
  }

  /* 免登录通道：设备系统语音 / 百度公开朗读
     不是音色克隆，只是保证“不登录也能生成一条能播的语音条”。
     真克隆仍走上面的 HF/IndexTTS 通道。 */
  function localVoice(text, opts, onStage) {
    opts = opts || {};
    if (!window.WCCTTS) return Promise.reject(new Error('免登录语音组件没有加载'));
    return Promise.resolve().then(function () {
      onStage && onStage('免登录通道 · 正在准备系统语音…');
      return window.WCCTTS.refreshVoices().catch(function () { return []; });
    }).then(function () {
      if (!opts.sampleBlob || !window.WCCTTS.sampleProfile) return null;
      onStage && onStage('免登录通道 · 正在分析参考音色…');
      return window.WCCTTS.sampleProfile(opts.sampleBlob).catch(function () { return null; });
    }).then(function (sp) {
      var pitch = (opts.pitch || 1) * (sp && sp.pitch ? sp.pitch : 1);
      pitch = Math.max(0.7, Math.min(1.5, pitch));
      var per = opts.per != null ? opts.per : (sp && sp.gender === 'male' ? 1 : 0);
      var job = window.WCCTTS.build(text, {
        voiceName: opts.voiceName || '',
        rate: opts.rate,
        pitch: pitch,
        per: per,
        spd: opts.spd,
        lang: opts.lang || 'zh'
      });
      job.sourcePitch = sp ? sp.f0 : 0;
      job.voiceApprox = !!sp;
      onStage && onStage(job.engine === 'system' ? '免登录通道 · 系统音色已就绪' : '免登录通道 · 正在连接朗读音源');
      return job;
    });
  }

  /* 有 HF 令牌先走真克隆；没有或失败就自动落到免登录通道，不再卡在登录页 */
  function generateSmart(blob, text, profile, onStage) {
    profile = profile || {};
    var wantHf = !!token() && profile.engine !== 'free';
    if (!wantHf) return localVoice(text, {
      voiceName: profile.systemVoice || '',
      rate: profile.rate || 1,
      pitch: profile.pitch || 1,
      per: profile.baiduPer != null ? profile.baiduPer : null,
      spd: profile.baiduSpd || 5,
      lang: profile.lang || 'zh',
      sampleBlob: blob
    }, onStage);
    onStage && onStage('正在走 HF 真克隆通道…');
    return generate(blob, text, onStage).catch(function (err) {
      onStage && onStage('HF 通道不可用，自动切到免登录通道…');
      return localVoice(text, {
        voiceName: profile.systemVoice || '',
        rate: profile.rate || 1,
        pitch: profile.pitch || 1,
        per: profile.baiduPer != null ? profile.baiduPer : null,
        spd: profile.baiduSpd || 5,
        lang: profile.lang || 'zh',
        sampleBlob: blob
      }, onStage);
    });
  }

  window.IndexTTS = {
    BASE: BASE,
    STUDIO: 'https://modelscope.cn/studios/IndexTeam/IndexTTS-2.5',
    STUDIO_RUN: 'https://indexteam-indextts-2-5.ms.show',
    generate: generate,
    local: localVoice,
    smart: generateSmart
  };
})();
