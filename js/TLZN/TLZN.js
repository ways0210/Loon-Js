// ==========================================
// 台铃智能 App 自动签到
// 适用：Loon 3.5.3 + BoxJS
// 读取：tailing.ck / tailing.authorization
//      （无 @ 优先，读不到再回退 @tailing.ck / @tailing.authorization）
// 通知样式：保持原版不变
// 日志：仅精简输出
// ==========================================

function readKey(k) {
  try {
    var v = $persistentStore.read(k);
    if (v === null || v === undefined) return "";
    var s = String(v).trim();
    if ((s.charAt(0) === '"' && s.slice(-1) === '"') || (s.charAt(0) === "'" && s.slice(-1) === "'")) {
      s = s.slice(1, -1).trim();
    }
    return s;
  } catch (e) {
    return "";
  }
}

var ck = readKey("tailing.ck");
var authorization = readKey("tailing.authorization");

if (!ck || !authorization) {
  var ck2 = readKey("@tailing.ck");
  var au2 = readKey("@tailing.authorization");
  if (!ck && ck2) ck = ck2;
  if (!authorization && au2) authorization = au2;
}

console.log("[TLZN] ck=" + ck.length + " au=" + authorization.length);

if (!ck || !authorization) {
  var msg = [];
  if (!ck) msg.push("CK未读取");
  if (!authorization) msg.push("Authorization未读取");
  $notification.post(
    "台铃智能App",
    "",
    "❌ 认证信息不完整\n" + msg.join("，") + "\n请检查BoxJS填写情况"
  );
  $done({});
} else {
  var url = "https://www.tailgdd.com/v1/api/shop/app/integral/sign/saveIntegralSignIn";

  var headers = {
    "X-Requested-With": "XMLHttpRequest",
    "Connection": "keep-alive",
    "Content-Type": "application/json;charset=UTF-8",
    "Sec-Fetch-Site": "same-origin",
    "Origin": "https://www.tailgdd.com",
    "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.15 (KHTML, like Gecko) Mobile/15E148",
    "Authorization": authorization,
    "Sec-Fetch-Mode": "cors",
    "Cookie": ck,
    "Referer": "https://www.tailgdd.com/travel/tailg-shop-h5/",
    "Accept-Language": "zh-CN,zh-Hans;q=0.9",
    "Accept": "application/json, text/plain, */*"
  };

  $httpClient.post({ url: url, headers: headers, body: "{}" }, function (error, response, data) {
    if (error) {
      $notification.post(
        "台铃智能App",
        "",
        "❌ 请求异常：" + String(error)
      );
      $done({});
      return;
    }

    try {
      var res = JSON.parse(data);
      console.log("[TLZN] code=" + res.code + " msg=" + (res.msg || ""));
      if (res.code === 100) {
        $notification.post(
          "台铃智能App",
          "",
          "❌ 请勿重复签到 ❌"
        );
      } else if (res.code === 0) {
        $notification.post(
          "台铃智能App",
          "",
          "🎉 签 到 成 功 ✅"
        );
      } else {
        $notification.post(
          "台铃智能App",
          "",
          "提示：" + (res.msg || "未知返回")
        );
      }
    } catch (e) {
      console.log("[TLZN] 解析失败：" + e);
      $notification.post(
        "台铃智能App",
        "",
        "❌ 返回不是JSON\nHTTP：" + response.status
      );
    }
    $done({});
  });
}