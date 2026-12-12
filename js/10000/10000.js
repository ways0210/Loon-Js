/**
 * 中国电信独立查询 V1.0
 * 适用：Loon 3.5.3
 * 不需要抓ck
 * 功能：
 * 1. RSA PKCS#1 加密登录
 * 2. 自动获取最新 Token
 * 3. 保存最新登录数据
 * 4. 自动请求 qryImportantData
 * 5. 解析余额、费用、流量、语音、积分、云盘
 * 6. 发送原有精简查询通知
 *
 * Scripting 小组件移植版
 * 原组件作者：MaYIHEI
 * 原组件仓库：https://github.com/MaYIHEI/patch/tree/main/scripting/sanwang
 * 移植脚本作者：ways0210
 * 仓库地址：https://github.com/ways0210/Loon-Js/tree/master/js/10000
 * 日期：2026.12.13
 * 使用预知
 * 1.先从本仓库提供的链接安装小组件
 * 2.在组件里成功登录电信账号
 * 3.在组件编辑页找到 telecom.ts 文件
 * 4.点右下角运行组件 然后点 立即刷新
 * 5.返回目录打开“放大镜”旁的控制台查看日志
 * 6.在日志里往下拉找到  DeviceID 后面的一串字符并完整复制下来
 * 7.在Boxjs的配置页粘贴
 *
 * 所需小组件安装地址
 * 复制到浏览器打开 按提示进行安装
https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fwww.imarkr.com%2Fapi%2Fgithub%2Fdownload%2Fways0210%2FLoon-Js%2Fjs%2F10000%2Fxzj.zip%22%5D
 *
 * 脚本每次查询会重新用已经保存的账号密码重新登录查询
 * 不影响小组件正常使用
 *
 * 每次执行：重新登录 → 更新 Token → 查询数据
 */

// ==================== BoxJS配置 ====================

let TEL = "";
let PASSWORD = "";
let DEVICE_ID = "";
let STORAGE_KEY = "";

// ==================== 固定参数 ====================

const URL_LOGIN =
  "https://appgologin.189.cn:9031/login/client/userLoginNormal";

const URL_QUERY =
  "https://appfuwu.189.cn:9021/query/";

const CLIENT_TYPE =
  "#12.2.0#channel50#iPhone 14 Pro#";

const HEAD = {
  shopId: "20002",
  source: "110003",
  sourcePassword: "Sid98s"
};

const RSA_N = BigInt(
  "0xc190b4f5e53855833ebf34e97ab3c18d3e87dd5b359b0a45a791a026eced8b8e43351fb74cbf3922a9dc54d368da9864472d7fd934c0971e73dc5bfb0386214204dd7ca85bf2f20e9561bf50b6ba08d3d7b5efab3e642b62bfb85b8a7d9c0938fdf625299c4968666d7d9701f2a3af6ee543223cca6ad3f5ca04ef2562137f83"
);



// ==================== 基础工具 ====================

function log(s) {
  console.log(s);
}

function finish() {
  $done();
}

function shift(s) {
  return [...String(s)].map(c =>
    String.fromCharCode(c.charCodeAt(0) + 2)
  ).join("");
}

function stamp() {
  const d = new Date(Date.now() + 8 * 3600e3);
  const p = n => String(n).padStart(2, "0");

  return (
    d.getUTCFullYear() +
    p(d.getUTCMonth() + 1) +
    p(d.getUTCDate()) +
    p(d.getUTCHours()) +
    p(d.getUTCMinutes()) +
    p(d.getUTCSeconds())
  );
}

function val(v, fallback = "暂无数据") {
  if (v === null || v === undefined || v === "") {
    return fallback;
  }
  return String(v);
}
// ==================== 读取BoxJS配置 ====================

function loadBoxConfig() {

  // 直接读取 BoxJS 中的三个独立配置项
  TEL = String($persistentStore.read("TEL") || "").trim();
  PASSWORD = String($persistentStore.read("PASSWORD") || "").trim();
  DEVICE_ID = String($persistentStore.read("DEVICE_ID") || "").trim();

  if (!TEL) throw new Error("BoxJS没有填写电信手机号（TEL）");
  if (!PASSWORD) throw new Error("BoxJS没有填写电信服务密码（PASSWORD）");
  if (!DEVICE_ID) throw new Error("BoxJS没有填写DeviceID（DEVICE_ID）");

  STORAGE_KEY = "telecom_login_test." + TEL;

  log("BoxJS配置读取成功");
}

function base64(bytes) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

  let out = "";

  for (let i = 0; i < bytes.length; i += 3) {
    const n =
      (bytes[i] << 16) |
      ((bytes[i + 1] || 0) << 8) |
      (bytes[i + 2] || 0);

    out += chars[(n >> 18) & 63];
    out += chars[(n >> 12) & 63];
    out += i + 1 < bytes.length ? chars[(n >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? chars[n & 63] : "=";
  }

  return out;
}

// ==================== RSA 加密 ====================

function rsa(text) {
  const msg = [...text].map(c => c.charCodeAt(0));

  if (msg.some(c => c > 0x7e)) {
    throw new Error("密码包含不支持的字符");
  }

  const k = 128;

  if (msg.length > k - 11) {
    throw new Error("RSA明文长度超限");
  }

  const block = [0, 2];

  while (block.length < k - msg.length - 1) {
    block.push(1 + Math.floor(Math.random() * 255));
  }

  block.push(0, ...msg);

  let m = BigInt(
    "0x" +
    block.map(b => b.toString(16).padStart(2, "0")).join("")
  );

  let r = 1n;
  let e = 65537n;

  while (e > 0n) {
    if (e & 1n) {
      r = (r * m) % RSA_N;
    }

    m = (m * m) % RSA_N;
    e >>= 1n;
  }

  const hex = r.toString(16).padStart(k * 2, "0");

  const bytes = hex.match(/../g).map(h =>
    parseInt(h, 16)
  );

  return base64(bytes);
}

// ==================== HTTP 请求 ====================

function httpPost(url, body) {
  return new Promise((resolve, reject) => {
    $httpClient.post({
      url,
      headers: {
        "Content-Type": "application/json; charset=UTF-8"
      },
      body: JSON.stringify(body)
    }, (error, response, data) => {

      if (error) {
        reject(new Error("网络请求失败：" + error));
        return;
      }

      const status = response
        ? (response.statusCode || response.status)
        : 0;

      if (!response || status < 200 || status >= 300) {
        reject(new Error("HTTP请求失败：" + (status || "无响应")));
        return;
      }

      try {
        resolve(JSON.parse(data));
      } catch (e) {
        reject(new Error("接口返回内容不是有效JSON"));
      }
    });
  });
}

// ==================== 本地数据保存 ====================

function saveToken(data) {
  const value = {
    token: String(data.token),
    provinceCode: String(data.provinceCode || ""),
    cityCode: String(data.cityCode || ""),
    device: DEVICE_ID,
    updatedAt: Date.now()
  };

  const ok = $persistentStore.write(
    JSON.stringify(value),
    STORAGE_KEY
  );

  if (!ok) {
    throw new Error("Token本地保存失败");
  }

  log("最新Token已保存到Loon本地存储");
}

// ==================== 自动登录 ====================

async function login() {

  log("========== 开始客户端登录 ==========");

  if (!/^1\d{10}$/.test(TEL)) {
    throw new Error("手机号格式不正确");
  }

  if (!PASSWORD) {
    throw new Error("电信服务密码不能为空");
  }

  if (!/^[0-9a-fA-F]{32}$/.test(DEVICE_ID)) {
    throw new Error("DeviceID必须为32位十六进制字符串");
  }

  if (typeof BigInt !== "function") {
    throw new Error("当前JavaScript环境不支持BigInt");
  }

  const ts = stamp().slice(0, 12) + "00";

  const plain =
    "iPhone 14 15.4.0" +
    DEVICE_ID.slice(0, 12) +
    TEL +
    ts +
    PASSWORD +
    "0$$$0.";

  const encrypted = rsa(plain);

  log("正在请求电信客户端登录接口");

  const body = {
    content: {
      fieldData: {
        accountType: "",
        authentication: shift(PASSWORD),
        deviceUid: "3" + TEL,
        androidId: shift(DEVICE_ID),
        isChinatelecom: "0",
        loginAuthCipherAsymmertric: encrypted,
        loginType: "4",
        phoneNum: shift(TEL),
        systemVersion: "15.4.0"
      },
      attach: "iPhone"
    },

    headerInfos: {
      code: "userLoginNormal",
      clientType: CLIENT_TYPE,
      timestamp: ts,
      ...HEAD,
      userLoginName: shift(TEL)
    }
  };

  const result = await httpPost(URL_LOGIN, body);

  const r = result && result.responseData;
  const info = r && r.data && r.data.loginSuccessResult;

  if (
    !r ||
    r.resultCode !== "0000" ||
    !info ||
    !info.token
  ) {
    log("客户端登录失败");

    if (r && r.resultCode === "3006") {
      throw new Error(
        "设备未授权或授权已失效，需要重新验证设备"
      );
    }

    throw new Error(
      "客户端登录失败：" +
      (r ? val(r.resultDesc, "未知原因") : "无有效返回")
    );
  }

  if (!info.provinceCode || !info.cityCode) {
    throw new Error("登录成功，但没有返回省份代码或城市代码");
  }

  saveToken(info);

  log("客户端登录成功");
  log("========== 登录完成 ==========");

  return {
    token: String(info.token),
    provinceCode: String(info.provinceCode),
    cityCode: String(info.cityCode)
  };
}

// ==================== 套餐名称识别 ====================

function findPlanName(data) {
  // 优先读取主套餐专用字段；主查询中则使用话费组成的首个套餐名称
  const mainPlan =
    data &&
    data.mainProductOFFInfo &&
    data.mainProductOFFInfo.productOFFName;

  if (mainPlan) return String(mainPlan);

  const billPlan =
    data &&
    data.balanceInfo &&
    Array.isArray(data.balanceInfo.phoneBillBars) &&
    data.balanceInfo.phoneBillBars[0] &&
    data.balanceInfo.phoneBillBars[0].title;

  if (billPlan) return String(billPlan);

  const keys = [
    "packageName",
    "productName",
    "offerName",
    "planName",
    "tariffName",
    "productDesc",
    "packageDesc"
  ];

  function search(obj, depth) {
    if (!obj || typeof obj !== "object" || depth > 5) {
      return "";
    }

    for (const key of keys) {
      if (
        obj[key] &&
        typeof obj[key] === "string" &&
        obj[key].length < 40
      ) {
        return obj[key];
      }
    }

    for (const key in obj) {
      const result = search(obj[key], depth + 1);
      if (result) return result;
    }

    return "";
  }

  return search(data, 0) || "暂无套餐名称";
}


// ==================== 流量数据处理 ====================

// 判断字段是否有实际数据
function hasData(v) {
  return v !== null &&
         v !== undefined &&
         v !== "";
}

// 无数据显示 --
function showData(v) {
  return hasData(v) ? String(v) : "--";
}

function flowItemHasData(item) {
  return !!(
    item &&
    (
      hasData(item.leftTitleHh) ||
      hasData(item.rightTitleHh) ||
      hasData(item.rightTitleEnd)
    )
  );
}

// 选择总量最大的通用流量项目
function selectCommonFlow(list) {
  const items = list.filter(item =>
    item &&
    /通用/.test(String(item.title || "")) &&
    flowItemHasData(item)
  );

  if (!items.length) return null;

  function getNumber(s) {
    if (!s) return 0;

    const m = String(s).match(/([\d.]+)\s*(KB|MB|GB|TB)/i);
    if (!m) return 0;

    const n = Number(m[1]);
    const unit = m[2].toUpperCase();

    const factor = {
      KB: 1,
      MB: 1024,
      GB: 1024 * 1024,
      TB: 1024 * 1024 * 1024
    };

    return n * (factor[unit] || 1);
  }

  return items.sort((a, b) =>
    getNumber(b.rightTitleEnd) -
    getNumber(a.rightTitleEnd)
  )[0];
}

// 格式化流量
function formatFlow(item, title) {
  return (
    title +
    "：" + showData(
      item && item.rightTitleEnd
        ? item.rightTitleEnd.replace("/", "")
        : item ? item.rightTitleEnd : undefined
    ) +
    "  已用：" + showData(item && item.leftTitleHh) +
    "  剩余：" + showData(item && item.rightTitleHh)
  );
}

// ==================== 数据解析 ====================

function parseData(data) {

  const balance = data.balanceInfo || {};
  const balanceDetail = balance.indexBalanceDataInfo || {};
  const bill = balance.phoneBillRegion || {};

  const flow = data.flowInfo || {};
  const flowRegion = flow.flowRegion || {};
  const flowList = Array.isArray(flow.flowList)
    ? flow.flowList : [];

  const voice = data.voiceInfo || {};
  const voiceDetail = voice.voiceDataInfo || {};
  const voiceRegion = voice.voiceRegion || {};

  const integral = data.integralInfo || {};

  const storage = data.storageInfo || {};
  const storageList = Array.isArray(storage.flowList)
    ? storage.flowList : [];

  // 通用流量
  const commonItem = selectCommonFlow(flowList);

  const commonFlow = formatFlow(
    commonItem,
    "全国通用流量"
  );

  // 定向流量：没有实际数据就不显示
  const directedItems = flowList.filter(item =>
    item &&
    /定向/.test(String(item.title || "")) &&
    flowItemHasData(item)
  );

  const directedFlows = directedItems
    .map(item => formatFlow(item, "定向流量"))
    .filter(Boolean);

  // 云盘（保持原样）
  const storageLines = storageList.map(item => {
    const parts = [];

    parts.push(val(item.title, "云盘"));

    if (item.leftTitleHh) {
      parts.push("已用：" + item.leftTitleHh);
    }

    if (item.rightTitleHh) {
      parts.push("剩余：" + item.rightTitleHh);
    }

    if (item.rightTitleEnd) {
      parts.push("总空间：" + item.rightTitleEnd.replace("/", ""));
    }

    return parts.join("  ");
  });

  return {
    planName: findPlanName(data),
    phone: TEL.replace(/^(\\d{3})\\d{4}(\\d{4})$/, "$1****$2"),

    balance: val(balanceDetail.balance),
    arrear: val(balanceDetail.arrear),
    realFee: val(bill.subTitleHh),

    // 流量日志使用
    flowUsedLog: showData(flowRegion.subTitleHh),

    // 以下两个字段保持原有通知逻辑
    usedFlow: val(flowRegion.subTitleHh),
    remainingFlow: commonItem
      ? val(commonItem.rightTitleHh)
      : "暂无数据",

    commonFlow: commonFlow,
    directedFlows: directedFlows,

    // 语音日志：总分钟、已用、剩余
    voiceTotal: showData(voiceDetail.total),

    voiceUsedLog: showData(
      hasData(voiceDetail.used)
        ? voiceDetail.used
        : voiceRegion.subTitleHh
    ),

    voiceRemainingLog: showData(voiceDetail.balance),

    // 以下字段保持原有通知逻辑
    voiceBalance: val(voiceDetail.balance),
		voiceNotifyRemaining: (
  hasData(voiceDetail.total) &&
  hasData(
    hasData(voiceDetail.used)
      ? voiceDetail.used
      : voiceRegion.subTitleHh
  )
)
  ? (
      Number(String(voiceDetail.total).replace(/[^\d.-]/g, "")) -
      Number(String(
        hasData(voiceDetail.used)
          ? voiceDetail.used
          : voiceRegion.subTitleHh
      ).replace(/[^\d.-]/g, ""))
    ) + "分钟"
  : "--",
    voiceUsed: val(voiceRegion.subTitleHh),

    integral: val(integral.integral),

    storageLines: storageLines
  };
}

// ==================== 主查询 ====================

async function queryData(cred) {

  log("========== 开始查询账户数据 ==========");

  const body = {
    content: {
      fieldData: {
        provinceCode: cred.provinceCode,
        cityCode: cred.cityCode,
        shopId: HEAD.shopId,
        isChinatelecom: "0",
        account: shift(TEL)
      },
      attach: "test"
    },

    headerInfos: {
      code: "qryImportantData",
      clientType: CLIENT_TYPE,
      timestamp: stamp(),
      ...HEAD,
      userLoginName: shift(TEL),
      token: cred.token
    }
  };

  const result = await httpPost(
    URL_QUERY + "qryImportantData",
    body
  );

  const r = result && result.responseData;

  if (!r) {
    throw new Error("接口没有返回responseData");
  }

  if (r.resultCode !== "0000" || !r.data) {
    throw new Error(
      "主查询失败：" + val(r.resultDesc, r.resultCode)
    );
  }

  log("查询返回说明：" + val(r.resultDesc));
  log("正在解析业务数据");

  const info = parseData(r.data);

  log("业务数据解析完成");

  return info;
}

// ==================== 完整日志输出 ====================

function printData(info) {

  console.log("========== 电信账户信息 ==========");

  console.log("当前号码：" + info.phone + "   " + info.planName);
  console.log(
    "账户余额：" + info.balance + "元  " +
    "欠费金额：" + info.arrear + "元"
  );
  console.log("上月费用：" + info.realFee);

  console.log("--------------------------------");

  console.log("【流量信息】");

  

  console.log(info.commonFlow);

  info.directedFlows.forEach(line => {
    console.log(line);
  });

  console.log("--------------------------------");

  console.log("【语音信息】");

console.log(
    "全国通话：" + info.voiceTotal + " 分钟 " +
    "  已用：" + info.voiceUsedLog + " 分钟 " +
    "  剩余：" + info.voiceRemainingLog + " 分钟 "
);

  console.log("--------------------------------");

  console.log("【积分信息】");
  console.log("剩余积分：" + info.integral);

  console.log("--------------------------------");

  console.log("【云盘信息】");

  if (info.storageLines.length) {
    info.storageLines.forEach(line => {
      console.log(line);
    });
  } else {
    console.log("暂无云盘数据");
  }

  console.log("================================");
}

// ==================== 通知（保持原样） ====================

function notifySuccess(info) {
  const now = new Date(Date.now() + 8 * 3600e3);
  const p = n => String(n).padStart(2, "0");

  const updateTime =
    now.getUTCFullYear() + "年" +
    (now.getUTCMonth() + 1) + "月" +
    now.getUTCDate() + "日  " +
    p(now.getUTCHours()) + ":" +
    p(now.getUTCMinutes()) + ":" +
    p(now.getUTCSeconds());

  const notifyBody =
    "💰话费余额: " + info.balance + "元   📶流量剩余: " +
    (info.remainingFlow === "暂无数据" ? "--" : info.remainingFlow) + "\n" +
    "📊已用流量: " +
    (info.usedFlow === "暂无数据" ? "--" : info.usedFlow) +
    "   📞语音剩余: " + info.voiceNotifyRemaining + "\n" +
    "更新时间：" + updateTime;

  $notification.post(
    "中国电信 套餐余量",
    "",
    notifyBody
  );
}


function notifyFailure(message) {
  $notification.post(
    "中国电信",
    "账户查询失败",
    String(message).slice(0, 150)
  );
}

// ==================== 主程序 ====================

(async () => {
  try {
    console.log("================================");
    loadBoxConfig();
    const cred = await login();
    const info = await queryData(cred);

    printData(info);

    notifySuccess(info);

    log("中国电信 V1.0 执行成功");

  } catch (e) {
    log("执行失败：" + String(e));

    notifyFailure(
      e && e.message ? e.message : e
    );

  } finally {
    finish();
  }
})();
