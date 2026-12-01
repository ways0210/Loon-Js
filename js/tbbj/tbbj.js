/*
[Plugin]
淘宝历史价格测试 = script-path=https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/tbbj/tb_test.js, timeout=60, enabled=true

[MITM]
hostname = apapia-sqk-weblogic.manmanbuy.com, uland.taobao.com, item.taobao.com, detail.tmall.com
*/

/*
[rewrite_local]
# 淘宝/天猫商品页面触发历史价查询
http-request ^https:\/\/(uland\.taobao\.com\/item\/edetail|item\.taobao\.com\/item\.htm|detail\.tmall\.com\/item\.htm) script-path=https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/tbbj/tb_test.js, timeout=60, tag=淘宝慢慢买测试

# 捕获慢慢买 CK
http-request ^https?:\/\/apapia-sqk-weblogic\.manmanbuy\.com\/baoliao\/center\/menu$ script-path=https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/tbbj/tb_test.js, requires-body=true, timeout=60, tag=慢慢买CK捕获
*/

/*
淘宝 / 天猫慢慢买历史价格测试版
用途：
1. 捕获慢慢买 CK
2. 打开淘宝/天猫商品链接时自动触发历史价查询
3. 输出接口原始响应，供下一步分析

注意：本版为测试脚本，暂不保证接口签名参数已完全适配淘宝。
*/

const $ = new Env("淘宝慢慢买测试");
const url = $request.url || "";

const CK_KEY = "manmanbuy_val";
const API_URL = "https://apapia-history-weblogic.manmanbuy.com/history/v3/getHistoryTrend";
const SECRET_KEY = "3E41D1331F5DDAFCD0A38FE2D52FF66F";

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 15_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 - mmbWebBrowse - ios";

// --------------------
// 1. 捕获慢慢买 CK
// --------------------
if (url.includes("/baoliao/center/menu")) {
    try {
        const body = $request.body || "";

        if (!body) {
            $.log("CK捕获失败：请求体为空");
        } else {
            $.setdata(body, CK_KEY);

            const params = parseQueryString(body);
            $.setdata(params.c_mmbDevId || "", "慢慢买CK");

            $.log("慢慢买 CK 捕获成功");
            $.log("参数数量：" + Object.keys(params).length);
            $.msg("淘宝比价测试", "慢慢买 CK 捕获成功");
        }
    } catch (e) {
        $.log("CK捕获异常：" + e.message);
    }

    $done({});
}

// --------------------
// 2. 识别淘宝/天猫商品链接
// --------------------
const isProduct =
    /uland\.taobao\.com\/item\/edetail/i.test(url) ||
    /item\.taobao\.com\/item\.htm/i.test(url) ||
    /detail\.tmall\.com\/item\.htm/i.test(url);

if (!isProduct) {
    $done({});
} else {
    (async () => {
        try {
            $.log("========== 淘宝历史价测试 ==========");
            $.log("商品链接：" + url);

            const ck = $.getdata(CK_KEY);
            if (!ck) {
                throw new Error("没有慢慢买 CK，请先打开慢慢买 App 获取 CK");
            }

            const ckParams = parseQueryString(ck);
            if (!ckParams.c_mmbDevId) {
                throw new Error("CK 中缺少 c_mmbDevId，请重新获取 CK");
            }

            // 清理 CK 中旧的动态请求参数
            delete ckParams.methodName;
            delete ckParams.level;
            delete ckParams.t;
            delete ckParams.token;
            delete ckParams.c_ctrl;

            // 淘宝商品链接统一作为查询目标
            const productUrl = normalizeProductUrl(url);

            // 注意：接口抓包中的 url 参数是双重编码形式。
            // 后续 form 编码会再编码一次，因此这里先编码一层。
            const params = {
                ...ckParams,

                methodName: "getHistoryTrend2021",
                url: encodeURIComponent(productUrl),
                callPos: "trend_detail",
                currentScene: "TrendDetailRecent",
                eventName: "剪切板_立即查询",
                pagecFrom: "TrendAlertComponent",
                chartStyleTest: "testA",

                jdAuth: "false",
                jdConfirmGroup: "default",
                jdOrgConfirmGroup: "default",

                // 抓包中出现的 sign，先作为测试参数
                sign: "92DC110327264E6A",

                // 搜索词先使用商品链接，后续根据接口返回再调整
                searchKey: encodeURIComponent(productUrl),

                c_app: "mmb",
                t: Date.now().toString()
            };

            // 生成慢慢买 token
            params.token = md5(
                encodeURIComponent(
                    SECRET_KEY +
                    jsonToCustomString(params) +
                    SECRET_KEY
                )
            ).toUpperCase();

            const body = jsonToQueryString(params);

            $.log("商品链接已整理");
            $.log("请求参数数量：" + Object.keys(params).length);
            $.log("开始请求慢慢买历史走势接口……");

            const result = await postRequest(API_URL, body);

            $.log("========== 接口返回 ==========");
            $.log("HTTP状态：" + result.status);
            $.log("返回长度：" + result.body.length);
            $.log("原始响应内容：");
            $.log(result.body.slice(0, 12000));

            let data = result.body;

            // 兼容 JSONP 返回
            data = data.replace(/^\?\(/, "").replace(/\);?$/, "");

            try {
                const json = JSON.parse(data);

                $.log("========== JSON解析结果 ==========");
                $.log(JSON.stringify(json));

                if (json.ok === 1) {
                    $.msg("淘宝历史价测试", "接口请求成功，请查看日志中的返回数据");
                } else {
                    $.msg(
                        "淘宝历史价测试",
                        "接口已返回，但暂未成功",
                        json.msg || "请查看日志"
                    );
                }
            } catch (e) {
                $.log("响应暂时无法按标准 JSON 解析：" + e.message);
                $.msg("淘宝历史价测试", "已收到接口响应，请查看日志");
            }

        } catch (e) {
            $.log("========== 查询失败 ==========");
            $.log(e.message);
            $.msg("淘宝历史价测试失败", e.message);
        } finally {
            $done({});
        }
    })();
}

// --------------------
// 3. HTTP POST
// --------------------
function postRequest(api, body) {
    return new Promise((resolve, reject) => {
        $httpClient.post({
            url: api,
            headers: {
                "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
                "User-Agent": UA
            },
            body: body,
            timeout: 30
        }, (error, response, data) => {
            if (error) {
                reject(new Error("HTTP请求失败：" + error));
                return;
            }

            resolve({
                status: response ? (response.statusCode || response.status || 0) : 0,
                body: data || ""
            });
        });
    });
}

// --------------------
// 4. 商品链接整理
// --------------------
function normalizeProductUrl(input) {
    let value = input;

    try {
        value = decodeURIComponent(value);
    } catch (e) {}

    // 去掉分享链接中可能附带的无关参数
    if (/item\.taobao\.com\/item\.htm/i.test(value) ||
        /detail\.tmall\.com\/item\.htm/i.test(value)) {
        const id = value.match(/[?&]id=(\d+)/);
        if (id) {
            return "https://item.taobao.com/item.htm?id=" + id[1];
        }
    }

    return value;
}

// --------------------
// 5. CK 参数解析
// --------------------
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

// --------------------
// 6. 请求参数编码
// --------------------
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

// --------------------
// 7. MD5
// --------------------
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
        constants[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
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

// --------------------
// 8. Loon 数据与通知
// --------------------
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
