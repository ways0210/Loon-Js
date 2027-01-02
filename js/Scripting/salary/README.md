# 工资记录

Scripting 小组件：本机记账式的工资卡，填一次月薪和发薪日，桌面上就能看到「今年累计 / 最近一次工资 / 下次发薪还有几天」。

## 导入

- 一键导入（推荐）：[scripting://import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Fways0210%2FLoon-Js%2Ftree%2Fmaster%2Fjs%2FScripting%2Fsalary%22%5D](https://www.scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Fways0210%2FLoon-Js%2Ftree%2Fmaster%2Fjs%2FScripting%2Fsalary%22%5D)
- 也可以直接把这个文件夹地址贴进 Scripting 的导入框：
  `https://github.com/ways0210/Loon-Js/tree/master/js/Scripting/salary`

## 怎么用

1. 打开 Scripting，点「工资记录」进面板；
2. 填**月薪**和**发薪日**（1–28）；
3. 点「保存设置」，回到桌面长按 → 加小组件 → 选 Scripting → 用这个脚本。

## 面板里能调什么

| 项 | 说明 |
| --- | --- |
| 月薪 | 月薪数字，只存本机 |
| 发薪日 | 1–28；实际 30/31 号发的填 28 |
| 年累计修正 | 可选。留空就按「已发次数 × 月薪」算；调过薪想跟真实到账一致就填今年已到账总数 |
| 小组件外观 | 红色 / 跟随系统 / 深色 / 浅色，红色是参考图那种红卡 |

## 三种尺寸显示什么

- **小号**：最近一次工资 + 年累计 + 下次发薪还有几天
- **中号**：加上月薪、今年还剩几次
- **大号**：六格明细（今年累计、已发次数、还剩次数、月薪、下次发薪日、还有几天）

## 说明

- 数字只写在本机 `Storage` 里，不联网、不上传；
- 组件每天 00:05 自动刷新一次，天数会自己走；
- 计算规则：今年已发次数 = 今年 1 月到本月，且本月已过发薪日才算；年累计 = 已发次数 × 月薪（或手动修正值）。
