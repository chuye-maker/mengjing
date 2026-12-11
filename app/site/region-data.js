/* ============================================================================
   region-data.js —— 第十九轮新增：梦角地区 / 时区（离线表 + 时区计算）
   ----------------------------------------------------------------------------
   用途：
     1) 梦角可以归属到某个国家下的某个地区，他的时间、白天黑夜都按那里的时区走；
     2) 自建地区也必须选一个归属国家，同样用该国的时区；
     3) 聊天页时间戳、方位感应、夜间判断统一从这里取时间。

   说明：时区换算用浏览器内置的 Intl（Chrome 98 已支持 timeZone），
        不依赖运行时联网；下面的国家/地区表是静态数据，可随时补充。
   ==========================================================================*/
(function (g) {
  'use strict';

  var CUSTOM_KEY = 'wcc_regions_custom_v1';
  var DREAMS_KEY = 'wechat_dreams';

  /* 国家 → 地区（id 用拼音，tz 用 IANA 名） */
  var COUNTRIES = [
    { id: 'cn', name: '中国', flag: '🇨🇳', regions: [
      { id: 'shanghai', name: '北京 / 上海', tz: 'Asia/Shanghai' },
      { id: 'urumqi',   name: '乌鲁木齐',    tz: 'Asia/Shanghai' },
      { id: 'hongkong', name: '香港',        tz: 'Asia/Hong_Kong' },
      { id: 'taipei',   name: '台北',        tz: 'Asia/Taipei' }
    ]},
    { id: 'us', name: '美国', flag: '🇺🇸', regions: [
      { id: 'newyork',    name: '纽约 · 东部时间', tz: 'America/New_York' },
      { id: 'chicago',    name: '芝加哥 · 中部时间', tz: 'America/Chicago' },
      { id: 'denver',     name: '丹佛 · 山地时间', tz: 'America/Denver' },
      { id: 'losangeles', name: '洛杉矶 · 太平洋时间', tz: 'America/Los_Angeles' },
      { id: 'anchorage',  name: '阿拉斯加', tz: 'America/Anchorage' },
      { id: 'honolulu',   name: '夏威夷', tz: 'Pacific/Honolulu' }
    ]},
    { id: 'uk', name: '英国', flag: '🇬🇧', regions: [
      { id: 'london', name: '伦敦', tz: 'Europe/London' }
    ]},
    { id: 'ca', name: '加拿大', flag: '🇨🇦', regions: [
      { id: 'toronto',  name: '多伦多 · 东部时间', tz: 'America/Toronto' },
      { id: 'winnipeg', name: '温尼伯 · 中部时间', tz: 'America/Winnipeg' },
      { id: 'edmonton', name: '埃德蒙顿 · 山地时间', tz: 'America/Edmonton' },
      { id: 'vancouver',name: '温哥华 · 太平洋时间', tz: 'America/Vancouver' }
    ]},
    { id: 'ru', name: '俄罗斯', flag: '🇷🇺', regions: [
      { id: 'moscow',   name: '莫斯科', tz: 'Europe/Moscow' },
      { id: 'yekat',    name: '叶卡捷琳堡', tz: 'Asia/Yekaterinburg' },
      { id: 'novosib',  name: '新西伯利亚', tz: 'Asia/Novosibirsk' },
      { id: 'vladivostok', name: '符拉迪沃斯托克', tz: 'Asia/Vladivostok' }
    ]},
    { id: 'au', name: '澳大利亚', flag: '🇦🇺', regions: [
      { id: 'sydney',  name: '悉尼', tz: 'Australia/Sydney' },
      { id: 'melbourne', name: '墨尔本', tz: 'Australia/Melbourne' },
      { id: 'brisbane',name: '布里斯班', tz: 'Australia/Brisbane' },
      { id: 'adelaide',name: '阿德莱德', tz: 'Australia/Adelaide' },
      { id: 'perth',   name: '珀斯', tz: 'Australia/Perth' }
    ]},
    { id: 'kr', name: '韩国', flag: '🇰🇷', regions: [
      { id: 'seoul', name: '首尔', tz: 'Asia/Seoul' }
    ]},
    { id: 'jp', name: '日本', flag: '🇯🇵', regions: [
      { id: 'tokyo', name: '东京', tz: 'Asia/Tokyo' },
      { id: 'osaka', name: '大阪', tz: 'Asia/Tokyo' }
    ]},
    { id: 'fr', name: '法国', flag: '🇫🇷', regions: [
      { id: 'paris', name: '巴黎', tz: 'Europe/Paris' }
    ]},
    { id: 'de', name: '德国', flag: '🇩🇪', regions: [
      { id: 'berlin', name: '柏林', tz: 'Europe/Berlin' }
    ]},
    { id: 'it', name: '意大利', flag: '🇮🇹', regions: [
      { id: 'rome', name: '罗马', tz: 'Europe/Rome' }
    ]},
    { id: 'es', name: '西班牙', flag: '🇪🇸', regions: [
      { id: 'madrid', name: '马德里', tz: 'Europe/Madrid' }
    ]},
    { id: 'nl', name: '荷兰', flag: '🇳🇱', regions: [
      { id: 'amsterdam', name: '阿姆斯特丹', tz: 'Europe/Amsterdam' }
    ]},
    { id: 'sg', name: '新加坡', flag: '🇸🇬', regions: [
      { id: 'sg', name: '新加坡', tz: 'Asia/Singapore' }
    ]},
    { id: 'th', name: '泰国', flag: '🇹🇭', regions: [
      { id: 'bkk', name: '曼谷', tz: 'Asia/Bangkok' }
    ]},
    { id: 'vn', name: '越南', flag: '🇻🇳', regions: [
      { id: 'hcm', name: '胡志明市', tz: 'Asia/Ho_Chi_Minh' }
    ]},
    { id: 'my', name: '马来西亚', flag: '🇲🇾', regions: [
      { id: 'kl', name: '吉隆坡', tz: 'Asia/Kuala_Lumpur' }
    ]},
    { id: 'id', name: '印度尼西亚', flag: '🇮🇩', regions: [
      { id: 'jkt', name: '雅加达', tz: 'Asia/Jakarta' }
    ]},
    { id: 'ph', name: '菲律宾', flag: '🇵🇭', regions: [
      { id: 'mnl', name: '马尼拉', tz: 'Asia/Manila' }
    ]},
    { id: 'in', name: '印度', flag: '🇮🇳', regions: [
      { id: 'delhi', name: '新德里', tz: 'Asia/Kolkata' }
    ]},
    { id: 'ae', name: '阿联酋', flag: '🇦🇪', regions: [
      { id: 'dubai', name: '迪拜', tz: 'Asia/Dubai' }
    ]},
    { id: 'tr', name: '土耳其', flag: '🇹🇷', regions: [
      { id: 'istanbul', name: '伊斯坦布尔', tz: 'Europe/Istanbul' }
    ]},
    { id: 'br', name: '巴西', flag: '🇧🇷', regions: [
      { id: 'sp', name: '圣保罗', tz: 'America/Sao_Paulo' }
    ]},
    { id: 'ar', name: '阿根廷', flag: '🇦🇷', regions: [
      { id: 'ba', name: '布宜诺斯艾利斯', tz: 'America/Argentina/Buenos_Aires' }
    ]},
    { id: 'mx', name: '墨西哥', flag: '🇲🇽', regions: [
      { id: 'mex', name: '墨西哥城', tz: 'America/Mexico_City' }
    ]},
    { id: 'nz', name: '新西兰', flag: '🇳🇿', regions: [
      { id: 'akl', name: '奥克兰', tz: 'Pacific/Auckland' }
    ]},
    { id: 'eg', name: '埃及', flag: '🇪🇬', regions: [
      { id: 'cairo', name: '开罗', tz: 'Africa/Cairo' }
    ]},
    { id: 'za', name: '南非', flag: '🇿🇦', regions: [
      { id: 'jhb', name: '约翰内斯堡', tz: 'Africa/Johannesburg' }
    ]}
  ];

  var CHINA = { country: 'cn', region: 'shanghai', tz: 'Asia/Shanghai', label: '中国 · 北京 / 上海', flag: '🇨🇳' };

  function rd(k, d) {
    try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; }
  }
  function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- 自建地区 ---------- */
  function customList() {
    var a = rd(CUSTOM_KEY, []);
    return Array.isArray(a) ? a : [];
  }
  function addCustom(o) {
    o = o || {};
    var list = customList();
    var item = {
      id: 'c_' + Date.now().toString(36),
      name: String(o.name || '我的地区').slice(0, 16),
      country: String(o.country || 'cn'),
      tz: String(o.tz || 'Asia/Shanghai'),
      custom: true
    };
    list.push(item); wr(CUSTOM_KEY, list);
    return item;
  }
  function delCustom(id) {
    wr(CUSTOM_KEY, customList().filter(function (x) { return x.id !== id; }));
  }

  /* 国家表（把自建地区挂到对应国家下面） */
  function countries() {
    var out = COUNTRIES.map(function (c) {
      return { id: c.id, name: c.name, flag: c.flag, regions: c.regions.slice() };
    });
    customList().forEach(function (r) {
      var c = out.filter(function (x) { return x.id === r.country; })[0];
      if (!c) { c = { id: r.country, name: r.country, flag: '📍', regions: [] }; out.push(c); }
      c.regions.push({ id: r.id, name: r.name, tz: r.tz, custom: true, country: r.country });
    });
    return out;
  }
  function countryById(id) { return countries().filter(function (c) { return c.id === id; })[0] || null; }
  function regionById(countryId, regionId) {
    var c = countryById(countryId); if (!c) return null;
    return c.regions.filter(function (r) { return r.id === regionId; })[0] || null;
  }
  /* 用 tz 反查一个像样的标签 */
  function labelOf(tz, countryId, regionId) {
    if (countryId) {
      var c = countryById(countryId);
      var r = regionById(countryId, regionId);
      if (c && r) return (c.flag ? c.flag + ' ' : '') + c.name + ' · ' + r.name;
    }
    var found = '';
    countries().forEach(function (c) {
      c.regions.forEach(function (r) {
        if (!found && r.tz === tz) found = (c.flag ? c.flag + ' ' : '') + c.name + ' · ' + r.name;
      });
    });
    return found || tz;
  }

  /* ---------- 时区工具 ---------- */
  function parts(tz, ts) {
    ts = ts == null ? Date.now() : ts;
    var o = {};
    try {
      var f = new Intl.DateTimeFormat('en-US', {
        timeZone: tz || 'Asia/Shanghai', hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short'
      });
      f.formatToParts(new Date(ts)).forEach(function (p) { o[p.type] = p.value; });
    } catch (e) { o = {}; }
    return {
      y: Number(o.year || 0), m: Number(o.month || 0), d: Number(o.day || 0),
      hh: Number(o.hour || 0) % 24, mm: Number(o.minute || 0),
      wd: o.weekday || ''
    };
  }
  function pad(n) { n = Number(n) || 0; return (n < 10 ? '0' : '') + n; }
  function hm(tz, ts) { var p = parts(tz, ts); return pad(p.hh) + ':' + pad(p.mm); }
  function dayKey(tz, ts) { var p = parts(tz, ts); return p.y + '-' + pad(p.m) + '-' + pad(p.d); }
  function hourIn(tz, ts) { return parts(tz, ts).hh; }
  function offsetMin(tz, ts) {
    var p = parts(tz, ts);
    if (!p.y) return 0;
    var asUTC = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, 0);
    var base = Math.floor((ts == null ? Date.now() : ts) / 60000) * 60000;
    return Math.round((asUTC - base) / 60000);
  }
  function offsetLabel(tz, ts) {
    var m = offsetMin(tz, ts);
    var sign = m < 0 ? '-' : '+';
    m = Math.abs(m);
    var h = Math.floor(m / 60), mm = m % 60;
    return 'UTC' + sign + h + (mm ? ':' + pad(mm) : '');
  }
  function diffHours(tzA, tzB, ts) {
    var a = offsetMin(tzA, ts), b = offsetMin(tzB, ts);
    return Math.round(((b - a) / 60) * 10) / 10;
  }

  var WD = { Mon: '周一', Tue: '周二', Wed: '周三', Thu: '周四', Fri: '周五', Sat: '周六', Sun: '周日' };
  function weekdayCN(tz, ts) { return WD[parts(tz, ts).wd] || ''; }

  /* 微信式时间戳：今天 HH:mm / 昨天 HH:mm / 前天及以前 月日 周X HH:mm / 跨年 年月日 HH:mm */
  function stamp(tz, ts, nowTs) {
    ts = ts == null ? Date.now() : ts;
    nowTs = nowTs == null ? Date.now() : nowTs;
    var p = parts(tz, ts), n = parts(tz, nowTs);
    var sameDay = (p.y === n.y && p.m === n.m && p.d === n.d);
    if (sameDay) return hm(tz, ts);
    var dayMs = 86400000;
    var a = Date.UTC(p.y, p.m - 1, p.d), b = Date.UTC(n.y, n.m - 1, n.d);
    var gap = Math.round((b - a) / dayMs);
    if (gap === 1) return '昨天 ' + hm(tz, ts);
    if (p.y === n.y) return (p.m) + '月' + p.d + '日 ' + weekdayCN(tz, ts) + ' ' + hm(tz, ts);
    return p.y + '年' + p.m + '月' + p.d + '日 ' + hm(tz, ts);
  }
  /* 分隔行用的「日期 + 时间」长格式（跨天强制显示日期） */
  function stampLong(tz, ts, nowTs) {
    ts = ts == null ? Date.now() : ts;
    var p = parts(tz, ts);
    return (p.m) + '月' + p.d + '日 ' + (p.hh + ':' + pad(p.mm));
  }

  /* ---------- 梦角 → 地区 ---------- */
  function dreams() { var a = rd(DREAMS_KEY, []); return Array.isArray(a) ? a : []; }
  function dreamByKey(key) {
    var a = dreams();
    for (var i = 0; i < a.length; i++) { if (a[i] && (a[i].key === key || a[i].name === key)) return a[i]; }
    return a[0] || null;
  }
  function regionOfDream(key) {
    var d = dreamByKey(key) || {};
    if (d.tz) return { country: d.country || '', region: d.region || '', tz: d.tz, label: d.regionLabel || labelOf(d.tz, d.country, d.region) };
    return { country: CHINA.country, region: CHINA.region, tz: CHINA.tz, label: CHINA.label, flag: CHINA.flag };
  }
  function setDreamRegion(key, o) {
    o = o || {};
    var a = dreams(), hit = false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] && (a[i].key === key || a[i].name === key)) {
        a[i].country = o.country || '';
        a[i].region = o.region || '';
        a[i].tz = o.tz || CHINA.tz;
        a[i].regionLabel = o.label || labelOf(a[i].tz, a[i].country, a[i].region);
        hit = true; break;
      }
    }
    /* 第二十一轮：原来只有命中通讯录里的梦角才写入，没命中就 silently 失败，
       于是设置完再读又回落到北京时间。这里改成找不到就补一条记录。 */
    if (!hit && key) {
      a.push({
        key: String(key), name: String(o.name || key),
        country: o.country || '', region: o.region || '',
        tz: o.tz || CHINA.tz,
        regionLabel: o.label || labelOf(o.tz || CHINA.tz, o.country, o.region)
      });
      hit = true;
    }
    if (hit) wr(DREAMS_KEY, a);
    return hit;
  }
  function myTz() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'; } catch (e) { return 'Asia/Shanghai'; }
  }
  function isAway(key) {
    var r = regionOfDream(key);
    return r.tz && r.tz !== myTz();
  }

  g.WCCRegion = {
    KEY_CUSTOM: CUSTOM_KEY,
    COUNTRIES: COUNTRIES,
    DEFAULT: CHINA,
    countries: countries,
    countryById: countryById,
    regionById: regionById,
    labelOf: labelOf,
    customList: customList,
    addCustom: addCustom,
    delCustom: delCustom,
    parts: parts,
    hm: hm,
    dayKey: dayKey,
    hourIn: hourIn,
    offsetMin: offsetMin,
    offsetLabel: offsetLabel,
    diffHours: diffHours,
    weekdayCN: weekdayCN,
    stamp: stamp,
    stampLong: stampLong,
    myTz: myTz,
    dreamByKey: dreamByKey,
    regionOfDream: regionOfDream,
    setDreamRegion: setDreamRegion,
    isAway: isAway
  };
})(window);