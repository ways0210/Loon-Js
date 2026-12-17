Loon 3.5.4 已经删除了 IP Rewrite  
会导致本回环插件失效，可选择保留3.5.3 版本
或者换其它回环工具
————————————————————————--  
Loon的本地开发服务回环  
功能类似 LocalDevVPN 的本地回环服务

直接在 Loon 的“插件”模块添加订阅即可

主代码由Loon官方提供
个人仅作创建及小部分修改
Loon官方参考地址
https://nsloon.app/docs/General/#include-tun

# 复制粘贴
```properties
https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/Loop/dev-loopback.lpx
```

直接跳转到Loon  
https://www.nsloon.com/openloon/import?plugin=https://raw.githubusercontent.com/ways0210/Loon-Js/master/js/Loop/dev-loopback.lpx
