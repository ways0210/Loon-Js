/**
 # 双色球开奖信息
 数据来源 ===>> [中彩网](http://m.zhcw.com)

 脚本兼容: QuantumultX, Surge, Loon, JSBox, Node.js
 ============QuantumultX==============
 [task_local]
 10 7 * * 1,3,5 https://raw.githubusercontent.com/gxggxl/QuantumultX/master/Script/FSQ.js, tag=双色球开奖信息, enabled=true

 ## ⚠️【免责声明】
 - 1、此脚本仅用于学习研究，不保证其合法性、准确性、有效性，请根据情况自行判断，本人对此不承担任何保证责任。
 - 2、由于此脚本仅用于学习研究，您必须在下载后 24 小时内将所有内容从您的计算机或手机或任何存储设备中完全删除，若违反规定引起任何事件本人对此均不负责。
 - 3、请勿将此脚本用于任何商业或非法目的，若违反规定请自行对此负责。
 - 4、此脚本涉及应用与本人无关，本人对因此引起的任何隐私泄漏或其他后果不承担任何责任。
 - 5、本人对任何脚本引发的问题概不负责，包括但不限于由脚本错误引起的任何损失和损害。
 - 6、如果任何单位或个人认为此脚本可能涉嫌侵犯其权利，应及时通知并提供身份证明，所有权证明，我们将在收到认证文件确认后删除此脚本。
 - 7、所有直接或间接使用、查看此脚本的人均应该仔细阅读此声明。本人保留随时更改或补充此声明的权利。一旦您使用或复制了此脚本，即视为您已接受此免责声明。
 *
 */

const $ = new Env('双色球开奖信息');
const notify = $.isNode() ? require('./sendNotify') : '';
const OLD = true;//往期开奖信息 true为开启，false为关闭
const Tip = true;//手机通知样式精简
let newTipInfo = "", newDateInfo = "", msg = "数据来源 ===>> [中彩网](http://m.zhcw.com)\n";
const header = {
    'Accept-Encoding': `gzip, deflate`,
    'Connection': `keep-alive`,
    'Referer': `http://m.zhcw.com/kaijiang/index.jsp?lottery=FC_SSQ`,
    'Accept': `application/json, text/javascript, */*; q=0.01`,
    'Host': `m.zhcw.com`,
    'User-Agent': `Mozilla/5.0 (iPhone; CPU iPhone OS 14_5_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.1 Mobile/15E148 Safari/604.1`,
    'Accept-Language': `zh-cn`,
    'X-Requested-With': `XMLHttpRequest`
}

let timeZone = new Date().getTimezoneOffset() / 60;
let timestamp = Date.now() + (8 + timeZone) * 60 * 60 * 1000;
let bjTime = new Date(timestamp).toLocaleString('zh', {hour12: false, timeZoneName: 'long'});

!(async () => {
    console.log(`\n====== 脚本执行 ${bjTime} ======\n`);
    await newFSQInfo()
    await ringInfo()
    await showMsg()
})()
    .catch((e) => {
        $.logErr(e)
    })
    .finally(() => {
        $.done()
    })

function newFSQInfo(timeout = 0) {
    return new Promise((resolve) => {
        // 中国福彩网新版开奖接口：先访问开奖页取得会话 Cookie，再请求 JSON 数据。
        const cacheBust = Date.now();
        const pageUrl = "https://www.cwl.gov.cn/ygkj/wqkjgg/ssq/?_=" + cacheBust;
        const apiUrl = "https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=ssq&issueCount=5&pageNo=1&pageSize=5&systemType=PC&_=" + cacheBust;
        const cwlHeader = {
            "Accept": "application/json, text/javascript, */*; q=0.01",
            "Referer": pageUrl,
            "User-Agent": header["User-Agent"],
            "X-Requested-With": "XMLHttpRequest",
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0"
        };

        const getCookie = (resp) => {
            const hs = (resp && resp.headers) || {};
            let setCookie = hs["Set-Cookie"] || hs["set-cookie"] || hs["SET-COOKIE"] || "";
            if (Array.isArray(setCookie)) setCookie = setCookie.join("; ");
            return String(setCookie).split(/,(?=[^;,]+=)/).map(v => v.split(";")[0].trim()).filter(Boolean).join("; ");
        };

        $.get({url: pageUrl, headers: cwlHeader}, (pageErr, pageResp) => {
            const cookie = getCookie(pageResp);
            const apiHeaders = Object.assign({}, cwlHeader);
            if (cookie) apiHeaders.Cookie = cookie;

            $.get({url: apiUrl, headers: apiHeaders}, (err, resp, data) => {
                try {
                    if (err) throw new Error("中国福彩网开奖接口请求失败：" + err);
                    if (!data) throw new Error("中国福彩网开奖接口返回空内容");
                    const result = JSON.parse(data);
                    const dArr = Array.isArray(result.result) ? result.result : [];

                    if (!dArr.length) {
                        throw new Error("中国福彩网未返回开奖记录，接口可能暂时限制访问");
                    }

                    dArr.forEach((elem, i) => {
                        const issue = elem.code || elem.kjIssue || "";
                        const date = elem.date || elem.kjdate || "";
                        const red = elem.red || elem.kjznum || "";
                        const blue = elem.blue || elem.kjtnum || "";
                        if (!issue || !red || !blue) return;

                        if (i > 0 && OLD == false) return;
                        const label = i === 0 ? "最新开奖信息" : "往期开奖信息";
                        console.log("开奖日期：" + date);
                        console.log("开奖期数：" + issue);
                        console.log("开奖信息：红球：" + red + " 蓝球：" + blue);
                        msg += "\n【双色球】===> " + label + "\n【开奖期数】：" + issue
                            + " 日期：" + date + "\n【开奖信息】：红：" + red + " 蓝：" + blue + "\n";

                        if (i === 0) {
                            newDateInfo = "【开奖期数】：" + issue + " 日期：" + date;
                            newTipInfo = "【开奖信息】：红：" + red + " 蓝：" + blue + "\n";
                        }
                    });

                    if (!newDateInfo) throw new Error("开奖数据字段不完整，未生成最新开奖信息");
                } catch (e) {
                    $.logErr(e, resp);
                    newDateInfo = "开奖数据暂不可用";
                    newTipInfo = "请稍后重试，或检查中国福彩网接口";
                    msg += "\n【开奖信息】：获取失败，请稍后重试。\n";
                } finally {
                    resolve();
                }
            }, timeout);
        }, timeout);
    });
}

function ringInfo(timeout = 0) {
    return new Promise((resolve) => {
        let url = {
            url: "http://m.zhcw.com/clienth5.do?transactionType=8010&busiCode=300109&cache=yes&src=0000100001%7C6000003060",
            headers: header,
            body: ``,
        }
        $.post(url, async (err, resp, data) => {
            try {
                if (err) throw new Error("擂台热码请求失败：" + err);
                const result = JSON.parse(data);
                const issueNo = String(result.issueNo || "");
                const currentYear = new Date().getFullYear();
                console.log("【擂台热码】");
                if (!/^\d{7}$/.test(issueNo) || Number(issueNo.slice(0, 4)) < currentYear) {
                    console.log("擂台热码接口数据疑似过期，已跳过旧数据：" + (issueNo || "无期号"));
                    msg += "\n【擂台热码】：接口数据疑似过期，暂不展示。\n";
                    newTipInfo += "【擂台热码】：接口数据疑似过期，暂不展示。";
                } else {
                    console.log("下期期数：" + issueNo);
                    console.log("擂台热码：" + (result.codeContent || "--"));
                    const hotText = result.codeContent || "--";
                    const suffix = result.isNew == "Y" ? "" : "[未更新]";
                    msg += "\n【下期热码】：" + hotText + suffix;
                    newTipInfo += "【下期热码】：" + hotText + suffix;
                }
            } catch (e) {
                $.logErr(e, resp);
                msg += "\n【擂台热码】：获取失败。";
                newTipInfo += "【擂台热码】：获取失败。";
            } finally {
                resolve();
            }
        }, timeout);
    });
}

//通知模块
async function showMsg() {
    if ($.isNode()) await notify.sendNotify($.name, msg + `\n\n====== 脚本执行 ${bjTime} ======\n`)
    if (Tip === true) {
        $.msg($.name, newDateInfo, newTipInfo)
    } else {
        $.msg($.name, "双色球", msg + `\n\n====== 脚本执行 ${bjTime} ======\n`)
    }
}

function Env(name, opts) {
    class Http {
        constructor(env) {
            this.env = env
        }

        send(opts, method = 'GET') {
            opts = typeof opts === 'string' ? {url: opts} : opts
            let sender = this.get
            if (method === 'POST') {
                sender = this.post
            }
            return new Promise((resolve, reject) => {
                sender.call(this, opts, (err, resp, body) => {
                    if (err) reject(err)
                    else resolve(resp)
                })
            })
        }

        get(opts) {
            return this.send.call(this.env, opts)
        }

        post(opts) {
            return this.send.call(this.env, opts, 'POST')
        }
    }

    return new (class {
        constructor(name, opts) {
            this.name = name
            this.http = new Http(this)
            this.data = null
            this.dataFile = 'box.dat'
            this.logs = []
            this.isMute = false
            this.isNeedRewrite = false
            this.logSeparator = '\n'
            this.startTime = new Date().getTime()
            Object.assign(this, opts)
            this.log('', `🔔${this.name}, 开始!`)
        }

        isNode() {
            return 'undefined' !== typeof module && !!module.exports
        }

        isQuanX() {
            return 'undefined' !== typeof $task
        }

        isSurge() {
            return 'undefined' !== typeof $httpClient && 'undefined' === typeof $loon
        }

        isLoon() {
            return 'undefined' !== typeof $loon
        }

        isShadowrocket() {
            return 'undefined' !== typeof $rocket
        }

        toObj(str, defaultValue = null) {
            try {
                return JSON.parse(str)
            } catch {
                return defaultValue
            }
        }

        toStr(obj, defaultValue = null) {
            try {
                return JSON.stringify(obj)
            } catch {
                return defaultValue
            }
        }

        getjson(key, defaultValue) {
            let json = defaultValue
            const val = this.getdata(key)
            if (val) {
                try {
                    json = JSON.parse(this.getdata(key))
                } catch {
                }
            }
            return json
        }

        setjson(val, key) {
            try {
                return this.setdata(JSON.stringify(val), key)
            } catch {
                return false
            }
        }

        getScript(url) {
            return new Promise((resolve) => {
                this.get({url}, (err, resp, body) => resolve(body))
            })
        }

        runScript(script, runOpts) {
            return new Promise((resolve) => {
                let httpapi = this.getdata('@chavy_boxjs_userCfgs.httpapi')
                httpapi = httpapi ? httpapi.replace(/\n/g, '').trim() : httpapi
                let httpapi_timeout = this.getdata('@chavy_boxjs_userCfgs.httpapi_timeout')
                httpapi_timeout = httpapi_timeout ? httpapi_timeout * 1 : 20
                httpapi_timeout = runOpts && runOpts.timeout ? runOpts.timeout : httpapi_timeout
                const [key, addr] = httpapi.split('@')
                const opts = {
                    url: `http://${addr}/v1/scripting/evaluate`,
                    body: {script_text: script, mock_type: 'cron', timeout: httpapi_timeout},
                    headers: {'X-Key': key, 'Accept': '*/*'}
                }
                this.post(opts, (err, resp, body) => resolve(body))
            }).catch((e) => this.logErr(e))
        }

        loaddata() {
            if (this.isNode()) {
                this.fs = this.fs ? this.fs : require('fs')
                this.path = this.path ? this.path : require('path')
                const curDirDataFilePath = this.path.resolve(this.dataFile)
                const rootDirDataFilePath = this.path.resolve(process.cwd(), this.dataFile)
                const isCurDirDataFile = this.fs.existsSync(curDirDataFilePath)
                const isRootDirDataFile = !isCurDirDataFile && this.fs.existsSync(rootDirDataFilePath)
                if (isCurDirDataFile || isRootDirDataFile) {
                    const datPath = isCurDirDataFile ? curDirDataFilePath : rootDirDataFilePath
                    try {
                        return JSON.parse(this.fs.readFileSync(datPath))
                    } catch (e) {
                        return {}
                    }
                } else return {}
            } else return {}
        }

        writedata() {
            if (this.isNode()) {
                this.fs = this.fs ? this.fs : require('fs')
                this.path = this.path ? this.path : require('path')
                const curDirDataFilePath = this.path.resolve(this.dataFile)
                const rootDirDataFilePath = this.path.resolve(process.cwd(), this.dataFile)
                const isCurDirDataFile = this.fs.existsSync(curDirDataFilePath)
                const isRootDirDataFile = !isCurDirDataFile && this.fs.existsSync(rootDirDataFilePath)
                const jsondata = JSON.stringify(this.data)
                if (isCurDirDataFile) {
                    this.fs.writeFileSync(curDirDataFilePath, jsondata)
                } else if (isRootDirDataFile) {
                    this.fs.writeFileSync(rootDirDataFilePath, jsondata)
                } else {
                    this.fs.writeFileSync(curDirDataFilePath, jsondata)
                }
            }
        }

        lodash_get(source, path, defaultValue = undefined) {
            const paths = path.replace(/\[(\d+)\]/g, '.$1').split('.')
            let result = source
            for (const p of paths) {
                result = Object(result)[p]
                if (result === undefined) {
                    return defaultValue
                }
            }
            return result
        }

        lodash_set(obj, path, value) {
            if (Object(obj) !== obj) return obj
            if (!Array.isArray(path)) path = path.toString().match(/[^.[\]]+/g) || []
            path
                .slice(0, -1)
                .reduce((a, c, i) => (Object(a[c]) === a[c] ? a[c] : (a[c] = Math.abs(path[i + 1]) >> 0 === +path[i + 1] ? [] : {})), obj)[
                path[path.length - 1]
                ] = value
            return obj
        }

        getdata(key) {
            let val = this.getval(key)
            // 如果以 @
            if (/^@/.test(key)) {
                const [, objkey, paths] = /^@(.*?)\.(.*?)$/.exec(key)
                const objval = objkey ? this.getval(objkey) : ''
                if (objval) {
                    try {
                        const objedval = JSON.parse(objval)
                        val = objedval ? this.lodash_get(objedval, paths, '') : val
                    } catch (e) {
                        val = ''
                    }
                }
            }
            return val
        }

        setdata(val, key) {
            let issuc = false
            if (/^@/.test(key)) {
                const [, objkey, paths] = /^@(.*?)\.(.*?)$/.exec(key)
                const objdat = this.getval(objkey)
                const objval = objkey ? (objdat === 'null' ? null : objdat || '{}') : '{}'
                try {
                    const objedval = JSON.parse(objval)
                    this.lodash_set(objedval, paths, val)
                    issuc = this.setval(JSON.stringify(objedval), objkey)
                } catch (e) {
                    const objedval = {}
                    this.lodash_set(objedval, paths, val)
                    issuc = this.setval(JSON.stringify(objedval), objkey)
                }
            } else {
                issuc = this.setval(val, key)
            }
            return issuc
        }

        getval(key) {
            if (this.isSurge() || this.isLoon()) {
                return $persistentStore.read(key)
            } else if (this.isQuanX()) {
                return $prefs.valueForKey(key)
            } else if (this.isNode()) {
                this.data = this.loaddata()
                return this.data[key]
            } else {
                return (this.data && this.data[key]) || null
            }
        }

        setval(val, key) {
            if (this.isSurge() || this.isLoon()) {
                return $persistentStore.write(val, key)
            } else if (this.isQuanX()) {
                return $prefs.setValueForKey(val, key)
            } else if (this.isNode()) {
                this.data = this.loaddata()
                this.data[key] = val
                this.writedata()
                return true
            } else {
                return (this.data && this.data[key]) || null
            }
        }

        initGotEnv(opts) {
            this.got = this.got ? this.got : require('got')
            this.cktough = this.cktough ? this.cktough : require('tough-cookie')
            this.ckjar = this.ckjar ? this.ckjar : new this.cktough.CookieJar()
            if (opts) {
                opts.headers = opts.headers ? opts.headers : {}
                if (undefined === opts.headers.Cookie && undefined === opts.cookieJar) {
                    opts.cookieJar = this.ckjar
                }
            }
        }

        get(opts, callback = () => {
        }) {
            if (opts.headers) {
                delete opts.headers['Content-Type']
                delete opts.headers['Content-Length']
            }
            if (this.isSurge() || this.isLoon()) {
                if (this.isSurge() && this.isNeedRewrite) {
                    opts.headers = opts.headers || {}
                    Object.assign(opts.headers, {'X-Surge-Skip-Scripting': false})
                }
                $httpClient.get(opts, (err, resp, body) => {
                    if (!err && resp) {
                        resp.body = body
                        resp.statusCode = resp.status
                    }
                    callback(err, resp, body)
                })
            } else if (this.isQuanX()) {
                if (this.isNeedRewrite) {
                    opts.opts = opts.opts || {}
                    Object.assign(opts.opts, {hints: false})
                }
                $task.fetch(opts).then(
                    (resp) => {
                        const {statusCode: status, statusCode, headers, body} = resp
                        callback(null, {status, statusCode, headers, body}, body)
                    },
                    (err) => callback(err)
                )
            } else if (this.isNode()) {
                this.initGotEnv(opts)
                this.got(opts)
                    .on('redirect', (resp, nextOpts) => {
                        try {
                            if (resp.headers['set-cookie']) {
                                const ck = resp.headers['set-cookie'].map(this.cktough.Cookie.parse).toString()
                                if (ck) {
                                    this.ckjar.setCookieSync(ck, null)
                                }
                                nextOpts.cookieJar = this.ckjar
                            }
                        } catch (e) {
                            this.logErr(e)
                        }
                        // this.ckjar.setCookieSync(resp.headers['set-cookie'].map(Cookie.parse).toString())
                    })
                    .then(
                        (resp) => {
                            const {statusCode: status, statusCode, headers, body} = resp
                            callback(null, {status, statusCode, headers, body}, body)
                        },
                        (err) => {
                            const {message: error, response: resp} = err
                            callback(error, resp, resp && resp.body)
                        }
                    )
            }
        }

        post(opts, callback = () => {
        }) {
            const method = opts.method ? opts.method.toLocaleLowerCase() : 'post'
            // 如果指定了请求体, 但没指定`Content-Type`, 则自动生成
            if (opts.body && opts.headers && !opts.headers['Content-Type']) {
                opts.headers['Content-Type'] = 'application/x-www-form-urlencoded'
            }
            if (opts.headers) delete opts.headers['Content-Length']
            if (this.isSurge() || this.isLoon()) {
                if (this.isSurge() && this.isNeedRewrite) {
                    opts.headers = opts.headers || {}
                    Object.assign(opts.headers, {'X-Surge-Skip-Scripting': false})
                }
                $httpClient[method](opts, (err, resp, body) => {
                    if (!err && resp) {
                        resp.body = body
                        resp.statusCode = resp.status
                    }
                    callback(err, resp, body)
                })
            } else if (this.isQuanX()) {
                opts.method = method
                if (this.isNeedRewrite) {
                    opts.opts = opts.opts || {}
                    Object.assign(opts.opts, {hints: false})
                }
                $task.fetch(opts).then(
                    (resp) => {
                        const {statusCode: status, statusCode, headers, body} = resp
                        callback(null, {status, statusCode, headers, body}, body)
                    },
                    (err) => callback(err)
                )
            } else if (this.isNode()) {
                this.initGotEnv(opts)
                const {url, ..._opts} = opts
                this.got[method](url, _opts).then(
                    (resp) => {
                        const {statusCode: status, statusCode, headers, body} = resp
                        callback(null, {status, statusCode, headers, body}, body)
                    },
                    (err) => {
                        const {message: error, response: resp} = err
                        callback(error, resp, resp && resp.body)
                    }
                )
            }
        }

        /**
         *
         * 示例:$.time('yyyy-MM-dd qq HH:mm:ss.S')
         *    :$.time('yyyyMMddHHmmssS')
         *    y:年 M:月 d:日 q:季 H:时 m:分 s:秒 S:毫秒
         *    其中y可选0-4位占位符、S可选0-1位占位符，其余可选0-2位占位符
         * @param {string} fmt 格式化参数
         * @param {number} 可选: 根据指定时间戳返回格式化日期
         *
         */
        time(fmt, ts = null) {
            const date = ts ? new Date(ts) : new Date()
            let o = {
                'M+': date.getMonth() + 1,
                'd+': date.getDate(),
                'H+': date.getHours(),
                'm+': date.getMinutes(),
                's+': date.getSeconds(),
                'q+': Math.floor((date.getMonth() + 3) / 3),
                'S': date.getMilliseconds()
            }
            if (/(y+)/.test(fmt)) fmt = fmt.replace(RegExp.$1, (date.getFullYear() + '').substr(4 - RegExp.$1.length))
            for (let k in o)
                if (new RegExp('(' + k + ')').test(fmt))
                    fmt = fmt.replace(RegExp.$1, RegExp.$1.length == 1 ? o[k] : ('00' + o[k]).substr(('' + o[k]).length))
            return fmt
        }

        /**
         * 系统通知
         *
         * > 通知参数: 同时支持 QuanX 和 Loon 两种格式, EnvJs根据运行环境自动转换, Surge 环境不支持多媒体通知
         *
         * 示例:
         * $.msg(title, subt, desc, 'twitter://')
         * $.msg(title, subt, desc, { 'open-url': 'twitter://', 'media-url': 'https://github.githubassets.com/images/modules/open_graph/github-mark.png' })
         * $.msg(title, subt, desc, { 'open-url': 'https://bing.com', 'media-url': 'https://github.githubassets.com/images/modules/open_graph/github-mark.png' })
         *
         * @param {*} title 标题
         * @param {*} subt 副标题
         * @param {*} desc 通知详情
         * @param {*} opts 通知参数
         *
         */
        msg(title = name, subt = '', desc = '', opts) {
            const toEnvOpts = (rawopts) => {
                if (!rawopts) return rawopts
                if (typeof rawopts === 'string') {
                    if (this.isLoon()) return rawopts
                    else if (this.isQuanX()) return {'open-url': rawopts}
                    else if (this.isSurge()) return {url: rawopts}
                    else return undefined
                } else if (typeof rawopts === 'object') {
                    if (this.isLoon()) {
                        let openUrl = rawopts.openUrl || rawopts.url || rawopts['open-url']
                        let mediaUrl = rawopts.mediaUrl || rawopts['media-url']
                        return {openUrl, mediaUrl}
                    } else if (this.isQuanX()) {
                        let openUrl = rawopts['open-url'] || rawopts.url || rawopts.openUrl
                        let mediaUrl = rawopts['media-url'] || rawopts.mediaUrl
                        return {'open-url': openUrl, 'media-url': mediaUrl}
                    } else if (this.isSurge()) {
                        let openUrl = rawopts.url || rawopts.openUrl || rawopts['open-url']
                        return {url: openUrl}
                    }
                } else {
                    return undefined
                }
            }
            if (!this.isMute) {
                if (this.isSurge() || this.isLoon()) {
                    $notification.post(title, subt, desc, toEnvOpts(opts))
                } else if (this.isQuanX()) {
                    $notify(title, subt, desc, toEnvOpts(opts))
                }
            }
            if (!this.isMuteLog) {
                let logs = ['', '==============📣系统通知📣==============']
                logs.push(title)
                subt ? logs.push(subt) : ''
                desc ? logs.push(desc) : ''
                console.log(logs.join('\n'))
                this.logs = this.logs.concat(logs)
            }
        }

        log(...logs) {
            if (logs.length > 0) {
                this.logs = [...this.logs, ...logs]
            }
            console.log(logs.join(this.logSeparator))
        }

        logErr(err, msg) {
            const isPrintSack = !this.isSurge() && !this.isQuanX() && !this.isLoon()
            if (!isPrintSack) {
                this.log('', `❗️${this.name}, 错误!`, err)
            } else {
                this.log('', `❗️${this.name}, 错误!`, err.stack)
            }
        }

        wait(time) {
            return new Promise((resolve) => setTimeout(resolve, time))
        }

        done(val = {}) {
            const endTime = new Date().getTime()
            const costTime = (endTime - this.startTime) / 1000
            this.log('', `🔔${this.name}, 结束! 🕛 ${costTime} 秒`)
            this.log()
            if (this.isSurge() || this.isQuanX() || this.isLoon()) {
                $done(val)
            }
        }
    })(name, opts)
}