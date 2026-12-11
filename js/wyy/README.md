# 网易云音乐签到  
网易云音乐 App 每日领云贝：云贝签到、VIP 签到、听歌任务、浏览/分享任务、红包雨、刮刮乐/翻卡/扭蛋免费抽奖、预约领云贝。看广告才给的次数不碰。  
cron 每天 9:05、13:05、17:05、21:05、23:05 各跑一次：红包雨分 5 个时段，每个时段的次数在对应那次领完；其余任务第一次就做完，后面几次自动跳过
多个账号：在 App 里退出登录、换另一个账号登录，再进一次「云贝中心」，通知显示「已添加账号」即可；同一账号重抓会覆盖旧的。所有账号一起签到，通知里每个账号一段。  

原作者仓库：https://github.com/MaYIHEI/paperclip/tree/main/app/netease  

ck抓取流程：打开网易云音乐 App → 进「云贝中心」  

# ck抓取插件
```properties
https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/wyy/wyy_ck.lpx
```
# 签到脚本  
```properties
https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/wyy/netease.js
```
