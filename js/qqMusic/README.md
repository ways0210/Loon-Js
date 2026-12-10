# QQ音乐签到
# 原作者仓库  
https://github.com/MaYIHEI/paperclip  

 * 已修改源脚本执行逻辑
 * 改为每天前2次执行所有任务
 * 后面只执行红包雨任务且只有成功才会有通知
 * 其余全部保持原样不变
 * 想修改前2次执行所有任务的这个次数
 * 可在代码的第177行末尾 || 2  改成你需要的次数
 * 例如：|| 3 就是每天前3次执行所有任务
 * 定时时间建议设定样式  
 * 5 0,8,12,16,20,22 * * *
 *
 * 意思是每天0 8 12 16 20 22时的5分各执行一次

# Cookie抓取  
```properties
https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/qqMusic/qqmusic_ck.lpx
```
# 定时脚本
```properties
https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/qqMusic/qqmusic.js
```
