/**
 * 节日·节气组件（Scripting 版）配置
 * 所有可调项都收在这里，改完保存即可，不需要动排版代码。
 */

export interface JieriConfig {
  /** 外观：跟随系统 / 强制浅色 / 强制深色 */
  themeMode: "system" | "light" | "dark"
  /** 顶部标题 */
  showTitle: boolean
  titleText: string
  /** 中号每列显示几条（右栏是倒计时卡片，不占清单位置） */
  mediumRows: number
  /** 大号每列显示几条 */
  largeRows: number
  /** 大号在卡片里显示「距季节结束 / 全年 / 已过节气」统计 */
  showStats: boolean
  /** 底部日期 + 农历 + 星期 */
  showFooter: boolean
  /** 底部右侧数九（冬至到九九结束期间显示） */
  showShujiu: boolean
}

export const DEFAULT_CONFIG: JieriConfig = {
  themeMode: "system",
  showTitle: true,
  titleText: "中国节日 🇨🇳 二十四节气",
  mediumRows: 5,
  largeRows: 8,
  showStats: true,
  showFooter: true,
  showShujiu: true,
}

const CONFIG_KEY = "jieri_jieqi_config_v1"
const STORAGE_OPTS = { shared: true }

function clampRows(value: unknown, fallback: number): number {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.max(1, Math.min(12, n))
}

export function loadConfig(): JieriConfig {
  let saved: Partial<JieriConfig> = {}
  try {
    saved = Storage.get<Partial<JieriConfig>>(CONFIG_KEY, STORAGE_OPTS) ?? {}
  } catch {
    saved = {}
  }
  const themeMode =
    saved.themeMode === "light" || saved.themeMode === "dark" || saved.themeMode === "system"
      ? saved.themeMode
      : DEFAULT_CONFIG.themeMode
  return {
    themeMode,
    showTitle: typeof saved.showTitle === "boolean" ? saved.showTitle : DEFAULT_CONFIG.showTitle,
    titleText:
      typeof saved.titleText === "string" && saved.titleText.trim()
        ? saved.titleText
        : DEFAULT_CONFIG.titleText,
    mediumRows: clampRows(saved.mediumRows ?? DEFAULT_CONFIG.mediumRows, DEFAULT_CONFIG.mediumRows),
    largeRows: clampRows(saved.largeRows ?? DEFAULT_CONFIG.largeRows, DEFAULT_CONFIG.largeRows),
    showStats:
      typeof saved.showStats === "boolean" ? saved.showStats : DEFAULT_CONFIG.showStats,
    showFooter:
      typeof saved.showFooter === "boolean" ? saved.showFooter : DEFAULT_CONFIG.showFooter,
    showShujiu:
      typeof saved.showShujiu === "boolean" ? saved.showShujiu : DEFAULT_CONFIG.showShujiu,
  }
}

export function saveConfig(config: JieriConfig): void {
  Storage.set(CONFIG_KEY, config, STORAGE_OPTS)
}
