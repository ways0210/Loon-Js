# 中国电信
* 不需要抓ck
 * 1. RSA PKCS#1 v1.5 加密登录
 * 2. 自动获取最新 Token
 * 3. 保存最新登录数据
 * 4. 自动请求 qryImportantData
 * 5. 解析余额、费用、流量、语音、积分、云盘
 * 6. 发送原有精简查询通知
 *
 * Scripting 小组件移植版
 * 原组件作者：MaYIHEI
 * 原组件仓库：https://github.com/MaYIHEI/patch/tree/main/scripting/sanwang
 * 
 * 使用预知
 * 1.先从本仓库提供的链接安装小组件
 * 2.在组件里成功登录电信账号并刷新数据
 * 3.在组件编辑页找到 telecom.ts 文件
 * 4.打开“放大镜”旁的控制台查看日志
 * 5.在日志里往下拉找到 DeviceID 后面的一串字符并完整复制下来
 * 6.在Boxjs的配置页粘贴
 *
 * 脚本每次查询会重新用已经保存的账号密码重新登录查询
 * 不影响小组件正常使用
