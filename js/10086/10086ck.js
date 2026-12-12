#!name=中国移动Cookie抓取
#!desc=定时脚本的订阅地址：https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/10086/10086.js
#!author=ways0210
#!loon_version=3.5.3
#!icon=https://cdn.jsdelivr.net/gh/ways0210/Loon-Js@master/icon/10086.PNG
  
[Script]
request if ${url} ~= /^https?:\/\/client\.app\.coc\.10086\.cn\/biz-orange\/[LD]N\/(uam(onekey|randcode)login|realPersonAuthentication)\/autoLogin/i then script("https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/10086/10086.js") with tag="10086", timeout=60, requires_body=true
request if ${url} ~= /^https?:\/\/wx\.10086\.cn\/qwhdhub\/api\/mark\/mark31\/domark(?:\?|$)/i then script("https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/10086/10086mark.js") with tag="移动签到请求观察", timeout=30, requires_body=true
response if ${url} ~= /^https?:\/\/wx\.10086\.cn\/qwhdhub\/api\/mark\/mark31\/domark(?:\?|$)/i then script("https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/10086/10086mark.js") with tag="移动签到响应观察", timeout=30, requires_body=true

[MITM]
hostname = client.app.coc.10086.cn, wx.10086.cn
