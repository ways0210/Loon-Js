/**
 * 豆瓣榜单正式版 V 1.0
 * 作者：ways0210
 * 时间：2026.12.16
 * 仓库：https://github.com/ways0210/Loon-Js/tree/master/js/douban
 * Boxjs订阅：https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/boxjs.json
 * 支持国内外热播剧 热播综艺 口碑榜
 * 搭配Boxjs设置通知类型
 *
 * 数据源：豆瓣 Rexxar API
 * 功能：前10名日志、第一名通知、独立更新时间去重
 *
 * 规则：
 * 1. 每次通知开启：每次运行推送所选榜单第一名。
 * 2. 每次通知关闭：仅榜单更新后推送；首次运行只建立基准。
 * 3. 无论是否更新，只要列表获取成功，日志始终输出实际榜单数据。
 * 4. 列表为空或接口失败时，只记录日志，不发送空通知、不更新基准。
 * 5. 每个榜单独立保存更新时间/列表指纹。
 * Boxjs设置通知类型
 */
const TAG = "[豆瓣榜单]";
const BASE = "https://m.douban.com/rexxar/api/v2/subject_collection/";
const TIMEOUT = 20000;
const COUNT = 10;

const collections = [
  { key: "weekly_movie", name: "一周口碑电影榜", id: "movie_weekly_best", type: "电影" },
  { key: "weekly_tv_chinese", name: "一周口碑华语剧集榜", id: "tv_chinese_best_weekly", type: "剧集" },
  { key: "weekly_tv_global", name: "一周口碑海外剧集榜", id: "tv_global_best_weekly", type: "剧集" },
  { key: "weekly_show_chinese", name: "一周口碑内地综艺榜", id: "show_chinese_best_weekly", type: "综艺" },
  { key: "weekly_show_global", name: "一周口碑国外综艺榜", id: "show_global_best_weekly", type: "综艺" },
  { key: "hot_tv_chinese", name: "热播华语剧集榜", id: "tv_domestic", type: "剧集" },
  { key: "hot_tv_american", name: "热播美剧榜", id: "tv_american", type: "剧集" },
  { key: "hot_show", name: "热播综艺榜", id: "tv_variety_show", type: "综艺" }
];

const headers = {
  "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  "Accept": "application/json, text/plain, */*"
};

let tagPrinted = false;

function log(message) {
  if (!tagPrinted) {
    console.log(TAG + " " + message);
    tagPrinted = true;
    return;
  }
  console.log(message);
}

function done() {
  $done();
}

function readListSetting(key, defaults) {
  const raw = $persistentStore.read(key);
  if (raw === null || raw === undefined || raw === "") return defaults.slice();
  if (Array.isArray(raw)) return raw;
  const value = String(raw).trim();
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) {}
  return value.split(/[&,，、]/).map(function(v) { return v.trim(); }).filter(Boolean);
}

function readBooleanSetting(key, fallback) {
  const raw = $persistentStore.read(key);
  if (raw === null || raw === undefined || raw === "") return fallback;
  return raw === true || String(raw).toLowerCase() === "true" || String(raw) === "1";
}

function request(url, referer, callback) {
  $httpClient.get({
    url: url,
    headers: {
      "User-Agent": headers["User-Agent"],
      "Accept": headers.Accept,
      "Referer": referer
    },
    timeout: TIMEOUT
  }, function(error, response, body) {
    if (error || !response) {
      callback(error || "无响应", null);
      return;
    }
    const status = response.status || response.statusCode || 0;
    if (status !== 200) {
      callback("HTTP 状态异常：" + status, null);
      return;
    }
    try {
      callback(null, JSON.parse(body));
    } catch (e) {
      callback("JSON 解析失败：" + e.message, null);
    }
  });
}

function valueOrDash(value) {
  if (value === undefined || value === null) return "--";
  const result = String(value).trim();
  if (!result || result === "null" || result === "undefined" || result === "0") return "--";
  return result;
}

function parseRating(item) {
  const rating = item.rating;
  if (!rating) return "--";
  const score = Number(rating.value);
  if (!Number.isFinite(score) || score <= 0) return "--";
  return String(rating.value);
}

function parseSubtitle(subtitle) {
  const parts = String(subtitle || "")
    .split("/")
    .map(function(item) { return item.trim(); })
    .filter(Boolean);

  let year = "--";
  let region = "--";
  let genre = "--";

  if (parts.length >= 1) {
    const match = parts[0].match(/\b(?:19|20)\d{2}\b/);
    if (match) year = match[0];
  }
  if (parts.length >= 2) region = valueOrDash(parts[1]);
  if (parts.length >= 3) {
    genre = valueOrDash(parts[2].replace(/\s+/g, " / "));
  }
  return { year: year, region: region, genre: genre };
}

function parseActors(item) {
  let actors = item && item.actors;

  // 优先使用接口直接提供的演员数组。
  if (Array.isArray(actors)) {
    actors = actors.map(function(actor) {
      if (typeof actor === "string") return actor.trim();
      if (actor && typeof actor === "object") {
        return String(actor.name || actor.title || "").trim();
      }
      return "";
    }).filter(Boolean);
    if (actors.length) return actors.join("、");
  }

  if (typeof actors === "string" && actors.trim()) {
    return actors.trim().replace(/[,，、\s]+/g, "、");
  }

  // 部分榜单没有独立 actors 字段，演员信息放在 card_subtitle 最后一段。
  const subtitleParts = String(item && item.card_subtitle || "")
    .split("/")
    .map(function(part) { return part.trim(); })
    .filter(Boolean);

  if (subtitleParts.length >= 5) {
    const cast = subtitleParts.slice(4).join(" / ").trim();
    if (cast) return cast.replace(/[,，、\s]+/g, "、");
  }

  return "--";
}

function printItem(item, index) {
  const fields = parseSubtitle(item.card_subtitle);
  log("--------------------------------");
  log("No." + (index + 1) + " " + valueOrDash(item.title));
  log("年份：" + fields.year);
  log("类型：" + (item._collectionType || "--"));
  log("题材：" + fields.genre);
  log("评分：" + parseRating(item));
  log("首映地区：" + fields.region);
  log("演员：" + parseActors(item));
}

function validDate(value) {
  if (typeof value !== "string") return false;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return false;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 &&
    d.getDate() === +m[3] && d.getHours() === +m[4] &&
    d.getMinutes() === +m[5] && d.getSeconds() === +m[6];
}

function saveBaseline(key, value) {
  return $persistentStore.write(value, key);
}

function notifyFirst(collection, item, updated) {
  if (!item || !item.title) {
    log("第一名数据不完整，跳过通知");
    return false;
  }

  const fields = parseSubtitle(item.card_subtitle);
  const body = [
    "年份：" + fields.year + "   类型：" + collection.type + "   评分：" + parseRating(item),
    "题材：" + fields.genre + "   首映地区：" + fields.region,
    "榜单更新时间：" + valueOrDash(updated)
  ].join("\n");

  try {
    $notification.post("🎥 豆瓣 " + collection.name, item.title, body);
    return true;
  } catch (e) {
    log("通知提交异常：" + e.message);
    return false;
  }
}

function processCollection(collection, notifyEveryTime, callback) {
  const base = BASE + collection.id;
  const referer = "https://m.douban.com/subject_collection/" + collection.id;
  const listURL = base + "/items?start=0&count=" + COUNT + "&items_only=1";
  const storeKey = "douban_" + collection.id + "_updated_at";

  log("");
  log("========== " + collection.name + " ==========");
  log("榜单 ID：" + collection.id);

  // 列表是日志和通知的必要数据；即使基本信息接口失败，也继续输出列表。
  request(listURL, referer, function(listError, listData) {
    if (listError) {
      log("榜单列表获取失败：" + listError);
      log("本次没有可展示的榜单数据，不发送通知、不修改更新时间基准");
      callback();
      return;
    }

    const items = Array.isArray(listData.subject_collection_items) ? listData.subject_collection_items : [];
    log("榜单列表获取成功");
    log("榜单总数：" + valueOrDash(listData.total));
    log("本次获取：" + items.length + " 条");

    if (!items.length) {
      log("榜单列表为空：没有可展示的数据");
      log("不发送通知、不修改更新时间基准");
      callback();
      return;
    }

    // 无论更新时间是否变化，先记录本次实际获取的前10名。
    log("========== 榜单前10名 ==========");
    items.slice(0, COUNT).forEach(function(item, index) {
      item._collectionType = collection.type;
      printItem(item, index);
    });

    request(base, referer, function(infoError, infoData) {
      let updated = "--";
      let collectionName = collection.name;

      if (infoError) {
        log("榜单基本信息获取失败：" + infoError);
        log("本次使用前10名列表指纹判断是否变化");
      } else {
        const info = infoData.subject_collection || infoData;
        collectionName = valueOrDash(info.name || info.title);
        if (collectionName === "--") collectionName = collection.name;
        updated = valueOrDash(info.updated_at || infoData.updated_at);
        log("榜单基本信息获取成功");
        log("榜单名称：" + collectionName);
        log("榜单更新时间：" + updated);
        log("榜单总数（基本信息）：" + valueOrDash(info.total || infoData.total));
      }

      // 更新时间缺失或格式不标准时，使用前10名 ID/标题指纹。
      let current = updated;
      let useFingerprint = false;
      if (!validDate(current)) {
        useFingerprint = true;
        current = items.slice(0, COUNT).map(function(item) {
          return item.id || item.title || "";
        }).join(",") + "#" + items.length;
        log("该榜单没有可用的标准更新时间，改用前10名列表指纹");
      }

      const previous = $persistentStore.read(storeKey);
      const firstRun = !previous;
      let changed = false;

      log("--------------------------------");
      log("更新时间检测");
      log("上次保存的基准：" + (previous || "暂无"));

      if (firstRun) {
        log("判断结果：首次运行，建立时间基准");
      } else if (useFingerprint) {
        changed = current !== previous;
        log("判断结果：" + (changed ? "榜单列表发生变化" : "榜单列表没有变化"));
      } else if (!validDate(previous)) {
        log("上次保存的时间格式异常，本次不覆盖原有基准");
        callback();
        return;
      } else if (current > previous) {
        changed = true;
        log("判断结果：发现榜单更新时间变化");
      } else if (current === previous) {
        log("判断结果：榜单更新时间没有变化");
      } else {
        log("接口更新时间早于本地记录，保护原有基准");
        callback();
        return;
      }

      const shouldNotify = notifyEveryTime || (!firstRun && changed);

      if (shouldNotify) {
        const sent = notifyFirst(collection, items[0], updated);
        if (sent) {
          saveBaseline(storeKey, current);
        } else {
          log("通知未提交成功，保留原基准，等待下次重试");
        }
      } else if (firstRun) {
        saveBaseline(storeKey, current);
        if (!notifyEveryTime) log("首次运行仅建立基准，不发送通知");
      } else {
        log("榜单未更新，不发送通知；本次榜单数据已正常写入日志");
      }

      callback();
    });
  });
}

function main() {
  log("========== 豆瓣榜单正式版 V1.0 ==========");
  const defaults = collections.map(function(item) { return item.key; });
  const selected = readListSetting("douban_charts", defaults);
  const notifyEveryTime = readBooleanSetting("douban_notify_every_time", false);
  const charts = collections.filter(function(item) { return selected.indexOf(item.key) !== -1; });

  log("榜单设置：" + (charts.length ? charts.map(function(item) { return item.name; }).join("、") : "未选择"));
  log("每次运行通知：" + (notifyEveryTime ? "开启" : "关闭"));
  log("每个榜单独立去重；每次运行均记录实际获取的前10名");

  if (!charts.length) {
    log("未选择榜单，请在 BoxJS 中至少选择一个榜单");
    done();
    return;
  }

  let index = 0;
  function next() {
    if (index >= charts.length) {
      log("");
      log("========== 全部榜单处理完成 ==========");
      done();
      return;
    }
    processCollection(charts[index++], notifyEveryTime, next);
  }
  next();
}

main();
