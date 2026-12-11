/*
顺丰速运签到脚本  延续@chavyleung 大佬源码

原作者仓库：https://github.com/chavyleung/scripts/tree/master/sfexpress

新维护仓库：https://github.com/ways0210/Loon-Js/tree/master/js/sfexpress

插件/重写：
https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/sfexpress/sfck.js

使用方法：打开顺丰App → 我 → 左上角“积分”提示会话成功即可。具体使用方法请参考仓库说明。

源码支持 QX Loon Surge

目前修复后测试仅 Loon 能用，具体自行测试。

其它代理使用请自行适配，不提供任何帮助 ！！！

更新时间：2026.12.11
修复连续签到状态不在为7天后从1开始 
修复后显示实际天数

*/

const $ = new Env('📦顺丰速运')
$.KEY_login = 'chavy_login_sfexpress'

!(async () => {
  $.tasks = []
  $.taskQueryError = ''
  $.continuousSign = null
  $.continuousSignError = ''
  $.continuousDays = null
  $.pointsBefore = null
  $.currentPoints = null
  $.todayPoints = null
  $.completedTaskCount = 0

  // 原有登录流程
  await loginapp()
  await $.wait(1000)
  await loginweb()
  await $.wait(1000)

  // 记录签到和任务处理前的积分，用于统计本次运行实际领取的积分
  $.pointsBefore = await queryTotalPoints()

  // 每日签到：优先读取服务器真实连续签到天数
  try {
    const today = await queryTodaySign()

    if (today && today.success && today.obj) {
      $.continuousDays = today.obj.dayCount

      if (today.obj.signed) {
        $.continuousSign = today
        $.continuousSignStatus = '❗️重复签到❗️'
      } else {
        await signContinuous()
        const result = $.continuousSign || {}
        if (result.success === true) {
          $.continuousDays =
            result.obj && result.obj.dayCount != null
              ? result.obj.dayCount
              : $.continuousDays
          $.continuousSignStatus = '🎉签到成功🎉'
        } else if (String(result.errorCode) === '3400002') {
          $.continuousSignStatus = '❗️重复签到❗️'
        } else {
          $.continuousSignStatus =
            result.errorMessage || '签到结果未知'
        }
      }
    } else {
      $.log('连续签到状态查询失败，尝试执行签到接口')
      await signContinuous()
      const result = $.continuousSign || {}
      $.continuousDays =
        result.obj && result.obj.dayCount != null
          ? result.obj.dayCount
          : null

      if (result.success === true) {
        $.continuousSignStatus = '🎉签到成功🎉'
      } else if (String(result.errorCode) === '3400002') {
        $.continuousSignStatus = '❗️重复签到❗️'
      } else {
        $.continuousSignStatus =
          result.errorMessage || '签到结果未知'
      }
    }
  } catch (e) {
    $.continuousSignError = e.message || String(e)
    $.continuousSignStatus = '执行异常'
    $.log(`连续签到异常：${$.continuousSignError}`)
  }

  await $.wait(1000)

  // 原有任务签到
  await sign()
  await $.wait(1000)

  // 原有每日任务
  try {
    await signDailyTasks()
  } catch (e) {
    $.taskQueryError = e.message || String(e)
    $.log(`每日任务处理异常：${$.taskQueryError}`)
  }

  // 任务全部处理后重新查询积分余额，并统计本次运行获得的积分
  $.currentPoints = await queryTotalPoints()
  if ($.pointsBefore != null && $.currentPoints != null) {
    $.todayPoints = Math.max(0, $.currentPoints - $.pointsBefore)
  }
  $.completedTaskCount = getCompletedTaskCount()

  $.log(
    `当前积分：${$.currentPoints == null ? '未知' : $.currentPoints}  今日领取：${$.todayPoints == null ? '未知' : $.todayPoints + '积分'}`
  )

  showmsg()
})()
  .catch(e => {
    $.logErr(e)
    $.msg('顺丰速运', '执行失败', e.message || String(e))
  })
  .finally(() => $.done())

// JSON解析及错误检查
function parseResponse(resp, apiName) {
  if (!resp || typeof resp.body !== 'string' || !resp.body.trim()) {
    throw new Error(`${apiName}：服务器返回空数据`)
  }

  try {
    return JSON.parse(resp.body)
  } catch (e) {
    throw new Error(`${apiName}：返回内容不是有效JSON：${resp.body.slice(0, 300)}`)
  }
}

// APP登录
function loginapp() {
  const loginOpts = $.getjson($.KEY_login)

  if (!loginOpts || typeof loginOpts !== 'object') {
    throw new Error('未读取到顺丰登录配置，请检查 chavy_login_sfexpress')
  }

  loginOpts.headers = loginOpts.headers || {}
  delete loginOpts.headers.Cookie

  return $.http.post(loginOpts).then(resp => {
    $.login = parseResponse(resp, 'APP登录')

    if (!$.login || !$.login.obj || !$.login.obj.sign) {
      throw new Error(
        `APP登录失败：${$.login && ($.login.errorMessage || $.login.message) || '未取得登录sign'}`
      )
    }
  })
}

// 网页登录
function loginweb() {
  const sign = encodeURIComponent($.login.obj.sign)

  const loginOpts = {
    url: `https://mcs-mimp-web.sf-express.com/mcs-mimp/share/app/shareRedirect?sign=${sign}&source=SFAPP&bizCode=647@RnlvejM1R3VTSVZ6d3BNaXJxRFpOUVVtQkp0ZnFpNDBKdytobm5TQWxMeHpVUXVrVzVGMHVmTU5BVFA1bXlwcw==`
  }

  return $.http.get(loginOpts)
}

// ==========================================
// 每日签到 
// 复用原有 loginapp + loginweb 登录会话
// 不单独使用抓包获取的短效 Cookie
// ==========================================
// ==========================================
// 每日签到
// ==========================================
// 查询服务器今日签到状态及真实连续签到天数
function queryTodaySign() {
  return $.http.post({
    url: 'https://mcs-mimp-web.sf-express.com/mcs-mimp/commonPost/~memberNonactivity~integralSignV2Service~getTodaySign',
    body: JSON.stringify({}),
    headers: {
      'Content-Type': 'application/json'
    }
  }).then(resp => parseResponse(resp, '连续签到状态查询'))
}

// 查询当前积分余额
function queryTotalPoints() {
  return $.http.post({
    url: 'https://mcs-mimp-web.sf-express.com/mcs-mimp/commonPost/~memberNonactivity~integralTaskStrategyService~queryPointTaskAndSignFromES',
    body: JSON.stringify({
      channelType: '1'
    }),
    headers: {
      'Content-Type': 'application/json'
    }
  }).then(resp => {
    const data = parseResponse(resp, '当前积分查询')
    if (data && data.success && data.obj && data.obj.totalPoint != null) {
      return Number(data.obj.totalPoint)
    }
    $.log(`当前积分查询失败：${data && (data.errorMessage || data.message) || '未返回totalPoint'}`)
    return null
  }).catch(e => {
    $.log(`当前积分查询异常：${e.message || String(e)}`)
    return null
  })
}

// 统计已完成或已领取积分的任务数量
function getCompletedTaskCount() {
  return ($.tasks || []).filter(task =>
    task && (
      task.status === 3 ||
      task.result === '成功' ||
      task.result === '积分已领取！'
    )
  ).length
}

// 每日签到
function signContinuous() {
  return $.http.post({
    url: 'https://mcs-mimp-web.sf-express.com/mcs-mimp/commonPost/~memberNonactivity~integralSignV2Service~sign',
    body: JSON.stringify({
      tab: 2
    }),
    headers: {
      'Content-Type': 'application/json'
    }
  }).then(resp => {
    $.continuousSign = parseResponse(resp, '每日签到')

    const result = $.continuousSign || {}

    if (result.success === true) {
      $.continuousSignStatus = '🎉签到成功🎉'
    } else if (String(result.errorCode) === '3400002') {
      $.continuousSignStatus = '❗️重复签到❗️'
    } else {
      $.continuousSignStatus =
        result.errorMessage || '签到结果未知'
    }
  })
}

// 每日签到
function sign() {
  const signOpts = {
    url: 'https://mcs-mimp-web.sf-express.com/mcs-mimp/commonPost/~memberNonactivity~integralTaskSignPlusService~automaticSignFetchPackage',
    body: JSON.stringify({
      comeFrom: 'vioin',
      channelFrom: 'SFAPP'
    }),
    headers: {
      'Content-Type': 'application/json'
    }
  }

  return $.http.post(signOpts).then(resp => {
    $.sign = parseResponse(resp, '每日签到')
  })
}

// 查询每日任务
function queryDailyTask() {
  return $.http.post({
    url: 'https://mcs-mimp-web.sf-express.com/mcs-mimp/commonPost/~memberNonactivity~integralTaskStrategyService~queryPointTaskAndSignFromES',
    body: JSON.stringify({
      channelType: '1'
    }),
    headers: {
      'Content-Type': 'application/json'
    }
  }).then(resp => {
    const data = parseResponse(resp, '每日任务查询')

    // 兼容不同返回结构
    const candidates = [
      data && data.obj && data.obj.taskTitleLevels,
      data && data.data && data.data.obj && data.data.obj.taskTitleLevels,
      data && data.data && data.data.taskTitleLevels,
      data && data.taskTitleLevels
    ]

    const taskList = candidates.find(item => Array.isArray(item))

    if (!taskList) {
      const reason = data && (
        data.errorMessage ||
        data.message ||
        data.msg
      )

      $.taskQueryError =
        `每日任务接口未返回taskTitleLevels。` +
        `${reason ? `服务器提示：${reason}；` : ''}` +
        `返回内容：${JSON.stringify(data).slice(0, 700)}`

      $.tasks = []
      $.log($.taskQueryError)
      return
    }

    $.tasks = taskList
  })
}

// 每日任务处理
async function signDailyTasks() {
  await queryDailyTask()

  if (!Array.isArray($.tasks) || $.tasks.length === 0) {
    return
  }

  for (let i = 0; i < $.tasks.length; i++) {
    const task = $.tasks[i]

    if (!task || typeof task !== 'object') continue

    if (task.status === 1) {
      await getPoint(task)
    } else if (task.status === 2) {
      await doTask(task)
      await getPoint(task)
    } else if (task.status === 3) {
      task.result = '积分已领取！'
    } else {
      task.result = '状态未知'
    }
  }
}

// 完成任务
function doTask(task) {
  return $.http.post({
    url: 'https://mcs-mimp-web.sf-express.com/mcs-mimp/commonRoutePost/memberEs/taskRecord/finishTask',
    body: JSON.stringify({
      taskCode: task.taskCode
    }),
    headers: {
      'Content-Type': 'application/json'
    }
  })
}

// 领取积分
function getPoint(task) {
  return $.http.post({
    url: 'https://mcs-mimp-web.sf-express.com/mcs-mimp/commonPost/~memberNonactivity~integralTaskStrategyService~fetchIntegral',
    body: JSON.stringify({
      strategyId: task.strategyId,
      taskId: task.taskId,
      taskCode: task.taskCode,
      channelType: '1'
    }),
    headers: {
      'Content-Type': 'application/json'
    }
  }).then(resp => {
    const data = parseResponse(resp, '积分领取')
    task.result = data.success ? '成功' : (data.errorMessage || '领取失败')
  })
}

// ==========================================
// 统一消息通知
// ==========================================
function showmsg() {
  const signData = $.sign || {}
  const signObj = signData.obj || {}
  const success = signData.success === true

  // 通知副标题：任务签到
  $.subt = '任务签到：' + (
    success
      ? (signObj.hasFinishSign
          ? '❗️重复签到❗️'
          : '🎉签到成功🎉')
      : 'Cookie已失效请重新获取❌'
  )

  // 通知正文
  $.desc = []

  // 每日签到结果
  $.desc.push(
    '每日签到：' +
    ($.continuousSignStatus || '未取得签到结果')
  )

  // 连续签到状态：使用服务器返回的真实累计天数，不再使用七天循环字段
  if ($.continuousDays != null) {
    $.desc.push(`签到状态：已连续签到${$.continuousDays}天`)
  } else {
    $.desc.push('签到状态：未取得连续签到天数')
  }

  // 当前积分、今日领取积分及完成任务数量
  $.desc.push(
    `当前积分：${$.currentPoints == null ? '未知' : $.currentPoints}  今日领取：${$.todayPoints == null ? '未知' : $.todayPoints + '积分\n'}`
  )
  $.desc.push(`完成任务：${$.completedTaskCount}个\n`)

  // 每日任务（保持各行连续，不插入空行）
  $.desc.push('每日任务：')

  if ($.taskQueryError) {
    $.desc.push(`查询失败：${$.taskQueryError}`)
  } else if (!$.tasks || $.tasks.length === 0) {
    $.desc.push('暂无任务数据')
  } else {
    for (let i = 0; i < $.tasks.length; i++) {
      const task = $.tasks[i] || {}

      $.desc.push(
        `${task.title || task.taskTitle || '未命名任务'}：${task.result || '未处理'}`
      )
    }
  }

  // 只发送一次系统通知
  $.msg($.name, $.subt, $.desc.join('\n'))
}

// Loon / Quantumult X / Surge 环境
// prettier-ignore
function Env(t,e){class s{constructor(t){this.env=t}send(t,e="GET"){t="string"==typeof t?{url:t}:t;let s=this.get;return"POST"===e&&(s=this.post),new Promise((e,i)=>{s.call(this,t,(t,s,r)=>{t?i(t):e(s)})})}get(t){return this.send.call(this.env,t)}post(t){return this.send.call(this.env,t,"POST")}}return new class{constructor(t,e){this.name=t,this.http=new s(this),this.data=null,this.dataFile="box.dat",this.logs=[],this.isMute=!1,this.isNeedRewrite=!1,this.logSeparator="\n",this.startTime=(new Date).getTime(),Object.assign(this,e),this.log("",`${this.name}, \u5f00\u59cb!`)}isNode(){return"undefined"!=typeof module&&!!module.exports}isQuanX(){return"undefined"!=typeof $task}isSurge(){return"undefined"!=typeof $httpClient&&"undefined"==typeof $loon}isLoon(){return"undefined"!=typeof $loon}isShadowrocket(){return"undefined"!=typeof $rocket}toObj(t,e=null){try{return JSON.parse(t)}catch{return e}}toStr(t,e=null){try{return JSON.stringify(t)}catch{return e}}getjson(t,e){let s=e;const i=this.getdata(t);if(i)try{s=JSON.parse(this.getdata(t))}catch{}return s}setjson(t,e){try{return this.setdata(JSON.stringify(t),e)}catch{return!1}}getScript(t){return new Promise(e=>{this.get({url:t},(t,s,i)=>e(i))})}runScript(t,e){return new Promise(s=>{let i=this.getdata("@chavy_boxjs_userCfgs.httpapi");i=i?i.replace(/\n/g,"").trim():i;let r=this.getdata("@chavy_boxjs_userCfgs.httpapi_timeout");r=r?1*r:20,r=e&&e.timeout?e.timeout:r;const[o,h]=i.split("@"),a={url:`http://${h}/v1/scripting/evaluate`,body:{script_text:t,mock_type:"cron",timeout:r},headers:{"X-Key":o,Accept:"*/*"}};this.post(a,(t,e,i)=>s(i))}).catch(t=>this.logErr(t))}loaddata(){if(!this.isNode())return{};{this.fs=this.fs?this.fs:require("fs"),this.path=this.path?this.path:require("path");const t=this.path.resolve(this.dataFile),e=this.path.resolve(process.cwd(),this.dataFile),s=this.fs.existsSync(t),i=!s&&this.fs.existsSync(e);if(!s&&!i)return{};{const i=s?t:e;try{return JSON.parse(this.fs.readFileSync(i))}catch(t){return{}}}}}writedata(){if(this.isNode()){this.fs=this.fs?this.fs:require("fs"),this.path=this.path?this.path:require("path");const t=this.path.resolve(this.dataFile),e=this.path.resolve(process.cwd(),this.dataFile),s=this.fs.existsSync(t),i=!s&&this.fs.existsSync(e),r=JSON.stringify(this.data);s?this.fs.writeFileSync(t,r):i?this.fs.writeFileSync(e,r):this.fs.writeFileSync(t,r)}}lodash_get(t,e,s){const i=e.replace(/\[(\d+)\]/g,".$1").split(".");let r=t;for(const t of i)if(r=Object(r)[t],void 0===r)return s;return r}lodash_set(t,e,s){return Object(t)!==t?t:(Array.isArray(e)||(e=e.toString().match(/[^.[\]]+/g)||[]),e.slice(0,-1).reduce((t,s,i)=>Object(t[s])===t[s]?t[s]:t[s]=Math.abs(e[i+1])>>0==+e[i+1]?[]:{},t)[e[e.length-1]]=s,t)}getdata(t){let e=this.getval(t);if(/^@/.test(t)){const[,s,i]=/^@(.*?)\.(.*?)$/.exec(t),r=s?this.getval(s):"";if(r)try{const t=JSON.parse(r);e=t?this.lodash_get(t,i,""):e}catch(t){e=""}}return e}setdata(t,e){let s=!1;if(/^@/.test(e)){const[,i,r]=/^@(.*?)\.(.*?)$/.exec(e),o=i?this.getval(i):"",h=i?"null"===o?null:o||"{}":"{}";try{const e=JSON.parse(h);this.lodash_set(e,r,t),s=this.setval(JSON.stringify(e),i)}catch(e){const o={};this.lodash_set(o,r,t),s=this.setval(JSON.stringify(o),i)}}else s=this.setval(t,e);return s}getval(t){return this.isSurge()||this.isLoon()?$persistentStore.read(t):this.isQuanX()?$prefs.valueForKey(t):this.isNode()?(this.data=this.loaddata(),this.data[t]):this.data&&this.data[t]||null}setval(t,e){return this.isSurge()||this.isLoon()?$persistentStore.write(t,e):this.isQuanX()?$prefs.setValueForKey(t,e):this.isNode()?(this.data=this.loaddata(),this.data[e]=t,this.writedata(),!0):this.data&&this.data[e]||null}initGotEnv(t){this.got=this.got?this.got:require("got"),this.cktough=this.cktough?this.cktough:require("tough-cookie"),this.ckjar=this.ckjar?this.ckjar:new this.cktough.CookieJar,t&&(t.headers=t.headers?t.headers:{},void 0===t.headers.Cookie&&void 0===t.cookieJar&&(t.cookieJar=this.ckjar))}get(t,e=(()=>{})){t.headers&&(delete t.headers["Content-Type"],delete t.headers["Content-Length"]),this.isSurge()||this.isLoon()?(this.isSurge()&&this.isNeedRewrite&&(t.headers=t.headers||{},Object.assign(t.headers,{"X-Surge-Skip-Scripting":!1})),$httpClient.get(t,(t,s,i)=>{!t&&s&&(s.body=i,s.statusCode=s.status),e(t,s,i)})):this.isQuanX()? (this.isNeedRewrite&&(t.opts=t.opts||{},Object.assign(t.opts,{hints:!1})),$task.fetch(t).then(t=>{const{statusCode:s,statusCode:i,headers:r,body:o}=t;e(null,{status:s,statusCode:i,headers:r,body:o},o)},t=>e(t))):this.isNode()&&(this.initGotEnv(t),this.got(t).on("redirect",(t,e)=>{try{if(t.headers["set-cookie"]){const s=t.headers["set-cookie"].map(this.cktough.Cookie.parse).toString();s&&this.ckjar.setCookieSync(s,null),e.cookieJar=this.ckjar}}catch(t){this.logErr(t)}}).then(t=>{const{statusCode:s,statusCode:i,headers:r,body:o}=t;e(null,{status:s,statusCode:i,headers:r,body:o},o)},t=>{const{message:s,response:i}=t;e(s,i,i&&i.body)}))}post(t,e=(()=>{})){const s=t.method?t.method.toLocaleLowerCase():"post";if(t.body&&t.headers&&!t.headers["Content-Type"]&&(t.headers["Content-Type"]="application/x-www-form-urlencoded"),t.headers&&delete t.headers["Content-Length"],this.isSurge()||this.isLoon())this.isSurge()&&this.isNeedRewrite&&(t.headers=t.headers||{},Object.assign(t.headers,{"X-Surge-Skip-Scripting":!1})),$httpClient[s](t,(t,s,i)=>{!t&&s&&(s.body=i,s.statusCode=s.status),e(t,s,i)});else if(this.isQuanX())t.method=s,this.isNeedRewrite&&(t.opts=t.opts||{},Object.assign(t.opts,{hints:!1})),$task.fetch(t).then(t=>{const{statusCode:s,statusCode:i,headers:r,body:o}=t;e(null,{status:s,statusCode:s,headers:r,body:o},o)},t=>e(t));else if(this.isNode()){this.initGotEnv(t);const{url:i,...r}=t;this.got[s](i,r).then(t=>{const{statusCode:s,statusCode:i,headers:r,body:o}=t;e(null,{statusCode:s,status:s,headers:r,body:o},o)},t=>{const{message:s,response:i}=t;e(s,i,i&&i.body)})}}time(t,e=null){const s=e?new Date(e):new Date;let i={"M+":s.getMonth()+1,"d+":s.getDate(),"H+":s.getHours(),"m+":s.getMinutes(),"s+":s.getSeconds(),"q+":Math.floor((s.getMonth()+3)/3),S:s.getMilliseconds()};/(y+)/.test(t)&&(t=t.replace(RegExp.$1,(s.getFullYear()+"").substr(4-RegExp.$1.length)));for(let e in i)new RegExp("("+e+")").test(t)&&(t=t.replace(RegExp.$1,1==e.length?i[e]:("00"+i[e]).substr((""+i[e]).length)));return t}msg(e=t,s="",i="",r){const o=t=>{if(!t)return t;if("string"==typeof t)return this.isLoon()?t:this.isQuanX()?{"open-url":t}:this.isSurge()?{url:t}:void 0;if("object"==typeof t){if(this.isLoon()){let e=t.openUrl||t.url||t["open-url"],s=t.mediaUrl||t["media-url"];return{openUrl:e,mediaUrl:s}}if(this.isQuanX()){let e=t["open-url"]||t.url||t.openUrl,s=t["media-url"]||t.mediaUrl;return{"open-url":e,"media-url":s}}if(this.isSurge()){let e=t.url||t.openUrl||t["open-url"];return{url:e}}}};if(this.isMute||(this.isSurge()||this.isLoon()?$notification.post(e,s,i,o(r)):this.isQuanX()&&$notify(e,s,i,o(r))),!this.isMuteLog){let t=["","==============\ud83d\udce3系统通知\ud83d\udce3=============="];t.push(e),s&&t.push(s),i&&t.push(i),console.log(t.join("\n")),this.logs=this.logs.concat(t)}}log(...t){t.length>0&&(this.logs=[...this.logs,...t]),console.log(t.join(this.logSeparator))}logErr(t,e){const s=!this.isSurge()&&!this.isQuanX()&&!this.isLoon();s?this.log("",`\u2757\ufe0f${this.name}, 错误!`,t.stack):this.log("",`\u2757\ufe0f${this.name}, 错误!`,t)}wait(t){return new Promise(e=>setTimeout(e,t))}done(t={}){const e=(new Date).getTime(),s=(e-this.startTime)/1e3;this.log("",`\ud83d\udd14${this.name}, 结束! \ud83d\udd5b ${s} 秒`),this.log(),(this.isSurge()||this.isQuanX()||this.isLoon())&&$done(t)}}(t,e)}
