
/*
 * 淘宝慢慢买基础信息测试版 V2
 * 本版只测试商品识别，不查询历史走势
 */

const $ = new Env("淘宝慢慢买测试");
const url = ($request && $request.url) || "";

const CK_KEY = "manmanbuy_val";
const API_URL = "https://apapia-history-weblogic.manmanbuy.com/basic/getItemBasicInfoForPop";

const SECRET_KEY = "3E41D1331F5DDAFCD0A38FE2D52FF66F";

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 15_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 - mmbWebBrowse - ios";

// ==============================
// 1. 捕获慢慢买 CK
// ==============================

if (url.includes("/baoliao/center/menu")) {
    try {
        const body = $request.body || "";

        if (!body) {
            $.log("CK捕获失败：请求体为空");
        } else {
            const params = parseQueryString(body);

            if (!params.c_mmbDevId) {
                throw new Error("请求体中没有 c_mmbDevId");
            }

            $.setdata(body, CK_KEY);
            $.setdata(params.c_mmbDevId, "慢慢买CK");

            $.log("慢慢买 CK 捕获成功");
            $.log("CK参数数量：" + Object.keys(params).length);

            $.msg("淘宝比价测试", "慢慢买 CK 获取成功");
        }
    } catch (e) {
        $.log("CK捕获异常：" + e.message);
    }

    $done({});
}

// ==============================
// 2. 判断淘宝商品链接
// ==============================

else if (
    /uland\.taobao\.com\/item\/edetail/i.test(url) ||
    /item\.taobao\.com\/item\.htm/i.test(url) ||
    /detail\.tmall\.com\/item\.htm/i.test(url)
) {
    runTest();
}

else {
    $done({});
}

// ==============================
// 3. 基础信息接口测试
// ==============================

async function runTest() {
    try {
        $.log("========== 淘宝基础信息测试 V2 ==========");
        $.log("捕获链接：" + url);

        const ck = $.getdata(CK_KEY);

        if (!ck) {
            throw new Error("没有慢慢买 CK，请先获取 CK");
        }

        const ckParams = parseQueryString(ck);

        if (!ckParams.c_mmbDevId) {
            throw new Error("CK缺少 c_mmbDevId，请重新获取");
        }

        // 清理旧请求参数
        delete ckParams.methodName;
        delete ckParams.level;
        delete ckParams.t;
        delete ckParams.token;
        delete ckParams.c_ctrl;

        // 整理淘宝商品链接
        const productUrl = normalizeProductUrl(url);

        $.log("整理后的商品链接：" + productUrl);

        // 按照实际抓包的基础信息请求组织参数
        const params = {
            ...ckParams,
            methodName: "trendJava",
            searchKey: productUrl,
            groupName: "default",
            isBaoliaoTestGroup: "false",
            c_ctrl: "Tabs",
            jsoncallback: "?",
            sign: "92DC110327264E6A",
            t: Date.now().toString()
        };

        // 使用京东版已经验证的签名算法
        params.token = md5(
            encodeURIComponent(
                SECRET_KEY +
                jsonToCustomString(params) +
                SECRET_KEY
            )
        ).toUpperCase();

        $.log("请求参数数量：" + Object.keys(params).length);
        $.log("开始请求慢慢买商品基础信息接口……");

        const result = await postRequest(
            API_URL,
            jsonToQueryString(params)
        );

        $.log("========== 基础信息接口响应 ==========");
        $.log("HTTP状态：" + result.status);
        $.log("响应长度：" + result.body.length);

        const json = parseResponse(result.body);

        if (!json) {
            $.log("原始响应内容：");
            $.log(result.body.slice(0, 10000));
            throw new Error("接口响应不是有效 JSON，请查看日志");
        }

        $.log("接口返回内容：");
        $.log(JSON.stringify(json));

        const data = json.result || json.data || {};

        $.log("========== 商品识别结果 ==========");
        $.log("接口code：" + (json.code || "无"));
        $.log("接口ok：" + (json.ok || "无"));
        $.log("接口msg：" + (json.msg || "无"));
        $.log("商品名称：" + (data.title || "未返回"));
        $.log("商品标识spbh：" + (data.spbh || "未返回"));
        $.log("慢慢买商品链接：" + (data.url || data.link || "未返回"));
        $.log("当前价格：" + (data.currentPrice || "未返回"));
        $.log("历史最低价：" + (data.lowerPriceyh || "未返回"));

        if (
            json.ok === 1 ||
            json.code === 2000 ||
            json.code === "2000"
        ) {
            $.msg(
                "淘宝商品识别成功",
                data.title || "已取得商品信息",
                "spbh：" + (data.spbh || "未返回")
            );
        } else {
            $.msg(
                "淘宝商品识别返回",
                json.msg || "请查看日志",
                "接口已响应，但尚未确认识别成功"
            );
        }

    } catch (e) {
        $.log("========== 测试失败 ==========");
        $.log(e.message);
        $.msg("淘宝基础信息测试失败", e.message);

    } finally {
        $done({});
    }
}

// ==============================
// 4. 商品链接整理
// ==============================

function normalizeProductUrl(input) {
    let value = String(input || "");

    try {
        value = decodeURIComponent(value);
    } catch (e) {}

    // 普通淘宝和天猫链接只保留商品ID
    if (
        /item\.taobao\.com\/item\.htm/i.test(value) ||
        /detail\.tmall\.com\/item\.htm/i.test(value)
    ) {
        const match = value.match(/[?&]id=(\d+)/);

        if (match) {
            return "https://item.taobao.com/item.htm?id=" + match[1];
        }
    }

    // Uland链接保留原始商品标识
    return value;
}

// ==============================
// 5. 慢慢买 POST 请求
// ==============================

function postRequest(api, body) {
    return new Promise((resolve, reject) => {
        let finished = false;

        const timer = setTimeout(() => {
            if (finished) return;
            finished = true;
            reject(new Error("请求超时：60秒内没有收到接口响应"));
        }, 60000);

        $httpClient.post({
            url: api,
            headers: {
                "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
                "User-Agent": UA
            },
            body: body
        }, (error, response, data) => {
            if (finished) return;

            finished = true;
            clearTimeout(timer);

            if (error) {
                reject(new Error("HTTP请求失败：" + String(error)));
                return;
            }

            response = response || {};

            resolve({
                status: response.statusCode || response.status || 0,
                body: data || ""
            });
        });
    });
}

// ==============================
// 6. 响应解析
// ==============================

function parseResponse(body) {
    let text = String(body || "").trim();

    // 兼容 JSONP 格式
    if (!text) return null;

    text = text.replace(/^[^(]*\(/, "");
    text = text.replace(/\);?$/, "");

    try {
        return JSON.parse(text);
    } catch (e) {
        return null;
    }
}

// ==============================
// 7. CK参数解析
// ==============================

function parseQueryString(str) {
    const result = {};

    String(str || "").split("&").forEach(part => {
        if (!part) return;

        const index = part.indexOf("=");
        const key = index >= 0 ? part.slice(0, index) : part;
        const value = index >= 0 ? part.slice(index + 1) : "";

        try {
            result[decodeURIComponent(key.replace(/\+/g, " "))] =
                decodeURIComponent(value.replace(/\+/g, " "));
        } catch (e) {
            result[key] = value;
        }
    });

    return result;
}

// ==============================
// 8. 请求参数编码
// ==============================

function jsonToQueryString(obj) {
    return Object.keys(obj)
        .map(key =>
            encodeURIComponent(key) + "=" +
            encodeURIComponent(String(obj[key] == null ? "" : obj[key]))
        )
        .join("&");
}

function jsonToCustomString(obj) {
    return Object.keys(obj)
        .filter(key =>
            obj[key] !== "" &&
            key.toLowerCase() !== "token"
        )
        .sort()
        .map(key =>
            key.toUpperCase() + String(obj[key]).toUpperCase()
        )
        .join("");
}

// ==============================
// 9. MD5
// ==============================

function md5(input) {
    function add(x, y) {
        return (x + y) | 0;
    }

    function rol(x, n) {
        return (x << n) | (x >>> (32 - n));
    }

    function cmn(q, a, b, x, s, t) {
        return add(rol(add(add(a, q), add(x, t)), s), b);
    }

    function ff(a,b,c,d,x,s,t) {
        return cmn((b & c) | (~b & d), a,b,x,s,t);
    }

    function gg(a,b,c,d,x,s,t) {
        return cmn((b & d) | (c & ~d), a,b,x,s,t);
    }

    function hh(a,b,c,d,x,s,t) {
        return cmn(b ^ c ^ d, a,b,x,s,t);
    }

    function ii(a,b,c,d,x,s,t) {
        return cmn(c ^ (b | ~d), a,b,x,s,t);
    }

    const shifts = [
        7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
        5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
        4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
        6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21
    ];

    const constants = [];

    for (let i = 0; i < 64; i++) {
        constants[i] = Math.floor(
            Math.abs(Math.sin(i + 1)) * 4294967296
        ) | 0;
    }

    const text = unescape(encodeURIComponent(String(input)));
    const bytes = [];

    for (let i = 0; i < text.length; i++) {
        bytes.push(text.charCodeAt(i) & 255);
    }

    const bitLength = bytes.length * 8;
    bytes.push(128);

    while (bytes.length % 64 !== 56) {
        bytes.push(0);
    }

    for (let i = 0; i < 8; i++) {
        bytes.push(i < 4
            ? (bitLength >>> (i * 8)) & 255
            : 0);
    }

    let A0 = 0x67452301;
    let B0 = 0xefcdab89 | 0;
    let C0 = 0x98badcfe | 0;
    let D0 = 0x10325476;

    for (let offset = 0; offset < bytes.length; offset += 64) {
        const M = [];

        for (let i = 0; i < 16; i++) {
            const p = offset + i * 4;

            M[i] = (
                bytes[p] |
                (bytes[p + 1] << 8) |
                (bytes[p + 2] << 16) |
                (bytes[p + 3] << 24)
            ) | 0;
        }

        let a = A0, b = B0, c = C0, d = D0;

        for (let i = 0; i < 64; i++) {
            let f, g, next;

            if (i < 16) {
                f = ff; g = i;
            } else if (i < 32) {
                f = gg; g = (5 * i + 1) % 16;
            } else if (i < 48) {
                f = hh; g = (3 * i + 5) % 16;
            } else {
                f = ii; g = (7 * i) % 16;
            }

            next = d;
            d = c;
            c = b;
            b = f(a,b,c,d,M[g],shifts[i],constants[i]);
            a = next;
        }

        A0 = add(A0, a);
        B0 = add(B0, b);
        C0 = add(C0, c);
        D0 = add(D0, d);
    }

    function hex(value) {
        let out = "";

        for (let i = 0; i < 4; i++) {
            out += ("0" + ((value >>> (i * 8)) & 255).toString(16)).slice(-2);
        }

        return out;
    }

    return hex(A0) + hex(B0) + hex(C0) + hex(D0);
}

// ==============================
// 10. Loon数据存储与通知
// ==============================

function Env(name) {
    this.name = name;

    this.log = function (message) {
        console.log(message);
    };

    this.msg = function (title, subtitle, body) {
        $notification.post(title, subtitle || "", body || "");
    };

    this.getdata = function (key) {
        return $persistentStore.read(key);
    };

    this.setdata = function (value, key) {
        return $persistentStore.write(value, key);
    };
}
