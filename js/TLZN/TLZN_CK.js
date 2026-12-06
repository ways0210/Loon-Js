/**
 * 台铃智能 App - CK / AU 自动抓取（诊断版）
 * 监听 current 请求；只提示字段是否存在，不输出任何认证值。
 */
const STORE_KEY = "tailing";
const headers = $request.headers || {};
let authorization = "";
let cookieValues = [];

Object.keys(headers).forEach(key => {
  const value = headers[key];
  if (key.toLowerCase() === "authorization") {
    authorization = Array.isArray(value) ? value.join(",").trim() : String(value || "").trim();
  }
  if (key.toLowerCase() === "cookie") {
    if (Array.isArray(value)) cookieValues = cookieValues.concat(value);
    else cookieValues.push(String(value || ""));
  }
});

const cookieText = cookieValues.join("; ");
const sid = cookieText.match(/(?:^|;\s*)HWWAFSESID=([^;,\s]+)/);
const stime = cookieText.match(/(?:^|;\s*)HWWAFSESTIME=([^;,\s]+)/);
const ck = sid && stime ? "HWWAFSESID=" + sid[1] + "; HWWAFSESTIME=" + stime[1] : "";
const status = "AU：" + (authorization ? "有" : "无") + "；SID：" + (sid ? "有" : "无") + "；STIME：" + (stime ? "有" : "无");

$notification.post("台铃认证抓取诊断", "已命中目标请求", status);

if (!ck || !authorization) {
  console.log("台铃请求已命中，但认证字段不完整：" + status);
  $notification.post("台铃认证抓取诊断", "❌ 请求头字段不完整", status);
  $done();
} else {
  let obj = {};
  const raw = $persistentStore.read(STORE_KEY);
  if (raw) {
    try {
      obj = JSON.parse(raw);
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("invalid config");
    } catch (e) {
      $notification.post("台铃认证抓取诊断", "❌ BoxJS 数据读取异常", "tailing 配置不是有效 JSON，未修改原数据");
      console.log("台铃 BoxJS 配置解析失败");
      $done();
    }
  }

  const changed = String(obj.ck || "") !== ck || String(obj.authorization || "") !== authorization;
  if (!changed) {
    $notification.post("台铃认证抓取诊断", "ℹ️ 已命中，但认证值未变化", "BoxJS 中的 CK 和 AU 与本次请求一致");
    console.log("台铃认证值未变化");
    $done();
  } else {
    obj.ck = ck;
    obj.authorization = authorization;
    const success = $persistentStore.write(JSON.stringify(obj), STORE_KEY);
    if (success) {
      $notification.post("台铃认证抓取诊断", "✅ CK / AU 更新成功", "两项认证信息已同步写入 BoxJS");
      console.log("台铃 CK / AU 更新成功");
    } else {
      $notification.post("台铃认证抓取诊断", "❌ BoxJS 写入失败", "请求头字段齐全，但持久化写入失败");
      console.log("台铃 BoxJS 写入失败");
    }
    $done();
  }
}
