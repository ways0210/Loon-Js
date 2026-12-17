/**
 * 台风监测展示与通知测试版 V1.8
 * 平台：Loon 3.5.3
 * 数据源：中央气象台 NMC
 *
 * 基于 V1.6 已验证的数据字段整理展示层：
 * - 日志：最多展示 NMC 最新列表中的 3 条台风，包含活动台风
 * - 每条日志按约定的简洁档案格式展示
 * - 强度等级、移动方向中文化
 * - 仅当前活动台风发送通知；已结束台风只记录日志
 *
 * 保留原有 NMC 请求地址、JSONP 解析及字段索引。
 * 本版不写 BoxJS、不保存数据；正式版再加入新增动态判断和静默规则。
 */

const BASE = "https://typhoon.nmc.cn/weatherservice/typhoon/jsons/";
const TIMEOUT = 25000;
const DISPLAY_COUNT = 7;   // 列表里展示最近几条
// 测试开关：true=没有活动台风时，也用最近一条历史记录发一次通知，方便看排版
// 验收完改成 false，即恢复"只有活动台风才通知，历史只写日志"
const TEST_NOTIFY = false;
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

function log(s) {
  console.log(s);
}

function finish() {
  log("===============【台风预警】===============");
  $done();
}
function parseJSONP(body) {
  if (typeof body !== "string" || !body.trim()) throw new Error("响应内容为空");
  var text = body.trim();
  var start = text.indexOf("(");
  var end = text.lastIndexOf(")");
  if (start < 0 || end <= start) return JSON.parse(text);
  text = text.substring(start + 1, end).trim();
  while (text.charAt(0) === "(" && text.charAt(text.length - 1) === ")") {
    text = text.substring(1, text.length - 1).trim();
  }
  return JSON.parse(text);
}

function request(url, callback) {
  $httpClient.get({
    url: url,
    timeout: TIMEOUT,
    headers: {
      "User-Agent": UA,
      "Referer": "https://typhoon.nmc.cn/web.html",
      "Accept": "*/*",
      "Cache-Control": "no-cache"
    }
  }, function (error, response, body) {
    if (error) return callback(new Error("网络请求失败：" + error));
    var status = response && response.status ? response.status : "未知";
    if (status < 200 || status >= 300) {
      return callback(new Error("HTTP 状态异常：" + status + "；响应长度：" + (body || "").length));
    }
    callback(null, body || "", status);
  });
}

function getStatus(item) {
  if (!Array.isArray(item) || item.length < 8) return "";
  return String(item[7] == null ? "" : item[7]).trim().toLowerCase();
}

function getName(item) {
  return item && item[2] ? String(item[2]).trim() : "未命名台风";
}

function showValue(value, suffix) {
  if (value === null || value === undefined || value === "") return "--";
  return String(value) + (suffix || "");
}

function numberValue(value) {
  if (value === null || value === undefined || value === "") return null;
  var n = Number(value);
  return isFinite(n) ? n : null;
}

function parseTimeValue(value) {
  if (value === null || value === undefined) return null;
  var s = String(value).replace(/\D/g, "");
  if (s.length < 8) return null;
  var y = Number(s.substring(0, 4));
  var m = Number(s.substring(4, 6));
  var d = Number(s.substring(6, 8));
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  var hh = s.length >= 10 ? Number(s.substring(8, 10)) : 0;
  var mm = s.length >= 12 ? Number(s.substring(10, 12)) : 0;
  return Date.UTC(y, m - 1, d, hh, mm);
}

function formatDate(value) {
  if (value === null || value === undefined || value === "") return "--";
  var s = String(value).replace(/\D/g, "");
  if (s.length < 8) return String(value);
  var result = s.substring(0, 4) + "年" + Number(s.substring(4, 6)) + "月" + Number(s.substring(6, 8)) + "日";
  if (s.length >= 12) result += " " + s.substring(8, 10) + ":" + s.substring(10, 12);
  else if (s.length >= 10) result += " " + s.substring(8, 10) + "时";
  return result;
}

function formatMonthDay(value){
 if(value===null||value===undefined||value==="")return "--";
 var s=String(value).replace(/\D/g,"");if(s.length<8)return String(value);
 return Number(s.substring(4,6))+"月"+Number(s.substring(6,8))+"日";
}
function formatBriefTime(value){
 if(value===null||value===undefined||value==="")return "--";
 var s=String(value).replace(/\D/g,"");if(s.length<8)return String(value);
 var out=formatMonthDay(value);if(s.length>=12)out+=" "+s.substring(8,10)+":"+s.substring(10,12);
 return out;
}
function intensityName(code) {
  var c = String(code || "").trim().toUpperCase();
  var names = {
    "TD": "热带低压",
    "TS": "热带风暴",
    "STS": "强热带风暴",
    "TY": "台风",
    "STY": "强台风",
    "SUPER TY": "超强台风",
    "SUPERTY": "超强台风"
  };
  return names[c] || (code ? String(code) : "--");
}

function intensityRank(code) {
  var c = String(code || "").trim().toUpperCase();
  var ranks = { "TD": 1, "TS": 2, "STS": 3, "TY": 4, "STY": 5, "SUPER TY": 6, "SUPERTY": 6 };
  return ranks[c] || 0;
}

function directionName(code) {
  var c = String(code || "").trim().toUpperCase();
  var directions = {
    "N": "北", "NNE": "北偏东北", "NE": "东北", "ENE": "东北偏东",
    "E": "东", "ESE": "东偏东南", "SE": "东南", "SSE": "南偏东南",
    "S": "南", "SSW": "南偏西南", "SW": "西南", "WSW": "西偏西南",
    "W": "西", "WNW": "西偏西北", "NW": "西北", "NNW": "北偏西北",
    "CALM": "静止"
  };
  return directions[c] || (code ? String(code) : "--");
}

function windForce(speed) {
  var n = numberValue(speed);
  if (n === null) return "--";
  var upper = [0.2, 1.5, 3.3, 5.4, 7.9, 10.7, 13.8, 17.1, 20.7, 24.4, 28.4, 32.6, 36.9, 41.4, 46.1, 50.9, 56.0, 61.2];
  for (var i = 0; i < upper.length; i++) {
    if (n <= upper[i]) return i + "级";
  }
  return "17级";
}

function statusName(status) {
  var s = String(status || "").toLowerCase();
  if (s === "stop") return "已结束";
  if (s === "active") return "活动中";
  if (s === "forecast") return "预报中";
  return status ? String(status) : "未提供";
}

function getForecastRows(raw) {
  if (!raw) return { agency: "", rows: [] };
  if (Array.isArray(raw)) {
    if (raw.length && Array.isArray(raw[0])) return { agency: String(raw[0][6] || "未知机构"), rows: raw };
    return { agency: "", rows: [] };
  }
  if (typeof raw === "object") {
    var keys = Object.keys(raw);
    if (!keys.length) return { agency: "", rows: [] };
    var agency = raw.BABJ ? "BABJ" : keys[0];
    var value = raw[agency];
    if (Array.isArray(value)) {
      if (value.length && Array.isArray(value[0])) return { agency: agency, rows: value };
      if (value.length >= 8 && !Array.isArray(value[0])) return { agency: agency, rows: [value] };
    }
  }
  return { agency: "", rows: [] };
}

function positionText(row){
 if(!Array.isArray(row))return "--";
 var lon=numberValue(row[4]),lat=numberValue(row[5]);
 if(lon===null||lat===null)return "--";
 return Math.abs(lon)+"°"+(lon>=0?"E":"W")+", "+Math.abs(lat)+"°"+(lat>=0?"N":"S");
}
// 列表里未命名热带低压会写成 nameless，这些不算真名字
function isRealName(v){
 var s=String(v==null?"":v).trim();if(!s)return false;
 return !/^(nameless|unnamed|no name|无|无中文名|--|—)$/i.test(s);
}
function notifyTyphoon(name,internationalNo,latest){
 var wind=showValue(latest[7]," 米/秒"),speed=showValue(latest[9]," 公里/小时");
 var force=windForce(latest[7]),level=intensityName(latest[3]);
 var realName = (isRealName(name) && name !== "未命名台风") ? name : "";
 var displayName = (realName && realName !== level) ? level + realName : level;
 var subtitle=displayName+"  国际编号："+showValue(internationalNo);
 var body="风速："+wind+"   移动速度："+speed+"\n"+
 "目前等级："+force+" "+level+"\n"+
 "目前位置："+positionText(latest)+"\n"+
 "更新时间："+formatDate(latest[1]);
 $notification.post("🌪️台风预警",subtitle,body);
 log("已发送台风预警："+name+"；国际编号："+showValue(internationalNo));
}
function renderTyphoon(typhoon, listItem, label, sendNotification) {
  var tracks = Array.isArray(typhoon[8]) ? typhoon[8] : [];
  var nameRaw = typhoon[2] || (listItem && listItem[2]) || "";
  var englishRaw = typhoon[1] || (listItem && listItem[1]) || "";
  var name = isRealName(nameRaw) ? String(nameRaw).trim() : "未命名台风";
  var englishName = isRealName(englishRaw) ? String(englishRaw).trim() : "";
  var title = "======【" + name + (englishName ? " " + englishName : "") + "】======";
  var internationalNo = listItem && listItem[3] ? listItem[3] : "--";
  var status = getStatus(listItem) || typhoon[7] || "";

  if (!tracks.length) {
    log(title);
    log("状态：" + statusName(status) + "，暂无有效轨迹记录。");
    return;
  }

  var valid = [];
  var maxWind = null;
  var strongest = "";
  var strongestRank = 0;
  var agencies = [];

  tracks.forEach(function (row) {
    if (!Array.isArray(row)) return;
    var time = parseTimeValue(row[1]);
    if (time !== null) valid.push({ row: row, time: time });

    var rank = intensityRank(row[3]);
    if (rank > strongestRank) {
      strongestRank = rank;
      strongest = row[3];
    }

    var wind = numberValue(row[7]);
    if (wind !== null && (maxWind === null || wind > maxWind)) maxWind = wind;

    var forecastInfo = getForecastRows(row[11]);
    if (forecastInfo.agency && agencies.indexOf(forecastInfo.agency) < 0) {
      agencies.push(forecastInfo.agency);
    }
  });

  valid.sort(function (a, b) { return a.time - b.time; });
  var first = valid.length ? valid[0].row : null;
  var latest = valid.length ? valid[valid.length - 1].row : tracks[tracks.length - 1];
  var forecast = getForecastRows(latest[11]);
  var agency = forecast.agency || (agencies.length ? agencies.join("、") : "--");
  var lifecycle = first
    ? formatMonthDay(first[1]) + "—" + formatMonthDay(latest[1])
    : "--";

  log(title);
  
  log("最大风速：" + (maxWind === null ? "--" : maxWind + " 米/秒"));
  log("移动方向：" + directionName(latest[8]) +
    "  速度：" + showValue(latest[9], " 公里/小时"));
  log("中心位置：" + positionText(latest));
  log("生命周期：" + lifecycle);
  log("历史最高强度：" + (maxWind === null ? "--" : windForce(maxWind)) +
    " " + (strongest ? intensityName(strongest) : "--"));
  log("预报机构：" + agency + "  预报点：" + forecast.rows.length + " 个");

  if (sendNotification && (TEST_NOTIFY || getStatus(listItem) !== "stop")) {
    notifyTyphoon(name, internationalNo, latest);
  }
}

function parseDetailBody(body, label, listItem, sendNotification) {
  var data;
  try {
    data = parseJSONP(body);
  } catch (e) {
    log(label + " JSONP 解析失败：" + e);
    return;
  }
  var typhoon = data && data.typhoon;
  if (!Array.isArray(typhoon)) {
    log(label + " 数据结构异常：没有 typhoon 数组。");
    return;
  }
  renderTyphoon(typhoon, listItem, label, sendNotification);
}

function requestRecentList(items, done) {
  var index = 0;
  var hasActive = items.some(function (item) {
    return getStatus(item) !== "stop";
  });
  var testHistorySent = false;

  function next() {
    if (index >= items.length) {
      done();
      return;
    }

    var item = items[index++];
    var id = item[0];
    var isActive = getStatus(item) !== "stop";

    // 临时测试阶段：没有活动台风时，仅用最近一条历史记录测试通知排版。
    // 有活动台风时，仍只按官方活动状态发送通知。
    var sendNotification = isActive;
    if (TEST_NOTIFY && !hasActive && !testHistorySent && !isActive) {
      sendNotification = true;
      testHistorySent = true;
    }

    var url = BASE + "view_" + id +
      "?callback=typhoon_jsons_view_" + id + "&_=" + Date.now();

    request(url, function (error, body) {
      if (error) {
        log("台风详情获取失败：" + getName(item) + "；" + error.message);
        next();
        return;
      }

      parseDetailBody(body, "台风档案", item, sendNotification);
      next();
    });
  }

  next();
}

log("===============【台风预警】===============");
log("数据源：中央气象台 NMC");

var listURL = BASE + "list_default?callback=typhoon_jsons_list_default&_=" + Date.now();
request(listURL, function (listError, listBody) {
  if (listError) {
    log("当前台风列表获取失败：" + listError.message);
    finish();
    return;
  }

  var listData;
  try {
    listData = parseJSONP(listBody);
  } catch (e) {
    log("当前列表 JSONP 解析失败：" + e);
    finish();
    return;
  }

  var list = listData && listData.typhoonList;
  if (!Array.isArray(list)) {
    log("列表数据结构异常：没有 typhoonList 数组。");
    finish();
    return;
  }

  var validList = [];
  list.forEach(function (item) {
    if (Array.isArray(item) && item[0] && item.length >= 8) {
      validList.push(item);
    }
  });

  var activeCount = 0;
  validList.forEach(function (item) {
    if (getStatus(item) !== "stop") activeCount++;
  });

  // NMC 列表本身按最新记录排列；活动台风与已结束台风统一取前几条。
  var recentList = validList.slice(0, DISPLAY_COUNT);

  if (activeCount === 0) {
    log("暂无活跃台风，以下为历史记录（" + recentList.length + " 条）");
  } else {
    log("当前活跃台风：" + activeCount + " 个");
  }

  requestRecentList(recentList, finish);
});
