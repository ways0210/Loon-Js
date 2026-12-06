/**
 * 台铃智能 App - CK / AU 自动抓取
 * Loon 3.5.3 + BoxJS
 * 仅用于 HTTP Request 请求脚本，不要作为普通脚本手动运行。
 */
const STORE_KEY = "tailing";

if (typeof $request === "undefined" || !$request) {
  $notification.post("台铃认证抓取", "⚠️ 执行环境不正确", "请由台铃 App 的目标 HTTP 请求触发，不要手动运行本脚本");
  $done({});
} else {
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
  const sid = cookieText.match(/(?:^|;\\s*)HWWAFSESID=([^;,\\s]+)/);
  const stime = cookieText.match(/(?:^|;\\s*)HWWAFSESTIME=([^;,\\s]+)/);
  const ck = sid && stime ? "HWWAFSESID=" + sid[1] + "; HWWAFSESTIME=" + stime[1] : "";
  const status = "AU：" + (authorization ? "有" : "无") + "；SID：" + (sid ? "有" : "无") + "；STIME：" + (stime ? "有" : "无");

  console.log("台铃认证抓取触发：" + status);

  if (!ck || !authorization) {
    $notification.post("台铃认证抓取", "❌ 请求头信息不完整", status);
    $done({});
  } else {
    let obj = {};
    let configValid = true;
    const raw = $persistentStore.read(STORE_KEY);

    if (raw) {
      try {
        obj = JSON.parse(raw);
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) configValid = false;
      } catch (e) {
        configValid = false;
      }
    }

    if (!configValid) {
      $notification.post("台铃认证抓取", "❌ BoxJS 配置读取失败", "tailing 数据不是有效 JSON，原配置未修改");
      $done({});
    } else {
      const changed = String(obj.ck || "") !== ck || String(obj.authorization || "") !== authorization;

      if (!changed) {
        $notification.post("台铃认证抓取", "ℹ️ 认证信息没有变化", "本次请求已读取到完整 CK 和 AU，BoxJS 无需更新");
        $done({});
      } else {
        obj.ck = ck;
        obj.authorization = authorization;
        const success = $persistentStore.write(JSON.stringify(obj), STORE_KEY);

        if (success) {
          $notification.post("台铃认证抓取", "✅ CK / AU 更新成功", "两项认证信息已同步写入 BoxJS");
          console.log("台铃 CK / AU 写入成功");
        } else {
          $notification.post("台铃认证抓取", "❌ BoxJS 写入失败", "请求头已读取，但持久化写入未成功");
          console.log("台铃 BoxJS 写入失败");
        }
        // 保留原请求，不能使用无参数的 $done() 中断 App 请求
        $done({});
      }
    }
  }
}
