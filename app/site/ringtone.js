/* 来电铃声：系统预设（本地合成，不依赖外网）+ 用户自己上传的音频 */
(function(){
  'use strict';
  var KEY = 'wcc_ringtone_v1';
  var CUSTOM_KEY = 'wcc_ringtone_custom_v1';
  var audio = null, previewTimer = null, cache = {};

  var PRESETS = [
    { id:'chime',   name:'清铃',    desc:'两声清亮铃音，默认' },
    { id:'wood',    name:'木音',    desc:'低柔木琴，不刺耳' },
    { id:'pulse',   name:'脉冲',    desc:'短促电子音，适合夜间' },
    { id:'classic', name:'老电话',  desc:'复古双铃，像座机' },
    { id:'off',     name:'静音',    desc:'只震动，不响铃' }
  ];

  function rd(k, d){ try{ var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; }catch(e){ return d; } }
  function wr(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
  function presetById(id){ return PRESETS.filter(function(p){ return p.id === id; })[0] || PRESETS[0]; }
  function current(){
    var v = rd(KEY, { id:'chime' });
    if(v && v.id === 'custom' && rd(CUSTOM_KEY, null)) return { id:'custom', name:(v.name || '我的铃声') };
    if(v && presetById(v.id).id === v.id) return { id:v.id, name:presetById(v.id).name };
    return { id:'chime', name:'清铃' };
  }
  function setPreset(id){
    var p = presetById(id); wr(KEY, { id:p.id }); return p;
  }
  function setCustom(dataUrl, name){
    wr(CUSTOM_KEY, { data:dataUrl, name:name || '我的铃声' });
    wr(KEY, { id:'custom', name:name || '我的铃声' });
  }
  function clearCustom(){ try{ localStorage.removeItem(CUSTOM_KEY); }catch(e){} }

  /* 生成一段可循环的 WAV，避免额外音频文件与跨域问题 */
  function wavFor(id){
    if(id === 'off') return '';
    if(cache[id]) return cache[id];
    var rate = 16000, dur = 3.2, n = Math.floor(rate * dur);
    var buf = new ArrayBuffer(44 + n * 2);
    var view = new DataView(buf);
    function str(off, s){ for(var i=0;i<s.length;i++) view.setUint8(off+i, s.charCodeAt(i)); }
    str(0,'RIFF'); view.setUint32(4, 36 + n*2, true); str(8,'WAVE'); str(12,'fmt ');
    view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true);
    view.setUint32(24,rate,true); view.setUint32(28,rate*2,true); view.setUint16(32,2,true); view.setUint16(34,16,true);
    str(36,'data'); view.setUint32(40,n*2,true);
    function tone(t, freq, amp, decay){
      if(t < 0) return 0;
      var env = Math.exp(-decay * t);
      return Math.sin(2*Math.PI*freq*t) * amp * env;
    }
    for(var i=0;i<n;i++){
      var t = i / rate, s = 0;
      if(id === 'chime'){
        s += tone(t-0.02, 880, .34, 2.2) + tone(t-0.02, 1320, .18, 3.0);
        s += tone(t-0.48, 1174, .30, 2.6) + tone(t-0.48, 1760, .13, 3.4);
        s += tone(t-1.55, 880, .28, 2.2) + tone(t-1.55, 1320, .15, 3.0);
      }else if(id === 'wood'){
        s += tone(t-0.02, 523, .30, 2.8) + tone(t-0.02, 784, .12, 4.2);
        s += tone(t-0.54, 659, .26, 2.8) + tone(t-0.54, 988, .10, 4.2);
        s += tone(t-1.6, 523, .24, 2.8) + tone(t-1.6, 784, .10, 4.2);
      }else if(id === 'pulse'){
        for(var k=0;k<6;k++){
          var st = k * 0.46;
          if(t > st && t < st + 0.12) s += Math.sin(2*Math.PI*740*(t-st)) * .30 * Math.exp(-8*(t-st));
        }
      }else if(id === 'classic'){
        var on = (t % 1.6) < 0.62;
        if(on){
          s += (Math.sin(2*Math.PI*1000*t) + Math.sin(2*Math.PI*1250*t)) * .22;
          s *= 0.55 + 0.45 * Math.sin(2*Math.PI*18*t);
        }
      }
      var v = Math.max(-1, Math.min(1, s));
      view.setInt16(44 + i*2, v * 0x7fff, true);
    }
    var bytes = new Uint8Array(buf), bin = '';
    for(var j=0;j<bytes.length;j+=4096){ bin += String.fromCharCode.apply(null, bytes.subarray(j, j+4096)); }
    cache[id] = 'data:audio/wav;base64,' + btoa(bin);
    return cache[id];
  }

  function stop(){
    if(previewTimer){ clearTimeout(previewTimer); previewTimer = null; }
    if(audio){ try{ audio.pause(); audio.currentTime = 0; }catch(e){} audio = null; }
  }
  function playPref(pref, preview){
    stop();
    if(!pref || pref.id === 'off') return;
    var src = '';
    if(pref.id === 'custom'){
      var c = rd(CUSTOM_KEY, null);
      src = c && c.data ? c.data : '';
      pref = { id:'chime' };
      if(!src) src = wavFor('chime');
    }else{
      src = wavFor(pref.id);
    }
    if(!src) return;
    try{
      audio = new Audio(src);
      audio.loop = true;
      audio.volume = .92;
      var p = audio.play();
      if(p && p.catch) p.catch(function(){});
    }catch(e){ audio = null; }
    if(preview){ previewTimer = setTimeout(stop, 5200); }
  }
  function start(){
    if(window.WCCFeatures && !WCCFeatures.on('ringtone')){ stop(); return; }
    var cur = current();
    if(cur.id === 'off'){ stop(); return; }
    playPref(cur, false);
  }
  function preview(id){
    if(id === 'custom'){ playPref({ id:'custom' }, true); return; }
    playPref(presetById(id), true);
  }

  var uiOpen = false;
  function ensureCss(){
    if(document.getElementById('rtCss')) return;
    var st = document.createElement('style'); st.id = 'rtCss';
    st.textContent = '.rt-mask{position:fixed;inset:0;z-index:2200;background:rgba(0,0,0,.6);backdrop-filter:blur(8px);display:flex;align-items:flex-end;justify-content:center}'
      + '.rt-sheet{width:100%;max-width:520px;max-height:86vh;overflow:auto;background:#17181b;border-radius:20px 20px 0 0;padding:16px 18px calc(18px + env(safe-area-inset-bottom,0px));color:#e9eaed;border-top:.5px solid rgba(255,255,255,.1)}'
      + '.rt-sheet h3{margin:0 0 4px;font-size:18px;font-weight:650}'
      + '.rt-sheet p{margin:0 0 12px;font-size:11.5px;color:#8b8e95;line-height:1.7}'
      + '.rt-row{display:flex;align-items:center;gap:10px;padding:11px 0;border-bottom:.5px solid rgba(255,255,255,.07)}'
      + '.rt-row .tx{flex:1;min-width:0}.rt-row .n{font-size:13.5px;font-weight:600}.rt-row .d{font-size:10.5px;color:#8b8e95;margin-top:3px}'
      + '.rt-row .on{width:18px;color:#7fe0a8;font-size:15px;text-align:center}'
      + '.rt-row button{height:30px;padding:0 10px;border-radius:9px;border:.5px solid rgba(255,255,255,.12);background:#23252a;color:#dfe1e5;font-size:11px}'
      + '.rt-row button.pick{background:rgba(7,193,96,.16);color:#7fe0a8;border-color:rgba(7,193,96,.3)}'
      + '.rt-up{display:block;margin:14px 0 4px;padding:13px;border-radius:12px;border:.5px dashed rgba(200,168,106,.45);background:rgba(200,168,106,.05);text-align:center;font-size:12px;color:#e2c98f}'
      + '.rt-up input{display:none}'
      + '.rt-acts{display:flex;gap:8px;margin-top:14px}.rt-acts button{flex:1;height:46px;border-radius:12px;background:#23252a;color:#e9eaed;font-size:13px;border:.5px solid rgba(255,255,255,.1)}'
      + '.rt-acts .done{background:var(--c-brand);color:#fff;border:0}'
      + '.rt-tip{font-size:10.5px;color:#f5c26b;text-align:center;margin-top:8px;min-height:14px}';
    document.head.appendChild(st);
  }
  function openPicker(onDone){
    ensureCss(); stop(); stopAudio();
    var cur = current();
    var mask = document.createElement('div'); mask.className = 'rt-mask';
    function row(id, name, desc, custom){
      return '<div class="rt-row"><div class="on">' + ((custom ? cur.id === 'custom' : cur.id === id) ? '✓' : '') + '</div>'
        + '<div class="tx"><div class="n">' + escText(name) + '</div><div class="d">' + escText(desc) + '</div></div>'
        + '<button data-preview="' + id + '">试听</button>'
        + '<button class="pick" data-use="' + id + '">' + (custom ? '使用' : '使用') + '</button></div>';
    }
    function paint(){
      cur = current();
      var custom = rd(CUSTOM_KEY, null);
      var list = PRESETS.map(function(p){ return row(p.id, p.name, p.desc, false); }).join('');
      if(custom) list += row('custom', custom.name || '我的铃声', '本地上传 · 保存在这台设备', true);
      mask.querySelector('.rt-list').innerHTML = list;
      bind();
    }
    function bind(){
      mask.querySelectorAll('[data-preview]').forEach(function(b){
        b.addEventListener('click', function(){ preview(b.getAttribute('data-preview')); });
      });
      mask.querySelectorAll('[data-use]').forEach(function(b){
        b.addEventListener('click', function(){
          var id = b.getAttribute('data-use');
          if(id === 'custom'){ wr(KEY, { id:'custom', name:(rd(CUSTOM_KEY,null)||{}).name || '我的铃声' }); }
          else setPreset(id);
          stop(); paint();
          if(onDone) try{ onDone(current()); }catch(e){}
        });
      });
    }
    mask.innerHTML = '<div class="rt-sheet"><h3>来电铃声</h3><p>来电时循环播放。预设铃声由本机合成，不耗流量；也可以上传自己的音频。</p>'
      + '<div class="rt-list"></div>'
      + '<label class="rt-up">＋ 上传自己的铃声（mp3 / m4a / wav，2MB 内）<input type="file" accept="audio/*" id="rtFile"></label>'
      + '<div class="rt-tip" id="rtTip"></div>'
      + '<div class="rt-acts"><button data-close>取消</button><button class="done" data-ok>完成</button></div></div>';
    document.body.appendChild(mask);
    paint();
    var file = mask.querySelector('#rtFile');
    file.addEventListener('change', function(){
      var f = this.files && this.files[0]; if(!f) return;
      if(f.size > 2 * 1024 * 1024){ mask.querySelector('#rtTip').textContent = '文件超过 2MB，换短一点的音频'; return; }
      var fr = new FileReader();
      fr.onload = function(){
        setCustom(String(fr.result), (f.name || '我的铃声').replace(/\.(mp3|m4a|wav|ogg|aac)$/i, ''));
        mask.querySelector('#rtTip').textContent = '已上传，点「使用」生效';
        paint();
      };
      fr.onerror = function(){ mask.querySelector('#rtTip').textContent = '读不到这个音频'; };
      fr.readAsDataURL(f);
    });
    mask.addEventListener('click', function(e){
      if(e.target === mask || e.target.closest('[data-close]')){ stop(); mask.remove(); if(onDone) try{ onDone(null); }catch(err){} }
      if(e.target.closest('[data-ok]')){ stop(); mask.remove(); if(onDone) try{ onDone(current()); }catch(err){} }
    });
  }
  function escText(s){ return String(s == null ? '' : s).replace(/[<>&"]/g, function(c){ return ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'})[c]; }); }
  function stopAudio(){ stop(); }

  window.WCCRingtone = {
    PRESETS: PRESETS,
    get: current, set: setPreset, setCustom: setCustom, clearCustom: clearCustom,
    start: start, stop: stop, preview: preview, openPicker: openPicker,
    label: function(){ var c = current(); return c.id === 'off' ? '静音' : c.name; }
  };
})();
