import { Widget } from "scripting"
import { loadConfig } from "./src/config"
import { JieriWidgetView } from "./src/WidgetView"

/** 下一次零点后一分钟：节日倒计时跨天自动翻，不用等到系统随机刷新 */
function nextMidnight(): Date {
  const d = new Date()
  d.setHours(24, 1, 0, 0)
  return d
}

function run() {
  const config = loadConfig()
  Widget.present(<JieriWidgetView config={config} />, {
    policy: "after",
    date: nextMidnight(),
  })
}

void run()
