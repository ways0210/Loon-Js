/*
 * 地震预警 Loon V1.3（独立测试版）
 * 适用：Loon 3.5.3+
 * 作者：ways0210
 * 日期：2026.12.14
 * 功能：
 * 1. 中国地震台网最近 50 条速报 + USGS 全球 M2.0+ 数据
 * 2. 仅处理最近 7 天记录
 * 3. 新事件去重；首次运行只建立基线，不发送历史通知
 * 4. 日志展示最近 20 条；后台使用全部可用的 7 天数据
 * 5. 通知只判断“合并排序后的最新一条事件”
 * 6. 最新事件已通知过则不重复通知；等待下一条新事件
 *
 * V1.3 重点：
 * - CENC 中文字段优先；请求时明确声明 UTF-8
 * - 检测疑似乱码，避免把明显乱码当作正常地点推送
 * - CENC / USGS 跨来源按时间和地理距离合并，CENC 优先
 * - 通知状态与事件发现状态分开保存
 * - 从 V1.2 升级时自动建立通知基线，避免升级后补发历史通知
 *
 * 注意：
 * - CENC 接口最多提供最近 50 条，不能保证覆盖完整 7 天。
 * - 本脚本是信息汇总，不是专业地震预警系统。
 * 可通过Boxjs设置 显示国内或国外 或者全部显示
 * Boxjs订阅地址
 * https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/boxjs.json
 */

var CENC_URL = "https://api.wolfx.jp/cenc_eqlist.json";
var USGS_URL = "https://earthquake.usgs.gov/fdsnws/event/1/query";
var STATE_KEY = "earthquake_monitor_v1_state";

var DAYS_TO_KEEP = 7;
var DISPLAY_LIMIT = 20;
var NOTIFY_MIN_MAG = 2.0;
var REQUEST_TIMEOUT = 20000;

// BoxJS 展示范围：all=国内+国外；domestic=仅国内；foreign=仅国外。
// BoxJS 读取失败或未设置时，默认展示国内+国外。
var BOXJS_REGION_KEY = "earthquake_monitor_region";

//改为 false 为只推送最近未处理过的事件，没有最新记录则只记录日志不通知。“
//改为 true 为每次都推送，不管有没有最新的。”
var TEST_NOTIFY_EVERY_RUN = false;

// 跨来源匹配条件：发震时间相差不超过 120 秒，震中距离不超过 25 公里。
var MERGE_TIME_WINDOW = 120000;
var MERGE_DISTANCE_KM = 25;

function log(s) {
  console.log(String(s));
}

function pad(n) {
  return n < 10 ? "0" + n : String(n);
}

function formatTime(ms) {
  // 统一按北京时间（UTC+8）显示，不依赖设备时区。
  var d = new Date(ms + 8 * 60 * 60 * 1000);
  return d.getUTCFullYear() + "年" +
    pad(d.getUTCMonth() + 1) + "月" +
    pad(d.getUTCDate()) + "日 " +
    pad(d.getUTCHours()) + ":" +
    pad(d.getUTCMinutes()) + ":" +
    pad(d.getUTCSeconds());
}

function parseCencTime(s) {
  if (!s) return 0;
  var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return 0;

  // 中国地震台网字段为北京时间。
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 8, +m[5], +m[6]);
}

function numberOrNull(v) {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") return isFinite(v) ? v : null;

  // 兼容 "10km"、"10千米" 等带单位的数字字段。
  var m = String(v).replace(/,/g, "").match(/[-+]?\d+(?:\.\d+)?/);
  if (!m) return null;

  var n = Number(m[0]);
  return isFinite(n) ? n : null;
}

function isLikelyMojibake(s) {
  if (!s) return false;
  s = String(s);

  // 常见 UTF-8 被错误按 GBK 解码后的特征字符。
  // 只做识别，不尝试对已损坏的字符串进行猜测式转码。
  var suspicious = /[瀹佸鍥哄師甯傝タ鍚夊幙銆锟�]/;
  return suspicious.test(s) || s.indexOf("\uFFFD") >= 0;
}

function cleanCencPlace(raw) {
  var location = raw && raw.location ? String(raw.location).trim() : "";
  var placeName = raw && raw.placeName ? String(raw.placeName).trim() : "";

  // location 是 Wolfx 整理后的标准地名，优先使用。
  if (location && !isLikelyMojibake(location)) return location;

  // location 疑似乱码时，尝试原始地名字段。
  if (placeName && !isLikelyMojibake(placeName)) return placeName;

  // 两个字段都异常时，不展示乱码；坐标仍然保留。
  if (location || placeName) return "地点名称编码异常";

  return "地点未提供";
}

function eventKey(e) {
  // 以分钟级时间、0.1度坐标和0.1级震级构造跨来源稳定键。
  // 不使用来源 ID，避免同一事件在 CENC / USGS 间切换时重复通知。
  return Math.round(e.time / 60000) + "_" +
    (e.lat === null ? "x" : e.lat.toFixed(1)) + "_" +
    (e.lon === null ? "x" : e.lon.toFixed(1)) + "_" +
    (e.mag === null ? "x" : e.mag.toFixed(1));
}

function regionLabel(region) {
  if (region === "domestic") return "仅国内";
  if (region === "foreign") return "仅国外";
  return "国内＋国外";
}


// 直接读 Loon / QX 的持久化存储：BoxJS 存的就是这里，不需要发 HTTP。
// BoxJS 在部分环境下会给键名加 "#" 前缀，两种都试一遍。
function readStoreRaw(key) {
  var v = null;
  try {
    if (typeof $persistentStore !== "undefined" && $persistentStore.read) {
      v = $persistentStore.read(key);
    }
  } catch (e) {}
  if (v === undefined || v === null || v === "") {
    try {
      if (typeof $prefs !== "undefined" && $prefs.valueForKey) {
        v = $prefs.valueForKey(key);
      }
    } catch (e) {}
  }
  return v;
}

function readBoxJSRegion(callback) {
  var region = "all";
  var raw = readStoreRaw(BOXJS_REGION_KEY);

  if (raw === undefined || raw === null || raw === "") {
    raw = readStoreRaw("#" + BOXJS_REGION_KEY);
  }

  if (raw === undefined || raw === null || raw === "") {
    log("未读到 BoxJS 配置（键：" + BOXJS_REGION_KEY + "），使用默认值：国内＋国外。");
    callback(region);
    return;
  }

  var value = String(raw).trim();

  // BoxJS 保存字符串时可能带引号，尝试解析一层
  if (value.charAt(0) === '"' && value.charAt(value.length - 1) === '"') {
    try {
      var parsed = JSON.parse(value);
      if (typeof parsed === "string") value = parsed.trim();
    } catch (e) {}
  }

  if (value === "domestic" || value === "foreign" || value === "all") {
    region = value;
    log("BoxJS 展示范围读取成功：" + regionLabel(region));
  } else {
    log("BoxJS 返回了未知展示范围：" + value);
    log("使用默认值：国内＋国外。");
  }

  callback(region);
}

// 中国大陆边界的简化近似多边形，供 USGS 全球事件进行国内/国外分类。
// 中国地震台网来源的记录始终视为国内；USGS 记录按坐标判定。
var CHINA_MAINLAND_POLYGON = [
  [73.5, 39.5], [74.5, 37.5], [75.5, 35.5], [77.0, 35.0],
  [78.5, 32.0], [79.5, 30.0], [81.0, 29.0], [84.0, 28.0],
  [85.5, 28.5], [88.0, 27.5], [91.0, 27.8], [94.0, 29.0],
  [97.0, 28.0], [98.5, 25.5], [100.0, 22.0], [102.0, 22.0],
  [104.0, 22.5], [106.0, 21.5], [108.0, 21.5], [110.0, 18.2],
  [112.0, 18.0], [114.0, 22.0], [116.0, 23.0], [119.0, 25.0],
  [121.5, 27.0], [122.0, 30.0], [123.0, 39.0], [125.0, 40.0],
  [127.0, 42.0], [130.0, 42.5], [131.0, 45.0], [134.8, 48.0],
  [134.5, 48.8], [130.0, 48.5], [127.0, 49.5], [124.0, 53.5],
  [120.0, 53.5], [119.0, 50.0], [116.0, 49.0], [115.0, 47.0],
  [112.0, 47.0], [110.0, 45.0], [108.0, 43.0], [105.0, 42.0],
  [103.0, 41.0], [100.0, 42.0], [97.0, 42.0], [96.0, 43.0],
  [91.0, 45.0], [87.0, 48.0], [85.0, 48.0], [82.0, 45.0],
  [80.0, 43.0], [78.0, 42.0], [76.0, 41.0], [73.5, 39.5]
];

function pointInPolygon(lon, lat, polygon) {
  var inside = false;
  for (var i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    var xi = polygon[i][0], yi = polygon[i][1];
    var xj = polygon[j][0], yj = polygon[j][1];
    var intersect = ((yi > lat) !== (yj > lat)) &&
      (lon < (xj - xi) * (lat - yi) / ((yj - yi) || 0.0000001) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

var TAIWAN_POLYGON = [
  [120.0, 25.5], [121.5, 25.3], [122.0, 24.0],
  [121.8, 22.0], [120.5, 21.8], [120.0, 23.0], [120.0, 25.5]
];

function isDomesticEvent(e) {
  if (e.source === "中国地震台网") return true;

  if (e.lat !== null && e.lon !== null &&
      (pointInPolygon(e.lon, e.lat, CHINA_MAINLAND_POLYGON) ||
       pointInPolygon(e.lon, e.lat, TAIWAN_POLYGON))) {
    return true;
  }

  // 坐标缺失时，使用地点文字作有限兜底。
  var place = String(e.place || "");
  return /(中国|新疆|西藏|内蒙古|黑龙江|吉林|辽宁|北京|天津|河北|山西|山东|河南|陕西|甘肃|青海|宁夏|四川|重庆|云南|贵州|广西|广东|海南|湖北|湖南|江西|安徽|江苏|浙江|福建|上海|台湾|香港|澳门)/.test(place);
}

function filterByRegion(events, region) {
  if (region === "all") return events.slice();
  var out = [];
  for (var i = 0; i < events.length; i++) {
    var domestic = isDomesticEvent(events[i]);
    if ((region === "domestic" && domestic) ||
        (region === "foreign" && !domestic)) {
      out.push(events[i]);
    }
  }
  return out;
}

function requestJSON(url, callback, sourceName) {
  $httpClient.get({
    url: url,
    timeout: REQUEST_TIMEOUT,
    headers: {
      "Accept": "application/json",
      "Accept-Charset": "UTF-8",
      "Accept-Encoding": "identity",
      "Cache-Control": "no-cache"
    }
  }, function (error, response, data) {
    if (error) {
      callback("网络请求失败：" + error, null);
      return;
    }

    if (!response || response.status !== 200) {
      callback("HTTP 状态异常：" + (response ? response.status : "无响应"), null);
      return;
    }

    if (!data || !String(data).trim()) {
      callback("接口返回空内容", null);
      return;
    }

    try {
      var json = JSON.parse(data);
      callback(null, json);
    } catch (e) {
      var contentType = "";
      try {
        contentType = response.headers &&
          (response.headers["Content-Type"] || response.headers["content-type"]) || "";
      } catch (ignore) {}

      callback(
        "JSON 解析失败：" + e +
        "；返回长度：" + String(data).length +
        "；Content-Type：" + contentType,
        null
      );
    }
  });
}

function parseCenc(json, cutoff) {
  var out = [];
  if (!json || typeof json !== "object") return out;

  for (var i = 1; i <= 50; i++) {
    var raw = json["No" + i];
    if (!raw || typeof raw !== "object") continue;

    var t = parseCencTime(raw.time);
    if (!t || t < cutoff) continue;

    var mag = numberOrNull(raw.magnitude);
    var lat = numberOrNull(raw.latitude);
    var lon = numberOrNull(raw.longitude);

    out.push({
      id: raw.EventID || ("CENC-" + i + "-" + t),
      time: t,
      reportTime: raw.ReportTime || "",
      place: cleanCencPlace(raw),
      mag: mag,
      depth: numberOrNull(raw.depth),
      lat: lat,
      lon: lon,
      intensity: raw.intensity || "",
      type: raw.type || "",
      source: "中国地震台网",
      sourcePriority: 2
    });
  }

  return out;
}

function parseUsgs(json, cutoff) {
  var out = [];
  var features = json && json.features ? json.features : [];

  for (var i = 0; i < features.length; i++) {
    var f = features[i];
    if (!f || !f.properties || !f.geometry || !f.geometry.coordinates) continue;

    var p = f.properties;
    var c = f.geometry.coordinates;
    var t = numberOrNull(p.time);
    if (!t || t < cutoff) continue;

    out.push({
      id: f.id || ("USGS-" + t + "-" + i),
      time: t,
      reportTime: p.updated ? formatTime(p.updated) : "",
      place: p.place || "地点未提供",
      mag: numberOrNull(p.mag),
      depth: numberOrNull(c[2]),
      lon: numberOrNull(c[0]),
      lat: numberOrNull(c[1]),
      intensity: p.alert || "",
      type: p.type || "",
      source: "USGS",
      sourcePriority: 1
    });
  }

  return out;
}

function distanceKm(a, b) {
  if (a.lat === null || a.lon === null || b.lat === null || b.lon === null) {
    return 999999;
  }

  var rad = Math.PI / 180;
  var lat1 = a.lat * rad;
  var lat2 = b.lat * rad;
  var dLat = (b.lat - a.lat) * rad;
  var dLon = (b.lon - a.lon) * rad;

  var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function mergeEvents(events) {
  // 先按发震时间排序；同一时间优先处理 CENC。
  events.sort(function (a, b) {
    if (a.time !== b.time) return b.time - a.time;
    return b.sourcePriority - a.sourcePriority;
  });

  var merged = [];

  for (var i = 0; i < events.length; i++) {
    var e = events[i];
    var matched = -1;

    for (var j = 0; j < merged.length; j++) {
      var old = merged[j];
      var timeDiff = Math.abs(e.time - old.time);

      if (timeDiff <= MERGE_TIME_WINDOW &&
          distanceKm(e, old) <= MERGE_DISTANCE_KM) {
        matched = j;
        break;
      }
    }

    if (matched < 0) {
      merged.push(e);
    } else if (e.sourcePriority > merged[matched].sourcePriority) {
      // 同一事件优先采用中国地震台网的中文地点和事件编号。
      merged[matched] = e;
    }
  }

  return merged;
}

function notificationBody(e) {
  var mag = e.mag === null ? "--" : String(e.mag);
  var depth = e.depth === null ? "--" : String(e.depth);
  var lon = e.lon === null ? "--" : e.lon.toFixed(2);
  var lat = e.lat === null ? "--" : e.lat.toFixed(2);

  return "地点：" + e.place + "\n" +
    "震级：" + mag + "级   深度：" + depth + "千米\n" +
    "经纬度：" + lon + " - " + lat + "\n" +
    "时间：" + formatTime(e.time);
}

function logEvent(e, index) {
  log(index + ".地点：" + e.place);
  log("震级：" + (e.mag === null ? "--" : e.mag) + "级   深度：" +
    (e.depth === null ? "--" : e.depth) + "千米");
  log("经纬度：" +
    (e.lon === null ? "--" : e.lon.toFixed(2)) + " - " +
    (e.lat === null ? "--" : e.lat.toFixed(2)));
  log("时间：" + formatTime(e.time));
  log("");
}

function readState() {
  var state = {};
  try {
    state = JSON.parse($persistentStore.read(STATE_KEY) || "{}");
    if (!state || typeof state !== "object") state = {};
  } catch (e) {
    state = {};
  }
  return state;
}

function finish(cencJson, usgsJson, cencError, usgsError, cencRawCount, region) {
  var now = Date.now();
  var cutoff = now - DAYS_TO_KEEP * 24 * 60 * 60 * 1000;

  log("==========地震预警==========");
  log("数据来源：中国地震台网（国内）+ USGS（全球）");
  log("展示范围：" + regionLabel(region));

  if (!cencError && !usgsError) {
    log("接口连接成功");
  } else {
    log("接口状态：中国地震台网" + (cencError ? "失败" : "成功") +
      "；USGS " + (usgsError ? "失败" : "成功"));
  }

  if (cencError) log("中国地震台网接口异常：" + cencError);
  if (usgsError) log("USGS 接口异常：" + usgsError);

  if (cencError && usgsError) {
    log("最近 7 天有效记录：0 条  合并去重后：0 条");
    log("日志中仅展示最近 20 条");
    log("通知门槛：仅判断时间最新的一条");
    log("本次新增记录：0 条。");
    log("两个数据源均不可用，本次不更新去重和通知状态。");
    $done();
    return;
  }

  var cencEvents = [];
  var usgsEvents = [];

  if (!cencError) cencEvents = parseCenc(cencJson, cutoff);
  if (!usgsError) usgsEvents = parseUsgs(usgsJson, cutoff);

  // 先对完整数据集去重并更新后台状态；展示筛选不影响数据获取和去重。
  var allEvents = mergeEvents(cencEvents.concat(usgsEvents));
  allEvents.sort(function (a, b) { return b.time - a.time; });

  var filteredCenc = filterByRegion(cencEvents, region);
  var filteredUsgs = filterByRegion(usgsEvents, region);
  var events = filterByRegion(allEvents, region);
  events.sort(function (a, b) { return b.time - a.time; });

  var validCount = filteredCenc.length + filteredUsgs.length;

  if (cencError || usgsError) {
    log("提示：当前为单数据源可用状态，记录范围可能不完整。");
  }

  var oldState = readState();
  var seen = oldState.seen || {};
  var freshCount = 0;
  var nextSeen = {};

  for (var i = 0; i < allEvents.length; i++) {
    var e = allEvents[i];
    var key = eventKey(e);
    nextSeen[key] = e.time;
  }

  for (var f = 0; f < events.length; f++) {
    if (!seen[eventKey(events[f])]) freshCount++;
  }

  // 保留仍在 7 天窗口内的旧键，避免短期内重复识别。
  for (var oldKey in seen) {
    if (Object.prototype.hasOwnProperty.call(seen, oldKey) &&
        seen[oldKey] >= cutoff && !nextSeen[oldKey]) {
      nextSeen[oldKey] = seen[oldKey];
    }
  }

  log("最近 7 天有效记录：" + validCount + " 条  合并去重后：" + events.length + " 条");
  log("日志中仅展示最近 20 条");
  log("通知门槛：仅判断时间最新的一条");
  log("本次新增记录：" + freshCount + " 条。");

  var recentDisplay = events.slice(0, DISPLAY_LIMIT);
  log("========最近地震记录（最新 " + recentDisplay.length + " 条）========");

  for (var r = 0; r < recentDisplay.length; r++) {
    logEvent(recentDisplay[r], r + 1);
  }

  if (events.length > DISPLAY_LIMIT) {
    log("以上为最近 " + DISPLAY_LIMIT + " 条；其余 " +
      (events.length - DISPLAY_LIMIT) + " 条仅参与后台去重。");
  }

  var latest = events.length > 0 ? events[0] : null;
  var latestKey = latest ? eventKey(latest) : "";

  if (TEST_NOTIFY_EVERY_RUN) {
    // 测试期间只验证通知布局，不改动正式通知去重状态。
    if (latest) {
      $notification.post("地震预警", "", notificationBody(latest));
      log("通知测试：本次执行均推送当前范围内时间最新的一条记录。");
    } else {
      $notification.post("地震预警通知测试", "", "当前筛选范围暂无地震记录。");
      log("通知测试：当前筛选范围暂无记录，已发送空结果提示。");
    }
  } else if (!latest) {
    log("当前筛选范围没有可用地震记录，不发送通知。");
  } else {
    // 各展示范围独立记录通知进度，切换国内/国外筛选时互不干扰。
    var notificationStateByRegion = oldState.notificationStateByRegion || {};
    var modeState = notificationStateByRegion[region];

    if (!modeState || typeof modeState !== "object") {
      modeState = {
        notificationChecked: {},
        lastNotificationTime: 0,
        lastNotifiedKey: ""
      };

      // 兼容 V1.3 旧状态：首次启用新筛选状态时建立基线，不补推旧事件。
      modeState.notificationChecked[latestKey] = latest.time;
      modeState.lastNotificationTime = latest.time;
      log("当前展示范围首次建立通知基线，本次不补发历史记录。");
    } else {
      var checked = modeState.notificationChecked || {};
      var lastTime = numberOrNull(modeState.lastNotificationTime) || 0;

      if (latest.time <= lastTime ||
          Object.prototype.hasOwnProperty.call(checked, latestKey)) {
        log("当前范围最新一条记录此前已处理，不重复推送。");
      } else {
        checked[latestKey] = latest.time;
        modeState.lastNotificationTime = latest.time;

        if (latest.mag === null || latest.mag < NOTIFY_MIN_MAG) {
          log("最新一条地震记录未达到通知门槛（），不推送；不回头推送较旧事件。");
        } else {
          $notification.post("地震预警", "", notificationBody(latest));
          modeState.lastNotifiedKey = latestKey;
          log("通知已发送：当前范围内时间最新且此前未处理过的地震事件。");
        }
      }

      var nextChecked = {};
      for (var checkedKey in checked) {
        if (Object.prototype.hasOwnProperty.call(checked, checkedKey) &&
            checked[checkedKey] >= cutoff) {
          nextChecked[checkedKey] = checked[checkedKey];
        }
      }
      modeState.notificationChecked = nextChecked;
    }

    notificationStateByRegion[region] = modeState;
    oldState.notificationStateByRegion = notificationStateByRegion;
  }

  // 每日 20:00 生成当天汇总日志；不另发通知。
  var local = new Date(now + 8 * 60 * 60 * 1000);
  var dayKey = local.getUTCFullYear() + "-" +
    pad(local.getUTCMonth() + 1) + "-" + pad(local.getUTCDate());
  var hour = local.getUTCHours();
  var minute = local.getUTCMinutes();
  var dailySummaryDate = oldState.dailySummaryDate || "";

  if (hour === 20 && minute < 5 && dailySummaryDate !== dayKey) {
    var todayStart = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(),
      local.getUTCDate()) - 8 * 60 * 60 * 1000;

    var todayEvents = [];
    for (var d = 0; d < events.length; d++) {
      if (events[d].time >= todayStart) todayEvents.push(events[d]);
    }

    log("========== 今日地震汇总 " + dayKey + " ==========");
    log("今日获取到 " + todayEvents.length + " 条记录（以数据源实际覆盖为准）。");
    log("今日记录已包含在上方最近地震列表中；此处不重复展开。");
    dailySummaryDate = dayKey;
  }

  $persistentStore.write(JSON.stringify({
    initialized: true,
    seen: nextSeen,
    notificationStateByRegion: oldState.notificationStateByRegion || {},
    // 保留旧字段，便于兼容升级前的 V1.3 状态。
    notificationChecked: oldState.notificationChecked || {},
    lastNotificationTime: numberOrNull(oldState.lastNotificationTime) || 0,
    lastNotifiedKey: oldState.lastNotifiedKey || "",
    dailySummaryDate: dailySummaryDate
  }), STATE_KEY);

  log("本次执行完成。");
  $done();
}

log("地震预警 V1.3 测试开始");
log("数据范围：最近 7 天；日志最多展示最近 20 条。");

var end = new Date();
var start = new Date(end.getTime() - DAYS_TO_KEEP * 24 * 60 * 60 * 1000);

function iso(d) {
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" +
    pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + ":" +
    pad(d.getUTCMinutes()) + ":" + pad(d.getUTCSeconds());
}

var usgsQuery = USGS_URL +
  "?format=geojson" +
  "&starttime=" + encodeURIComponent(iso(start)) +
  "&endtime=" + encodeURIComponent(iso(end)) +
  "&minmagnitude=2" +
  "&orderby=time" +
  "&limit=20000";

function startRequests(region) {
  log("BoxJS 展示范围：" + regionLabel(region));

  var results = {
    cenc: null,
    usgs: null,
    cencError: null,
    usgsError: null,
    cencRawCount: 0
  };

  var completed = 0;

  function oneDone() {
    completed++;
    if (completed === 2) {
      finish(
        results.cenc,
        results.usgs,
        results.cencError,
        results.usgsError,
        results.cencRawCount,
        region
      );
    }
  }

  requestJSON(CENC_URL, function (err, data) {
    results.cencError = err;
    results.cenc = data;

    if (!err && data && typeof data === "object") {
      for (var i = 1; i <= 50; i++) {
        if (data["No" + i] && typeof data["No" + i] === "object") {
          results.cencRawCount++;
        }
      }
    }

    oneDone();
  }, "CENC");

  requestJSON(usgsQuery, function (err, data) {
    results.usgsError = err;
    results.usgs = data;
    oneDone();
  }, "USGS");
}

readBoxJSRegion(startRequests);
