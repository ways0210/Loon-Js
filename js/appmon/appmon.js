// AppStore 版本监控｜Loon + BoxJS
// 规则只有一条:商店版本 > 你填的本地版本 才通知;相等、本地更旧、比不出来,一律静默。
// 同一商店版本默认只提醒一次,避免你暂时不想升级时每天被烦。
// 作者：ways0210
// 仓库：https://github.com/ways0210/Loon-Js
// boxjs仓库：https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/boxjs.json
// 2026.12.11
// 使用方法
// 需要搭配Boxjs使用
// 填写App名称 AppID 地区代码 本地版本号
// 地区代码示例：CN US JP HK 等
// 如果商店里的版本号和本地版本号一致就静默
// 只有商店里的版本号高于本地才会通知
// 点击弹窗即可跳转商店更新
// 默认可监控3个App 只填一个也可以正常使用
// Appid是每个App固定独立的
// 不会随App更新改变（下方示例）

// Loon 1373567447  US
// QX 1443988620  US

const NOTIFY_ONCE = true; // 改成 false 就是只要商店比本地新,每次运行都提醒

const appList = [];

// ==========读取APP1==========
const a1_name = ($persistentStore.read("app1_name") || "").trim();
const a1_id = ($persistentStore.read("app1_id") || "").trim();
const a1_cty = ($persistentStore.read("app1_country") || "").trim();
const a1_ver = ($persistentStore.read("app1_localVer") || "").trim();
if (a1_id && a1_ver) appList.push({ name: a1_name || a1_id, id: a1_id, country: a1_cty || "cn", localVer: a1_ver });

// ==========读取APP2==========
const a2_name = ($persistentStore.read("app2_name") || "").trim();
const a2_id = ($persistentStore.read("app2_id") || "").trim();
const a2_cty = ($persistentStore.read("app2_country") || "").trim();
const a2_ver = ($persistentStore.read("app2_localVer") || "").trim();
if (a2_id && a2_ver) appList.push({ name: a2_name || a2_id, id: a2_id, country: a2_cty || "cn", localVer: a2_ver });

// ==========读取APP3==========
const a3_name = ($persistentStore.read("app3_name") || "").trim();
const a3_id = ($persistentStore.read("app3_id") || "").trim();
const a3_cty = ($persistentStore.read("app3_country") || "").trim();
const a3_ver = ($persistentStore.read("app3_localVer") || "").trim();
if (a3_id && a3_ver) appList.push({ name: a3_name || a3_id, id: a3_id, country: a3_cty || "cn", localVer: a3_ver });

function getAppIdFromLink(url) {
  const m = String(url || "").match(/id(\d+)/);
  return m ? m[1] : null;
}

// 把 1.9.0 / "1.9.0" / 带空格 统一成三段数字,取不到就返回 null
function verNum(v) {
  const m = String(v == null ? "" : v).match(/\d+(?:\.\d+)*/);
  if (!m) return null;
  const p = m[0].split(".").map((x) => parseInt(x, 10) || 0);
  return [p[0] || 0, p[1] || 0, p[2] || 0];
}

// 1=a比b新 0=一样 -1=a比b旧 null=有一方不像版本号
function cmpVer(a, b) {
  const x = verNum(a), y = verNum(b);
  if (!x || !y) return String(a == null ? "" : a).trim() === String(b == null ? "" : b).trim() ? 0 : null;
  for (let i = 0; i < 3; i++) {
    if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
  }
  return 0;
}

function checkOne(item, doneAll) {
  const aid = item.id || getAppIdFromLink(item.link);
  if (!aid) return doneAll();
  const url = `https://itunes.apple.com/lookup?id=${encodeURIComponent(aid)}&country=${encodeURIComponent(item.country)}&media=software`;
  $httpClient.get(url, (err, resp, body) => {
    if (err || !resp || resp.status !== 200) {
      console.log(`${item.name} 请求失败`);
      return doneAll();
    }
    try {
      const json = JSON.parse(body);
      if (!json.results || json.results.length === 0) {
        console.log(`${item.name} 商店查不到这个 App(检查国家区或 id)`);
        return doneAll();
      }
      const app = json.results[0];
      const storeVer = String(app.version || "").trim();
      const storeLink = app.trackViewUrl;
      const key = `asmon_${aid}`;
      const notified = ($persistentStore.read(key) || "").trim();
      const localVer = String(item.localVer || "").trim();
      const storeVsLocal = cmpVer(storeVer, localVer);

      console.log(`【${item.name}】商店 ${storeVer}｜本地 ${localVer}｜商店对比本地 ${storeVsLocal}｜已提醒过 ${notified || "无"}`);

      // 只有「商店版本严格大于本地版本」才往下走,其它情况全部静默
      if (storeVsLocal === null) {
        console.log(`【${item.name}】版本号读不出来,跳过(检查 BoxJS 里填的本地版本)`);
        return doneAll();
      }
      if (storeVsLocal <= 0) {
        console.log(`【${item.name}】本地已是最新,静默`);
        return doneAll();
      }

      // 商店确实更新了
      if (NOTIFY_ONCE && cmpVer(notified, storeVer) === 0) {
        console.log(`【${item.name}】${storeVer} 已经提醒过,本次不重复`);
        return doneAll();
      }
      $persistentStore.write(storeVer, key);
      $notification.post(
        "App 有新版本",
        `${item.name}｜AppStore：${storeVer}`,
        `本地：${localVer}`,
        { openUrl: storeLink }
      );
    } catch (e) {
      console.log(`${item.name} 解析出错：${e.message}`);
    }
    doneAll();
  });
}

// 串行挨个检查
let idx = 0;
function next() {
  if (idx >= appList.length) return $done();
  const cur = appList[idx++];
  checkOne(cur, next);
}
next();