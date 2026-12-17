# JS Runner

iPhone 上写 JS、跑 JS、看输出的自签 App。接口尽量贴近 Loon 的本地脚本写法。

## 已支持的写法

| API | 说明 |
|---|---|
| `console.log(...)` | 输出到 App 内的日志面板 |
| `$httpClient.get(opts, cb)` | `opts` 可以是网址字符串或 `{url, headers}`，回调 `(error, resp, data)` |
| `$httpClient.post(opts, cb)` | 同上，`body` 支持字符串或对象 |
| `$persistentStore.read(key)` / `.write(value, key)` | 存在系统偏好设置里，按 App 隔离 |
| `$prefs` | 同上，兼容 Quantumult X 写法 |
| `$notification.post(title, subtitle, body)` | App 内日志 + 系统本地通知 |
| `$done(obj)` | 标记执行结束 |

暂不支持（后续再加）：`$request` 抓包注入、`$task.fetch`、`$http`、延时器、`$argument`。

## 怎么编译

1. 打开仓库 Actions 页面，选 `build` → `Run workflow`
2. 等 6–10 分钟
3. 本页底部 Artifacts 里下载 `JSRunner-ipa`，解压得到 `JSRunner.ipa`
4. 用签名工具签上，装到手机

## 怎么用

- **新建**：右上角 + → 新建脚本
- **链接导入**：右上角 + → 从链接导入，粘 `.js` 直链
- **文件导入**：右上角 + → 从文件导入，选“文件”App 里的 `.js`
- **粘贴**：编辑器里长按粘贴，或用上方符号条
- **运行**：右上角 ▶，输出面板会自动弹出来
- **保存**：运行、退出页面时都会自动存

## 目录

```
Sources/             Swift 源码
  JSRunnerApp.swift  入口
  ContentView.swift  列表 / 编辑器 / 导入
  EditorView.swift   编辑器容器（WKWebView）
  JSEngine.swift     JS 执行与 Loon API 替身
  ScriptStore.swift  本地文件读写
Resources/           编辑器网页（CodeMirror）与样式
project.yml          工程描述，云端据此生成 Xcode 工程
.github/workflows/   云端编译流程
```