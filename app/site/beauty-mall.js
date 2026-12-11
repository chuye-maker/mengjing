/* beauty-mall.js — docx 第 12 条：美化商城
 * 六类可换：气泡 / 背景 / 弹窗 / 横幅 / 顶栏底栏 / 头像框
 *  - 每类预置几套，点「应用」立刻生效并持久化（wcc_beauty_mall_v1）
 *  - 用户可「复制一套改成自己的」→ 变成可编辑条目，可删除
 *  - 删除只影响商城条目，不动基础美化参数（wcc_beauty_v1）
 *  - 所有 DOM 操作带存在性判断，任何异常都不会中断页面其它脚本
 */
(function (g) {
  'use strict';

  var KEY = 'wcc_beauty_mall_v1';
  var CSS_ID = 'wccMallCss';

  /* ---------- 分类 ---------- */
  var CATS = [
    { id: 'bubble', name: '聊天气泡', glyph: '💬' },
    { id: 'bg',     name: '页面背景', glyph: '🖼' },
    { id: 'popup',  name: '弹窗样式', glyph: '🗔' },
    { id: 'banner', name: '横幅',     glyph: '📣' },
    { id: 'bar',    name: '顶栏底栏', glyph: '▤' },
    { id: 'avatar', name: '头像框',   glyph: '◎' }
  ];

  /* ---------- 预置条目 ----------
   * css: 追加到 <style id="wccMallCss">；
   * patch: 同步写进 beautify 的 cfg（这样滑块面板仍能微调）
   */
  var BUILTIN = [
    /* —— 气泡 —— */
    { id:'bub_mint',  cat:'bubble', name:'薄荷气泡', desc:'浅绿底，微信同款手感', patch:{ bubble:'round', radius:5, bubbleOpa:100 },
      css:'html[data-mall-bubble="bub_mint"] .row.out .bubble,html[data-mall-bubble="bub_mint"] .bubble.out{background:#95EC69!important;color:#111!important}\nhtml[data-mall-bubble="bub_mint"] .row.in .bubble,html[data-mall-bubble="bub_mint"] .bubble.in{background:#FFFFFF!important;color:#111!important}' },
    { id:'bub_paper', cat:'bubble', name:'米纸方角', desc:'方一点，像手写便签', patch:{ bubble:'square', radius:3 },
      css:'html[data-mall-bubble="bub_paper"] .bubble{border-radius:3px!important;background:#FBF6EA!important;color:#3A3227!important;border:.5px solid rgba(0,0,0,.06)!important}\nhtml[data-mall-bubble="bub_paper"] .row.out .bubble{background:#F1E4C9!important}' },
    { id:'bub_glass', cat:'bubble', name:'磨砂玻璃', desc:'半透明，配背景图最好看', patch:{ bubble:'round', radius:12, bubbleOpa:72 },
      css:'html[data-mall-bubble="bub_glass"] .bubble{backdrop-filter:blur(12px) saturate(1.1);-webkit-backdrop-filter:blur(12px) saturate(1.1);border:.5px solid rgba(255,255,255,.32)!important}\nhtml[data-mall-bubble="bub_glass"] .row.out .bubble{background:rgba(7,193,96,.62)!important;color:#fff!important}' },
    { id:'bub_night', cat:'bubble', name:'夜色描边', desc:'深底细描边，护眼', patch:{ bubble:'round', radius:10 },
      css:'html[data-mall-bubble="bub_night"] .bubble{background:#1B1F1D!important;color:#E6EDE8!important;border:.5px solid rgba(255,255,255,.14)!important}\nhtml[data-mall-bubble="bub_night"] .row.out .bubble{background:#2A3A31!important;color:#D8F5E3!important}' },

    /* —— 背景 —— */
    { id:'bg_rose',   cat:'bg', name:'粉白', desc:'柔粉到奶白', patch:{ bg:'rose' }, css:'' },
    { id:'bg_mist',   cat:'bg', name:'雾蓝', desc:'灰蓝到雾白', patch:{ bg:'mist' }, css:'' },
    { id:'bg_mint',   cat:'bg', name:'薄荷', desc:'薄绿到奶白', patch:{ bg:'mint' }, css:'' },
    { id:'bg_paper',  cat:'bg', name:'米纸', desc:'暖米纸张感', patch:{ bg:'paper' }, css:'' },
    { id:'bg_night',  cat:'bg', name:'夜航', desc:'深色渐变，晚上不刺眼', patch:{ bg:'none', preset:'inknight' }, css:'' },

    /* —— 弹窗 —— */
    { id:'pop_glass', cat:'popup', name:'磨砂弹窗', desc:'默认玻璃质感', patch:{ popStyle:'glass', popBlur:18 },
      css:'html[data-mall-popup="pop_glass"] .nudge,html[data-mall-popup="pop_glass"] .pop-card{backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);background:rgba(255,255,255,.62)!important}' },
    { id:'pop_card',  cat:'popup', name:'实心卡片', desc:'不透明，看得清字', patch:{ popStyle:'card' },
      css:'html[data-mall-popup="pop_card"] .nudge,html[data-mall-popup="pop_card"] .pop-card{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:var(--c-bg-card,#fff)!important;border:.5px solid rgba(0,0,0,.08)!important}' },
    { id:'pop_round', cat:'popup', name:'大圆角', desc:'圆润一点，更柔和', patch:{ popR:24 },
      css:'html[data-mall-popup="pop_round"] .nudge,html[data-mall-popup="pop_round"] .pop-card{border-radius:24px!important}' },

    /* —— 横幅 —— */
    { id:'ban_soft',  cat:'banner', name:'柔绿横幅', desc:'新消息提示条', css:
      'html[data-mall-banner="ban_soft"] .banner,html[data-mall-banner="ban_soft"] .notify-bar{background:linear-gradient(100deg,#0FBF6A,#4ED08A)!important;color:#fff!important;border-radius:14px!important}' },
    { id:'ban_ink',   cat:'banner', name:'墨黑横幅', desc:'低调，深色界面稳', css:
      'html[data-mall-banner="ban_ink"] .banner,html[data-mall-banner="ban_ink"] .notify-bar{background:rgba(20,22,21,.92)!important;color:#EAF2EC!important;border:.5px solid rgba(255,255,255,.12)!important;border-radius:12px!important}' },
    { id:'ban_gold',  cat:'banner', name:'暖金横幅', desc:'仪式感强', css:
      'html[data-mall-banner="ban_gold"] .banner,html[data-mall-banner="ban_gold"] .notify-bar{background:linear-gradient(100deg,#C7A46A,#E4CE9E)!important;color:#2E2411!important;border-radius:12px!important}' },

    /* —— 顶栏底栏 —— */
    { id:'bar_glass', cat:'bar', name:'毛玻璃栏', desc:'滚动时内容透出来', patch:{ barStyle:'glass', glassBlur:22 },
      css:'html[data-mall-bar="bar_glass"] .hd,html[data-mall-bar="bar_glass"] .tabbar,html[data-mall-bar="bar_glass"] .inputbar{backdrop-filter:blur(22px) saturate(1.1)!important;-webkit-backdrop-filter:blur(22px) saturate(1.1)!important}' },
    { id:'bar_solid', cat:'bar', name:'实心栏', desc:'不透明，最省电', patch:{ barStyle:'solid' },
      css:'html[data-mall-bar="bar_solid"] .hd,html[data-mall-bar="bar_solid"] .tabbar,html[data-mall-bar="bar_solid"] .inputbar{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;background:var(--c-bg-tab,#fff)!important}' },
    { id:'bar_line',  cat:'bar', name:'细线栏', desc:'透明 + 一条分割线', patch:{ barStyle:'line' },
      css:'html[data-mall-bar="bar_line"] .hd,html[data-mall-bar="bar_line"] .tabbar,html[data-mall-bar="bar_line"] .inputbar{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;box-shadow:none!important}' },

    /* —— 头像框 —— */
    { id:'av_ring',  cat:'avatar', name:'细圆环', desc:'默认，最克制', patch:{ frame:'ring' },
      css:'html[data-mall-avatar="av_ring"] .av,html[data-mall-avatar="av_ring"] .avatar{box-shadow:inset 0 0 0 1px rgba(255,255,255,.5)!important}' },
    { id:'av_gold',  cat:'avatar', name:'金边', desc:'亮一圈金边', css:
      'html[data-mall-avatar="av_gold"] .av,html[data-mall-avatar="av_gold"] .avatar{box-shadow:0 0 0 1.5px #C7A46A,0 0 0 3px rgba(199,164,106,.22)!important}' },
    { id:'av_glow',  cat:'avatar', name:'柔光', desc:'呼吸感外发光', css:
      'html[data-mall-avatar="av_glow"] .av,html[data-mall-avatar="av_glow"] .avatar{box-shadow:0 0 0 1px rgba(7,193,96,.5),0 0 10px rgba(7,193,96,.45)!important}' },
    { id:'av_dash',  cat:'avatar', name:'虚线框', desc:'手账感', css:
      'html[data-mall-avatar="av_dash"] .av,html[data-mall-avatar="av_dash"] .avatar{outline:1.5px dashed rgba(0,0,0,.28);outline-offset:2px}' }
  ];

  /* ---------- 存储 ---------- */
  function read() {
    var d = { applied: {}, custom: [], hidden: [] };
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return d;
      var j = JSON.parse(raw);
      if (j && typeof j === 'object') {
        d.applied = j.applied && typeof j.applied === 'object' ? j.applied : {};
        d.custom = Array.isArray(j.custom) ? j.custom : [];
        d.hidden = Array.isArray(j.hidden) ? j.hidden : [];
      }
    } catch (e) {}
    return d;
  }
  function write(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {
      /* 配额满时至少保住 applied */
      try { localStorage.setItem(KEY, JSON.stringify({ applied: d.applied, custom: [], hidden: d.hidden })); } catch (e2) {}
    }
  }

  var S = read();

  /* ---------- 查询 ---------- */
  function all(cat) {
    var list = BUILTIN.filter(function (x) { return S.hidden.indexOf(x.id) < 0; });
    list = list.concat(S.custom || []);
    if (cat) list = list.filter(function (x) { return x.cat === cat; });
    return list;
  }
  function byId(id) {
    var hit = BUILTIN.filter(function (x) { return x.id === id; })[0];
    if (hit) return hit;
    return (S.custom || []).filter(function (x) { return x.id === id; })[0] || null;
  }

  /* ---------- 应用 ---------- */
  function ensureStyle() {
    var st = document.getElementById(CSS_ID);
    if (!st) {
      st = document.createElement('style');
      st.id = CSS_ID;
      (document.head || document.documentElement).appendChild(st);
    }
    return st;
  }

  function repaint() {
    var root = document.documentElement;
    var css = [];
    CATS.forEach(function (c) {
      var id = S.applied[c.id];
      var attr = 'data-mall-' + c.id;
      if (id) {
        root.setAttribute(attr, id);
        var it = byId(id);
        if (it && it.css) css.push('/* ' + c.id + ':' + id + ' */\n' + it.css);
      } else {
        root.removeAttribute(attr);
      }
    });
    var st = ensureStyle();
    st.textContent = css.join('\n\n');
    /* 让一些靠 JS 读状态的地方也能响应 */
    try { document.dispatchEvent(new CustomEvent('wcc-mall', { detail: { applied: S.applied } })); } catch (e) {}
  }

  function apply(id) {
    var it = byId(id);
    if (!it) return false;
    S.applied[it.cat] = it.id;
    write(S);
    /* 需要联动基础美化参数的，同步过去 */
    if (it.patch && g.WCCBeauty && typeof g.WCCBeauty.save === 'function') {
      try { g.WCCBeauty.save(it.patch); } catch (e) {}
    }
    repaint();
    return true;
  }

  function unapply(cat) {
    delete S.applied[cat];
    write(S);
    repaint();
    return true;
  }

  /* 复制内置条目为可编辑的自定义条目（这样「可删除」有实际意义） */
  function fork(id, name) {
    var src = byId(id);
    if (!src) return null;
    var copy = {
      id: 'u_' + src.cat + '_' + Date.now().toString(36),
      cat: src.cat,
      name: (name || src.name + ' 副本').slice(0, 24),
      desc: '自定义 · 可编辑',
      css: src.css || '',
      patch: src.patch ? JSON.parse(JSON.stringify(src.patch)) : null,
      mine: true
    };
    S.custom.push(copy);
    write(S);
    return copy;
  }

  function remove(id) {
    var i = -1;
    for (var k = 0; k < S.custom.length; k++) { if (S.custom[k].id === id) { i = k; break; } }
    if (i >= 0) {
      var cat = S.custom[i].cat;
      S.custom.splice(i, 1);
      if (S.applied[cat] === id) delete S.applied[cat];
      write(S); repaint();
      return true;
    }
    /* 内置条目：只是从商城隐藏，恢复默认外观时回来 */
    if (BUILTIN.some(function (x) { return x.id === id; })) {
      if (S.hidden.indexOf(id) < 0) S.hidden.push(id);
      var b = byId(id);
      if (b && S.applied[b.cat] === id) delete S.applied[b.cat];
      write(S); repaint();
      return true;
    }
    return false;
  }

  function update(id, patch) {
    var it = null;
    for (var k = 0; k < S.custom.length; k++) if (S.custom[k].id === id) { it = S.custom[k]; break; }
    if (!it) return false;
    if (patch.name != null) it.name = String(patch.name).slice(0, 24);
    if (patch.css != null) it.css = String(patch.css);
    write(S);
    if (S.applied[it.cat] === it.id) repaint();
    return true;
  }

  function restoreBuiltin() {
    S.hidden = [];
    write(S);
    return true;
  }

  function reset() {
    S = { applied: {}, custom: [], hidden: [] };
    write(S);
    repaint();
    return true;
  }

  /* 页面加载即生效（脚本在 head 里，尽早挂载，避免闪一下默认样式） */
  repaint();

  g.WCCMall = {
    CATS: CATS, all: all, byId: byId, apply: apply, unapply: unapply,
    fork: fork, remove: remove, update: update, reset: reset,
    restoreBuiltin: restoreBuiltin, state: function () { return S; }, repaint: repaint
  };
})(window);
