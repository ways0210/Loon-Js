/**
 * 台铃智能 App - CK / AU 自动抓取
 * Loon 3.5.3 + BoxJS
 * 通过 http-response 读取请求 AU 和响应 Set-Cookie。
 */
const STORE_KEY = "tailing";
const TARGET_PATH = "/v1/api/app/dict/getMultipleDict";

function finish(message, detail) {
  if (message) $notification.post("台铃认证抓取", message, detail || "");
  $done({});
}

if (typeof $request === "undefined" || !$request ||
    typeof $response === "undefined" || !$response) {
  finish("⚠️ 执行环境不正确", "请由台铃 App 的目标 HTTP 响应触发本脚本");
} else {
  const requestUrl = String($request.url || "");
  const requestPath = requestUrl.split("?")[0];
  const method = String($request.method || "").toUpperCase();

  if (requestPath !== "https://www.tailgdd.com" + TARGET_PATH || method !== "POST") {
    finish("ℹ️ 已触发，但不是目标请求", "本次未修改 BoxJS 配置");
  } else if (Number($response.status) !== 200) {
    finish("❌ 请求响应异常", "HTTP 状态：" + String($response.status || "未知") + "；原配置未修改");
  } else {
    const requestHeaders = $request.headers || {};
    const responseHeaders = $response.headers || {};
    let authorization = "";
    let setCookieValues = [];

    Object.keys(requestHeaders).forEach(key => {
      if (key.toLowerCase() === "authorization") {
        const value = requestHeaders[key];
        authorization = Array.isArray(value)
          ? value.join(",").trim()
          : String(value || "").trim();
      }
    });

    Object.keys(responseHeaders).forEach(key => {
      if (key.toLowerCase() === "set-cookie") {
        const value = responseHeaders[key];
        if (Array.isArray(value)) setCookieValues = setCookieValues.concat(value);
        else if (value) setCookieValues.push(String(value));
      }
    });

    const cookieText = setCookieValues.join("; ");
    const sid = cookieText.match(/(?:^|[;,]\s*)HWWAFSESID=([^;,\s]+)/i);
    const stime = cookieText.match(/(?:^|[;,]\s*)HWWAFSESTIME=([^;,\s]+)/i);
    const ck = sid && stime
      ? "HWWAFSESID=" + sid[1] + "; HWWAFSESTIME=" + stime[1]
      : "";

    const status = "AU：" + (authorization ? "已获取" : "未获取") +
      "；SID：" + (sid ? "已获取" : "未获取") +
      "；STIME：" + (stime ? "已获取" : "未获取");

    console.log("台铃响应抓取触发：" + status);

    if (!authorization || !ck) {
      finish("❌ 认证信息不完整", status + "；原 BoxJS 配置保持不变");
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
        finish("❌ BoxJS 配置读取失败", "tailing 数据不是有效 JSON，原配置未修改");
      } else {
        const changed = String(obj.ck || "") !== ck ||
          String(obj.authorization || "") !== authorization;

        if (!changed) {
          finish("ℹ️ 认证信息没有变化", "已读取到完整 CK 和 AU，BoxJS 无需更新");
        } else {
          obj.ck = ck;
          obj.authorization = authorization;
          const success = $persistentStore.write(JSON.stringify(obj), STORE_KEY);

          if (success) {
            console.log("台铃 CK / AU 写入成功");
            finish("✅ CK / AU 更新成功", "已从目标请求及响应中获取并同步保存到 BoxJS");
          } else {
            finish("❌ BoxJS 写入失败", "已读取到认证信息，但保存未成功");
          }
        }
      }
    }
  }
}
