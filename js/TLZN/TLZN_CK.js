/**
 * 台铃智能 App - CK / AU 自动抓取
 * 适用：Loon 3.5.3 + BoxJS
 *
 * 监听：
 * www.tailgdd.com/v8/smart/app/wallpaper/app/current
 *
 * 自动更新 BoxJS 根数据：
 * tailing.ck
 * tailing.authorization
 */

const STORE_KEY = "tailing";
const headers = $request.headers || {};

// 1. 提取 Authorization 和 Cookie
let authorization = "";
let cookieValues = [];

Object.keys(headers).forEach(key => {
  const value = headers[key];

  if (key.toLowerCase() === "authorization") {
    authorization = Array.isArray(value)
      ? value.join(",").trim()
      : String(value || "").trim();
  }

  if (key.toLowerCase() === "cookie") {
    if (Array.isArray(value)) {
      cookieValues = cookieValues.concat(value);
    } else {
      cookieValues.push(String(value || ""));
    }
  }
});

// 2. 从 Cookie 中提取两段 CK
const cookieText = cookieValues.join("; ");

const sid = cookieText.match(/(?:^|;\\s*)HWWAFSESID=([^;,\\s]+)/);
const stime = cookieText.match(/(?:^|;\\s*)HWWAFSESTIME=([^;,\\s]+)/);

const ck = sid && stime
  ? "HWWAFSESID=" + sid[1] + "; HWWAFSESTIME=" + stime[1]
  : "";

// 3. 两项都抓到才继续，避免新旧认证混用
if (!ck || !authorization) {
  console.log("台铃认证抓取未完成：CK 或 Authorization 缺失");
  $done();
} else {
  // 4. 读取并保留原有 BoxJS 配置
  let obj = {};
  let configValid = true;
  const raw = $persistentStore.read(STORE_KEY);

  if (raw) {
    try {
      obj = JSON.parse(raw);
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
        configValid = false;
      }
    } catch (e) {
      configValid = false;
    }
  }

  if (!configValid) {
    console.log("台铃认证更新中止：BoxJS 的 tailing 数据不是有效 JSON");
    $notification.post("台铃智能App", "❌ 认证更新中止", "BoxJS 原配置无法解析，未作任何修改");
    $done();
  } else {
    // 5. 只有发生变化才写入
    const changed =
      String(obj.ck || "") !== ck ||
      String(obj.authorization || "") !== authorization;

    if (!changed) {
      console.log("台铃 CK / AU 已是最新，无需更新");
      $done();
    } else {
      obj.ck = ck;
      obj.authorization = authorization;

      const success = $persistentStore.write(
        JSON.stringify(obj),
        STORE_KEY
      );

      if (success) {
        $notification.post(
          "台铃智能App",
          "✅ 认证信息自动更新成功",
          "CK 和 AU 已同步写入 BoxJS"
        );
        console.log("台铃 CK / AU 更新成功");
      } else {
        $notification.post(
          "台铃智能App",
          "❌ 认证信息更新失败",
          "BoxJS 写入失败，请检查配置"
        );
        console.log("台铃 BoxJS 写入失败");
      }

      $done();
    }
  }
}
