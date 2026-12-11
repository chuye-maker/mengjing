/* 第二十轮新增：向梦角提问
   · 单选题：他只能从给定选项里挑一个
   · 多选题：可设上限，他随机挑「1 ~ 上限」个（上限不一定用满）
   · 自由回答：他从字卡库里挑一句回答
   独立文件，只在 chat.html 的加号面板挂一个入口；通过 window.__chat 与聊天页对接。 */
(function(){
  'use strict';
  var C = window.__chat;
  if(!C || typeof C.push !== 'function') return;

  var MAX_OPT = 9;         /* 选项上限 */
  var mask = null, mode = 'single', opts = [], maxPick = 2;

  function esc2(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
  function tip(t){ var el = document.getElementById('askTip'); if(el) el.textContent = t || ''; }
  function scrollBottom(){ try{ var sc = document.querySelector('.scroll'); if(sc) sc.scrollTop = sc.scrollHeight; }catch(e){} }
  function name(){ return C.name || '他'; }

  function open(){
    if(mask){ mask.remove(); mask = null; }
    mode = 'single'; maxPick = 2;
    opts = ['', ''];
    mask = document.createElement('div');
    mask.className = 'askmask';
    mask.innerHTML = '<div class="asksheet"><h4>向 ' + esc2(name()) + ' 提问</h4>'
      + '<textarea id="askQ" rows="2" placeholder="想问什么？比如：今晚想我了吗"></textarea>'
      + '<div class="askseg" id="askSeg">'
      + '<b data-m="single" class="on">单选题</b><b data-m="multi">多选题</b><b data-m="free">自由回答</b></div>'
      + '<div id="askOptWrap"></div>'
      + '<div class="askacts"><button class="c" data-c>取消</button><button class="s" data-s>提问</button></div>'
      + '<div class="asktip" id="askTip"></div></div>';
    document.body.appendChild(mask);
    paintOpts();
    mask.addEventListener('click', function(e){
      if(e.target === mask){ close(); return; }
      if(e.target.closest('[data-c]')){ close(); return; }
      var seg = e.target.closest('[data-m]');
      if(seg){ mode = seg.getAttribute('data-m'); paintOpts(); return; }
      if(e.target.closest('[data-add]')){
        if(opts.length >= MAX_OPT){ tip('最多 ' + MAX_OPT + ' 个选项'); return; }
        opts.push(''); paintOpts(); return;
      }
      var del = e.target.closest('[data-del]');
      if(del){
        var i = Number(del.getAttribute('data-del'));
        if(opts.length <= 2){ tip('至少留两个选项'); return; }
        opts.splice(i, 1); paintOpts(); return;
      }
      if(e.target.closest('[data-minus]')){ maxPick = Math.max(1, maxPick - 1); paintOpts(); return; }
      if(e.target.closest('[data-plus]')){ maxPick = Math.min(MAX_OPT, maxPick + 1); paintOpts(); return; }
      if(e.target.closest('[data-s]')){ send(); return; }
    });
    mask.addEventListener('input', function(e){
      var inp = e.target.closest('[data-oi]');
      if(inp){ opts[Number(inp.getAttribute('data-oi'))] = inp.value; }
    });
  }
  function close(){ if(mask){ mask.remove(); mask = null; } }

  function paintOpts(){
    var segEl = document.getElementById('askSeg');
    if(segEl){
      Array.prototype.forEach.call(segEl.children, function(b){
        b.className = b.getAttribute('data-m') === mode ? 'on' : '';
      });
    }
    var wrap = document.getElementById('askOptWrap');
    if(!wrap) return;
    if(mode === 'free'){
      wrap.innerHTML = '<div style="background:#fff;border-radius:10px;padding:12px;font-size:12.5px;color:#666;line-height:1.75">'
        + '不设选项，让他自己从字卡库里挑一句回答你。<br>答得好不好，全看他这会儿抽到哪张卡。</div>';
      tip('');
      return;
    }
    var rows = opts.map(function(v, i){
      return '<div class="aoe"><i>' + (mode === 'multi' ? '☑' : '◯') + '</i>'
        + '<input data-oi="' + i + '" value="' + esc2(v) + '" placeholder="选项 ' + (i + 1) + '">'
        + '<u data-del="' + i + '">✕</u></div>';
    }).join('');
    wrap.innerHTML = '<div class="askopts-edit">' + rows + '</div>'
      + '<div class="askadd" data-add>＋ 添加选项（最多 ' + MAX_OPT + ' 个，当前 ' + opts.length + ' 个）</div>'
      + (mode === 'multi'
          ? '<div class="askmax"><span>他最多能选几个</span><span class="stp">'
            + '<button data-minus>−</button><b>' + maxPick + '</b><button data-plus>＋</button></span></div>'
          : '');
    tip('');
  }

  /* 自由回答：从字卡库抽一张，取它的文本 */
  function cardAnswer(){
    var pool = [];
    try{
      var CC = window.CardCore;
      if(CC){
        var list = (CC.cards && CC.cards()) || (CC.all && CC.all()) || [];
        list.forEach(function(c){
          if(!c) return;
          if(c.type === 'text' && c.text) pool.push(String(c.text).trim());
          else if(c.type === 'voice' && (c.card || c.text)) pool.push(String(c.card || c.text).trim());
        });
      }
    }catch(e){}
    if(!pool.length){
      pool = ['让我想想……嗯，答案是你。','这种事不是一句话能答的，等我抱着你慢慢说。',
              '你猜？猜对了有奖励。','我不太会说漂亮话，但答案一直没变过。'];
    }
    var one = pool[Math.floor(Math.random() * pool.length)];
    return one.length > 60 ? one.slice(0, 58) + '…' : one;
  }

  function send(){
    var qEl = document.getElementById('askQ');
    var q = qEl ? String(qEl.value || '').trim() : '';
    if(!q){ tip('先写要问的问题'); return; }
    var list = [];
    if(mode !== 'free'){
      list = opts.map(function(v){ return String(v || '').trim(); }).filter(function(v){ return v; });
      if(list.length < 2){ tip('至少写两个不一样的选项'); return; }
      if(list.length > MAX_OPT) list = list.slice(0, MAX_OPT);
    }
    var msg = {
      type:'ask', side:'out',
      q: q.slice(0, 120),
      mode: mode,
      opts: list,
      maxPick: mode === 'multi' ? Math.min(maxPick, list.length) : 1,
      answered: false,
      answer: ''
    };
    close();
    C.push(msg);
    scrollBottom();
    var arr = C.msgs || [];
    var ref = arr.length ? arr[arr.length - 1] : msg;

    /* 他的回答 */
    setTimeout(function(){
      var ans = '';
      if(mode === 'single'){
        ans = list[Math.floor(Math.random() * list.length)];
      }else if(mode === 'multi'){
        /* 上限不是「一定选满」：随机决定选几个，1 ~ 上限 */
        var cap = Math.max(1, Math.min(msg.maxPick || 1, list.length));
        var n = 1 + Math.floor(Math.random() * cap);
        var bag = list.slice();
        var picked = [];
        for(var i = 0; i < n && bag.length; i++){
          picked.push(bag.splice(Math.floor(Math.random() * bag.length), 1)[0]);
        }
        ans = picked.join('|');
      }else{
        ans = cardAnswer();
      }
      ref.answer = ans;
      ref.answered = true;
      try{ C.render(true); }catch(e){}
      try{ scrollBottom(); }catch(e){}
      /* 再补一句人话，别让卡片孤零零 */
      setTimeout(function(){
        try{
          var say = mode === 'free' ? ans
            : (mode === 'multi' ? '我选：' + String(ans).split('|').join('、') : '我选「' + ans + '」');
          C.push({ type:'text', side:'in', text: say });
          scrollBottom();
        }catch(e){}
      }, 520);
    }, 1200 + Math.floor(Math.random() * 1400));
  }

  window.WCCAsk = { open: open, close: close, MAX_OPT: MAX_OPT };
})();