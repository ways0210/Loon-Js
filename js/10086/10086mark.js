/**
 * 中国移动签到接口抓包观察
 * 仅记录请求/响应信息，不修改任何请求或响应。
 * 敏感字段自动脱敏，避免完整登录凭证进入日志。
 */

function toText(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  try { return JSON.stringify(value); } catch (_) { return String(value); }
}

function maskValue(value) {
  if (value === undefined || value === null) return value;
  const s = String(value);
  if (s.length <= 8) return "******";
  return s.slice(0, 3) + "******" + s.slice(-3);
}

function safeHeaders(headers) {
  const out = {};
  const sensitive = /cookie|authorization|token|secret|session|ticket|credential|password|auth/i;
  Object.keys(headers || {}).forEach(k => {
    out[k] = sensitive.test(k) ? maskValue(headers[k]) : headers[k];
  });
  return out;
}

function safeBody(body) {
  let text = toText(body);
  if (!text) return "(空)";
  // JSON：按字段名脱敏，保留字段结构和值类型。
  try {
    const obj = JSON.parse(text);
    function walk(value) {
      if (Array.isArray(value)) return value.map(walk);
      if (value && typeof value === "object") {
        const result = {};
        Object.keys(value).forEach(k => {
          result[k] = /cookie|authorization|token|secret|session|ticket|credential|password|mobile|phone|tel/i.test(k)
            ? maskValue(value[k])
            : walk(value[k]);
        });
        return result;
      }
      return value;
    }
    return JSON.stringify(walk(obj), null, 2);
  } catch (_) {
    // 非 JSON：遮盖常见凭证字段。
    return text
      .replace(/((?:cookie|authorization|access_token|refresh_token|token|password|mobile|phone)=)[^&\s]*/ig, "$1******")
      .replace(/("(?:cookie|authorization|access_token|refresh_token|token|password|mobile|phone)"\s*:\s*")[^"]*/ig, '$1******');
  }
}

try {
  const url = ($request && $request.url) || "";
  const isResponse = typeof $response !== "undefined" && !!$response;
  console.log("========== 中国移动签到接口观察 ==========");
  console.log("阶段：" + (isResponse ? "收到响应" : "发出请求"));
  console.log("URL：" + url);

  if ($request) {
    console.log("请求方法：" + ($request.method || "--"));
    console.log("请求头：" + JSON.stringify(safeHeaders($request.headers), null, 2));
    if (!isResponse) {
      console.log("请求体：\n" + safeBody($request.body));
    }
  }

  if (isResponse) {
    console.log("响应状态：" + $response.status);
    console.log("响应头：" + JSON.stringify(safeHeaders($response.headers), null, 2));
    console.log("响应体：\n" + safeBody($response.body));
  }

  console.log("========== 观察结束（未修改数据） ==========");
} catch (e) {
  console.log("[移动签到观察] 记录失败：" + e);
}

$done({});
