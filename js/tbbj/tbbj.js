/**
 * 慢慢买淘宝历史价格回传测试
 * V4.01
 *
 * 测试目标：
 * 1. 请求慢慢买历史优惠记录接口
 * 2. 获取历史最低价记录
 * 3. 输出返回数据及关键字段
 *
 * 注意：先使用本次抓包成功的商品参数测试
 */

const TAG = "慢慢买回传测试";

// 本次抓包成功的商品参数
const SPBH = "10|m6XkbMSjdq0GjANSJ";
const STTE_ID = "5e31cfkx6ucda23166e218fc51c7596971f2165a080c461b078cc443a875a6801aa8";

// 慢慢买接口
const API = "https://apapia-history-weblogic.manmanbuy.com/discount/v3/hisDiscount";

// 请求公共参数
const COMMON = {
  methodName: "trendJava",
  spbh: SPBH,
  pageSize: "3",
  page: "1",
  orderBy: "price",
  lowestTop: "true",
  important: "true",
  pagecFrom: "查价结果页",
  stteId: STTE_ID,
  testGroupMYJLock: "testA",
  isFusion: "true",
  testGroupHideDiscount: "testB",
  extraPrice: "",
  testGroupHisDiscount5141: "testA",
  jdAuth: "false",
  jdConfirmGroup: "default",
  jdOrgConfirmGroup: "default",
  t: String(Date.now()),
  jsoncallback: "?"
};

// 表单编码
function formEncode(obj) {
  return Object.keys(obj)
    .map(key =>
      encodeURIComponent(key) + "=" +
      encodeURIComponent(obj[key] == null ? "" : obj[key])
    )
    .join("&");
}

// 日志
function log(msg) {
  console.log("[" + TAG + "] " + msg);
}

// 发起请求
function request() {
  return new Promise((resolve, reject) => {
    const body = formEncode(COMMON);

    const options = {
      url: API,
      method: "POST",
      timeout: 15000,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
        "Accept": "*/*",
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 - mmbWebBrowse - ios"
      },
      body: body
    };

    $httpClient.post(options, (error, response, data) => {
      if (error) {
        reject(new Error("请求失败：" + error));
        return;
      }

      if (!response || response.status !== 200) {
        reject(new Error("HTTP状态异常：" + (response ? response.status : "无响应")));
        return;
      }

      try {
        const json = JSON.parse(data);
        resolve(json);
      } catch (e) {
        reject(new Error("响应不是有效JSON：" + String(data).slice(0, 300)));
      }
    });
  });
}

// 主程序
(async () => {
  log("开始执行 V4.0");
  log("商品编号：" + SPBH);
  log("正在请求慢慢买历史价格接口……");

  try {
    const json = await request();

    log("接口响应成功");
    log("业务状态：" + json.code);
    log("响应消息：" + json.msg);

    if (json.code !== 2000 || !json.result) {
      log("接口返回异常：" + JSON.stringify(json));
      $notification.post(TAG, "接口未返回有效数据", json.msg || "请检查日志");
      return;
    }

    const result = json.result;
    const items = Array.isArray(result.items) ? result.items : [];

    log("历史记录总数：" + result.size);
    log("重要记录数：" + result.importantSize);
    log("本次返回记录：" + items.length);
    log("是否还有重要记录：" + result.isImportantEnd);

    if (!items.length) {
      log("没有获取到历史价格记录");
      $notification.post(TAG, "没有历史价格数据", "请检查商品编号和查询参数");
      return;
    }

    // 输出每条历史记录
    items.forEach((item, index) => {
      log(
        "记录" + (index + 1) +
        " | 日期：" + (item.date || "未知") +
        " | 页面价：" + (item.originPrice || "未知") +
        " | 优惠价：" + (item.extraPrice || "未知") +
        " | 标签：" + ((item.tags || []).join(",") || "无")
      );
    });

    // 提取历史最低标签
    const lowest = items.find(item =>
      Array.isArray(item.tags) && item.tags.includes("历史最低")
    );

    if (lowest) {
      log("历史最低价：" + lowest.extraPrice);
      log("历史最低日期：" + lowest.date);
    } else {
      log("本页未发现历史最低标签");
    }

    log("完整数据回传成功");

    $notification.post(
      TAG,
      "历史数据回传成功",
      "返回记录：" + items.length +
      " 条\n历史最低：" +
      (lowest ? "¥" + lowest.extraPrice : "本页未找到") +
      (lowest ? "\n日期：" + lowest.date : "")
    );

  } catch (e) {
    log("执行异常：" + e.message);
    $notification.post(TAG, "测试失败", e.message);
  }

  $done();
})();