/* ============================================================
   美化运行时 v4  beautify.js
   ------------------------------------------------------------
   v3 只解决了「令牌化」，v4 解决用户实际提出的四件事：

   1) 日夜交叉 → 每套预设自带 --grad-* 结构渐变令牌（双套）
      原来 chat 的关怀卡 / 礼物面板 / 艺术图是写死深色渐变，
      浅色下就是「白天里冒出黑块」。现在每套预设按自己的色系
      重写这些渐变（例：樱粉 → 粉白/杏粉；护眼 → 米黄/暖白）。
   2) 页面背景可替换 → BG 预设（粉白/杏粉/雾蓝/薄荷/米纸）
   3) 毛玻璃 → data-glass 驱动顶栏/底栏/对话框；可调模糊与不透明度
   4) 上下宽度可调 → --sz-nav / --sz-tabbar / --sz-row 实时写变量

   存储：wcc_beauty_v1
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'wcc_beauty_v1';

  var DEF = {
    /* —— 1 全局 —— */
    mode: 'auto', preset: 'wechat', bg: 'none',
    /* —— 2 气泡 —— */
    bubble: 'round', radius: 5, fs: 15,
    /* 第26轮：毛玻璃气泡圆角单独可调（用户诉求：美化里毛玻璃气泡的圆角也要能调） */
    glassR: 14,
    /* —— 3 布局 —— */
    navH: 52, tabH: 56, rowH: 52,
    /* —— 4 头像 —— */
    avatarR: 6, frame: 'ring', avatarShape: 'rounded',
    /* —— 5 底栏/顶栏毛玻璃 —— */
    glass: 'on', glassBlur: 22, glassOpa: 62, barStyle: 'glass', barOpa: 88,
    /* —— 6 列表 —— */
    rowGap: 0,
    /* —— 7 输入区 —— */
    inputR: 8,
    /* —— 8 悬浮窗 —— */
    float: 'glass',
    /* —— 9 动效 —— */
    msgAnim: 'slide', pressFx: true, shadowOn: true,
    /* —— 10 感应弹窗 —— */
    senseStyle: 'glass',
    /* —— 11 第十八轮：气泡细节 —— */
    bubbleOpa: 100, lineH: 1.45,
    bubbleImg: '', bubbleImgFit: 'cover', bubbleImgFlip: false, bubbleImgOpa: 92,
    /* —— 11.5 第十八轮补充：更细的排版参数 —— */
    letterSp: 0, bubPadX: 11, bubPadY: 8, bubShadow: 'off', msgGap: 0,
    avSize: 34, avGap: 8, fsNav: 16, animMs: 180,
    /* —— 11.6 第十八轮第三批：消息文字颜色（留空 = 跟随主题） —— */
    fgIn: '', fgOut: '', fgSub: '',
    /* —— 12 第十八轮：查岗/提醒弹窗 —— */
    popStyle: 'glass', popOpa: 62, popR: 18, popBlur: 18,
    /* —— 主色 —— */
    accent: 'mint',
    /* 兼容旧键 */
    outBg: '', outFg: '', outLineHue: '', floatSize: 'md', floatOpacity: 1
  };

  /* 主色：命名沿用旧面板 */
  var ACCENT = {
    mint:  { brand: '#57AB6F', brandD: '#4A9660', ink: '#0B1A12', out: '#57AB6F', outT: '#0B1A12' },
    green: { brand: '#57AB6F', brandD: '#4A9660', ink: '#0B1A12', out: '#57AB6F', outT: '#0B1A12' },
    blue:  { brand: '#5B9BFF', brandD: '#4682E0', ink: '#08131F', out: '#5B9BFF', outT: '#08131F' },
    rose:  { brand: '#E5808E', brandD: '#CE6C7A', ink: '#210F13', out: '#E5808E', outT: '#210F13' },
    gold:  { brand: '#C7A46A', brandD: '#AE8C55', ink: '#1D1708', out: '#C7A46A', outT: '#1D1708' },
    grey:  { brand: '#5B7C99', brandD: '#4B6A85', ink: '#0E1418', out: '#5B7C99', outT: '#0E1418' }
  };
  /* 浅色下主色要压暗一点，白底上才不刺眼 */
  var ACCENT_L = {
    mint:  { brand: '#05A34E', brandD: '#048F44', ink: '#FFFFFF', out: '#95EC69', outT: '#191919' },
    green: { brand: '#05A34E', brandD: '#048F44', ink: '#FFFFFF', out: '#95EC69', outT: '#191919' },
    blue:  { brand: '#1A6FD4', brandD: '#155CB4', ink: '#FFFFFF', out: '#8FC4FF', outT: '#0D2440' },
    rose:  { brand: '#E5808E', brandD: '#CE6C7A', ink: '#FFFFFF', out: '#F8CFD6', outT: '#3A1F26' },
    gold:  { brand: '#B98F4E', brandD: '#A17A3D', ink: '#FFFFFF', out: '#F0DDB4', outT: '#2E2411' },
    grey:  { brand: '#5B7C99', brandD: '#4B6A85', ink: '#FFFFFF', out: '#CFDEEA', outT: '#1F2A33' }
  };

  /* ============================================================
     页面背景预设（用户诉求：主页四个栏的整个背景可替换）
     light/dark 各一套渐变；none = 跟随预设自身的底色
     ============================================================ */
  var BG = {
    none:    { name: '跟随预设', light: null, dark: null },
    rose:    { name: '粉白', desc: '柔粉到奶白',
               light: 'linear-gradient(165deg,#FFF7F9 0%,#FDEAF1 52%,#F8E4EC 100%)',
               dark:  'linear-gradient(165deg,#1B1116 0%,#1A1015 52%,#150D12 100%)' },
    apricot: { name: '杏粉', desc: '杏色到薄粉',
               light: 'linear-gradient(165deg,#FFF8F0 0%,#FDEBDD 55%,#F9E2DE 100%)',
               dark:  'linear-gradient(165deg,#1C1410 0%,#1A120E 55%,#160F0C 100%)' },
    mist:    { name: '雾蓝', desc: '灰蓝到雾白',
               light: 'linear-gradient(165deg,#F4F8FD 0%,#E8F0F8 55%,#E1EAF4 100%)',
               dark:  'linear-gradient(165deg,#0F151C 0%,#0C1218 55%,#0A0F14 100%)' },
    mint:    { name: '薄荷', desc: '薄绿到奶白',
               light: 'linear-gradient(165deg,#F4FCF7 0%,#E7F6ED 55%,#DFF2E7 100%)',
               dark:  'linear-gradient(165deg,#0C1512 0%,#0A1210 55%,#080F0D 100%)' },
    paper:   { name: '米纸', desc: '暖米色纸张',
               light: 'linear-gradient(165deg,#FCFAF4 0%,#F6F1E4 55%,#F0EADA 100%)',
               dark:  'linear-gradient(165deg,#17140F 0%,#151209 55%,#120F07 100%)' }
  };

  /* ============================================================
     预设主题（V2 表 9-4 七套 + 验收 66）
     ------------------------------------------------------------
     每套除了颜色令牌，v4 起还包括 --grad-* 结构渐变双套。
     这就是用户说的「在默认美化几套里重写相似的渐变色，
     最起码能同时匹配深色和浅色」。
     ============================================================ */
  var PRESETS = {
    wechat: {
      name: '微信风', desc: '灰白底 + 微信绿，最克制', mode: 'both',
      light: {}, dark: {}
    },

    eyecare: {
      name: '护眼', desc: '米黄纸张感，降蓝光', mode: 'both',
      light: {
        '--c-bg-page': '#F2EBDC', '--c-bg-card': '#FBF6EA', '--c-bg-elev': '#F7F1E4',
        '--c-bg-panel': '#F0E8D7', '--c-bg-bubble-in': '#FBF6EA', '--c-bg-seam': '#E4DAC6',
        '--c-bg-press': '#EDE4D2', '--c-bg-input': '#FBF6EA',
        '--c-bg-nav': 'rgba(242,235,220,.92)',
        '--c-text': '#3A3227', '--c-text-2': '#8C8070', '--c-text-3': '#8C8272',
        '--c-text-strong': '#241E16',
        '--c-line': 'rgba(90,72,48,.14)', '--c-line-strong': 'rgba(90,72,48,.22)',
        '--c-brand': '#05A34E', '--c-brand-d': '#048F44',
        '--c-bubble-out': '#CDE8A6', '--c-bubble-out-t': '#2C2A1E',
        /* 结构渐变：米黄 / 暖白 / 浅杏 */
        '--grad-hero': 'linear-gradient(150deg,#FDF8EC 0%,#F7EFDC 100%)',
        '--grad-care': 'linear-gradient(150deg,#FBEEDD,#F4E3CC)',
        '--grad-art': 'linear-gradient(150deg,#FAF3E6,#EFE5D2)',
        '--grad-panel': 'linear-gradient(180deg,#FCF7EC,#F4EDDD)',
        '--grad-plate': 'linear-gradient(145deg,#F6F0E2,#E8E0CE)',
        '--grad-frame': 'linear-gradient(160deg,#FCF8EE,#F1E9D8)',
        '--grad-soft': 'linear-gradient(135deg,rgba(7,193,96,.08),rgba(7,193,96,.02))',
        '--c-care-kicker': '#B08A4E', '--c-care-text': '#5A4A32',
        '--glass-bg': 'rgba(247,241,228,.72)',
        '--grad-page': 'linear-gradient(180deg,#F7F0E3,#F1E8D6)',
        '--grad-giftbg': 'linear-gradient(180deg,#FDF8EC,#F8F0DE 70%,#F4EAD5)',
        '--grad-hero2': 'linear-gradient(180deg,#FCF7EC,#F5EEDF)',
        '--grad-ticket': 'linear-gradient(160deg,#FDF9EF,#F5EEDE)'
      },
      dark: {
        '--c-bg-page': '#17140F', '--c-bg-card': '#201C16', '--c-bg-elev': '#262119',
        '--c-bg-panel': '#2C261D', '--c-bg-bubble-in': '#2E2820', '--c-bg-seam': '#0F0D0A',
        '--c-text': '#EDE6D8', '--c-text-2': '#A2988A', '--c-text-3': '#847A6C',
        '--c-text-strong': '#FBF6EA',
        '--c-line': 'rgba(255,244,220,.10)', '--c-line-strong': 'rgba(255,244,220,.16)',
        '--c-brand': '#57AB6F', '--c-bubble-out': '#3EB575', '--c-bubble-out-t': '#08200F',
        '--grad-hero': 'linear-gradient(150deg,#221D15 0%,#1A160F 100%)',
        '--grad-care': 'linear-gradient(150deg,#3A2C26,#2A1F19)',
        '--grad-art': 'linear-gradient(150deg,#241E17,#1A150F)',
        '--grad-panel': 'linear-gradient(180deg,#241F17,#181410)',
        '--grad-plate': 'linear-gradient(145deg,#2C2620,#1E1A15)',
        '--grad-frame': 'linear-gradient(160deg,#292219,#1B1711)',
        '--c-care-kicker': '#D0A86E', '--c-care-text': '#E8DCC6',
        '--glass-bg': 'rgba(23,20,15,.62)',
        '--grad-page': 'linear-gradient(180deg,#17140F,#120F0B)',
        '--grad-giftbg': 'linear-gradient(180deg,#16130E,#120F0A 70%,#0E0C08)',
        '--grad-hero2': 'linear-gradient(180deg,#1E1A14,#16130E)',
        '--grad-ticket': 'linear-gradient(160deg,#221D16,#17130E)'
      }
    },

    mist: {
      name: '雾霭灰', desc: '全灰阶 + 低饱和蓝灰', mode: 'both',
      light: {
        '--c-bg-page': '#E8EAED', '--c-bg-card': '#F4F5F7', '--c-bg-elev': '#EDEFF2',
        '--c-bg-panel': '#E2E5E9', '--c-bg-bubble-in': '#F4F5F7', '--c-bg-seam': '#DDE0E4',
        '--c-bg-press': '#DFE2E6', '--c-bg-input': '#F4F5F7',
        '--c-bg-nav': 'rgba(232,234,237,.92)',
        '--c-text': '#2C3238', '--c-text-2': '#79838C', '--c-text-3': '#7E878F',
        '--c-text-strong': '#1A1F24',
        '--c-line': 'rgba(40,52,64,.12)', '--c-line-strong': 'rgba(40,52,64,.18)',
        '--c-brand': '#5B7C99', '--c-brand-d': '#4B6A85',
        '--c-bubble-out': '#C3D3E0', '--c-bubble-out-t': '#1F2A33',
        '--grad-hero': 'linear-gradient(150deg,#F7F9FC 0%,#EBEFF4 100%)',
        '--grad-care': 'linear-gradient(150deg,#EFF2F6,#E1E6EC)',
        '--grad-art': 'linear-gradient(150deg,#F2F5F9,#E4E9EF)',
        '--grad-panel': 'linear-gradient(180deg,#F8FAFC,#EDF0F4)',
        '--grad-plate': 'linear-gradient(145deg,#EDF0F4,#DFE4EA)',
        '--grad-frame': 'linear-gradient(160deg,#F9FBFD,#EBEFF4)',
        '--c-care-kicker': '#6D8296', '--c-care-text': '#3A444E',
        '--glass-bg': 'rgba(244,245,247,.72)',
        '--grad-page': 'linear-gradient(180deg,#EDEFF3,#E6E9EE)',
        '--grad-giftbg': 'linear-gradient(180deg,#F7F9FC,#EFF2F7 70%,#E9EDF3)',
        '--grad-hero2': 'linear-gradient(180deg,#F7F9FC,#EDF0F5)',
        '--grad-ticket': 'linear-gradient(160deg,#F8FAFD,#EEF1F6)'
      },
      dark: {
        '--c-bg-page': '#14171A', '--c-bg-card': '#1C2024', '--c-bg-elev': '#22262B',
        '--c-bg-panel': '#282D33', '--c-bg-bubble-in': '#2A2F35', '--c-bg-seam': '#0E1113',
        '--c-text': '#E3E8ED', '--c-text-2': '#8C959E', '--c-text-3': '#6E777F',
        '--c-text-strong': '#F2F5F8',
        '--c-line': 'rgba(220,235,250,.10)', '--c-line-strong': 'rgba(220,235,250,.16)',
        '--c-brand': '#7FA3C2', '--c-bubble-out': '#3F5A70', '--c-bubble-out-t': '#E6F0F8',
        '--grad-hero': 'linear-gradient(150deg,#1B2126 0%,#141920 100%)',
        '--grad-care': 'linear-gradient(150deg,#26303A,#1A222A)',
        '--grad-art': 'linear-gradient(150deg,#1E242A,#151A1F)',
        '--grad-panel': 'linear-gradient(180deg,#1E2329,#14181D)',
        '--grad-plate': 'linear-gradient(145deg,#282E34,#1C2126)',
        '--grad-frame': 'linear-gradient(160deg,#232930,#171C21)',
        '--c-care-kicker': '#8FA9C0', '--c-care-text': '#DCE8F2',
        '--glass-bg': 'rgba(20,23,26,.62)',
        '--grad-page': 'linear-gradient(180deg,#14171A,#0F1215)',
        '--grad-giftbg': 'linear-gradient(180deg,#121518,#0E1114 70%,#0A0D10)',
        '--grad-hero2': 'linear-gradient(180deg,#1B2025,#141920)',
        '--grad-ticket': 'linear-gradient(160deg,#1D232A,#151A20)'
      }
    },

    inknight: {
      name: '墨夜', desc: '深黑底 + 微绿荧光，仅深色', mode: 'dark',
      light: null,
      dark: {
        '--c-bg-page': '#0A0C0B', '--c-bg-card': '#121514', '--c-bg-elev': '#171A19',
        '--c-bg-panel': '#1D2120', '--c-bg-bubble-in': '#232726', '--c-bg-seam': '#050706',
        '--c-bg-press': '#1B1F1E', '--c-bg-nav': 'rgba(10,12,11,.90)',
        '--c-text': '#C9E8D6', '--c-text-2': '#7C9488', '--c-text-3': '#5F7369',
        '--c-text-strong': '#E4FBEE',
        '--c-line': 'rgba(120,220,170,.10)', '--c-line-strong': 'rgba(120,220,170,.18)',
        '--c-brand': '#3EB575', '--c-brand-d': '#349C63', '--c-brand-ink': '#04170E',
        '--c-bubble-out': '#2E7D57', '--c-bubble-out-t': '#DFFBEA',
        '--grad-hero': 'linear-gradient(150deg,#0E1A14 0%,#080F0B 100%)',
        '--grad-care': 'linear-gradient(150deg,#1E2A26,#121A16)',
        '--grad-art': 'linear-gradient(150deg,#111A16,#0A1210)',
        '--grad-panel': 'linear-gradient(180deg,#131816,#0B0F0D)',
        '--grad-plate': 'linear-gradient(145deg,#1B2220,#111715)',
        '--grad-frame': 'linear-gradient(160deg,#161D1A,#0D1210)',
        '--grad-soft': 'linear-gradient(135deg,rgba(62,181,117,.14),rgba(62,181,117,.03))',
        '--c-care-kicker': '#6BC79A', '--c-care-text': '#C8E8D8',
        '--glass-bg': 'rgba(10,12,11,.60)',
        '--grad-page': 'linear-gradient(180deg,#0A0C0B,#070908)',
        '--grad-giftbg': 'linear-gradient(180deg,#090B0A,#070908 70%,#050605)',
        '--grad-hero2': 'linear-gradient(180deg,#101614,#0A100E)',
        '--grad-ticket': 'linear-gradient(160deg,#121A16,#0B1210)'
      }
    },

    sakura: {
      name: '樱粉', desc: '浅粉底 + 豆沙红气泡', mode: 'both',
      light: {
        '--c-bg-page': '#FBEEF1', '--c-bg-card': '#FFF7F9', '--c-bg-elev': '#FDF1F4',
        '--c-bg-panel': '#F8E5EA', '--c-bg-bubble-in': '#FFF7F9', '--c-bg-seam': '#F0DCE2',
        '--c-bg-press': '#F7E3E8', '--c-bg-input': '#FFF7F9',
        '--c-bg-nav': 'rgba(251,238,241,.92)',
        '--c-text': '#3D2B30', '--c-text-2': '#96767D', '--c-text-3': '#92737A',
        '--c-text-strong': '#2A1B1F',
        '--c-line': 'rgba(120,70,85,.12)', '--c-line-strong': 'rgba(120,70,85,.18)',
        '--c-brand': '#E5808E', '--c-brand-d': '#CE6C7A',
        '--c-bubble-out': '#F3C3CC', '--c-bubble-out-t': '#3A1F26',
        /* 用户点名的例子：绿黑渐变 → 粉白 / 杏粉渐变 */
        '--grad-hero': 'linear-gradient(150deg,#FFF6F8 0%,#FBE9EF 100%)',
        '--grad-care': 'linear-gradient(150deg,#FDECF1,#F7DDE5)',
        '--grad-art': 'linear-gradient(150deg,#FDF0F4,#F4E0E8)',
        '--grad-panel': 'linear-gradient(180deg,#FFF8FA,#FBEDF2)',
        '--grad-plate': 'linear-gradient(145deg,#FBEDF2,#F1DCE3)',
        '--grad-frame': 'linear-gradient(160deg,#FFF9FB,#F8E6EC)',
        '--grad-soft': 'linear-gradient(135deg,rgba(229,128,142,.10),rgba(229,128,142,.02))',
        '--c-care-kicker': '#C1687A', '--c-care-text': '#5E3A42',
        '--glass-bg': 'rgba(255,247,249,.72)',
        '--grad-page': 'linear-gradient(180deg,#FCF1F4,#F8E7ED)',
        '--grad-giftbg': 'linear-gradient(180deg,#FFF8FA,#FDEDF2 70%,#FAE6EC)',
        '--grad-hero2': 'linear-gradient(180deg,#FFF7F9,#FBE9EF)',
        '--grad-ticket': 'linear-gradient(160deg,#FFF9FB,#F9EAF0)'
      },
      dark: {
        '--c-bg-page': '#171114', '--c-bg-card': '#201820', '--c-bg-elev': '#261C21',
        '--c-bg-panel': '#2D2229', '--c-bg-bubble-in': '#2F242B', '--c-bg-seam': '#0F0A0C',
        '--c-text': '#F0DFE4', '--c-text-2': '#AC8D96', '--c-text-3': '#8C7178',
        '--c-text-strong': '#FDF2F5',
        '--c-line': 'rgba(255,220,232,.10)', '--c-line-strong': 'rgba(255,220,232,.16)',
        '--c-brand': '#E5808E', '--c-bubble-out': '#B05E6C', '--c-bubble-out-t': '#FFF0F3',
        '--grad-hero': 'linear-gradient(150deg,#221621 0%,#180F16 100%)',
        '--grad-care': 'linear-gradient(150deg,#33222A,#241820)',
        '--grad-art': 'linear-gradient(150deg,#241823,#180F16)',
        '--grad-panel': 'linear-gradient(180deg,#221820,#150E13)',
        '--grad-plate': 'linear-gradient(145deg,#2C1F27,#1C1419)',
        '--grad-frame': 'linear-gradient(160deg,#271A22,#180F15)',
        '--c-care-kicker': '#D991A3', '--c-care-text': '#F2DCE2',
        '--glass-bg': 'rgba(23,17,20,.62)',
        '--grad-page': 'linear-gradient(180deg,#171114,#120D10)',
        '--grad-giftbg': 'linear-gradient(180deg,#161014,#120C10 70%,#0E090C)',
        '--grad-hero2': 'linear-gradient(180deg,#211621,#180F16)',
        '--grad-ticket': 'linear-gradient(160deg,#241823,#180F16)'
      }
    },

    study: {
      name: '墨绿书房', desc: '深绿 + 米白，复古阅读', mode: 'both',
      light: {
        '--c-bg-page': '#EDE9DC', '--c-bg-card': '#F7F4EA', '--c-bg-elev': '#F2EEE1',
        '--c-bg-panel': '#E8E3D4', '--c-bg-bubble-in': '#F7F4EA', '--c-bg-seam': '#DFD9C8',
        '--c-bg-press': '#E6E1D2', '--c-bg-input': '#F7F4EA',
        '--c-bg-nav': 'rgba(237,233,220,.92)',
        '--c-text': '#26302B', '--c-text-2': '#7C8579', '--c-text-3': '#7C847B',
        '--c-text-strong': '#141C18',
        '--c-line': 'rgba(40,70,55,.14)', '--c-line-strong': 'rgba(40,70,55,.22)',
        '--c-brand': '#1F5B4A', '--c-brand-d': '#17493B',
        '--c-bubble-out': '#C9DCCF', '--c-bubble-out-t': '#1A2C24',
        '--grad-hero': 'linear-gradient(150deg,#F8F6EE 0%,#EDF0E4 100%)',
        '--grad-care': 'linear-gradient(150deg,#EEF2E8,#E1E8DB)',
        '--grad-art': 'linear-gradient(150deg,#F3F6EE,#E5EADF)',
        '--grad-panel': 'linear-gradient(180deg,#F8F6EE,#EDF0E3)',
        '--grad-plate': 'linear-gradient(145deg,#EDF1E6,#DFE5D8)',
        '--grad-frame': 'linear-gradient(160deg,#F8F7F0,#E9EDE2)',
        '--grad-soft': 'linear-gradient(135deg,rgba(31,91,74,.10),rgba(31,91,74,.02))',
        '--c-care-kicker': '#4E7A63', '--c-care-text': '#2C3A32',
        '--glass-bg': 'rgba(247,244,234,.72)',
        '--grad-page': 'linear-gradient(180deg,#F2EFE4,#EAE6D8)',
        '--grad-giftbg': 'linear-gradient(180deg,#FAF8F1,#F3F0E4 70%,#EDE9DA)',
        '--grad-hero2': 'linear-gradient(180deg,#F8F6EE,#EFF0E6)',
        '--grad-ticket': 'linear-gradient(160deg,#F9F8F2,#F0EFE4)'
      },
      dark: {
        '--c-bg-page': '#0E1512', '--c-bg-card': '#152019', '--c-bg-elev': '#1A261F',
        '--c-bg-panel': '#1F2C24', '--c-bg-bubble-in': '#22302A', '--c-bg-seam': '#080D0B',
        '--c-text': '#E0E5DB', '--c-text-2': '#8B978E', '--c-text-3': '#6C786F',
        '--c-text-strong': '#F3F6EE',
        '--c-line': 'rgba(200,230,210,.10)', '--c-line-strong': 'rgba(200,230,210,.16)',
        '--c-brand': '#4E9C7E', '--c-bubble-out': '#2E6B52', '--c-bubble-out-t': '#E6F5EC',
        '--grad-hero': 'linear-gradient(150deg,#16241D 0%,#0D1611 100%)',
        '--grad-care': 'linear-gradient(150deg,#22322A,#16211B)',
        '--grad-art': 'linear-gradient(150deg,#18261F,#0E1712)',
        '--grad-panel': 'linear-gradient(180deg,#19251E,#0F1613)',
        '--grad-plate': 'linear-gradient(145deg,#212D26,#15201A)',
        '--grad-frame': 'linear-gradient(160deg,#1D2A23,#111A15)',
        '--c-care-kicker': '#78BE9C', '--c-care-text': '#DCEBE2',
        '--glass-bg': 'rgba(14,21,18,.62)',
        '--grad-page': 'linear-gradient(180deg,#0E1512,#0A100D)',
        '--grad-giftbg': 'linear-gradient(180deg,#0D1411,#0A100D 70%,#070C0A)',
        '--grad-hero2': 'linear-gradient(180deg,#16241D,#0D1611)',
        '--grad-ticket': 'linear-gradient(160deg,#17261F,#0E1712)'
      }
    },

    wire: {
      name: '极简线框', desc: '纯白 + 黑描边 + 无圆角', mode: 'both',
      light: {
        '--c-bg-page': '#FFFFFF', '--c-bg-card': '#FFFFFF', '--c-bg-elev': '#FFFFFF',
        '--c-bg-panel': '#FAFAFA', '--c-bg-bubble-in': '#FFFFFF', '--c-bg-seam': '#EEEEEE',
        '--c-bg-press': '#F0F0F0', '--c-bg-input': '#FFFFFF',
        '--c-bg-nav': 'rgba(255,255,255,.94)',
        '--c-text': '#111111', '--c-text-2': '#666666', '--c-text-3': '#8C8C8C',
        '--c-text-strong': '#000000',
        '--c-line': '#111111', '--c-line-strong': '#111111',
        '--c-brand': '#111111', '--c-brand-d': '#000000', '--c-brand-ink': '#FFFFFF',
        '--c-bubble-out': '#FFFFFF', '--c-bubble-out-t': '#111111',
        '--sh-card': 'none', '--sh-float': 'none',
        '--grad-hero': 'linear-gradient(150deg,#FFFFFF,#F7F7F7)',
        '--grad-care': 'linear-gradient(150deg,#FFFFFF,#F5F5F5)',
        '--grad-art': 'linear-gradient(150deg,#FFFFFF,#F5F5F5)',
        '--grad-panel': 'linear-gradient(180deg,#FFFFFF,#FAFAFA)',
        '--grad-plate': 'linear-gradient(145deg,#FAFAFA,#F0F0F0)',
        '--grad-frame': 'linear-gradient(160deg,#FFFFFF,#F5F5F5)',
        '--grad-soft': 'linear-gradient(135deg,rgba(0,0,0,.035),rgba(0,0,0,.01))',
        '--c-care-kicker': '#555555', '--c-care-text': '#111111',
        '--glass-bg': 'rgba(255,255,255,.80)',
        '--grad-page': 'linear-gradient(180deg,#FFFFFF,#F7F7F7)',
        '--grad-giftbg': 'linear-gradient(180deg,#FFFFFF,#FAFAFA 70%,#F4F4F4)',
        '--grad-hero2': 'linear-gradient(180deg,#FFFFFF,#F6F6F6)',
        '--grad-ticket': 'linear-gradient(160deg,#FFFFFF,#F6F6F6)'
      },
      dark: {
        '--c-bg-page': '#0C0C0C', '--c-bg-card': '#0C0C0C', '--c-bg-elev': '#0C0C0C',
        '--c-bg-panel': '#161616', '--c-bg-bubble-in': '#0C0C0C', '--c-bg-seam': '#2A2A2A',
        '--c-bg-press': '#1A1A1A', '--c-bg-nav': 'rgba(12,12,12,.94)',
        '--c-text': '#F2F2F2', '--c-text-2': '#9A9A9A', '--c-text-3': '#787878',
        '--c-text-strong': '#FFFFFF',
        '--c-line': '#EDEDED', '--c-line-strong': '#EDEDED',
        '--c-brand': '#EDEDED', '--c-brand-d': '#FFFFFF', '--c-brand-ink': '#000000',
        '--c-bubble-out': '#0C0C0C', '--c-bubble-out-t': '#F2F2F2',
        '--sh-card': 'none', '--sh-float': 'none',
        '--grad-hero': 'linear-gradient(150deg,#101010,#0A0A0A)',
        '--grad-care': 'linear-gradient(150deg,#141414,#0C0C0C)',
        '--grad-art': 'linear-gradient(150deg,#121212,#0A0A0A)',
        '--grad-panel': 'linear-gradient(180deg,#121212,#090909)',
        '--grad-plate': 'linear-gradient(145deg,#181818,#0E0E0E)',
        '--grad-frame': 'linear-gradient(160deg,#151515,#0B0B0B)',
        '--c-care-kicker': '#AAAAAA', '--c-care-text': '#F2F2F2',
        '--glass-bg': 'rgba(12,12,12,.72)',
        '--grad-page': 'linear-gradient(180deg,#0C0C0C,#080808)',
        '--grad-giftbg': 'linear-gradient(180deg,#0B0B0B,#080808 70%,#050505)',
        '--grad-hero2': 'linear-gradient(180deg,#121212,#0A0A0A)',
        '--grad-ticket': 'linear-gradient(160deg,#131313,#0B0B0B)'
      },
      flat: true
    }
  };

  /* 把 PRESETS 编译成一段 style，一次性注入，切换只改 data-preset */
  function presetCSS() {
    var out = [];
    for (var id in PRESETS) {
      if (!PRESETS.hasOwnProperty(id) || id === 'wechat') continue;
      var P = PRESETS[id];
      if (P.light) out.push('html[data-preset="' + id + '"][data-theme="light"]{' + decl(P.light) + '}');
      if (P.dark) out.push('html[data-preset="' + id + '"][data-theme="dark"]{' + decl(P.dark) + '}');
      if (P.flat) {
        out.push('html[data-preset="' + id + '"] .bubble,html[data-preset="' + id + '"] .card,html[data-preset="' + id + '"] .cell{border-radius:0}');
      }
    }
    return out.join('\n');
  }
  function decl(map) {
    var s = [];
    for (var k in map) if (map.hasOwnProperty(k)) s.push(k + ':' + map[k]);
    return s.join(';');
  }

  function read() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && typeof v === 'object') {
        var o = {};
        for (var k in DEF) o[k] = (v[k] === undefined ? DEF[k] : v[k]);
        o.mode = v.mode || 'auto';
        return o;
      }
    } catch (e) {}
    var d = {};
    for (var k2 in DEF) d[k2] = DEF[k2];
    return d;
  }

  var cfg = read();
  var root = document.documentElement;

  function bubbleRadius(c) {
    switch (c.bubble) {
      case 'sharp': return '4px';
      case 'pill': return '18px';
      case 'glass': return (isFinite(Number(c.glassR)) ? Number(c.glassR) : 14) + 'px';
      case 'outline': return (isFinite(Number(c.radius)) ? Number(c.radius) : 5) + 'px';
      case 'round':
      default: return (isFinite(Number(c.radius)) ? Number(c.radius) : 5) + 'px';
    }
  }

  /* 颜色工具：把主题色（hex / rgb / rgba）转成指定透明度的 rgba。
     不用 CSS 的 color-mix，因为 Chrome 111 以下不支持，会让气泡直接变透明。 */
  function toRgba(c, a) {
    c = String(c || '').trim();
    if (!c) return '';
    var m = c.match(/^#([0-9a-f]{3})$/i);
    if (m) {
      var h3 = m[1];
      return 'rgba(' + parseInt(h3[0] + h3[0], 16) + ',' + parseInt(h3[1] + h3[1], 16) + ',' + parseInt(h3[2] + h3[2], 16) + ',' + a + ')';
    }
    m = c.match(/^#([0-9a-f]{6})$/i);
    if (m) {
      var h6 = m[1];
      return 'rgba(' + parseInt(h6.slice(0, 2), 16) + ',' + parseInt(h6.slice(2, 4), 16) + ',' + parseInt(h6.slice(4, 6), 16) + ',' + a + ')';
    }
    m = c.match(/^rgba?\(([^)]+)\)$/i);
    if (m) {
      var p = m[1].split(/[,\s\/]+/).filter(function (x) { return x !== ''; });
      if (p.length >= 3) return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + a + ')';
    }
    return '';
  }

  /* 把配置翻译成 CSS 变量 */
  function paint() {
    var dark = root.getAttribute('data-theme') !== 'light';
    var a = (dark ? ACCENT[cfg.accent] : ACCENT_L[cfg.accent]) || (dark ? ACCENT.mint : ACCENT_L.mint);

    /* 预设与主色二选一：非 wechat 预设时颜色交给预设 CSS */
    var useAccent = !cfg.preset || cfg.preset === 'wechat';
    if (useAccent) {
      root.style.setProperty('--c-brand', a.brand);
      root.style.setProperty('--c-brand-d', a.brandD);
      root.style.setProperty('--c-brand-ink', a.ink);
      root.style.setProperty('--c-bubble-out', a.out);
      root.style.setProperty('--c-bubble-out-t', a.outT);
    } else {
      ['--c-brand', '--c-brand-d', '--c-brand-ink', '--c-bubble-out', '--c-bubble-out-t']
        .forEach(function (k) { root.style.removeProperty(k); });
    }

    /* 尺寸：顶栏 / 底栏 / 行高（用户诉求：上下宽度可调） */
    root.style.setProperty('--r-bubble', bubbleRadius(cfg));
    /* 第26轮：毛玻璃气泡圆角（独立变量，改它不会影响普通气泡） */
    root.style.setProperty('--r-bubble-glass', (isFinite(Number(cfg.glassR)) ? Number(cfg.glassR) : 14) + 'px');
    root.style.setProperty('--r-avatar', (Number(cfg.avatarR) || 6) + 'px');
    root.style.setProperty('--fs-body', (isFinite(Number(cfg.fs)) ? Number(cfg.fs) : 15) + 'px');
    root.style.setProperty('--sz-nav', (Number(cfg.navH) || 52) + 'px');
    root.style.setProperty('--sz-tabbar', (Number(cfg.tabH) || 56) + 'px');
    root.style.setProperty('--sz-row', (Number(cfg.rowH) || 52) + 'px');
    root.style.setProperty('--row-gap', Math.max(0, Math.min(24, Number(cfg.rowGap) || 0)) + 'px');
    root.style.setProperty('--r-input', (Number(cfg.inputR) || 8) + 'px');

    /* 第十八轮：头像形状（方 / 圆角 / 圆） */
    var shape = cfg.avatarShape || 'rounded';
    var ar = shape === 'circle' ? '50%' : (shape === 'square' ? '3px' : ((Number(cfg.avatarR) || 6) + 'px'));
    root.style.setProperty('--r-avatar', ar);

    /* 第十八轮：气泡不透明度 / 正文行距 / 气泡图片 */
    var bOpa = Math.max(30, Math.min(100, Number(cfg.bubbleOpa) || 100));
    root.style.setProperty('--bubble-opa', bOpa + '%');
    /* 气泡底色透明度：算成 rgba 再交给 CSS，兼容老版本浏览器 */
    var cs = null;
    try { cs = getComputedStyle(root); } catch (e) {}
    var inRaw = cs ? cs.getPropertyValue('--c-bg-bubble-in').trim() : '';
    var outRaw = cs ? cs.getPropertyValue('--c-bubble-out').trim() : '';
    var inRgba = toRgba(inRaw, (bOpa / 100).toFixed(2));
    var outRgba = toRgba(outRaw, (bOpa / 100).toFixed(2));
    if (inRgba) root.style.setProperty('--bubble-in-rgba', inRgba);
    else root.style.removeProperty('--bubble-in-rgba');
    if (outRgba) root.style.setProperty('--bubble-out-rgba', outRgba);
    else root.style.removeProperty('--bubble-out-rgba');
    root.style.setProperty('--lh-body', String(Math.max(1.15, Math.min(1.9, Number(cfg.lineH) || 1.45))));
    /* 第十八轮补充：更细的排版参数 */
    root.style.setProperty('--letter-sp', (Number(cfg.letterSp) || 0) + 'px');
    root.style.setProperty('--bub-pad-x', (Number(cfg.bubPadX) || 11) + 'px');
    root.style.setProperty('--bub-pad-y', (Number(cfg.bubPadY) || 8) + 'px');
    root.style.setProperty('--av-size', (Number(cfg.avSize) || 34) + 'px');
    root.style.setProperty('--av-gap', (Number(cfg.avGap) || 8) + 'px');
    root.style.setProperty('--msg-gap', (Number(cfg.msgGap) || 0) + 'px');
    root.style.setProperty('--fs-nav', (Number(cfg.fsNav) || 16) + 'px');
    root.style.setProperty('--anim-ms', (Number(cfg.animMs) || 0) + 'ms');
    root.setAttribute('data-bubshadow', cfg.bubShadow === 'on' ? 'on' : 'off');
    /* 第十八轮第三批：消息文字颜色（空值就撤掉变量，回落到主题自己的颜色） */
    ['fgIn:--bub-in-fg', 'fgOut:--bub-out-fg', 'fgSub:--msg-sub-fg'].forEach(function(pair){
      var kv = pair.split(':'), v = cfg[kv[0]];
      v = (v && /^#[0-9a-f]{3,8}$/i.test(String(v))) ? String(v) : '';
      if (v) root.style.setProperty(kv[1], v);
      else root.style.removeProperty(kv[1]);
    });
    if (cfg.bubbleImg) root.style.setProperty('--bubble-img', 'url("' + String(cfg.bubbleImg).replace(/"/g, '%22') + '")');
    else root.style.removeProperty('--bubble-img');
    root.style.setProperty('--bubble-img-opa', String(Math.max(10, Math.min(100, Number(cfg.bubbleImgOpa) || 92)) / 100));

    /* 第十八轮：顶栏 / 底栏样式与透明度 */
    var barOpa = Math.max(30, Math.min(100, Number(cfg.barOpa) || 88)) / 100;
    var baseRgb = dark ? '20,20,22' : '247,247,249';
    root.style.setProperty('--c-bg-nav', 'rgba(' + baseRgb + ',' + barOpa + ')');
    root.style.setProperty('--c-bg-tab', 'rgba(' + baseRgb + ',' + barOpa + ')');
    root.setAttribute('data-bar', cfg.barStyle || 'glass');

    /* 第十八轮：查岗 / 提醒弹窗 */
    var popOpa = Math.max(40, Math.min(100, Number(cfg.popOpa) || 96)) / 100;
    root.style.setProperty('--pop-opa', String(popOpa));
    root.style.setProperty('--pop-r', (Number(cfg.popR) || 18) + 'px');
    root.style.setProperty('--pop-blur', 'blur(' + (Number(cfg.popBlur) || 18) + 'px) saturate(' + (dark ? 1.3 : 1.5) + ')');
    root.style.setProperty('--pop-bg', cfg.popStyle === 'solid'
      ? (dark ? '#202024' : '#FFFFFF')
      : 'rgba(' + (dark ? '28,28,32' : '255,255,255') + ',' + (popOpa * 0.9).toFixed(2) + ')');
    root.setAttribute('data-pop', cfg.popStyle || 'glass');
    root.style.setProperty('--pop-fg', dark ? '#F2F3F5' : '#111114');
    root.style.setProperty('--pop-sub', dark ? '#A6ABB3' : '#8A8F97');
    root.style.setProperty('--pop-line', dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.07)');

    /* 毛玻璃：模糊 + 不透明度（用户诉求：可调） */
    var blur = Math.max(0, Math.min(48, Number(cfg.glassBlur)));
    var opa = Math.max(30, Math.min(96, Number(cfg.glassOpa))) / 100;
    var darkBase = dark ? '17,17,17' : '252,252,252';
    /* 预设若有自己的 --glass-bg 底色，改为在它基础上调透明度 */
    root.style.setProperty('--glass-blur', 'blur(' + blur + 'px) saturate(' + (dark ? 1.45 : 1.6) + ')');
    root.style.setProperty('--glass-bg', 'rgba(' + darkBase + ',' + opa + ')');

    /* 页面背景（用户诉求：四个栏整个背景可替换） */
    var bgId = BG[cfg.bg] ? cfg.bg : 'none';
    var bgDef = BG[bgId];
    var bgGrad = dark ? bgDef.dark : bgDef.light;
    if (bgGrad) root.style.setProperty('--bg-page-grad', bgGrad);
    else root.style.removeProperty('--bg-page-grad');

    /* 头像框 */
    var frame = '';
    if (cfg.frame === 'ring') frame = '0 0 0 1.5px ' + a.brand + ' inset,0 0 0 1.5px rgba(0,0,0,.18)';
    else if (cfg.frame === 'glow') frame = '0 0 0 1.5px ' + a.brand + ' inset,0 0 12px ' + a.brand + '66';
    else if (cfg.frame === 'gold') frame = '0 0 0 2px #D8B476 inset,0 4px 12px rgba(216,180,118,.28)';
    root.style.setProperty('--sh-avatar', frame || 'none');

    /* 悬浮播放条 */
    var gp = {};
    if (cfg.float === 'pill') { gp.r = '999px'; gp.bg = 'var(--c-bg-panel)'; gp.blur = 'blur(18px)'; }
    else if (cfg.float === 'card') { gp.r = '10px'; gp.bg = 'var(--c-bg-panel)'; gp.blur = 'none'; }
    else { gp.r = '14px'; gp.bg = 'var(--c-bg-elev)'; gp.blur = 'blur(24px) saturate(1.35)'; }
    root.style.setProperty('--r-float', gp.r);
    root.style.setProperty('--bg-float', gp.bg);
    root.style.setProperty('--blur-float', gp.blur);

    /* 阴影总开关 */
    root.style.setProperty('--sh-card', cfg.shadowOn === false ? 'none' : (dark ? '0 0 0 .5px rgba(255,255,255,.035) inset' : '0 0 0 .5px rgba(0,0,0,.045) inset'));

    /* 属性开关 */
    root.setAttribute('data-preset', PRESETS[cfg.preset] ? cfg.preset : 'wechat');
    root.setAttribute('data-bubble', cfg.bubble);
    root.setAttribute('data-bubble-fit', cfg.bubbleImgFit || 'cover');
    root.setAttribute('data-frame', cfg.frame);
    root.setAttribute('data-float', cfg.float);
    root.setAttribute('data-anim', cfg.msgAnim || 'slide');
    /* 毛玻璃：off 不设属性；on 设空串；tint 设 tint */
    if (cfg.glass === 'off' || !cfg.glass) root.removeAttribute('data-glass');
    else root.setAttribute('data-glass', cfg.glass === 'tint' ? 'tint' : 'on');
    /* 背景：设了自定义渐变才加 data-bg，用来把外壳变透明 */
    if (bgGrad) root.setAttribute('data-bg', bgId);
    else root.removeAttribute('data-bg');
  }

  /* 只作用于「纯文字气泡」的选择器后缀：卡片、图片、表情、语音各有自己的版式，
     这里一律排除，避免美化参数把互动卡片压变形（红包/转账/礼物卡就是靠这一条保住的） */
  var BUB = '.bubble:not(.card):not(.media):not(.sticker-text):not(.voice)';
  var BUBP = BUB + '::before';

  /* 运行时补充规则 */
  var st = document.createElement('style');
  st.id = 'wcc-beauty-style';
  st.textContent = [
    '.av,.avatar{box-shadow:var(--sh-avatar,none)}',
    '.bubble{border-radius:var(--r-bubble,5px)}',
    '.row.out .bubble{background:var(--c-bubble-out)!important;color:var(--c-bubble-out-t)!important}',
    '.row.in .bubble{background:var(--c-bg-bubble-in)!important;color:var(--c-text)!important}',
    '.row.in .bubble::after,.row.out .bubble::after{opacity:0}',
    'html[data-float="glass"] .wcc-gp{backdrop-filter:var(--blur-float);-webkit-backdrop-filter:var(--blur-float)}',
    'html[data-anim="none"] .row{animation:none!important}',
    'html[data-anim="fade"] .row{animation:wccFade .18s ease both}',
    '@keyframes wccFade{from{opacity:0}to{opacity:1}}',
    /* 气泡描边形态 */
    'html[data-bubble="outline"] .row.in .bubble{background:transparent!important;border:1px solid var(--c-line-strong);color:var(--c-text)!important}',
    'html[data-bubble="outline"] .row.out .bubble{background:transparent!important;border:1px solid var(--c-brand);color:var(--c-brand)!important}',
    /* 气泡毛玻璃形态 */
    'html[data-bubble="glass"] .row.in .bubble{background:var(--glass-bg)!important;-webkit-backdrop-filter:var(--glass-blur);backdrop-filter:var(--glass-blur);border:.5px solid var(--glass-border)}',
    'html[data-bubble="glass"] .row.out .bubble{background:var(--c-brand-weak)!important;-webkit-backdrop-filter:var(--glass-blur);backdrop-filter:var(--glass-blur);border:.5px solid var(--glass-border);color:var(--c-text-strong)!important}',
    /* 第26轮：毛玻璃气泡圆角可调（只作用于毛玻璃形态） */
    /* 第29轮修复：原选择器里混进了反斜杠（data-bubble=\"glass\"），CSS 解析失败，
       于是「毛玻璃气泡圆角」滑块怎么调都没反应。 */
    'html[data-bubble="glass"] .row .bubble{border-radius:var(--r-bubble-glass,14px)}',
    /* 布局密度：只管会话列表的行，不要压在聊天消息上（压在 .row 上会把每条消息撑到 52px） */
    'html[data-beauty] .chat-item,html[data-beauty] .chat-list > li{min-height:var(--sz-row,52px)}',
    /* 输入区圆角 */
    'html[data-beauty] .input-bar .in,html[data-beauty] .ipt,html[data-beauty] .chat-input{border-radius:var(--r-input,8px)}',
    /* ===== 第十八轮 ===== */
    /* 气泡不透明度（只让普通文字气泡透气，互动卡片保持自己的渐变与文字对比度） */
    'html[data-beauty] .row.in ' + BUB + '{background:var(--bubble-in-rgba,var(--c-bg-bubble-in))!important}',
    'html[data-beauty] .row.out ' + BUB + '{background:var(--bubble-out-rgba,var(--c-bubble-out))!important}',
    /* 消息字体紧凑程度 + 字间距 + 内边距 */
    'html[data-beauty] .row .bubble,html[data-beauty] .row .bubble .txt{line-height:var(--lh-body,1.45)}',
    'html[data-beauty] .row ' + BUB + '{font-size:var(--fs-body,15px);letter-spacing:var(--letter-sp,0px);padding:var(--bub-pad-y,8px) var(--bub-pad-x,11px)}',
    'html[data-beauty] .row ' + BUB + ' .txt{letter-spacing:var(--letter-sp,0px)}',
    /* 第十八轮第三批：消息文字颜色（卡片、图片、表情、语音不在 BUB 里，配色不受影响） */
    'html[data-beauty] .row.in ' + BUB + '{color:var(--bub-in-fg,var(--c-text))!important}',
    'html[data-beauty] .row.out ' + BUB + '{color:var(--bub-out-fg,var(--c-bubble-out-t))!important}',
    'html[data-beauty] .row ' + BUB + ' .txt{color:inherit}',
    'html[data-beauty] .time-sep{color:var(--msg-sub-fg,var(--c-text-3))}',
    /* 自定义气泡图片：独立底层，文字和卡片都不受影响 */
    'html[data-beauty] .bubble{position:relative;isolation:isolate}',
    'html[data-beauty] .row ' + BUBP + '{content:"";position:absolute;inset:0;border-radius:inherit;background-image:var(--bubble-img,none);background-position:center;background-repeat:no-repeat;background-size:cover;opacity:var(--bubble-img-opa,.92);z-index:-1;pointer-events:none}',
    'html[data-bubble-fit="contain"] .row ' + BUBP + '{background-size:contain;background-repeat:no-repeat}',
    'html[data-bubble-fit="repeat"] .row ' + BUBP + '{background-size:auto;background-repeat:repeat}',
    'html[data-bubble-fit="stretch"] .row ' + BUBP + '{background-size:100% 100%;background-repeat:no-repeat}',
    /* 头像尺寸 / 间距 / 消息间距 / 顶栏字号 */
    'html[data-beauty] .row{gap:var(--av-gap,8px);margin-bottom:var(--msg-gap,0px)}',
    'html[data-beauty] .row > .av{width:var(--av-size,34px);height:var(--av-size,34px);border-radius:var(--r-avatar,6px)}',
    'html[data-beauty] .row > .av img{border-radius:inherit}',
    'html[data-beauty] .bwrap{max-width:calc(100% - (var(--av-size,34px) + var(--av-gap,8px) + 54px))}',
    'html[data-beauty] .hd-title,html[data-beauty] .nav .title,html[data-beauty] .nav-title{font-size:var(--fs-nav,16px)}',
    /* 气泡投影开关 */
    'html[data-bubshadow="on"] .row ' + BUB + '{box-shadow:0 1px 3px rgba(0,0,0,.16)}',
    /* 动效时长 */
    'html[data-anim="fade"] .row{animation:wccFade var(--anim-ms,180ms) ease both}',
    /* 输入框圆角（chat.html 真实控件是 .ib-input） */
    'html[data-beauty] .inputbar .ib-input,html[data-beauty] .ib-input{border-radius:var(--r-input,8px)}',
    /* 底栏/输入区高度 */
    'html[data-beauty] .inputbar{min-height:var(--sz-tabbar,56px)}',
    /* 顶栏 / 底栏样式 */
    'html[data-bar="solid"] .hd,html[data-bar="solid"] .header,html[data-bar="solid"] .navbar,html[data-bar="solid"] .tabbar,html[data-bar="solid"] .tab-bar,html[data-bar="solid"] .topbar,html[data-bar="solid"] .bottom-bar{background:var(--c-bg-tab)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',
    'html[data-bar="line"] .hd,html[data-bar="line"] .header,html[data-bar="line"] .navbar,html[data-bar="line"] .tabbar,html[data-bar="line"] .tab-bar,html[data-bar="line"] .topbar,html[data-bar="line"] .bottom-bar{background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border-bottom:.5px solid var(--c-line)}',
    presetCSS()
  ].join('\n');

  function mount() {
    if (!st.parentNode) (document.head || document.documentElement).appendChild(st);
    root.setAttribute('data-beauty', 'on');
    paint();
  }
  if (document.head) mount(); else document.addEventListener('DOMContentLoaded', mount);

  document.addEventListener('wcc-theme', function () { paint(); });

  window.WCCBeauty = {
    DEF: DEF,
    PRESETS: PRESETS,
    BG: BG,
    ACCENT: ACCENT,
    setPreset: function (id) {
      if (!PRESETS[id]) return cfg;
      cfg.preset = id;
      cfg.bg = 'none';
      if (PRESETS[id].mode === 'dark' && window.WCCTheme) window.WCCTheme.setMode('dark');
      try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
      paint();
      document.dispatchEvent(new CustomEvent('wcc-beauty', { detail: { preset: id } }));
      return cfg;
    },
    setBg: function (id) {
      if (!BG[id]) return cfg;
      cfg.bg = id;
      try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
      paint();
      document.dispatchEvent(new CustomEvent('wcc-beauty', { detail: { bg: id } }));
      return cfg;
    },
    cfg: function () { return cfg; },
    preview: function (patch) {
      for (var k in patch) cfg[k] = patch[k];
      if (patch.accent) cfg.preset = 'wechat';
      paint();
    },
    save: function (patch) {
      for (var k in patch) cfg[k] = patch[k];
      if (patch.accent) cfg.preset = 'wechat';
      try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
      paint();
      return cfg;
    },
    reset: function () {
      cfg = {};
      for (var k in DEF) cfg[k] = DEF[k];
      try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
      paint();
      return cfg;
    },
    reload: function () { cfg = read(); paint(); }
  };
})();
