/**
 * ==========================================
 * 综合快递查询 V1.2
 * 运行环境：Loon 3.5.3
 * 数据来源：Tmini 快递接口
 * 作者：@ways0210
 * 仓库：https://github.com/ways0210/Loon-Js/tree/master/js/kdcx
 * 更新时间：2026-11-30
 * 更新日志 
 * 1. 完整物流轨迹改为先显示内容，再显示更新时间
 * 2. 菜鸟裹裹物流明确出现韵达信息时，显示为韵达快递
 * 3. 增加快递公司编码日志，方便后续核对
 * ==========================================
 * 系统通知为精简通知，点开后可看完整日志内容
 * 精简内容过滤可能会出现遗漏，正在优化
 * ==========================================
 * 【使用说明】
 * 支持多单号查询
 * 只输入快递单号自动识别快递公司
 * 脚本查询接口为付费模式
 * 需要先申请 Tmini API令牌
 * 配合Boxjs 一起使用
 * 查询一次4积分 每日签到可领积分
 * 也可以单独充值积分 1元/1000积分
 * Boxjs 可设置仅更新时才通知
 * 但依然消耗积分只是不通知而已
 * 合理使用避免浪费积分
 * 可以先充几块钱测试一下
 * 几块钱能买几千积分可以用很久
 * ==========================================
 * Boxjs填写格式
 * 只有单号的时候就只填单号即可
 * 需要备注的时候就在单号后面加#
 * 例如：12345678900#衣服
 * 
 * 需要加手机号后四位就如下填写（如顺丰）
 * SF12345678900|1234
 *
 * 如果需要手机号加备注就如下填写
 * SF12345678900|1234#衣服
 * 
 * 多单号整行填写完直接回车换行即可（例如）
 * 1234567890#衣服
 * SF12345678900|1234#衣服
 * 备注非必需，按需选择即可，需要就加不需要就不加
 * 不影响正常通知（最多不建议超过6个汉字或字符）
 * 所需符号都是英文状态下的符号不需要带空格等其他字符
 * 
 * ========================================
 * Tmin 官网 https://api.tmini.net
 * Boxjs订阅 
 * https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/boxjs.json
 * ==========================================
 * 【令牌申请流程】
 * Tmini官网注册账号→登录→个人主页→左上角“三”→令牌管理→添加令牌
 * 随便填个名，配额先设置1000，有效期自选
 * 勾选“配额用尽后改用账户积分”，接口范围可选无限制或者指定然后“确定”
 * 就能看见申请好的令牌了，点一下“复制”按钮
 * 粘贴到Boxjs 令牌输入框。
 * ==========================================
 */
const API_URL = "http://api.tmini.net/apis/autonumber";
// ==========================================
// 1. 读取 BoxJS 配置
// ==========================================
function getBoxValue(key) {
  try {
    const raw = $persistentStore.read(
      "@express_notice.Settings"
    );
    if (raw) {
      const settings = JSON.parse(raw);
      if (
        settings[key] !== undefined &&
        settings[key] !== null
      ) {
        return settings[key];
      }
      const fullKey =
        "@express_notice.Settings." + key;
      if (
        settings[fullKey] !== undefined &&
        settings[fullKey] !== null
      ) {
        return settings[fullKey];
      }
    }
    const direct = $persistentStore.read(key);
    if (direct !== undefined && direct !== null) {
      return direct;
    }
  } catch (e) {
    console.log("BoxJS读取异常：" + e);
  }
  return null;
}
function getConfig(key, defaultValue) {
  const value = getBoxValue(key);
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return defaultValue;
  }
  return value;
}
const API_KEY = String(
  getConfig("express_api_key", "")
).trim();
const TRACK_TEXT = String(
  getConfig("express_tracks", "")
).trim();
const NOTIFY_EVERY_TIME =
  getConfig("express_notify_every_time", false) === true ||
  getConfig("express_notify_every_time", false) === "true";
const STOP_SIGNED =
  getConfig("express_stop_signed", true) === true ||
  getConfig("express_stop_signed", true) === "true";
const FULL_LOG =
  getConfig("express_full_log", true) === true ||
  getConfig("express_full_log", true) === "true";
// ==========================================
// 2. 基础工具
// ==========================================
function log(text) {
  console.log(text);
}
function notify(title, subtitle, body) {
  $notification.post(title, subtitle, body);
}
function formatTime(value) {
  if (!value) return "暂无";
  const str = String(value);
  if (/^\d{14}$/.test(str)) {
    // Tmini返回时间转换为中国标准时间 UTC+8
    const year = Number(str.slice(0, 4));
    const month = Number(str.slice(4, 6)) - 1;
    const day = Number(str.slice(6, 8));
    const hour = Number(str.slice(8, 10));
    const minute = Number(str.slice(10, 12));
    const second = Number(str.slice(12, 14));
    const date = new Date(Date.UTC(
      year,
      month,
      day,
      hour + 8,
      minute,
      second
    ));
    const pad = n => String(n).padStart(2, "0");
    return (
      date.getUTCFullYear() + "年" +
      pad(date.getUTCMonth() + 1) + "月" +
      pad(date.getUTCDate()) + "日 " +
      pad(date.getUTCHours()) + ":" +
      pad(date.getUTCMinutes()) + ":" +
      pad(date.getUTCSeconds())
    );
  }
  return str;
}
function readState() {
  try {
    const value = $persistentStore.read(
      "express_notice_state_v1"
    );
    return value ? JSON.parse(value) : {};
  } catch (e) {
    return {};
  }
}
function saveState(state) {
  try {
    $persistentStore.write(
      JSON.stringify(state),
      "express_notice_state_v1"
    );
  } catch (e) {
    log("保存查询记录失败：" + e);
  }
}
// ==========================================
// 3. 解析快递单号
// ==========================================

function parseTracks(text) {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      // # 后面为包裹备注
      const hashIndex = line.indexOf("#");
      const remark = hashIndex >= 0
        ? line.slice(hashIndex + 1).trim()
        : "";

      // # 前面仍然按照原来的单号和手机号格式解析
      const mainPart = hashIndex >= 0
        ? line.slice(0, hashIndex)
        : line;

      const parts = mainPart.split("|");

      return {
        trackingNo: (parts[0] || "").trim(),
        phoneSuffix: (parts[1] || "").trim(),
        remark: remark
      };
    })
    .filter(item => item.trackingNo);
}

// ==========================================
// 4. 请求 Tmini 接口
// ==========================================
function requestExpress(trackingNo) {
  return new Promise(resolve => {
    const url =
      API_URL +
      "?key=" + encodeURIComponent(API_KEY) +
      "&trackingNo=" + encodeURIComponent(trackingNo);
    $httpClient.get(url, function(error, response, data) {
      if (error) {
        resolve({
          success: false,
          error: String(error)
        });
        return;
      }
      if (!response || response.status !== 200) {
        resolve({
          success: false,
          error: "HTTP状态码：" +
            (response ? response.status : "未知")
        });
        return;
      }
      try {
        const json = JSON.parse(data);
        if (String(json.code) !== "0000000000") {
          resolve({
            success: false,
            error: json.desc || "接口返回异常",
            raw: data
          });
          return;
        }
        const packages =
          json.data &&
          json.data.packageInfoList;
        if (!packages || !packages.length) {
          resolve({
            success: false,
            error: "接口没有返回快递信息"
          });
          return;
        }
        resolve({
          success: true,
          data: packages[0]
        });
      } catch (e) {
        resolve({
          success: false,
          error: "JSON解析失败：" + e
        });
      }
    });
  });
}
// ==========================================
// 5. 判断是否签收
// ==========================================
// ==========================================
// 快递状态中文转换
// ==========================================

function formatState(state) {
  const map = {
    TRANSPORT: "运输中",
		DELIVERING: "派送中",
    DISPATCH: "派送中",
    DELIVERY: "派送中",
    SIGNED: "已签收",
    SIGN: "已签收",
    DELIVERED: "已送达",
    FINISH: "已完成",
    COMPLETE: "已完成",
    PICKUP: "已揽收",
    ACCEPT: "已揽收",
    WAITING: "未揽收",
    TAKEN: "已揽收",
    CANCEL: "已取消"
  };

  const value = String(state || "").toUpperCase();

  return map[value] || value || "未知";
}
function isSigned(pkg) {
  const state = String(pkg.state || "").toUpperCase();
  return [
    "SIGNED",
    "SIGN",
    "DELIVERED",
    "FINISH",
    "COMPLETE"
  ].includes(state);
}
// ==========================================
// 6. 识别实际快递公司
// ==========================================
function getCompany(pkg, details) {
  let company = pkg.cpName || "未知快递公司";
  // 仅当接口识别为菜鸟裹裹，
  // 且物流内容明确出现韵达名称时才修正
  if (company === "菜鸟裹裹") {
    const allContext = details
      .map(item => item.context || "")
      .join(" ");
    if (/韵达快递|韵达速递/.test(allContext)) {
      company = "韵达快递";
    }
  }
  return company;
}
// ==========================================
// 7. 处理单个快递
// ==========================================
async function processTrack(item, stateData) {
  const no = item.trackingNo;
  const old = stateData[no] || {};
  if (STOP_SIGNED && old.stopped) {
    log("\n已签收，跳过查询：" + no);
    return;
  }
  log("\n================================");
  log("正在查询：" + no);
  log("================================");
  const result = await requestExpress(no);
  if (!result.success) {
    log("❌ 查询失败：" + result.error);
    return;
  }
  const pkg = result.data;
  const details = pkg.trackingDetails || [];
  const company = getCompany(pkg, details);
  const latest = details.length
    ? details[0]
    : {
        time: pkg.operateTime,
        context: pkg.operateMessage || "暂无物流描述"
      };
  const latestTime =
    latest.time || pkg.operateTime || "";
  const latestContext =
    latest.context ||
    pkg.operateMessage ||
    "暂无物流描述";
  // 使用最新物流时间和内容共同判断是否更新
  const signature =
    String(latestTime) + "|" +
    String(latestContext);
  const isNew = old.signature !== signature;
  log("快递公司：" + company);
  log("快递公司编码：" + (pkg.cp || "暂无"));
  log("快递单号：" + no + (item.remark ? `（${item.remark}）` : ""));
log("当前状态：" + formatState(pkg.state));
  log("最新物流：" + latestContext);
  log("⏰物流更新时间：" + formatTime(latestTime));
  //   if (FULL_LOG) {

  if (FULL_LOG) {

    log(`\n---------- 完整物流轨迹${item.remark ? `（${item.remark}）` : ""} ----------`);

    details.forEach((detail, index) => {

      log(
        String(index + 1).padStart(2, "0") +
        ". " + (detail.context || "暂无物流描述")
      );

      log(
        "⏰物流更新时间：" +
        formatTime(detail.time)
      );

      log("");
    });

    log("----------------------------------");
  }

  // ========================================
  // 时间简化函数
  // ========================================

  function formatShortTime(value) {
    const full = formatTime(value);

    if (full === "暂无") return "暂无";

    const match = full.match(
      /(\d{4})年(\d{2})月(\d{2})日 (\d{2}):(\d{2})/
    );

    if (!match) return full;

    return (
      Number(match[2]) + "月" +
      Number(match[3]) + "日 " +
      match[4] + ":" + match[5]
    );
  }

  // ========================================
  // 判断通知
  // ========================================

  function formatShortTime(value) {
    const full = formatTime(value);

    if (full === "暂无") return "暂无";

    const match = full.match(
      /(\d{4})年(\d{2})月(\d{2})日 (\d{2}):(\d{2})/
    );

    if (!match) return full;

    return (
      Number(match[2]) + "月" +
      Number(match[3]) + "日 " +
      match[4] + ":" + match[5]
    );
  }


  // =======================================
  // 通知文字精简
  // =======================================

  function simplifyContext(value) {
    let text = String(value || "");

    // 删除预计更新时间及其后面的附加说明
    text = text.replace(
      /[;；,，。]?\s*预计将在.*$/,
      ""
    );

    // 删除运输距离信息
    text = text.replace(
      /[;；,，。]?\s*两地运输距离约.*?(?=[;；,，。]|$)/g,
      ""
    );

    // 删除感谢语、客服提示及宣传语
    text = text.replace(
      /[;；,，。]?\s*感谢您的耐心等待.*$/,
      ""
    );

    text = text.replace(
      /[（(]物流问题.*$/,
      ""
    );

    text = text.replace(
      /[。；;，,]?\s*极兔速递全程守护.*$/,
      ""
    );
		
		text = text.replace(
      /[。；;，,]?\s*因运输距离较远.*$/,
      ""
    );
    
    text = text.replace(
      /[。；;，,]?\s*两地运输距离.*$/,
      ""
    );

    text = text.replace(
      /[。；;，,]?\s*物流问题无需找商家.*$/,
      ""
    );
		
		text = text.replace(
      /[。；;，,]?\s*如遇物流问题.*$/,
      ""
    );
    
    text = text.replace(
      /[。；，,]?\s*[（(]\s*如遇[\s\S]*$/,
      ""
     );
    
    text = text.replace(
     /[（(【]\s*如遇物流问题[\s\S]*$/,
     ""
     );
    
    text = text.replace(
    /[（(【]\s*物流问题[\s\S]*$/,
    ""
    );
    
    text = text.replace(
      /[。；，,]?\s*[（(]\s*有事先呼我[\s\S]*$/,
      ""
     );
    
     text = text.replace(
      /[。；，,]?\s*[（(]\s*95720[\s\S]*$/,
      ""
     );
    
    text = text.replace(
      /[。；，,]?\s*[（(]\s*有事呼叫我[\s\S]*$/,
      ""
     );
    
    text = text.replace(
      /[。；，,]?\s*[（(]\s*物流问题[\s\S]*$/,
      ""
     );
    
    text = text.replace(
    /如遇物流问题[\s\S]*$/,
    ""
    );
    
    text = text.replace(
      /[。；，,]?\s*[（(]\s*如遇[\s\S]*$/,
      ""
     );
    
    text = text.replace(
    /营业[\s\S]*$/,
    ""
    );
    
    text = text.replace(
    /如有疑问[\s\S]*$/,
    ""
    );
    
    text = text.replace(
    /[。；，,]?\s*[（(]\s*营业[\s\S]*$/,
      ""
     );
    
		text = text.replace(
      /[。；;，,]?\s*如有疑问.*$/,
      ""
    );
		
    text = text.replace(
      /[。；，,]?\s*[（(]\s*95161[\s\S]*$/,
      ""
     );
    
    text = text.replace(
     /95161[\s\S]*$/,
     ""
     );
    
    text = text.replace(
      /[。；;，,]?\s*请凭取货码.*$/,
      ""
    );
    
    text = text.replace(
      /[。；;，,]?\s*可关注.*$/,
      ""
    );
    
    text = text.replace(
      /[。；;，,]?\s*官方微信.*$/,
      ""
    );
    
		text = text.replace(
      /[。；;，,]?\s*预计.*$/,
      ""
    );
		
		text = text.replace(
      /[。；;，,]?\s*95161和18521.*$/,
      ""
    );
		
		text = text.replace(
      /[。；;，,]?\s*请放心接听.*$/,
      ""
    );
		
		text = text.replace(
      /[。；;，,]?\s*请联系快递员.*$/,
      ""
    );
		
		text = text.replace(
      /[。；;，,]?\s*或致电专属客服.*$/,
      ""
    );
    
    // 清理末尾多余标点和空格
    text = text.replace(/[;；,，。]+$/, "").trim();

    return text || String(value || "");
  }

  // =======================================
  // 判断通知
  // =======================================

  function formatShortTime(value) {
    const full = formatTime(value);

    if (full === "暂无") return "暂无";

    const match = full.match(
      /(\d{4})年(\d{2})月(\d{2})日 (\d{2}):(\d{2})/
    );

    if (!match) return full;

    return (
      Number(match[2]) + "月" +
      Number(match[3]) + "日 " +
      match[4] + ":" + match[5]
    );
  }

  // =======================================
  // 判断通知
  // =======================================

  if (isNew || NOTIFY_EVERY_TIME) {
    const title = "📦 快递信息";
    const subtitle =
    company + " · " + no +
(item.remark ? "（" + item.remark + "）" : "");

    // 只精简通知内容，不修改原始物流数据
    const cleanContext = simplifyContext(latestContext);

    const shortContext =
      cleanContext.length > 45
        ? cleanContext.slice(0, 45) + "……"
        : cleanContext;

    const body =
      "最新动态：" + formatShortTime(latestTime) +
      "\n" + shortContext;

    notify(title, subtitle, body);

    log(
      isNew
        ? "✅ 检测到新物流，已发送通知"
        : "🔔 每次通知模式，已发送通知"
    );

  } else {
    log("物流没有变化，不发送通知");
  }
 // 保存最新记录

  stateData[no] = {

    signature: signature,

    stopped: STOP_SIGNED && isSigned(pkg)

  };

  if (STOP_SIGNED && isSigned(pkg)) {

    log("📦 快递已签收，后续自动停止追踪");

  }

}

// ==========================================
// 8. 主程序
// ==========================================
async function main() {
  log("================================");
  log("📦 综合快递查询 V1.2");
  log("================================");
  if (!API_KEY) {
    log("❌ 未读取到 Tmini API 密钥");
    log("请检查 BoxJS：express_api_key");
    return;
  }
  if (!TRACK_TEXT) {
    log("❌ 没有填写快递单号");
    return;
  }
  const tracks = parseTracks(TRACK_TEXT);
  if (!tracks.length) {
    log("❌ 没有有效的快递单号");
    return;
  }
  log("快递数量：" + tracks.length);
  log(
    "通知模式：" +
    (NOTIFY_EVERY_TIME
      ? "每次查询都通知"
      : "仅物流更新时通知")
  );
  log(
    "签收后自动停止：" +
    (STOP_SIGNED ? "开启" : "关闭")
  );
  const stateData = readState();
  let successCount = 0;
  let failedCount = 0;
  // 逐个查询，避免同时请求造成接口压力
  for (const item of tracks) {
    try {
      await processTrack(item, stateData);
      successCount++;
    } catch (e) {
      failedCount++;
      log("处理异常：" + item.trackingNo);
      log(String(e));
    }
    // 每处理一个快递保存一次
    saveState(stateData);
  }
  log("\n================================");
  log("快递查询执行结束");
  log("快递数量：" + tracks.length);
  log("处理成功：" + successCount);
  log("处理失败：" + failedCount);
  log("================================");
}
main()
  .catch(error => {
    log("脚本执行异常：" + error);
  })
  .finally(() => {
    $done();
  });