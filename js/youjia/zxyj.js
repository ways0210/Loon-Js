/**
 * 最新油价通知 - 三接口兜底 + 调价信息版 V1.2
 * 国内油价信息均采取自 国家发改委
 * 调价周期一般为 一到二周
 * 实际价格幅度标准取决于当地加油站的优惠政策
 * ————————————————————————--
 * 适用：Loon 3.5.3
 * BoxJS：gasolinePrice（保持原配置不变）
 * ————————————————————————--
 * Boxjs订阅地址 （需要搭配使用）
 * https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/boxjs.json
 * ————————————————————————--
 * 油价数据源优先级：
 * 1. 澄曜 API
 * 2. XXAPI
 * 3. 原 GitHub 数据源（前两个均失败时才请求）
 * 4. 本地缓存（最后兜底）
 *
 * 调价信息：
 * 1. getcountdown：获取下次调价时间
 * 2. getcity3：获取发改委调价提示
 * 3. 独立缓存，失败时使用上次有效信息
 *
 * 通知顺序：
 * 第一排：油价
 * 第二排：本次调价日期 + 距下次调价剩余天数
 * 第三排：发改委调价提示
 * --------------------------------------------------
 */

const title = '🔔最新油价';
const keyName = 'gasolinePrice';
const $ = new Env(title, true);

// 默认配置
const defaultConfig = {
    location: '江苏',
    type: '92',
    isNotify: 'true',
    isShowAll: 'true'
};

// 读取原有 BoxJS 配置
let locateInfo = $.getjson(keyName) || {};
locateInfo = Object.assign({}, defaultConfig, locateInfo);

// 临时故障测试：正式使用时保持 false
const TEST_NEW_API_FAIL = false;

// 两个优先接口
const API_LIST = [
    {
        name: '澄曜',
        url: 'https://api.ruseo.cn/api/oilprice'
    },
    {
        name: 'XXAPI',
        url: 'https://v2.xxapi.cn/api/oilPrice'
    }
];

// GitHub 第三兜底地址
const GITHUB_HOST =
    'https://raw.githubusercontent.com/zqzess/openApiData/main/gasolinePrice/';

// 油价本地缓存键
const CACHE_KEY = 'gasolinePrice_test_cache_v2';

// 调价信息独立缓存键
const ADJUSTMENT_CACHE_KEY =
    'gasolinePrice_adjustment_cache_v1';

// 调价信息接口
const COUNTDOWN_URL =
    'https://you.qswpt.com/index.php?c=api&a=getcountdown';

const CITY_TIPS_URL =
    'https://you.qswpt.com/index.php?c=api&a=getcity3&id=2&province=';

// 固定油号顺序
const typeOrder = ['92', '95', '98', '0'];

// 判断布尔值
function isTrue(value) {
    return value === true ||
        String(value).toLowerCase() === 'true' ||
        String(value) === '1';
}

// 标准化油号
function normalizeType(type) {
    type = String(type || '')
        .replace(/号|汽油|柴油|#|＃/g, '')
        .trim();

    return typeOrder.includes(type) ? type : '';
}

// 识别 GitHub 接口油号
function getOilType(name) {
    name = String(name || '');

    if (/柴油/.test(name) ||
        /(^|[^0-9])0\s*(号|#|＃)/.test(name)) {
        return '0';
    }

    if (/92/.test(name)) return '92';
    if (/95/.test(name)) return '95';
    if (/98/.test(name)) return '98';

    return '';
}

// 格式化价格
function formatPrice(price) {
    return String(price).trim().replace(/元$/, '') + '元';
}

// 判断价格是否有效
function validPrice(value) {
    if (value === null ||
        value === undefined ||
        value === '') {
        return false;
    }

    const n = Number(value);
    return isFinite(n) && n > 0 && n < 30;
}

// 标准化地区名称
function normalizeLocation(value) {
    return String(value || '')
        .replace(/省|市|自治区|特别行政区/g, '')
        .replace(/\s/g, '')
        .toLowerCase();
}

// 地区匹配
function matchLocation(item, location) {
    const a = normalizeLocation(item);
    const b = normalizeLocation(location);

    return a && b &&
        (a === b || a.includes(b) || b.includes(a));
}

// 日期有效性
function validDate(date) {
    return /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''));
}

// 读取油价缓存
function readCache() {
    try {
        const value = $.getdata(CACHE_KEY);
        if (!value) return null;

        const obj = JSON.parse(value);

        if (!obj || !Array.isArray(obj.list)) {
            return null;
        }

        console.log('油价缓存读取成功');
        console.log('缓存数据来源：' + obj.source);
        console.log('缓存数据日期：' + obj.date);

        return obj;

    } catch (e) {
        console.log('缓存读取失败：' + e.message);
        return null;
    }
}

// 保存油价缓存
function saveCache(data) {
    try {
        const result = $.setdata(
            JSON.stringify(data),
            CACHE_KEY
        );

        console.log('油价缓存保存结果：' + result);

    } catch (e) {
        console.log('油价缓存保存失败：' + e.message);
    }
}

// 解析澄曜接口
function parseRuseo(json) {
    const list = json &&
        json.data &&
        json.data.list;

    if (!Array.isArray(list)) {
        throw new Error('澄曜数据结构不符合预期');
    }

    const result = [];

    list.forEach(function (item) {
        if (!item || !item.region) return;

        const date = item.date || '';

        if (!validDate(date)) return;

        const prices = {
            '92': item.gasoline_92,
            '95': item.gasoline_95,
            '98': item.gasoline_98,
            '0': item.diesel_0
        };

        result.push({
            location: item.region,
            date: date,
            prices: prices
        });
    });

    return result;
}

// 解析 XXAPI 接口
function parseXXAPI(json) {
    let list = null;

    if (json && json.data) {
        if (Array.isArray(json.data)) {
            list = json.data;
        } else if (Array.isArray(json.data.data)) {
            list = json.data.data;
        } else if (Array.isArray(json.data.list)) {
            list = json.data.list;
        }
    }

    if (!Array.isArray(list)) {
        throw new Error('XXAPI数据结构不符合预期');
    }

    const result = [];

    list.forEach(function (item) {
        if (!item) return;

        const location = item.regionName ||
            item.name ||
            item.location ||
            item.region;

        const date = item.date || '';

        if (!location || !validDate(date)) return;

        const prices = {
            '92': item.n92 !== undefined ? item.n92 : item.p92,
            '95': item.n95 !== undefined ? item.n95 : item.p95,
            '98': item.n98 !== undefined ? item.n98 : item.p98,
            '0': item.n0 !== undefined ? item.n0 : item.p0
        };

        result.push({
            location: location,
            date: date,
            prices: prices
        });
    });

    return result;
}

// 解析 GitHub 原接口
function parseGitHub(json) {
    const group = json && json.group;
    const titles = json && json.title;

    if (!Array.isArray(group) ||
        !Array.isArray(titles)) {
        throw new Error('GitHub数据结构不符合预期');
    }

    const result = [];

    group.forEach(function (item) {
        if (!item || !item.location) return;

        const date = item.date || '';

        if (!validDate(date)) return;

        const data = Array.isArray(item.data)
            ? item.data
            : [];

        const prices = {};

        titles.forEach(function (name, index) {
            const type = getOilType(name);

            if (!type || data[index] === undefined) {
                return;
            }

            prices[type] = data[index];
        });

        const validCount = typeOrder.filter(function (type) {
            return validPrice(prices[type]);
        }).length;

        if (validCount === 0) return;

        result.push({
            location: item.location,
            date: date,
            prices: prices
        });
    });

    return {
        list: result,
        message: json.message || '',
        today: json.today || '',
        nextTime: json.nextTime || ''
    };
}

// 统一解析入口
function parseAPI(name, json) {
    console.log('开始解析：' + name);

    if (name === '澄曜') {
        if (json.code !== undefined &&
            Number(json.code) !== 0) {
            throw new Error('接口业务错误：' + json.msg);
        }

        return {
            list: parseRuseo(json)
        };
    }

    if (name === 'XXAPI') {
        if (json.code !== undefined &&
            Number(json.code) !== 200) {
            throw new Error('接口业务错误：' + json.msg);
        }

        return {
            list: parseXXAPI(json)
        };
    }

    if (name === 'GitHub') {
        return parseGitHub(json);
    }

    throw new Error('未知接口');
}

// 获取接口 JSON
function requestJSON(api) {
    return new Promise(function (resolve) {
        console.log('');
        console.log('========== 请求接口 ==========');
        console.log('接口：' + api.name);
        console.log('地址：' + api.url);

        // 临时模拟两个新接口失败
        if (TEST_NEW_API_FAIL &&
            (api.name === '澄曜' || api.name === 'XXAPI')) {

            console.log('⚠️ 测试模式：模拟 ' + api.name + ' 失败');

            resolve({
                success: false,
                name: api.name,
                error: '测试模拟接口故障'
            });

            return;
        }

        $.get({
            url: api.url,
            headers: {
                'Accept': 'application/json'
            },
            timeout: 15000
        }, function (error, response, body) {

            try {
                if (error) {
                    throw new Error(String(error));
                }

                if (!response) {
                    throw new Error('没有响应');
                }

                const status = response.statusCode ||
                    response.status;

                console.log('HTTP状态码：' + status);

                if (status && Number(status) !== 200) {
                    throw new Error('HTTP状态码异常：' + status);
                }

                if (!body) {
                    body = response.body;
                }

                if (!body) {
                    throw new Error('返回内容为空');
                }

                const json = typeof body === 'string'
                    ? JSON.parse(body)
                    : body;

                console.log('JSON解析成功');

                const result = parseAPI(api.name, json);

                if (!result || !Array.isArray(result.list) ||
                    result.list.length === 0) {
                    throw new Error('没有解析到有效油价数据');
                }

                console.log('解析地区数量：' + result.list.length);

                if (result.list[0]) {
                    console.log('接口数据日期示例：' +
                        result.list[0].date);
                }

                resolve({
                    success: true,
                    name: api.name,
                    data: result
                });

            } catch (e) {
                console.log('❌ ' + api.name +
                    ' 接口失败：' + e.message);

                resolve({
                    success: false,
                    name: api.name,
                    error: e.message
                });
            }
        });
    });
}

// 生成 GitHub 当日文件地址
function getGitHubURL() {
    const now = new Date();

    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return GITHUB_HOST +
        year + '/' +
        month + '/' +
        year + month + day + '.json';
}

// 查找指定地区
function findRegion(data, location) {
    if (!data || !Array.isArray(data.list)) {
        return null;
    }

    return data.list.find(function (item) {
        return matchLocation(item.location, location);
    }) || null;
}

// 比较接口数据
function compareResults(results, location) {
    const validResults = [];

    results.forEach(function (item) {
        if (!item.success) return;

        const region = findRegion(item.data, location);

        if (!region) {
            console.log(item.name +
                '：没有找到地区 ' + location);
            return;
        }

        const validCount = typeOrder.filter(function (type) {
            return validPrice(region.prices[type]);
        }).length;

        if (validCount === 0) {
            console.log(item.name + '：价格数据无效');
            return;
        }

        console.log('');
        console.log('【' + item.name + ' 数据】');
        console.log('地区：' + region.location);
        console.log('实际油价日期：' + region.date);
        console.log('92号：' + region.prices['92']);
        console.log('95号：' + region.prices['95']);
        console.log('98号：' + region.prices['98']);
        console.log('0号：' + region.prices['0']);

        validResults.push({
            source: item.name,
            region: region,
            data: item.data
        });
    });

    if (validResults.length === 0) {
        return null;
    }

    // 日期从新到旧排序
    // 日期相同时，澄曜优先
    validResults.sort(function (a, b) {
        const dateDiff = b.region.date.localeCompare(
            a.region.date
        );

        if (dateDiff !== 0) return dateDiff;

        const priority = {
            '澄曜': 1,
            'XXAPI': 2,
            'GitHub': 3
        };

        return (priority[a.source] || 99) -
            (priority[b.source] || 99);
    });

    // 输出价格差异
    if (validResults.length > 1) {
        const a = validResults[0].region;
        const b = validResults[1].region;

        console.log('========== 接口价格对比 ==========');

        typeOrder.forEach(function (type) {
            if (validPrice(a.prices[type]) &&
                validPrice(b.prices[type])) {

                const diff = Number(a.prices[type]) -
                    Number(b.prices[type]);

                console.log(type + '号价格差：' +
                    diff.toFixed(2) + '元');
            }
        });
    }

    console.log('最终采用：' + validResults[0].source);
    console.log('最终数据日期：' +
        validResults[0].region.date);

    return validResults[0];
}

// ------------------------------------------
// 调价信息模块
// ------------------------------------------

// 读取调价信息缓存
function readAdjustmentCache(location) {
    try {
        const value = $.getdata(ADJUSTMENT_CACHE_KEY);
        if (!value) return null;

        const obj = JSON.parse(value);

        if (!obj || obj.location !== location) {
            return null;
        }

        console.log('调价信息缓存读取成功');

        return obj;

    } catch (e) {
        console.log('调价信息缓存读取失败：' + e.message);
        return null;
    }
}

// 保存调价信息缓存
function saveAdjustmentCache(data) {
    try {
        const result = $.setdata(
            JSON.stringify(data),
            ADJUSTMENT_CACHE_KEY
        );

        console.log('调价信息缓存保存结果：' + result);

    } catch (e) {
        console.log('调价信息缓存保存失败：' + e.message);
    }
}

// 调价接口请求
function requestAuxJSON(name, url) {
    return new Promise(function (resolve) {
        console.log('');
        console.log('========== 请求调价信息 ==========');
        console.log('接口：' + name);
        console.log('地址：' + url);

        $.get({
            url: url,
            headers: {
                'Accept': 'application/json'
            },
            timeout: 15000
        }, function (error, response, body) {

            try {
                if (error) {
                    throw new Error(String(error));
                }

                if (!response) {
                    throw new Error('没有响应');
                }

                const status = response.statusCode ||
                    response.status;

                console.log(name + ' HTTP状态码：' + status);

                if (status && Number(status) !== 200) {
                    throw new Error('HTTP状态码异常：' + status);
                }

                if (!body) {
                    body = response.body;
                }

                if (!body) {
                    throw new Error('返回内容为空');
                }

                const json = typeof body === 'string'
                    ? JSON.parse(body)
                    : body;

                console.log(name + ' JSON解析成功');

                resolve({
                    success: true,
                    data: json
                });

            } catch (e) {
                console.log('❌ ' + name +
                    ' 请求失败：' + e.message);

                resolve({
                    success: false,
                    error: e.message
                });
            }
        });
    });
}

// 计算距离下次调价剩余天数
function getRemainingDays(targetTime) {
    if (!targetTime) return null;

    const target = new Date(targetTime).getTime();

    if (!isFinite(target)) {
        console.log('下次调价时间格式无法识别');
        return null;
    }

    const remaining = Math.floor(
        (target - Date.now()) / 86400000
    );

    return Math.max(0, remaining);
}

// 获取调价信息
async function getAdjustmentInfo(location) {
    console.log('');
    console.log('========== 获取调价信息 ==========');

    const cache = readAdjustmentCache(location);

    let message = cache && cache.message
        ? cache.message
        : '';

    let targetTime = cache && cache.targetTime
        ? cache.targetTime
        : '';

    // 两个调价接口独立请求
    const results = await Promise.all([
        requestAuxJSON(
            '下次调价倒计时',
            COUNTDOWN_URL
        ),
        requestAuxJSON(
            '发改委调价提示',
            CITY_TIPS_URL + encodeURIComponent(location)
        )
    ]);

    // 解析倒计时接口
    if (results[0].success) {
        const data = results[0].data;

        if (data && data.target_time) {
            targetTime = data.target_time;

            console.log('下次调价时间：' + targetTime);
        } else {
            console.log('倒计时接口没有返回 target_time');
        }
    }

    // 解析地区调价提示
    if (results[1].success) {
        const data = results[1].data;

        if (data &&
            data.info2 &&
            typeof data.info2.news === 'string' &&
            data.info2.news.trim()) {

            message = data.info2.news.trim();

            console.log('发改委调价提示获取成功');
        } else {
            console.log('地区接口没有返回有效 info2.news');
        }
    }

    // 保存有效信息
    if (message || targetTime) {
        saveAdjustmentCache({
            location: location,
            message: message,
            targetTime: targetTime
        });
    }

    const days = getRemainingDays(targetTime);

    if (days !== null) {
        console.log('距离下次调价剩余：' + days + '天');
    } else {
        console.log('暂时无法计算下次调价倒计时');
    }

    if (message) {
        console.log('最终调价提示：' + message);
    } else {
        console.log('暂时没有可用的调价提示文字');
    }

    return {
        message: message,
        targetTime: targetTime,
        days: days
    };
}

// 格式化实际油价调整日期
function formatOilDate(date) {
    if (!validDate(date)) return date || '未知';

    const parts = date.split('-');

    return Number(parts[1]) + '月' +
        Number(parts[2]) + '日';
}

// ------------------------------------------
// 主程序
// ------------------------------------------

async function main() {
    console.log('');
    console.log('========== 今日油价三接口版 V1.2 ==========');
    console.log('地区：' + locateInfo.location);
    console.log('BoxJS油号：' + locateInfo.type);

    // 解析 BoxJS 多选油号
    const selectedTypes = String(locateInfo.type || '92')
        .split(/[,，]/)
        .map(function (item) {
            return normalizeType(item);
        })
        .filter(function (item) {
            return typeOrder.includes(item);
        });

    const orderedTypes = typeOrder.filter(function (type) {
        return selectedTypes.includes(type);
    });

    console.log('实际选择油号：' + orderedTypes.join(','));

    if (orderedTypes.length === 0) {
        throw new Error('BoxJS油号设置无效');
    }

    // 第一阶段：并发请求两个新接口
    console.log('');
    console.log('开始请求澄曜和 XXAPI 两个接口……');

    const results = await Promise.all(
        API_LIST.map(function (api) {
            return requestJSON(api);
        })
    );

    // 比较两个新接口
    let selected = compareResults(
        results,
        locateInfo.location
    );

    // 第二阶段：两个新接口都失败，才请求 GitHub
    if (!selected) {
        console.log('');
        console.log('⚠️ 两个新接口均未取得有效数据');
        console.log('启动第三兜底：GitHub');

        const githubResult = await requestJSON({
            name: 'GitHub',
            url: getGitHubURL()
        });

        if (githubResult.success) {
            selected = compareResults(
                [githubResult],
                locateInfo.location
            );
        }
    }

    // 读取历史油价缓存
    const cache = readCache();

    let finalRegion = null;
    let finalSource = '';
    let finalDate = '';
    let finalMessage = '';

    if (selected) {
        finalRegion = selected.region;
        finalSource = selected.source;
        finalDate = selected.region.date;

        // 保留原 GitHub 数据中的提示作为备用
        finalMessage = selected.data.message || '';

        // 防止旧数据覆盖新缓存
        if (cache) {
            const cachedRegion = findRegion(
                cache,
                locateInfo.location
            );

            if (cachedRegion &&
                cachedRegion.date > finalDate) {

                console.log('⚠️ 接口数据比缓存旧');
                console.log('接口日期：' + finalDate);
                console.log('缓存日期：' + cachedRegion.date);

                finalRegion = cachedRegion;
                finalSource = '本地缓存';
                finalDate = cachedRegion.date;
                finalMessage = cache.message || '';
            }
        }

        // 保存有效数据
        if (finalSource !== '本地缓存') {
            saveCache({
                source: finalSource,
                date: finalDate,
                list: selected.data.list,
                message: finalMessage
            });
        }

    } else {
        console.log('');
        console.log('三个接口均未取得有效数据');

        // 最后使用本地缓存
        if (cache) {
            const cachedRegion = findRegion(
                cache,
                locateInfo.location
            );

            if (cachedRegion) {
                console.log('使用本地缓存兜底');

                finalRegion = cachedRegion;
                finalSource = '本地缓存';
                finalDate = cachedRegion.date;
                finalMessage = cache.message || '';
            }
        }
    }

    if (!finalRegion) {
        throw new Error('三个接口均失败，且没有可用缓存');
    }

    console.log('');
    console.log('========== 最终采用油价数据 ==========');
    console.log('数据来源：' + finalSource);
    console.log('地区：' + finalRegion.location);
    console.log('实际油价日期：' + finalDate);

    // 获取独立调价信息
    // 即使调价接口失败，也不会影响已经取得的油价
    const adjustment = await getAdjustmentInfo(
        locateInfo.location
    );

    // 生成价格列表
    const priceList = [];

    orderedTypes.forEach(function (type) {
        const price = finalRegion.prices[type];

        if (!validPrice(price)) {
            console.log(type + '号价格缺失或无效');
            return;
        }

        priceList.push({
            type: type,
            price: formatPrice(price)
        });
    });

    if (priceList.length === 0) {
        throw new Error('没有获取到所选油号的有效价格');
    }

    // 第一排：保持原油价格式
    const notifyContent = priceList.map(function (item) {
        return item.type + '#:' + item.price;
    }).join('  ');

    // 第二排：本次实际油价调整日期 + 下次调价倒计时
    let adjustmentLine =
        '【本次调价日期：' + formatOilDate(finalDate);

    if (adjustment.days !== null) {
        adjustmentLine +=
            '  距下次调价剩余：' +
            adjustment.days + '天】';
    } else {
        adjustmentLine +=
            '  距下次调价剩余：暂不可用';
    }

    // 第三排：优先使用独立调价接口的提示
    // 独立接口失败时，才使用 GitHub 原提示作为备用
    const notifyMessage =
        adjustment.message || finalMessage || '';

    // 最终通知正文
    const notifyBody = notifyMessage
        ? adjustmentLine + '\n' + notifyMessage
        : adjustmentLine;

console.log('');
console.log('========== 最终通知内容 ==========');
console.log(notifyContent);
console.log(adjustmentLine);

if (notifyMessage) {
    console.log(notifyMessage);
}

console.log('通知数据来源：' + finalSource);
console.log('通知数据日期：' + finalDate);

    // 通知开关
    if (isTrue(locateInfo.isNotify)) {
        $.msg(
            '🔔' + locateInfo.location + '·最新油价',
            notifyContent,
            notifyBody
        );
    }

    // Surge / Stash 样式
    let body = {};

    if ($.isSurge()) {
        body = {
            title: '⛽️' + locateInfo.location + '今日油价',
            content: notifyContent + '\n' + notifyBody,
            icon: 'fuelpump',
            'icon-color': '#FFCD00'
        };
    } else {
        body = {
            title: title,
            content: notifyContent + '\n' + notifyBody,
            icon: 'oilcan',
            backgroundColor: '#FFCD00'
        };
    }

    if ($.isSurge() || $.isStash()) {
        $.done(body);
    } else {
        $.done();
    }
}

// 执行
main().catch(function (e) {
    console.log('');
    console.log('========== 油价获取失败 ==========');
    console.log(e.message);

    $.msg(
        '❌今日油价获取失败',
        e.message,
        '请查看 Loon 日志排查接口问题'
    );

    $.done();
});


/*********************************
 * Env 环境代码
 * Loon / Surge / Stash / QX
 *********************************/

function Env(t, e) {

    return new class {
        constructor(t, e) {
            this.name = t;
            this.startTime = Date.now();
            this.isMute = false;
            Object.assign(this, e);
            this.log('🔔' + this.name + ' 开始执行');
        }

        getEnv() {
            if (typeof $environment !== 'undefined' &&
                $environment['surge-version']) return 'Surge';

            if (typeof $environment !== 'undefined' &&
                $environment['stash-version']) return 'Stash';

            if (typeof $task !== 'undefined') return 'Quantumult X';

            if (typeof $loon !== 'undefined') return 'Loon';

            if (typeof $rocket !== 'undefined') return 'Shadowrocket';

            return 'Loon';
        }

        isSurge() {
            return this.getEnv() === 'Surge';
        }

        isStash() {
            return this.getEnv() === 'Stash';
        }

        isLoon() {
            return this.getEnv() === 'Loon';
        }

        getjson(key, fallback) {
            let value = this.getdata(key);

            if (value) {
                try {
                    return JSON.parse(value);
                } catch (e) {
                    this.log('BoxJS配置解析失败：' + e);
                }
            }

            return fallback;
        }

        getdata(key) {
            switch (this.getEnv()) {
                case 'Surge':
                case 'Loon':
                case 'Stash':
                case 'Shadowrocket':
                    return $persistentStore.read(key);

                case 'Quantumult X':
                    return $prefs.valueForKey(key);

                default:
                    return null;
            }
        }

        setdata(value, key) {
            switch (this.getEnv()) {
                case 'Surge':
                case 'Loon':
                case 'Stash':
                case 'Shadowrocket':
                    return $persistentStore.write(value, key);

                case 'Quantumult X':
                    return $prefs.setValueForKey(value, key);

                default:
                    return false;
            }
        }

        get(option, callback) {
            switch (this.getEnv()) {
                case 'Quantumult X':
                    $task.fetch(option).then(response => {
                        callback(
                            null,
                            {
                                statusCode: response.statusCode,
                                status: response.statusCode,
                                headers: response.headers,
                                body: response.body
                            },
                            response.body
                        );
                    }).catch(error => {
                        callback(error);
                    });
                    break;

                default:
                    $httpClient.get(option, (error, response, data) => {
                        if (!error && response) {
                            response.body = data;
                            response.statusCode =
                                response.status || response.statusCode;
                        }

                        callback(error, response, data);
                    });
                    break;
            }
        }

        msg(title, subtitle = '', body = '', options) {
            if (this.isMute) return;

            switch (this.getEnv()) {
                case 'Quantumult X':
                    $notify(title, subtitle, body, options);
                    break;

                default:
                    $notification.post(title, subtitle, body, options);
                    break;
            }
        }

        log(...args) {
            console.log(args.join('\n'));
        }

        done(data = {}) {
            this.log(
                '🔔' + this.name +
                ' 执行结束，用时 ' +
                ((Date.now() - this.startTime) / 1000) +
                ' 秒'
            );

            $done(data);
        }

    }(t, e);
}