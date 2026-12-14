/* 第十六轮 · 梦境出行 / 购票 / 酒店 / 房间 共用数据层
   所有消费统一走 WCCWallet；所有订单落 localStorage；梦角消息投递到聊天收件箱。 */
(function () {
  'use strict';

  var RIDE_KEY = 'wcc_rides_v1';
  var TICKET_KEY = 'wcc_tickets_v1';
  var BOOK_KEY = 'wcc_hotel_bookings_v1';
  var PLACE_KEY = 'wcc_travel_places_v1';
  var HOTEL_ONLINE_KEY = 'wcc_travel_hotels_online_v1';
  var MEMORY_KEY = 'wcc_room_memories_v1';
  var CITY_KEY = 'wcc_travel_city_v1';
  var SNOOZE_KEY = 'wcc_travel_remind_snooze_v1';

  function money(n) { n = Number(n) || 0; return Math.round(n * 100) / 100; }
  function fmt(n) { return money(n).toFixed(2); }
  function uid(p) { return (p || 'id') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function read(key, def) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      if (v == null) return def;
      return v;
    } catch (e) { return def; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return iso(new Date()); }
  function addDays(dateStr, n) {
    var d = dateStr ? new Date(dateStr + 'T12:00:00') : new Date();
    d.setDate(d.getDate() + (Number(n) || 0));
    return iso(d);
  }
  function dateCN(s) {
    if (!s) return '';
    var p = String(s).split('-');
    return Number(p[1]) + '月' + Number(p[2]) + '日';
  }
  function weekdayCN(s) {
    var w = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return w[new Date(s + 'T12:00:00').getDay()];
  }
  function durationCN(min) {
    min = Number(min) || 0;
    var h = Math.floor(min / 60), m = min % 60;
    return (h ? h + '小时' : '') + (m ? m + '分' : '') || '0分';
  }
  function hash(str) {
    str = String(str || '');
    var h = 0;
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
  }
  function haversine(a, b) {
    if (!a || !b) return 6;
    var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
    var la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }

  /* ---------------- 城市与地名 ---------------- */
  var CITIES = [
    { id: 'beijing', name: '北京', en: 'Beijing', center: [39.9042, 116.4074], zoom: 12, tile: 'amap', bounds: [116.20, 39.75, 116.60, 40.10],
      pois: [
        { id: 'tiananmen', name: '天安门', lat: 39.9087, lng: 116.3975, kind: '地标' },
        { id: 'guomao', name: '国贸 CBD', lat: 39.9085, lng: 116.4610, kind: '商圈' },
        { id: 'sanlitun', name: '三里屯', lat: 39.9337, lng: 116.4551, kind: '商圈' },
        { id: '798', name: '798 艺术区', lat: 39.9847, lng: 116.4957, kind: '艺术' },
        { id: 'summer', name: '颐和园', lat: 39.9999, lng: 116.2755, kind: '公园' },
        { id: 'south', name: '北京南站', lat: 39.8652, lng: 116.3786, kind: '车站' },
        { id: 'capital', name: '首都机场 T3', lat: 40.0799, lng: 116.6031, kind: '机场' }
      ] },
    { id: 'shanghai', name: '上海', en: 'Shanghai', center: [31.2304, 121.4737], zoom: 12, tile: 'amap', bounds: [121.30, 31.10, 121.70, 31.35],
      pois: [
        { id: 'bund', name: '外滩', lat: 31.2397, lng: 121.4900, kind: '地标' },
        { id: 'lujiazui', name: '陆家嘴', lat: 31.2397, lng: 121.5000, kind: '商圈' },
        { id: 'jingan', name: '静安寺', lat: 31.2230, lng: 121.4450, kind: '商圈' },
        { id: 'wukang', name: '武康路', lat: 31.2085, lng: 121.4380, kind: '街区' },
        { id: 'hongqiao', name: '虹桥火车站', lat: 31.1966, lng: 121.3200, kind: '车站' },
        { id: 'pvg', name: '浦东机场 T2', lat: 31.1443, lng: 121.8083, kind: '机场' },
        { id: 'xintiandi', name: '新天地', lat: 31.2196, lng: 121.4750, kind: '街区' }
      ] },
    { id: 'seoul', name: '首尔', en: 'Seoul', center: [37.5665, 126.9780], zoom: 12, tile: 'esri', bounds: [126.85, 37.45, 127.15, 37.65],
      pois: [
        { id: 'gyeongbok', name: '景福宫', lat: 37.5796, lng: 126.9770, kind: '地标' },
        { id: 'myeongdong', name: '明洞', lat: 37.5636, lng: 126.9850, kind: '商圈' },
        { id: 'hangang', name: '汉江公园', lat: 37.5285, lng: 126.9340, kind: '公园' },
        { id: 'gangnam', name: '江南', lat: 37.4979, lng: 127.0276, kind: '商圈' },
        { id: 'seoulst', name: '首尔站', lat: 37.5547, lng: 126.9707, kind: '车站' },
        { id: 'icn', name: '仁川机场 T1', lat: 37.4602, lng: 126.4407, kind: '机场' },
        { id: 'namsan', name: '南山塔', lat: 37.5512, lng: 126.9882, kind: '地标' }
      ] },
    { id: 'newyork', name: '纽约', en: 'New York', center: [40.7128, -74.0060], zoom: 12, tile: 'esri', bounds: [-74.10, 40.62, -73.85, 40.85],
      pois: [
        { id: 'times', name: '时代广场', lat: 40.7580, lng: -73.9855, kind: '地标' },
        { id: 'central', name: '中央公园', lat: 40.7829, lng: -73.9654, kind: '公园' },
        { id: 'wall', name: '华尔街', lat: 40.7069, lng: -74.0113, kind: '街区' },
        { id: 'bridge', name: '布鲁克林大桥', lat: 40.7061, lng: -73.9969, kind: '地标' },
        { id: 'jfk', name: '肯尼迪机场 T4', lat: 40.6413, lng: -73.7781, kind: '机场' },
        { id: 'grand', name: '中央车站', lat: 40.7527, lng: -73.9772, kind: '车站' },
        { id: 'soho', name: 'SoHo', lat: 40.7233, lng: -74.0000, kind: '街区' }
      ] },
    { id: 'washington', name: '华盛顿', en: 'Washington D.C.', center: [38.9072, -77.0369], zoom: 12, tile: 'esri', bounds: [-77.15, 38.80, -76.90, 39.00],
      pois: [
        { id: 'whitehouse', name: '白宫', lat: 38.8977, lng: -77.0365, kind: '地标' },
        { id: 'capitol', name: '国会山', lat: 38.8899, lng: -77.0091, kind: '地标' },
        { id: 'georgetown', name: '乔治城', lat: 38.9096, lng: -77.0653, kind: '街区' },
        { id: 'lincoln', name: '林肯纪念堂', lat: 38.8893, lng: -77.0502, kind: '地标' },
        { id: 'dulles', name: '杜勒斯机场', lat: 38.9531, lng: -77.4565, kind: '机场' },
        { id: 'union', name: '联合车站', lat: 38.8977, lng: -77.0064, kind: '车站' },
        { id: 'wharf', name: '码头区', lat: 38.8780, lng: -77.0220, kind: '街区' }
      ] },
    { id: 'westchester', name: '威彻斯特', en: 'Westchester', center: [41.1220, -73.7949], zoom: 12, tile: 'esri', bounds: [-73.90, 40.95, -73.60, 41.25],
      pois: [
        { id: 'whiteplains', name: '白原市', lat: 41.0340, lng: -73.7629, kind: '城区' },
        { id: 'hudson', name: '哈德逊河畔', lat: 41.1220, lng: -73.7949, kind: '河岸' },
        { id: 'hpn', name: '威彻斯特机场', lat: 41.0670, lng: -73.7076, kind: '机场' },
        { id: 'greenwich', name: '格林威治', lat: 41.0262, lng: -73.6282, kind: '街区' },
        { id: 'manor', name: '洛克菲勒庄园', lat: 41.0900, lng: -73.8200, kind: '庄园' },
        { id: 'train', name: '白原站', lat: 41.0348, lng: -73.7750, kind: '车站' }
      ] },
    { id: 'yunmeng', name: '云梦泽', en: 'Yunmeng', center: [50, 50], zoom: 3, tile: 'none', dream: true, bounds: [0, 0, 100, 100],
      pois: [
        { id: 'tianshu', name: '天枢码头', lat: 48, lng: 52, kind: '渡口' },
        { id: 'langqiao', name: '云上廊桥', lat: 56, lng: 44, kind: '地标' },
        { id: 'wuyin', name: '雾隐巷', lat: 41, lng: 58, kind: '街区' },
        { id: 'xingdeng', name: '星灯广场', lat: 51, lng: 61, kind: '广场' },
        { id: 'guimeng', name: '归梦车站', lat: 38, lng: 47, kind: '车站' },
        { id: 'baita', name: '白塔', lat: 59, lng: 55, kind: '地标' },
        { id: 'chaoxi', name: '潮汐剧院', lat: 44, lng: 40, kind: '剧院' }
      ] },
    /* 第49轮（用户：城市也比较少，多增加几个主要旅游城市） */
    { id: 'sanya', name: '三亚', en: 'Sanya', center: [18.2528, 109.5119], zoom: 12, tile: 'amap', bounds: [109.30, 18.10, 109.80, 18.45],
      pois: [
        { id: 'yalongwan', name: '亚龙湾', lat: 18.2290, lng: 109.6300, kind: '海湾' },
        { id: 'dadonghai', name: '大东海', lat: 18.2280, lng: 109.5150, kind: '海湾' },
        { id: 'wuzhizhou', name: '蜈支洲岛', lat: 18.3160, lng: 109.7620, kind: '海岛' },
        { id: 'houhai', name: '后海村', lat: 18.3900, lng: 109.7400, kind: '村落' },
        { id: 'fenjiezhou', name: '分界洲岛', lat: 18.5670, lng: 110.0200, kind: '海岛' },
        { id: 'sanyazhan', name: '三亚站', lat: 18.2900, lng: 109.5300, kind: '车站' },
        { id: 'fenghuang', name: '凤凰机场', lat: 18.3029, lng: 109.4123, kind: '机场' }
      ] },
    { id: 'dali', name: '大理', en: 'Dali', center: [25.6065, 100.2676], zoom: 12, tile: 'amap', bounds: [99.95, 25.45, 100.45, 25.90],
      pois: [
        { id: 'erhai', name: '洱海', lat: 25.7800, lng: 100.1900, kind: '湖泊' },
        { id: 'gucheng', name: '大理古城', lat: 25.6949, lng: 100.1610, kind: '古城' },
        { id: 'cangshan', name: '苍山', lat: 25.6900, lng: 100.1000, kind: '山岳' },
        { id: 'xizhou', name: '喜洲古镇', lat: 25.8270, lng: 100.1290, kind: '古镇' },
        { id: 'shuanglang', name: '双廊', lat: 25.9100, lng: 100.1900, kind: '村落' },
        { id: 'dalizhan', name: '大理站', lat: 25.6200, lng: 100.2700, kind: '车站' },
        { id: 'daliAirport', name: '大理机场', lat: 25.6494, lng: 100.3194, kind: '机场' }
      ] },
    { id: 'kyoto', name: '京都', en: 'Kyoto', center: [35.0116, 135.7681], zoom: 12, tile: 'esri', bounds: [135.60, 34.85, 135.90, 35.15],
      pois: [
        { id: 'gion', name: '祇园', lat: 35.0037, lng: 135.7788, kind: '街区' },
        { id: 'kinkakuji', name: '金阁寺', lat: 35.0394, lng: 135.7292, kind: '寺院' },
        { id: 'arashiyama', name: '岚山竹林', lat: 35.0170, lng: 135.6717, kind: '竹林' },
        { id: 'kiyomizu', name: '清水寺', lat: 34.9949, lng: 135.7850, kind: '寺院' },
        { id: 'kamo', name: '鸭川', lat: 35.0116, lng: 135.7720, kind: '河岸' },
        { id: 'kyotostation', name: '京都站', lat: 34.9858, lng: 135.7588, kind: '车站' }
      ] },
    { id: 'paris', name: '巴黎', en: 'Paris', center: [48.8566, 2.3522], zoom: 12, tile: 'esri', bounds: [2.20, 48.78, 2.50, 48.95],
      pois: [
        { id: 'eiffel', name: '埃菲尔铁塔', lat: 48.8584, lng: 2.2945, kind: '地标' },
        { id: 'louvre', name: '卢浮宫', lat: 48.8606, lng: 2.3376, kind: '博物馆' },
        { id: 'montmartre', name: '蒙马特', lat: 48.8867, lng: 2.3431, kind: '街区' },
        { id: 'seine', name: '塞纳河畔', lat: 48.8580, lng: 2.3300, kind: '河岸' },
        { id: 'champs', name: '香榭丽舍', lat: 48.8698, lng: 2.3078, kind: '大道' },
        { id: 'garedelyon', name: '里昂车站', lat: 48.8443, lng: 2.3742, kind: '车站' },
        { id: 'cdg', name: '戴高乐机场', lat: 49.0097, lng: 2.5479, kind: '机场' }
      ] },
    { id: 'venice', name: '威尼斯', en: 'Venice', center: [45.4408, 12.3155], zoom: 13, tile: 'esri', bounds: [12.25, 45.38, 12.45, 45.50],
      pois: [
        { id: 'sanmarco', name: '圣马可广场', lat: 45.4341, lng: 12.3388, kind: '广场' },
        { id: 'rialto', name: '里亚托桥', lat: 45.4380, lng: 12.3358, kind: '桥梁' },
        { id: 'grandcanal', name: '大运河', lat: 45.4370, lng: 12.3320, kind: '运河' },
        { id: 'murano', name: '穆拉诺岛', lat: 45.4586, lng: 12.3530, kind: '海岛' },
        { id: 'burano', name: '布拉诺岛', lat: 45.4850, lng: 12.4170, kind: '海岛' },
        { id: 'santalucia', name: '圣露西亚车站', lat: 45.4410, lng: 12.3210, kind: '车站' }
      ] },
    { id: 'bangkok', name: '曼谷', en: 'Bangkok', center: [13.7563, 100.5018], zoom: 12, tile: 'esri', bounds: [100.35, 13.65, 100.65, 13.85],
      pois: [
        { id: 'grandpalace', name: '大皇宫', lat: 13.7500, lng: 100.4913, kind: '宫殿' },
        { id: 'chaophraya', name: '湄南河', lat: 13.7300, lng: 100.5000, kind: '河岸' },
        { id: 'siam', name: '暹罗商圈', lat: 13.7455, lng: 100.5340, kind: '商圈' },
        { id: 'asiatique', name: '河滨夜市', lat: 13.7040, lng: 100.5100, kind: '夜市' },
        { id: 'suvarnabhumi', name: '素万那普机场', lat: 13.6900, lng: 100.7501, kind: '机场' },
        { id: 'bkkstation', name: '华南蓬车站', lat: 13.7389, lng: 100.5167, kind: '车站' }
      ] },
    /* 第73轮（docx「城市也比较少，多增加几个主要旅游城市」）：追加国内与海外主要旅游城市。
       只新增条目，不动原有 13 座城市，避免用户已有选点被改名/移位。 */
    { id: 'hangzhou', name: '杭州', en: 'Hangzhou', center: [30.2590, 120.1551], zoom: 12, tile: 'amap', bounds: [120.02, 30.10, 120.30, 30.42],
      pois: [
        { id: 'xihu', name: '西湖', lat: 30.2450, lng: 120.1500, kind: '湖景' },
        { id: 'lingyin', name: '灵隐寺', lat: 30.2408, lng: 120.1011, kind: '地标' },
        { id: 'longjing', name: '龙井村', lat: 30.2200, lng: 120.1100, kind: '村落' },
        { id: 'westlakeinn', name: '北山街', lat: 30.2560, lng: 120.1470, kind: '街区' },
        { id: 'hzdong', name: '杭州东站', lat: 30.2900, lng: 120.2130, kind: '车站' },
        { id: 'hzair', name: '萧山机场', lat: 30.2295, lng: 120.4344, kind: '机场' }
      ] },
    { id: 'chengdu', name: '成都', en: 'Chengdu', center: [30.5728, 104.0668], zoom: 12, tile: 'amap', bounds: [103.95, 30.45, 104.20, 30.72],
      pois: [
        { id: 'kuanzhai', name: '宽窄巷子', lat: 30.6690, lng: 104.0570, kind: '街区' },
        { id: 'jinli', name: '锦里', lat: 30.6420, lng: 104.0430, kind: '街区' },
        { id: 'panda', name: '大熊猫基地', lat: 30.7330, lng: 104.1450, kind: '地标' },
        { id: 'taikoo', name: '太古里', lat: 30.6540, lng: 104.0810, kind: '商圈' },
        { id: 'cddong', name: '成都东站', lat: 30.6290, lng: 104.1420, kind: '车站' },
        { id: 'cdair', name: '双流机场', lat: 30.5785, lng: 103.9471, kind: '机场' }
      ] },
    { id: 'xiamen', name: '厦门', en: 'Xiamen', center: [24.4798, 118.0894], zoom: 12, tile: 'amap', bounds: [117.95, 24.38, 118.22, 24.60],
      pois: [
        { id: 'gulangyu', name: '鼓浪屿', lat: 24.4470, lng: 118.0670, kind: '海岛' },
        { id: 'zengcuoan', name: '曾厝垵', lat: 24.4360, lng: 118.1260, kind: '村落' },
        { id: 'huanroad', name: '环岛路', lat: 24.4300, lng: 118.1500, kind: '海岸' },
        { id: 'xmair', name: '高崎机场', lat: 24.5440, lng: 118.1277, kind: '机场' },
        { id: 'xmstation', name: '厦门北站', lat: 24.6370, lng: 118.0700, kind: '车站' }
      ] },
    { id: 'lijiang', name: '丽江', en: 'Lijiang', center: [26.8721, 100.2299], zoom: 12, tile: 'amap', bounds: [100.10, 26.75, 100.35, 27.05],
      pois: [
        { id: 'guchen', name: '丽江古城', lat: 26.8720, lng: 100.2340, kind: '古城' },
        { id: 'yulong', name: '玉龙雪山', lat: 27.1000, lng: 100.1800, kind: '雪山' },
        { id: 'shuhe', name: '束河古镇', lat: 26.9200, lng: 100.2100, kind: '古镇' },
        { id: 'ljair', name: '三义机场', lat: 26.6800, lng: 100.2460, kind: '机场' }
      ] },
    { id: 'tokyo', name: '东京', en: 'Tokyo', center: [35.6762, 139.6503], zoom: 12, tile: 'esri', bounds: [139.55, 35.58, 139.85, 35.78],
      pois: [
        { id: 'shibuya', name: '涩谷十字路口', lat: 35.6595, lng: 139.7005, kind: '街区' },
        { id: 'skytree', name: '晴空塔', lat: 35.7101, lng: 139.8107, kind: '地标' },
        { id: 'ginza', name: '银座', lat: 35.6717, lng: 139.7650, kind: '商圈' },
        { id: 'asakusa', name: '浅草寺', lat: 35.7148, lng: 139.7967, kind: '寺院' },
        { id: 'haneda', name: '羽田机场', lat: 35.5494, lng: 139.7798, kind: '机场' },
        { id: 'tokyost', name: '东京站', lat: 35.6812, lng: 139.7671, kind: '车站' }
      ] },
    { id: 'santorini', name: '圣托里尼', en: 'Santorini', center: [36.3932, 25.4615], zoom: 12, tile: 'esri', bounds: [25.30, 36.30, 25.55, 36.48],
      pois: [
        { id: 'oia', name: '伊亚小镇', lat: 36.4618, lng: 25.3753, kind: '小镇' },
        { id: 'fira', name: '费拉', lat: 36.4160, lng: 25.4318, kind: '小镇' },
        { id: 'redbeach', name: '红沙滩', lat: 36.3480, lng: 25.3920, kind: '海滩' },
        { id: 'santoport', name: '圣托里尼机场', lat: 36.3992, lng: 25.4793, kind: '机场' }
      ] },
    /* 第82轮：用户要求「城市也比较少，多增加几个主要旅游城市」。
       只追加列表项，不改既有城市、既有街道点与既有酒店关联。 */
    { id: 'guilin', name: '桂林', en: 'Guilin', center: [25.2736, 110.2900], zoom: 12, tile: 'amap', bounds: [110.10, 25.10, 110.50, 25.40],
      pois: [
        { id: 'lijiangriver', name: '漓江竹筏', lat: 25.1300, lng: 110.4200, kind: '河景' },
        { id: 'yangshuo', name: '阳朔西街', lat: 24.7780, lng: 110.4960, kind: '街区' },
        { id: 'xiangbi', name: '象鼻山', lat: 25.2660, lng: 110.2960, kind: '地标' },
        { id: 'guilinaIr', name: '两江机场', lat: 25.2181, lng: 110.0392, kind: '机场' }
      ] },
    { id: 'hongkong', name: '香港', en: 'Hong Kong', center: [22.3193, 114.1694], zoom: 12, tile: 'esri', bounds: [114.05, 22.20, 114.35, 22.45],
      pois: [
        { id: 'victoria', name: '维多利亚港', lat: 22.2930, lng: 114.1690, kind: '海港' },
        { id: 'centralhk', name: '中环', lat: 22.2819, lng: 114.1580, kind: '商圈' },
        { id: 'tst', name: '尖沙咀', lat: 22.2976, lng: 114.1722, kind: '商圈' },
        { id: 'hkair', name: '香港国际机场', lat: 22.3080, lng: 113.9185, kind: '机场' }
      ] }
  ];

  function city(id) {
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i].id === id) return CITIES[i];
    return CITIES[0];
  }
  function cityByName(name) {
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i].name === name || CITIES[i].en === name) return CITIES[i];
    return null;
  }
  function lastCity() {
    var id = '';
    try { id = localStorage.getItem(CITY_KEY) || ''; } catch (e) {}
    return city(id || 'yunmeng');
  }
  function setCity(id) {
    try { localStorage.setItem(CITY_KEY, id); } catch (e) {}
  }
  function placeOverrides() { return read(PLACE_KEY, {}); }
  function poiName(cityId, poi) {
    var o = placeOverrides();
    if (o[cityId] && o[cityId][poi.id]) return o[cityId][poi.id];
    return poi.name;
  }
  function cityPOIs(c) {
    return (c.pois || []).map(function (p) {
      var copy = clone(p);
      copy.label = poiName(c.id, p);
      return copy;
    });
  }
  function savePlace(cityId, poiId, name) {
    var o = placeOverrides();
    if (!o[cityId]) o[cityId] = {};
    if (name && name.trim()) o[cityId][poiId] = name.trim();
    else delete o[cityId][poiId];
    write(PLACE_KEY, o);
  }
  function resetPlaces(cityId) {
    var o = placeOverrides();
    delete o[cityId];
    write(PLACE_KEY, o);
  }
  function nearest(c, lat, lng) {
    var best = null, bd = 1e9;
    (c.pois || []).forEach(function (p) {
      var d = haversine({ lat: lat, lng: lng }, { lat: p.lat, lng: p.lng });
      if (d < bd) { bd = d; best = p; }
    });
    if (!best) return { name: '当前位置', lat: lat, lng: lng, dist: 0 };
    return { name: poiName(c.id, best), lat: best.lat, lng: best.lng, dist: bd };
  }

  /* ---------------- 梦角 ---------------- */
  function dreams() {
    var arr = read('wechat_dreams', []);
    if (!Array.isArray(arr)) arr = [];
    return arr.filter(function (d) { return d && !d.isGroup; }).map(function (d) {
      return { key: d.key || d.name, name: d.name || d.key || '梦角', avatar: d.avatar || '', grad: d.grad == null ? 3 : d.grad };
    });
  }
  function currentDream(key, name) {
    var list = dreams();
    if (key) {
      for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
      return { key: key, name: name || key, avatar: '', grad: 3 };
    }
    return list[0] || null;
  }
  function me() {
    var m = read('wechat_me', null);
    return { name: (m && m.name) || '我', avatar: (m && m.avatar) || '', grad: (m && m.grad != null) ? m.grad : 3 };
  }
  /* 第55轮：pushDreamMsg 加了第三个参数 kind。
     原来这里只把梦角的一句话塞进队列，用户做完任何出行相关操作（订房、叫车、买票、
     邀请同住、房间内互动）都不会得到「回应」。
     现在：给了 kind 就走 WCCReact 掷骰子，命中后额外落 1~2 句真回应；
     不给 kind 则保持原样，不影响任何既有的固定台词。 */
  function pushDreamMsg(dreamKey, text, kind) {
    if (!dreamKey || !text) return;
    var key = 'wcc_mall_inbox_' + dreamKey;
    var arr = read(key, []);
    if (!Array.isArray(arr)) arr = [];
    arr.push({ type: 'text', side: 'in', text: text, ts: Date.now() });
    write(key, arr);
    if (kind) {
      try {
        if (window.WCCReact) WCCReact.reply(kind, { key: dreamKey });
      } catch (e) {}
    }
  }

  /* ---------------- 钱包 ---------------- */
  function pay(amount, title, meta) {
    if (!window.WCCWallet) return { ok: false, message: '钱包未加载' };
    return window.WCCWallet.spend(money(amount), title, 'travel', meta || null);
  }
  /* 第49轮（用户：梦角帮打车/订酒店/买礼物等所有消费，都用梦角自己的钱，不花用户钱包）
     由梦角发起的订单（dreamKey 非空）一律走梦角账本，用户余额不动。 */
  function payBy(amount, title, meta, dreamKey) {
    if (!window.WCCWallet) return { ok: false, message: '钱包未加载' };
    if (dreamKey && window.WCCWallet.dreamSpend) {
      return window.WCCWallet.dreamSpend(money(amount), title, 'travel', dreamKey, meta || null);
    }
    return window.WCCWallet.spend(money(amount), title, 'travel', meta || null);
  }
  function balance() { return window.WCCWallet ? window.WCCWallet.balance() : 0; }

  /* ---------------- 打车 ---------------- */
  var CAR_TYPES = [
    { id: 'econ', name: '特惠快车', base: 8, perkm: 1.7, wait: 3, seats: 4, tag: '最便宜' },
    { id: 'fast', name: '快车', base: 11, perkm: 2.2, wait: 2, seats: 4, tag: '接单快' },
    { id: 'comfort', name: '专车', base: 18, perkm: 3.4, wait: 4, seats: 4, tag: '舒适' },
    { id: 'lux', name: '豪华车', base: 32, perkm: 6.2, wait: 6, seats: 4, tag: '行政级' },
    { id: 'van', name: '六座商务', base: 22, perkm: 4.6, wait: 5, seats: 6, tag: '多人' }
  ];
  var DRIVERS = [
    { name: '陈师傅', rating: '4.98', car: '黑色 大众迈腾', plate: '京A·7F2K9', years: '8年' },
    { name: '林师傅', rating: '4.96', car: '白色 丰田凯美瑞', plate: '沪C·3Q8M1', years: '6年' },
    { name: '周师傅', rating: '5.00', car: '银色 别克GL8', plate: '粤B·9L4X7', years: '11年' },
    { name: '韩师傅', rating: '4.92', car: '黑色 现代索纳塔', plate: '首尔·24가 7812', years: '9年' },
    { name: 'Mike', rating: '4.95', car: '黑色 Lincoln Continental', plate: 'NYC·T8K 21', years: '7年' },
    { name: 'Daniel', rating: '4.97', car: '银色 Mercedes E-Class', plate: 'DC·7H3 908', years: '10年' },
    { name: '沈师傅', rating: '4.99', car: '墨绿 蔚来ET7', plate: '梦·A0 17', years: '5年' }
  ];
  function estimate(typeId, from, to, dream) {
    var t = CAR_TYPES.filter(function (x) { return x.id === typeId; })[0] || CAR_TYPES[0];
    var km;
    if (dream) km = Math.sqrt(Math.pow((from.lat - to.lat), 2) + Math.pow((from.lng - to.lng), 2)) * 0.12;
    else km = haversine(from, to);
    var surge = 1;
    var hour = new Date().getHours();
    if (hour >= 22 || hour < 6) surge = 1.25;
    var price = Math.max(t.base, t.base + km * t.perkm) * surge;
    return {
      km: Math.max(0.4, km), min: Math.max(6, Math.round(km / 28 * 60) + t.wait + 4),
      price: Math.round(price * 100) / 100, type: t, surge: surge
    };
  }
  function rides() { var a = read(RIDE_KEY, []); return Array.isArray(a) ? a : []; }
  function saveRides(a) { write(RIDE_KEY, a.slice(0, 60)); }
  function driverFor(seed, c) {
    var d = DRIVERS[hash(seed + c.id) % DRIVERS.length];
    var code = c.id === 'beijing' ? '京' : (c.id === 'shanghai' ? '沪' : (c.id === 'yunmeng' ? '梦' : ''));
    return {
      name: d.name, rating: d.rating, years: d.years,
      car: d.car, plate: code ? code + '·' + (hash(seed).toString(36).toUpperCase().slice(0, 4)) : d.plate,
      avatar: ''
    };
  }
  function createRide(o) {
    var c = city(o.cityId);
    var order = {
      id: uid('ride'), cityId: c.id, cityName: c.name,
      from: o.from, to: o.to, carType: o.carType, carName: (CAR_TYPES.filter(function (x) { return x.id === o.carType; })[0] || {}).name,
      price: money(o.price), distance: o.distance, duration: o.duration,
      status: 'searching', paid: false, createdAt: Date.now(),
      dreamKey: o.dreamKey || '', dreamName: o.dreamName || '',
      /* 第62轮：归属拆分（我付的 / TA 付的）。带 dreamKey 说明是梦角自己的钱包付的 */
      by: (o.dreamKey ? 'dream' : 'me'),
      driver: driverFor(uid('d'), c),
      etaMin: (CAR_TYPES.filter(function (x) { return x.id === o.carType; })[0] || {}).wait || 3,
      note: o.note || ''
    };
    var a = rides(); a.unshift(order); saveRides(a);
    return order;
  }
  function updateRide(id, patch) {
    var a = rides();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) {
      for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) a[i][k] = patch[k];
      saveRides(a); return a[i];
    }
    return null;
  }
  function payRide(id) {
    var a = rides(), order = null;
    for (var i = 0; i < a.length; i++) if (a[i].id === id) order = a[i];
    if (!order) return { ok: false, message: '订单不存在' };
    if (order.paid) return { ok: true, balance: balance() };
    /* 第49轮：梦角代叫的车由梦角自己付，不动用户钱包 */
    var r = payBy(order.price, '打车 · ' + order.from.name + ' → ' + order.to.name,
      { orderId: id, city: order.cityName }, order.dreamKey);
    if (r.ok) { order.paid = true; order.status = 'done'; saveRides(a); }
    return r;
  }
  function cancelRide(id) { return updateRide(id, { status: 'canceled', canceledAt: Date.now() }); }

  /* ---------------- 火车 / 航班 ---------------- */
  var WORLD_MAP = {
    beijing: { dream: '云梦泽', station: '北京南', dreamStation: '云梦泽·天枢站', airport: '首都机场 T3', dreamAirport: '天枢云港' },
    shanghai: { dream: '云梦泽', station: '上海虹桥', dreamStation: '云梦泽·潮汐站', airport: '浦东机场 T2', dreamAirport: '潮汐云港' },
    guangzhou: { dream: '雾都', station: '广州南', dreamStation: '雾都·南泽站', airport: '白云机场 T2', dreamAirport: '雾都云港' },
    seoul: { dream: '星港', station: '首尔站', dreamStation: '星港·光年站', airport: '仁川机场 T1', dreamAirport: '星港空港' },
    newyork: { dream: '白城', station: '纽约中央车站', dreamStation: '白城·中央站', airport: '肯尼迪机场 T4', dreamAirport: '白城云港' },
    washington: { dream: '永夜城', station: '华盛顿联合车站', dreamStation: '永夜·月门站', airport: '杜勒斯机场', dreamAirport: '永夜空港' },
    westchester: { dream: '白城', station: '白原站', dreamStation: '白城·北岸站', airport: '威彻斯特机场', dreamAirport: '白城北港' },
    /* 第49轮新增旅游城市（车票 / 机票 / 酒店都要有对应的梦境站名，避免回落成北京） */
    sanya: { dream: '潮音岛', station: '三亚站', dreamStation: '潮音·椰风站', airport: '凤凰机场', dreamAirport: '潮音云港' },
    dali: { dream: '苍洱境', station: '大理站', dreamStation: '苍洱·月海站', airport: '大理机场', dreamAirport: '苍洱云港' },
    kyoto: { dream: '千灯京', station: '京都站', dreamStation: '千灯·祇园站', airport: '关西机场', dreamAirport: '千灯云港' },
    paris: { dream: '镜城', station: '里昂车站', dreamStation: '镜城·左岸站', airport: '戴高乐机场', dreamAirport: '镜城空港' },
    venice: { dream: '水镜城', station: '圣露西亚车站', dreamStation: '水镜·运河站', airport: '马可波罗机场', dreamAirport: '水镜空港' },
    bangkok: { dream: '金庙城', station: '华南蓬车站', dreamStation: '金庙·河岸站', airport: '素万那普机场', dreamAirport: '金庙空港' }
  };
  var TRAIN_TPL = [
    { no: 'G1001', type: '高铁', dep: '07:20', arr: '11:38', dur: 258, next: 0, classes: { '商务座': 1880, '一等座': 980, '二等座': 598, '站票': 298 } },
    { no: 'G1007', type: '高铁', dep: '09:05', arr: '13:26', dur: 261, next: 0, classes: { '商务座': 1880, '一等座': 980, '二等座': 598, '站票': 298 } },
    { no: 'D203', type: '动车', dep: '10:42', arr: '15:50', dur: 308, next: 0, classes: { '一等座': 860, '二等座': 520, '站票': 268 } },
    { no: 'G1021', type: '高铁', dep: '14:10', arr: '18:31', dur: 261, next: 0, classes: { '商务座': 1920, '一等座': 1020, '二等座': 628, '站票': 318 } },
    { no: 'Z817', type: '直达', dep: '18:30', arr: '06:10', dur: 700, next: 1, classes: { '软卧': 820, '硬卧': 520, '硬座': 329, '站票': 298 } },
    { no: 'K717', type: '普速', dep: '21:15', arr: '09:42', dur: 747, next: 1, classes: { '软卧': 760, '硬卧': 460, '硬座': 299, '站票': 258 } }
  ];
  var FLIGHT_TPL = [
    { no: 'MU 5101', airline: '东方航空', dep: '08:10', arr: '09:45', dur: 95, next: 0, aircraft: '空客 A350', classes: { '经济舱': 1280, '超级经济舱': 1680, '商务舱': 3280, '头等舱': 5880 } },
    { no: 'CA 101', airline: '中国国航', dep: '11:20', arr: '12:58', dur: 98, next: 0, aircraft: '波音 787-9', classes: { '经济舱': 1350, '超级经济舱': 1780, '商务舱': 3580, '头等舱': 6280 } },
    { no: 'KE 801', airline: '大韩航空', dep: '15:40', arr: '17:12', dur: 92, next: 0, aircraft: '空客 A330', classes: { '经济舱': 1180, '超级经济舱': 1580, '商务舱': 3080, '头等舱': 5480 } },
    { no: 'AA 21', airline: '美国航空', dep: '19:05', arr: '20:44', dur: 99, next: 0, aircraft: '波音 777', classes: { '经济舱': 1420, '超级经济舱': 1880, '商务舱': 3680, '头等舱': 6680 } },
    { no: 'MU 5107', airline: '东方航空', dep: '23:30', arr: '01:10', dur: 100, next: 1, aircraft: '空客 A350', classes: { '经济舱': 980, '超级经济舱': 1380, '商务舱': 2880, '头等舱': 4980 } }
  ];
  function worldFor(realId) { return WORLD_MAP[realId] || WORLD_MAP.beijing; }
  function searchRidesTpl(kind, realId, dir, date) {
    var w = worldFor(realId);
    var real = city(realId);
    var tpl = kind === 'train' ? TRAIN_TPL : FLIGHT_TPL;
    var fromName = dir === 'back' ? (kind === 'train' ? w.dreamStation : w.dreamAirport) : (kind === 'train' ? w.station : w.airport);
    var toName = dir === 'back' ? (kind === 'train' ? w.station : w.airport) : (kind === 'train' ? w.dreamStation : w.dreamAirport);
    var fromCity = dir === 'back' ? { id: 'dream_' + realId, name: w.dream } : { id: realId, name: real.name };
    var toCity = dir === 'back' ? { id: realId, name: real.name } : { id: 'dream_' + realId, name: w.dream };
    return tpl.map(function (t) {
      var classes = [];
      for (var c in t.classes) if (Object.prototype.hasOwnProperty.call(t.classes, c)) {
        var left = 2 + (hash(t.no + date + c) % 38);
        classes.push({ name: c, price: t.classes[c], left: left });
      }
      return {
        kind: kind, no: t.no, type: t.type || '航班', airline: t.airline || '', aircraft: t.aircraft || '',
        from: fromName, to: toName, fromCity: fromCity, toCity: toCity,
        date: date, dep: t.dep, arr: t.arr, dur: t.dur, next: t.next,
        classes: classes, priceFrom: Math.min.apply(null, classes.map(function (x) { return x.price; })),
        depAt: date + ' ' + t.dep, arrAt: addDays(date, t.next) + ' ' + t.arr,
        stop: kind === 'flight' ? (hash(t.no) % 3 === 0 ? '经停 1 站' : '直飞') : (t.type === '高铁' || t.type === '动车' ? '直达' : '经停')
      };
    });
  }

  function tickets() { var a = read(TICKET_KEY, []); return Array.isArray(a) ? a : []; }
  function saveTickets(a) { write(TICKET_KEY, a.slice(0, 40)); }
  function depTimestamp(date, time, next) {
    var d = new Date(date + 'T' + time + ':00');
    if (next) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  function createTicket(o) {
    var order = {
      id: uid('ticket'), kind: o.kind, no: o.no, from: o.from, to: o.to,
      date: o.date, dep: o.dep, arr: o.arr, cls: o.cls, price: money(o.price),
      passenger: o.passenger || '我', companion: o.companion || '', qty: o.qty || 1,
      seat: o.seat || '', coach: o.coach || '', status: 'upcoming',
      code: String(hash(o.no + o.date + o.cls + Date.now())).slice(0, 10).toUpperCase(),
      createdAt: Date.now(), depAt: o.depAt, arrAt: o.arrAt, paid: false,
      fromCity: o.fromCity || null, toCity: o.toCity || null, note: o.note || '',
      /* 第62轮：归属拆分，见 createRide 注释 */
      by: (o.dreamKey ? 'dream' : 'me'), dreamKey: o.dreamKey || '', dreamName: o.dreamName || ''
    };
    var a = tickets(); a.unshift(order); saveTickets(a);
    return order;
  }
  function updateTicket(id, patch) {
    var a = tickets();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) {
      for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) a[i][k] = patch[k];
      saveTickets(a); return a[i];
    }
    return null;
  }
  function payTicket(id) {
    var a = tickets(), order = null;
    for (var i = 0; i < a.length; i++) if (a[i].id === id) order = a[i];
    if (!order) return { ok: false, message: '订单不存在' };
    if (order.paid) return { ok: true, balance: balance() };
    var title = (order.kind === 'train' ? '火车票 · ' : '机票 · ') + order.from + ' → ' + order.to;
    var r = payBy(order.price, title, { orderId: id, no: order.no }, order.dreamKey);
    if (r.ok) { order.paid = true; saveTickets(a); }
    return r;
  }
  function seatFor(order) {
    if (order.kind === 'train') {
      var coach = (hash(order.id) % 8) + 1;
      var row = 1 + (hash(order.id + 'r') % 16);
      var letter = 'ABCDEF'[hash(order.id + 's') % 6];
      var cls = String(order.cls || '');
      if (cls.indexOf('站票') >= 0) return '无座';
      if (cls.indexOf('软卧') >= 0 || cls.indexOf('硬卧') >= 0) {
        return coach + '车 ' + pad(row) + '号' + (['下铺', '中铺', '上铺'][hash(order.id + 'b') % 3]);
      }
      return coach + '车 ' + pad(row) + letter + '座';
    }
    var row2 = 1 + (hash(order.id + 'r') % 30);
    return row2 + '排 ' + 'ABCDEF'[hash(order.id + 's') % 6] + '座';
  }
  function nextTicket() {
    var list = tickets().filter(function (t) { return t.status === 'upcoming'; });
    if (!list.length) return null;
    list.sort(function (a, b) { return a.depAt - b.depAt; });
    return list[0];
  }
  function snoozeUntil() { var v = read(SNOOZE_KEY, {}); return v || {}; }
  function snoozeTicket(id, min) {
    var m = snoozeUntil();
    m[id] = Date.now() + (min || 10) * 60000;
    write(SNOOZE_KEY, m);
  }

  /* ---------------- 酒店 ---------------- */
  var SUITE_DEF = {
    presidential: { name: '总统套房', area: '286㎡ · 五室一厅', bed: '2m 特大床', rooms: ['living', 'master', 'bath', 'balcony', 'study', 'dining'], desc: '270° 城市天际线 · 私人管家 · 双人早餐', tags: ['五室一厅', '大阳台', '浴缸', '管家'] },
    exec: { name: '行政套房', area: '96㎡ · 一室一厅', bed: '1.8m 大床', rooms: ['living', 'master', 'bath', 'balcony'], desc: '行政酒廊 · 延迟退房 · 双人早餐', tags: ['一室一厅', '酒廊', '浴缸'] },
    sky: { name: '云端大床房', area: '58㎡', bed: '1.8m 大床', rooms: ['master', 'bath', 'balcony'], desc: '落地窗 · 云海景观 · 双人早餐', tags: ['落地窗', '大床', '观景'] },
    onsen: { name: '温泉别院', area: '168㎡ · 三室', bed: '2m 特大床', rooms: ['living', 'bath', 'balcony', 'dining'], desc: '私汤温泉 · 庭院 · 一泊二食', tags: ['私汤', '庭院', '一泊二食'] },
    loft: { name: '星空 Loft', area: '120㎡ · 复式', bed: '1.8m 大床', rooms: ['living', 'master', 'balcony'], desc: '复式两层 · 星空天窗 · 黑胶唱片', tags: ['复式', '星空', '黑胶'] },
    castle: { name: '城堡套房', area: '220㎡ · 四室', bed: '2m 特大床', rooms: ['living', 'master', 'bath', 'balcony', 'study'], desc: '古堡壁炉 · 私人影院 · 双人早餐', tags: ['壁炉', '影院', '浴缸'] },
    /* 第49轮（用户：房型增加别墅型 / 民宿型 / 异域风情型 / 海景别墅） */
    villa: { name: '独栋泳池别墅', area: '320㎡ · 独栋两层', bed: '2m 特大床 ×2', rooms: ['living', 'master', 'bath', 'pool', 'balcony', 'dining'], desc: '私人泳池 · 独立庭院 · 24 小时管家', tags: ['独栋', '私人泳池', '管家', '庭院'] },
    minsu: { name: '庭院民宿 · 全院', area: '140㎡ · 一院两房', bed: '1.8m 大床 ×2', rooms: ['living', 'master', 'bath', 'dining', 'shelf'], desc: '整院包场 · 老木家具 · 手冲咖啡角', tags: ['整院', '老房子', '可做饭'] },
    exotic: { name: '异域风情套房', area: '180㎡ · 两室', bed: '2m 圆床', rooms: ['living', 'master', 'bath', 'lounge', 'balcony'], desc: '拱券回廊 · 手工彩砖 · 香炉与纱幔', tags: ['异域', '拱廊', '纱幔', '香炉'] },
    seaview: { name: '海景别墅', area: '260㎡ · 独栋', bed: '2m 特大床', rooms: ['living', 'master', 'bath', 'pool', 'balcony', 'rail'], desc: '整面落地玻璃对海 · 无边际泳池 · 私人沙滩', tags: ['海景', '无边际泳池', '私人沙滩'] }
  };
  var HOTELS = [
    { id: 'h_yunduan', name: '云端梦邸', cityId: 'yunmeng', area: '云梦泽 · 天枢码头', rating: 4.98, reviews: 8621, factor: 1.25, shape: 'tower', palette: ['#1b2a46', '#8aa9d6', '#d9b56d'], tags: ['梦境地标', '总统套房', '管家'], rooms: ['presidential', 'exec', 'sky'], blurb: '悬在云海之上的白金色宅邸，电梯直达天枢码头。' },
    { id: 'h_wudu', name: '雾都公馆', cityId: 'yunmeng', area: '雾都 · 旧城钟楼', rating: 4.92, reviews: 5210, factor: 1.05, shape: 'mansion', palette: ['#1a2b24', '#7fae94', '#c9a96a'], tags: ['古堡', '壁炉', '私人影院'], rooms: ['castle', 'exec'], blurb: '钟楼旁的雾色公馆，壁炉一直烧到凌晨。' },
    { id: 'h_xinggang', name: '星港丽景', cityId: 'seoul', area: '首尔 · 江南 · 星港路', rating: 4.95, reviews: 12043, factor: 0.92, shape: 'tower', palette: ['#141c2f', '#6f8fd9', '#e0b7c8'], tags: ['天际线', '星空 Loft', '酒吧'], rooms: ['loft', 'sky', 'exec'], blurb: '落地窗正对汉江，夜里整座城像一条发光的河。' },
    { id: 'h_baicheng', name: '白城御苑', cityId: 'newyork', area: '纽约 · 中央公园东侧', rating: 4.97, reviews: 9860, factor: 1.35, shape: 'mansion', palette: ['#232323', '#b9b2a2', '#d8b46a'], tags: ['中央公园', '总统套房', '马车'], rooms: ['presidential', 'castle', 'exec'], blurb: '公园东侧的旧钱宅邸，门童记得每一位客人的名字。' },
    { id: 'h_yongye', name: '永夜庄园', cityId: 'washington', area: '华盛顿 · 乔治城', rating: 4.90, reviews: 4312, factor: 1.18, shape: 'castle', palette: ['#17181d', '#8a7f76', '#b98d55'], tags: ['古堡', '烛光', '私汤'], rooms: ['castle', 'onsen'], blurb: '常春藤爬满石墙，夜里只点蜡烛和壁炉。' },
    /* v90（BUG-12：桂林 / 香港 有 POI 没有酒店，进店页空白）：
       只追加两家酒店，城市、POI、既有酒店与房型一律不动。 */
    { id: 'h_lijiang', name: '漓江山水居', cityId: 'guilin', area: '桂林 · 阳朔 · 漓江边', rating: 4.94, reviews: 6320, factor: 0.98, shape: 'mansion', palette: ['#1d2a26', '#8fae9c', '#cbb37e'], tags: ['江景', '庭院民宿', '竹筏'], rooms: ['minsu', 'exec', 'villa'], blurb: '推开窗就是漓江的雾，竹筏从楼下慢慢漂过去。' },
    { id: 'h_weigang', name: '维港天玺', cityId: 'hongkong', area: '香港 · 中环 · 维港岸', rating: 4.97, reviews: 15420, factor: 1.32, shape: 'tower', palette: ['#141a24', '#7f97b8', '#d6b46f'], tags: ['海景', '天际线', '行政酒廊'], rooms: ['sky', 'exec', 'presidential', 'seaview'], blurb: '整面落地窗对着维港，夜里两岸的灯全掉进海里。' },
    { id: 'h_linjiang', name: '临江四季', cityId: 'shanghai', area: '上海 · 外滩 18 号', rating: 4.99, reviews: 18221, factor: 1.28, shape: 'tower', palette: ['#1c242c', '#9fb3c2', '#c8a15c'], tags: ['江景', '总统套房', '下午茶'], rooms: ['presidential', 'exec', 'sky'], blurb: '外滩的窗，正对着陆家嘴整片灯火。' },
    { id: 'h_banshan', name: '半山云舍', cityId: 'beijing', area: '北京 · 西山 · 半山', rating: 4.89, reviews: 6720, factor: 0.88, shape: 'onsen', palette: ['#1b241f', '#7e9c7b', '#c7a46a'], tags: ['山景', '私汤', '禅意'], rooms: ['onsen', 'exec'], blurb: '西山半腰的院子，泡汤时能听见松针落下来。' },
    { id: 'h_yuewan', name: '月湾半岛', cityId: 'seoul', area: '首尔 · 汉江 · 月湾', rating: 4.91, reviews: 8120, factor: 0.86, shape: 'tower', palette: ['#211a2a', '#a68bc9', '#e4b6c4'], tags: ['汉江', '星空 Loft', '花瓣浴'], rooms: ['loft', 'sky'], blurb: '汉江拐弯处的一枚月牙，房间里有黑胶和花瓣浴。' },
    { id: 'h_huardao', name: '旧城华尔道', cityId: 'newyork', area: '纽约 · 中城 · Park Ave', rating: 4.96, reviews: 15600, factor: 1.42, shape: 'tower', palette: ['#1a1714', '#bda57e', '#d6b36b'], tags: ['Art Deco', '总统套房', '爵士'], rooms: ['presidential', 'exec'], blurb: '金色电梯门一开，就是 1929 年的纽约。' },
    { id: 'h_songjian', name: '松间温泉', cityId: 'westchester', area: '威彻斯特 · 松林谷', rating: 4.88, reviews: 3980, factor: 1.02, shape: 'onsen', palette: ['#18251e', '#87a88d', '#cbb083'], tags: ['森林', '私汤', '壁炉'], rooms: ['onsen', 'castle'], blurb: '松林深处的温泉旅馆，雪天泡汤最好。' },
    { id: 'h_jinghu', name: '镜湖庄园', cityId: 'washington', area: '华盛顿 · 镜湖西岸', rating: 4.93, reviews: 5610, factor: 1.12, shape: 'mansion', palette: ['#16242a', '#7fa7b3', '#d0b179'], tags: ['湖景', '城堡套房', '划船'], rooms: ['castle', 'exec'], blurb: '湖面像一面镜子，早上会有雾从水上升起来。' },
    { id: 'h_jiguang', name: '极光塔', cityId: 'seoul', area: '首尔 · 南山 · 极光路', rating: 4.94, reviews: 7330, factor: 1.08, shape: 'tower', palette: ['#10222a', '#62c7b0', '#b48ed6'], tags: ['极光', '星空 Loft', '天台'], rooms: ['loft'], blurb: '天台有一整面极光屏，首尔的夜风从塔顶穿过。' },
    { id: 'h_wutong', name: '梧桐里', cityId: 'shanghai', area: '上海 · 武康路 · 梧桐里', rating: 4.87, reviews: 6120, factor: 0.78, shape: 'mansion', palette: ['#24201a', '#b6a083', '#d8c39a'], tags: ['梧桐', '老洋房', '露台'], rooms: ['sky', 'exec'], blurb: '武康路转角的老洋房，露台上能看见梧桐叶落。' },
    { id: 'h_haixuan', name: '海崖城堡', cityId: 'westchester', area: '威彻斯特 · 海崖路', rating: 4.90, reviews: 2870, factor: 1.32, shape: 'castle', palette: ['#16222b', '#7e9fb5', '#c9a96a'], tags: ['海崖', '城堡', '私人海滩'], rooms: ['castle', 'onsen'], blurb: '断崖上的石头城堡，涨潮时能听见海浪撞墙。' },
    { id: 'h_tianshu', name: '天枢官邸', cityId: 'yunmeng', area: '云梦泽 · 天枢塔顶', rating: 5.00, reviews: 1024, factor: 1.58, shape: 'tower', palette: ['#1d1b2d', '#b9a8d9', '#e1c27a'], tags: ['塔顶', '总统套房', '云海'], rooms: ['presidential', 'loft'], blurb: '整座天枢塔只留三间房，云从窗下走过。' },
    /* 第49轮（用户：酒店品类和房型都不够多，增加别墅型 / 民宿型 / 异域风情型 / 海景别墅，城市也多增加几个主要旅游城市） */
    { id: 'h_yalong', name: '亚龙湾海崖别墅', cityId: 'sanya', area: '三亚 · 亚龙湾 · 海崖', rating: 4.96, reviews: 6820, factor: 1.45, shape: 'villa', palette: ['#12303a', '#7fd3d0', '#e6c98a'], tags: ['海景', '私人沙滩', '泳池别墅'], rooms: ['seaview', 'villa', 'sky'], blurb: '断崖下的白房子，推门就是沙滩，泳池与海连成一条线。' },
    { id: 'h_houhai', name: '后海冲浪民宿', cityId: 'sanya', area: '三亚 · 后海村 · 海边', rating: 4.88, reviews: 3260, factor: 0.72, shape: 'minsu', palette: ['#16302e', '#86c3a8', '#e3c794'], tags: ['民宿', '冲浪', '整院'], rooms: ['minsu', 'sky'], blurb: '村子最靠海的一栋，院子里晾着冲浪板，晚上有吉他。' },
    { id: 'h_erhai', name: '洱海月舍', cityId: 'dali', area: '大理 · 双廊 · 洱海边', rating: 4.93, reviews: 5140, factor: 0.95, shape: 'minsu', palette: ['#1b2b30', '#8fc0cf', '#dcc39a'], tags: ['民宿', '湖景', '整院'], rooms: ['minsu', 'seaview', 'sky'], blurb: '一整院对着洱海，早上有雾，下午有光。' },
    { id: 'h_cangshan', name: '苍山云宿', cityId: 'dali', area: '大理 · 苍山 · 半坡', rating: 4.86, reviews: 2180, factor: 0.85, shape: 'villa', palette: ['#1e2a24', '#93b18f', '#d5bb8b'], tags: ['山景', '独栋', '壁炉'], rooms: ['villa', 'exotic'], blurb: '半坡上的独栋，客厅有一面朝西的玻璃，看日落最好。' },
    { id: 'h_gion', name: '祇园町家', cityId: 'kyoto', area: '京都 · 祇园 · 花见小路', rating: 4.97, reviews: 7420, factor: 1.15, shape: 'minsu', palette: ['#231d1a', '#b8a08a', '#d9bd85'], tags: ['町家', '枯山水', '整院'], rooms: ['minsu', 'onsen'], blurb: '木格窗、纸障子、一方枯山水。夜里能听见木屐声。' },
    { id: 'h_arashiyama', name: '岚山竹居', cityId: 'kyoto', area: '京都 · 岚山 · 竹林侧', rating: 4.95, reviews: 4620, factor: 1.28, shape: 'villa', palette: ['#1a241d', '#8fb08c', '#d2bd8a'], tags: ['竹林', '私汤', '独栋'], rooms: ['villa', 'onsen', 'seaview'], blurb: '竹林的尽头，独栋，汤池正对着一整片青。' },
    { id: 'h_seine', name: '塞纳左岸公馆', cityId: 'paris', area: '巴黎 · 圣日耳曼 · 左岸', rating: 4.94, reviews: 8960, factor: 1.32, shape: 'mansion', palette: ['#20222b', '#a9abc4', '#d9bd88'], tags: ['左岸', '露台', '旧钱'], rooms: ['exec', 'presidential', 'exotic'], blurb: '左岸的老公寓，阳台正对着塞纳河与对岸的石墙。' },
    { id: 'h_montmartre', name: '蒙马特画室', cityId: 'paris', area: '巴黎 · 蒙马特 · 高地', rating: 4.87, reviews: 3420, factor: 0.98, shape: 'minsu', palette: ['#26202c', '#b49ac4', '#e0c393'], tags: ['民宿', '画室', '天台'], rooms: ['minsu', 'exotic'], blurb: '旧画室改的房间，天窗下有一张长桌，颜料还留着。' },
    { id: 'h_canal', name: '大运河宫殿', cityId: 'venice', area: '威尼斯 · 大运河 · 里亚托', rating: 4.98, reviews: 5680, factor: 1.42, shape: 'mansion', palette: ['#1d2229', '#9db1c4', '#d6b170'], tags: ['运河', '异域', '船坞'], rooms: ['exotic', 'presidential', 'villa'], blurb: '临水的宫邸，一楼是船坞，小船可以直接开进门厅。' },
    { id: 'h_burano', name: '布拉诺彩岛小屋', cityId: 'venice', area: '威尼斯 · 布拉诺岛', rating: 4.89, reviews: 2240, factor: 0.92, shape: 'minsu', palette: ['#1f2a2c', '#8fc6c2', '#e2bf8f'], tags: ['民宿', '彩色岛', '整栋'], rooms: ['minsu', 'exotic'], blurb: '岛上一栋明黄色的小屋，窗台摆着蕾丝与花。' },
    { id: 'h_river', name: '湄南河畔异域别墅', cityId: 'bangkok', area: '曼谷 · 湄南河 · 老码头', rating: 4.91, reviews: 4380, factor: 1.05, shape: 'villa', palette: ['#241f1a', '#c0a071', '#e0c68d'], tags: ['异域', '河景', '独栋'], rooms: ['exotic', 'villa', 'seaview'], blurb: '老码头的柚木别墅，拱廊下挂着纱幔，河风一直吹。' },
    { id: 'h_siam', name: '暹罗金顶酒店', cityId: 'bangkok', area: '曼谷 · 暹罗 · 金顶', rating: 4.88, reviews: 9210, factor: 0.86, shape: 'tower', palette: ['#221d22', '#b39ac0', '#e3c37f'], tags: ['商圈', '无边泳池', '天台'], rooms: ['sky', 'exec', 'villa'], blurb: '天台无边泳池正对整片商圈，夜里灯比星星多。' },
    /* 第74轮（用户：城市也比较少，多增加几个主要旅游城市 + 每个城市都要有房）：
       为第73轮新增的 6 座城市补齐酒店，每城 2 家，覆盖别墅 / 民宿 / 异域 / 海景四类房型，
       并与该城市的地域风格绑定（杭州湖景、成都院子、厦门海岛、丽江雪山、东京都心、圣托里尼白墙）。 */
    { id: 'h_xihu', name: '西湖隐庐', cityId: 'hangzhou', area: '杭州 · 北山街 · 断桥侧', rating: 4.95, reviews: 6320, factor: 1.16, shape: 'mansion', palette: ['#1a2620', '#8bae9b', '#d6b97e'], tags: ['湖景', '老洋房', '露台'], rooms: ['exec', 'sky', 'exotic'], blurb: '北山街的老宅，二楼露台正对断桥，梅雨时湖面会起一层白。' },
    { id: 'h_longwu', name: '龙坞茶山民宿', cityId: 'hangzhou', area: '杭州 · 龙坞 · 茶山腰', rating: 4.87, reviews: 1840, factor: 0.78, shape: 'minsu', palette: ['#182a1e', '#93b98a', '#d9c08d'], tags: ['民宿', '茶园', '整院'], rooms: ['minsu', 'villa'], blurb: '整院包场，推窗就是一层层茶垄，早上有炒茶的香气。' },
    { id: 'h_kuanzhai', name: '宽窄隐院', cityId: 'chengdu', area: '成都 · 宽窄巷子 · 深巷', rating: 4.92, reviews: 5210, factor: 0.9, shape: 'minsu', palette: ['#241d18', '#b08f6d', '#dcbc84'], tags: ['民宿', '川西院子', '盖碗茶'], rooms: ['minsu', 'exec'], blurb: '三口天井的川西院子，竹椅摆满一院，下午有人来掏耳朵。' },
    { id: 'h_qingcheng', name: '青城山居', cityId: 'chengdu', area: '成都 · 青城山 · 半山', rating: 4.89, reviews: 3180, factor: 1.05, shape: 'villa', palette: ['#16241d', '#87ab8e', '#cfb582'], tags: ['山景', '私汤', '独栋'], rooms: ['villa', 'onsen', 'seaview'], blurb: '半山的独栋，汤池对着整片竹海，雨一来就全是水声。' },
    { id: 'h_gulangyu', name: '鼓浪屿老别墅', cityId: 'xiamen', area: '厦门 · 鼓浪屿 · 龙头路', rating: 4.93, reviews: 7410, factor: 1.12, shape: 'villa', palette: ['#152a2e', '#8fc4c6', '#e2c489'], tags: ['海岛', '老别墅', '庭院'], rooms: ['villa', 'seaview', 'exotic'], blurb: '岛上带廊柱的老别墅，三角梅爬满墙，晚上能听见渡轮的汽笛。' },
    { id: 'h_huanroad', name: '环岛海景屋', cityId: 'xiamen', area: '厦门 · 环岛路 · 曾厝垵', rating: 4.86, reviews: 2960, factor: 0.88, shape: 'seaview', palette: ['#12303a', '#7fd0d8', '#e6cc92'], tags: ['海景', '落地窗', '沙滩'], rooms: ['seaview', 'sky'], blurb: '整面玻璃对着海，潮声大到要关窗才睡得着。' },
    { id: 'h_guchen', name: '古城雪山院', cityId: 'lijiang', area: '丽江 · 古城 · 五一街', rating: 4.91, reviews: 4620, factor: 0.95, shape: 'minsu', palette: ['#241c16', '#b8946b', '#e0c188'], tags: ['民宿', '纳西院子', '雪山景'], rooms: ['minsu', 'exotic', 'villa'], blurb: '纳西族的三坊一照壁，二楼能看见玉龙雪山的尖。' },
    { id: 'h_shuhe', name: '束河雪庐', cityId: 'lijiang', area: '丽江 · 束河 · 龙泉侧', rating: 4.88, reviews: 2240, factor: 1.08, shape: 'villa', palette: ['#1b2430', '#93a9c4', '#dfc590'], tags: ['独栋', '雪山', '火塘'], rooms: ['villa', 'seaview', 'onsen'], blurb: '独栋小院中间有个火塘，夜里烧起来，雪山的方向会亮一条线。' },
    { id: 'h_ginza', name: '银座夜色塔', cityId: 'tokyo', area: '东京 · 银座 · 并木通', rating: 4.96, reviews: 11240, factor: 1.34, shape: 'tower', palette: ['#141a26', '#7f9ecf', '#dfb87a'], tags: ['都心', '天际线', '酒吧'], rooms: ['presidential', 'exec', 'sky'], blurb: '并木通的转角高楼，房间里能同时看见东京塔和整条银座。' },
    { id: 'h_asakusa', name: '浅草町家宿', cityId: 'tokyo', area: '东京 · 浅草 · 雷门侧', rating: 4.9, reviews: 5860, factor: 1.02, shape: 'minsu', palette: ['#211a17', '#b59b83', '#dcc08a'], tags: ['町家', '榻榻米', '整栋'], rooms: ['minsu', 'onsen', 'exotic'], blurb: '雷门旁的一栋老町家，木楼梯会响，浴桶是桧木的。' },
    { id: 'h_oia', name: '伊亚白墙墅', cityId: 'santorini', area: '圣托里尼 · 伊亚 · 崖边', rating: 4.99, reviews: 4280, factor: 1.55, shape: 'exotic', palette: ['#12222e', '#9fc6d9', '#e8c98d'], tags: ['崖边', '无边泳池', '日落'], rooms: ['seaview', 'villa', 'exotic'], blurb: '白墙蓝顶的崖边别墅，无边泳池的水面直接接到爱琴海。' },
    { id: 'h_fira', name: '费拉洞穴屋', cityId: 'santorini', area: '圣托里尼 · 费拉 · 火山崖', rating: 4.94, reviews: 3160, factor: 1.22, shape: 'exotic', palette: ['#182430', '#a9bfd2', '#e3c58d'], tags: ['洞穴房', '拱顶', '海景'], rooms: ['exotic', 'seaview'], blurb: '凿进火山岩里的洞穴房，拱顶很低，窗是一个正圆，正对海。' }
  ];
  var ONLINE_HOTELS = [
    { id: 'h_liuli', name: '琉璃台', cityId: 'beijing', area: '北京 · 国贸 · 琉璃台', rating: 4.86, reviews: 2210, factor: 1.1, shape: 'tower', palette: ['#1c2028', '#8fb0c9', '#d0a96a'], tags: ['新上架', 'CBD 夜景', '行政套房'], rooms: ['exec', 'sky'], blurb: '国贸三期高层，整面玻璃把北京折成两半。' },
    { id: 'h_chaoxi', name: '潮汐饭店', cityId: 'shanghai', area: '上海 · 北外滩 · 潮汐', rating: 4.84, reviews: 1980, factor: 0.95, shape: 'mansion', palette: ['#1b2426', '#8fa8a3', '#c9b287'], tags: ['新上架', '江景', '露台'], rooms: ['sky', 'exec'], blurb: '北外滩最安静的一段江岸，露台只给住客。' },
    { id: 'h_yanxia', name: '烟霞别馆', cityId: 'yunmeng', area: '云梦泽 · 白塔下', rating: 4.89, reviews: 640, factor: 1.2, shape: 'onsen', palette: ['#1c2320', '#93b09a', '#d3b47f'], tags: ['新上架', '白塔', '私汤'], rooms: ['onsen', 'exec'], blurb: '白塔脚下的温泉别馆，院子里有一棵很老的梅树。' },
    { id: 'h_beian', name: '北岸行馆', cityId: 'westchester', area: '威彻斯特 · 北岸', rating: 4.81, reviews: 880, factor: 1.05, shape: 'mansion', palette: ['#20241f', '#a1a58e', '#cdb287'], tags: ['新上架', '河景', '壁炉'], rooms: ['exec', 'castle'], blurb: '哈德逊河岸的小型行馆，早餐只有七张桌子。' }
  ];

  function suiteInfo(key) { return SUITE_DEF[key] || SUITE_DEF.exec; }
  function roomList(h) {
    return (h.rooms || []).map(function (key) {
      var s = suiteInfo(key);
      var price = Math.round(suiteBase(key) * h.factor / 10) * 10;
      return {
        id: h.id + '_' + key, suite: key, name: s.name, area: s.area, bed: s.bed,
        rooms: s.rooms, desc: s.desc, tags: s.tags, price: price,
        breakfast: true, cancel: '入住前 24 小时可免费取消'
      };
    });
  }
  function suiteBase(key) {
    /* 第49轮：新增 villa / minsu / exotic / seaview 四档基准价 */
    return ({ presidential: 7600, exec: 3280, sky: 1880, onsen: 4680, loft: 3880, castle: 5880,
              villa: 12800, minsu: 1580, exotic: 6880, seaview: 15800 })[key] || 3280;
  }
  function onlineHotels() { var a = read(HOTEL_ONLINE_KEY, []); return Array.isArray(a) ? a : []; }
  function allHotels() { return HOTELS.concat(onlineHotels()); }
  function hotel(id) {
    var all = allHotels();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function addOnlineHotel() {
    var have = onlineHotels();
    var pool = ONLINE_HOTELS.filter(function (h) { return !have.some(function (x) { return x.id === h.id; }); });
    if (!pool.length) return null;
    var h = clone(pool[0]);
    h.online = true;
    have.push(h); write(HOTEL_ONLINE_KEY, have);
    return h;
  }
  function hotelCity(h) { return city(h.cityId); }

  function bookings() { var a = read(BOOK_KEY, []); return Array.isArray(a) ? a : []; }
  function saveBookings(a) { write(BOOK_KEY, a.slice(0, 40)); }
  function activeBookings() {
    return bookings().filter(function (b) { return b.status === 'active'; });
  }
  function createBooking(o) {
    var b = {
      id: uid('stay'), hotelId: o.hotelId, hotelName: o.hotelName, cityName: o.cityName,
      roomName: o.roomName, suite: o.suite, price: money(o.price), nights: o.nights,
      total: money(o.total), checkIn: o.checkIn, checkOut: o.checkOut, guests: o.guests || 1,
      dreamKey: o.dreamKey || '', dreamName: o.dreamName || '', dreamAccepted: !!o.dreamAccepted,
      /* 第62轮：归属拆分，见 createRide 注释 */
      by: (o.dreamKey ? 'dream' : 'me'),
      status: 'active', paid: false, createdAt: Date.now(),
      roomNo: String(1800 + (hash(o.hotelId + o.checkIn) % 900)),
      floor: String(8 + (hash(o.hotelId + o.roomName) % 40)),
      folio: uid('folio'), note: o.note || ''
    };
    var a = bookings(); a.unshift(b); saveBookings(a);
    return b;
  }
  function updateBooking(id, patch) {
    var a = bookings();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) {
      for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) a[i][k] = patch[k];
      saveBookings(a); return a[i];
    }
    return null;
  }
  /* ============================================================
     BUG-05 修复：房间状态机
     ------------------------------------------------------------
     原实现用「有没有梦角 / 人数 < 2」来判断房间能不能进，导致：
       · 订单已付款但还没邀请 → 进房是一间空房
       · 邀请了但对方没答应 → 照样能进，看起来像已经同住
       · 婉拒之后状态被改回去，房间内容却还是旧的
     改为单一状态字段，房间能不能进、显示什么，只看 state：
       unpaid   未付款 → 只能去付款
       inviting 已付款、邀请已发出、对方未答复 → 可看房，不可互动
       ready    对方已接受 → 完整房间，可互动、可留回忆
       declined 对方婉拒 → 可看房，提示重新邀请
       checkedout 已退房 → 只读回忆
     acceptDream / declineDream 是事务：一次写入所有相关字段。
     ============================================================ */
  var ST = { UNPAID:'unpaid', INVITING:'inviting', READY:'ready', DECLINED:'declined', OUT:'checkedout' };
  function roomState(b) {
    if (!b) return ST.UNPAID;
    if (!b.paid) return ST.UNPAID;
    if (b.status === 'checkedout') return ST.OUT;
    if (b.dreamAccepted === true) return ST.READY;
    if (b.dreamAccepted === false && b.dreamInvitedAt) return ST.DECLINED;
    if (b.dreamKey) return ST.INVITING;
    return ST.INVITING;                     /* 已付款未邀请，也算「等一个人」 */
  }
  /* 发出邀请：写入 key/name/时间戳，并清掉上一次的结果（事务） */
  function inviteDream(id, d) {
    if (!d || !d.key) return null;
    return updateBooking(id, {
      dreamKey: d.key, dreamName: d.name || d.key,
      dreamAccepted: null, dreamInvitedAt: Date.now(), dreamRepliedAt: null
    });
  }
  /* 对方接受：一次写入结果 + 成员表，避免出现「accepted 了但成员没进」 */
  function acceptDream(id, d) {
    var b = getBooking(id); if (!b) return null;
    var name = (d && (d.name || d.key)) || b.dreamName || '';
    return updateBooking(id, {
      dreamKey: (d && d.key) || b.dreamKey,
      dreamName: name,
      dreamAccepted: true,
      dreamRepliedAt: Date.now(),
      members: [ { role:'me', name:(me()||{}).name || '我' }, { role:'dream', name:name } ]
    });
  }
  /* 对方婉拒：保留订单，标 declined，等重新邀请 */
  function declineDream(id) {
    return updateBooking(id, { dreamAccepted: false, dreamRepliedAt: Date.now() });
  }
  /* 重新邀请：把 declined 拉回 inviting */
  function reinvite(id) {
    return updateBooking(id, { dreamAccepted: null, dreamInvitedAt: Date.now(), dreamRepliedAt: null });
  }
  function getBooking(id) {
    var a = bookings();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }
  function payBooking(id) {
    var a = bookings(), b = null;
    for (var i = 0; i < a.length; i++) if (a[i].id === id) b = a[i];
    if (!b) return { ok: false, message: '订单不存在' };
    if (b.paid) return { ok: true, balance: balance() };
    /* 第49轮：梦角邀请/代订的房，由梦角结账 */
    var r = payBy(b.total, '酒店 · ' + b.hotelName + ' · ' + b.roomName + ' ' + b.nights + '晚',
      { orderId: id }, b.dreamKey);
    if (r.ok) { b.paid = true; saveBookings(a); }
    return r;
  }
  function checkOut(id) {
    return updateBooking(id, { status: 'checkedout', checkedOutAt: Date.now() });
  }
  function stayLeft(b) {
    var out = new Date(b.checkOut + 'T12:00:00').getTime();
    return out - Date.now();
  }
  function fmtLeft(ms) {
    if (ms <= 0) return '已到退房时间';
    var day = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), m = Math.floor(ms % 3600000 / 60000);
    return (day ? day + '天 ' : '') + pad(h) + ':' + pad(m);
  }

  function memories() { var a = read(MEMORY_KEY, []); return Array.isArray(a) ? a : []; }
  function addMemory(o) {
    var a = memories();
    a.unshift({ id: uid('mem'), bookingId: o.bookingId, roomKey: o.roomKey, furniture: o.furniture, title: o.title, text: o.text || '', ts: Date.now() });
    write(MEMORY_KEY, a.slice(0, 100));
  }

  window.WCCTravel = {
    CITIES: CITIES,
    CAR_TYPES: CAR_TYPES,
    HOTELS: HOTELS,
    SUITE_DEF: SUITE_DEF,
    WORLD_MAP: WORLD_MAP,
    money: money, fmt: fmt, esc: esc, uid: uid,
    city: city, cityByName: cityByName, lastCity: lastCity, setCity: setCity,
    cityPOIs: cityPOIs, savePlace: savePlace, resetPlaces: resetPlaces, nearest: nearest,
    dreams: dreams, currentDream: currentDream, me: me, pushDreamMsg: pushDreamMsg,
    pay: pay, balance: balance,
    estimate: estimate, rides: rides, createRide: createRide, updateRide: updateRide,
    payRide: payRide, cancelRide: cancelRide,
    worldFor: worldFor, searchRidesTpl: searchRidesTpl, today: today, addDays: addDays,
    dateCN: dateCN, weekdayCN: weekdayCN, durationCN: durationCN, hash: hash, haversine: haversine,
    tickets: tickets, createTicket: createTicket, updateTicket: updateTicket, payTicket: payTicket,
    seatFor: seatFor, nextTicket: nextTicket, snoozeUntil: snoozeUntil, snoozeTicket: snoozeTicket,
    onlineHotels: onlineHotels, allHotels: allHotels, hotel: hotel, addOnlineHotel: addOnlineHotel,
    roomList: roomList, suiteInfo: suiteInfo, hotelCity: hotelCity,
    bookings: bookings, activeBookings: activeBookings, createBooking: createBooking,
    updateBooking: updateBooking, getBooking: getBooking, payBooking: payBooking, checkOut: checkOut,
    ST: ST, roomState: roomState, inviteDream: inviteDream, acceptDream: acceptDream,
    declineDream: declineDream, reinvite: reinvite,
    stayLeft: stayLeft, fmtLeft: fmtLeft,
    memories: memories, addMemory: addMemory,
    payTicket: payTicket
  };
})();
