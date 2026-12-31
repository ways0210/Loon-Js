import { LUNAR_INFO } from "./lunarTable"
import type { WidgetConfig } from "./config"

export type HolidayCategory = "legal" | "folk" | "intl" | "exclusive"

export interface HolidayItem {
  name: string
  /** 距今天数，0 = 今天 */
  diff: number
  /** 同一天时的排序权重 */
  priority: number
  /** 节日还是节气（节气在组件里用另一种颜色） */
  kind?: "festival" | "solarTerm"
}

export type HolidayGroups = Record<HolidayCategory, HolidayItem[]>

const DAY_MS = 86400000
/** 1900-01-31 的天序号（农历 1900 年正月初一） */
const LUNAR_BASE = Math.floor(Date.UTC(1900, 0, 31) / DAY_MS)

/** 24 节气相对基准的分钟偏移（移植自 Countdown.js） */
const SOLAR_TERM_MINUTES = [
  0, 21208, 42467, 63836, 85337, 107014, 128867, 150921, 173149, 195551,
  218072, 240693, 263343, 285989, 308563, 331033, 353350, 375494, 397447,
  419210, 440795, 462224, 483532, 504758,
]

/** 公历 → 天序号（UTC，避免时区漂移） */
function dayIndex(y: number, m: number, d: number): number {
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS)
}

/** 24 节气名称，按公历顺序，索引 0 = 小寒 … 23 = 冬至 */
export const SOLAR_TERM_NAMES = [
  "小寒", "大寒", "立春", "雨水", "惊蛰", "春分", "清明", "谷雨",
  "立夏", "小满", "芒种", "夏至", "小暑", "大暑", "立秋", "处暑",
  "白露", "秋分", "寒露", "霜降", "立冬", "小雪", "大雪", "冬至",
]

/** 第 n 个节气（1 起）的粗略天序号，只用来当迭代初值 */
function roughSolarTermDay(y: number, n: number): number {
  const ms =
    31556925974.7 * (y - 1900) +
    SOLAR_TERM_MINUTES[n - 1] * 60000 +
    Date.UTC(1900, 0, 6, 2, 5)
  // 原脚本按 UTC+8 取日期，这里统一到东八区
  return Math.floor((ms + 8 * 3600000) / DAY_MS)
}

/** 0-360 归一化 */
function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360
}

/** 太阳视黄经（度），jdUT 为世界时儒略日，deltaT 单位为秒 */
function sunApparentLongitude(jdUT: number, deltaT: number): number {
  const T = (jdUT + deltaT / 86400 - 2451545) / 36525
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T
  const M = ((357.52911 + 35999.05029 * T - 0.0001537 * T * T) * Math.PI) / 180
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
    0.000289 * Math.sin(3 * M)
  const omega = ((125.04 - 1934.136 * T) * Math.PI) / 180
  return norm360(L0 + C - 0.00569 - 0.00478 * Math.sin(omega))
}

/** ΔT 近似（秒），2005-2050 足够用 */
function deltaTSeconds(year: number): number {
  const t = year - 2000
  return 62.92 + 0.32217 * t + 0.005589 * t * t
}

/**
 * 第 index 个节气（0 起：0 = 小寒 … 23 = 冬至）在东八区落在哪一天
 * 用太阳视黄经迭代求解，不写死年份，和天文台公布的日期一致
 */
export function solarTermDayIndex(year: number, index: number): number {
  const target = norm360(285 + index * 15)
  const deltaT = deltaTSeconds(year)
  let jd = roughSolarTermDay(year, index + 1) + 2440587.5
  for (let i = 0; i < 8; i++) {
    let diff = target - sunApparentLongitude(jd, deltaT)
    if (diff > 180) diff -= 360
    if (diff < -180) diff += 360
    jd += diff / 0.98564736
  }
  const bj = new Date((jd - 2440587.5) * DAY_MS + 8 * 3600000)
  return dayIndex(bj.getUTCFullYear(), bj.getUTCMonth() + 1, bj.getUTCDate())
}

function lunarLeapMonth(y: number): number {
  const idx = y - 1900
  if (idx < 0 || idx >= LUNAR_INFO.length) return 0
  return LUNAR_INFO[idx] & 0xf
}

function lunarMonthDays(y: number, m: number): number {
  const idx = y - 1900
  if (idx < 0 || idx >= LUNAR_INFO.length) return 30
  return LUNAR_INFO[idx] & (0x10000 >> m) ? 30 : 29
}

function lunarYearDays(y: number): number {
  const idx = y - 1900
  if (idx < 0 || idx >= LUNAR_INFO.length) return 365
  let sum = 348
  for (let i = 0x8000; i > 0x8; i >>= 1) {
    sum += LUNAR_INFO[idx] & i ? 1 : 0
  }
  return sum + (lunarLeapMonth(y) ? (LUNAR_INFO[idx] & 0x10000 ? 30 : 29) : 0)
}

let maxInitYear = 1900
const lunarYearStarts = new Map<number, number>([[1900, 0]])

function lunarYearStart(y: number): number {
  while (maxInitYear < y) {
    const cur = lunarYearStarts.get(maxInitYear) ?? 0
    lunarYearStarts.set(maxInitYear + 1, cur + lunarYearDays(maxInitYear))
    maxInitYear++
  }
  return lunarYearStarts.get(y) ?? 0
}

/** 农历 → 天序号 */
function lunarDayIndex(y: number, m: number, d: number): number {
  let offset = lunarYearStart(y)
  const leap = lunarLeapMonth(y)
  for (let i = 1; i < m; i++) {
    offset += lunarMonthDays(y, i)
    if (leap > 0 && i === leap) {
      offset += LUNAR_INFO[y - 1900] & 0x10000 ? 30 : 29
    }
  }
  return LUNAR_BASE + offset + d - 1
}

/** 第 n 个周日/周几（w: 0=周日）→ 天序号 */
function weekDayIndex(y: number, m: number, n: number, w: number): number {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  let delta = w - first
  if (delta < 0) delta += 7
  return dayIndex(y, m, 1) + delta + (n - 1) * 7
}

function parseMonthDay(value: string, y: number): number | null {
  const m = (value || "").trim().match(/^(\d{1,2})\/(\d{1,2})$/)
  if (!m) return null
  const month = Number(m[1])
  const day = Number(m[2])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const test = new Date(Date.UTC(y, month - 1, day))
  if (test.getUTCMonth() + 1 !== month || test.getUTCDate() !== day) return null
  return dayIndex(y, month, day)
}

type FestEntry = { name: string; day: number; duration: number; priority?: number }

/** 重点节日的排序权重（移植自 Egern Countdown.js） */
const SPECIAL_PRIORITY: Record<string, number> = {
  春节: 10,
  国庆节: 9,
  元旦: 7,
  清明节: 7,
  端午节: 7,
  中秋节: 7,
  除夕: 6,
  春假: 6,
  秋假: 6,
}

/** 类别基础权重 */
const BASE_PRIORITY: Record<HolidayCategory, number> = {
  legal: 3,
  folk: 2,
  intl: 1,
  exclusive: 2,
}

function buildFestEntries(y: number, config: WidgetConfig): Record<HolidayCategory, FestEntry[]> {
  const qingmingOverride = parseMonthDay(config.holidayQingming || "", y)
  const qingmingDay = qingmingOverride ?? solarTermDayIndex(y, 6)

  const legal: FestEntry[] = [
    { name: "元旦", day: dayIndex(y, 1, 1), duration: 1 },
    { name: "春节", day: lunarDayIndex(y, 1, 1), duration: 3 },
    { name: "清明节", day: qingmingDay, duration: 1 },
    { name: "劳动节", day: dayIndex(y, 5, 1), duration: 1 },
    { name: "端午节", day: lunarDayIndex(y, 5, 5), duration: 1 },
    { name: "中秋节", day: lunarDayIndex(y, 8, 15), duration: 1 },
    { name: "国庆节", day: dayIndex(y, 10, 1), duration: 3 },
  ]

  if (config.holidaySchoolBreaks) {
    const spring =
      parseMonthDay(config.holidaySpringBreak || "", y) ?? qingmingDay - 3
    if (Number.isFinite(spring)) legal.push({ name: "春假", day: spring, duration: 3 })

    const autumn = parseMonthDay(config.holidayAutumnBreak || "", y)
    if (autumn !== null) legal.push({ name: "秋假", day: autumn, duration: 3 })
  }

  const folk: FestEntry[] = [
    { name: "元宵节", day: lunarDayIndex(y, 1, 15), duration: 1 },
    { name: "龙抬头", day: lunarDayIndex(y, 2, 2), duration: 1 },
    { name: "七夕节", day: lunarDayIndex(y, 7, 7), duration: 1 },
    { name: "中元节", day: lunarDayIndex(y, 7, 15), duration: 1 },
    { name: "重阳节", day: lunarDayIndex(y, 9, 9), duration: 1 },
    { name: "寒衣节", day: lunarDayIndex(y, 10, 1), duration: 1 },
    { name: "腊八节", day: lunarDayIndex(y, 12, 8), duration: 1 },
    { name: "小年", day: lunarDayIndex(y, 12, 23), duration: 1 },
    { name: "除夕", day: lunarDayIndex(y, 12, lunarMonthDays(y, 12)), duration: 1 },
  ]

  const intl: FestEntry[] = [
    { name: "情人节", day: dayIndex(y, 2, 14), duration: 1 },
    { name: "妇女节", day: dayIndex(y, 3, 8), duration: 1 },
    { name: "母亲节", day: weekDayIndex(y, 5, 2, 0), duration: 1 },
    { name: "儿童节", day: dayIndex(y, 6, 1), duration: 1 },
    { name: "父亲节", day: weekDayIndex(y, 6, 3, 0), duration: 1 },
    { name: "万圣节", day: dayIndex(y, 10, 31), duration: 1 },
    { name: "感恩节", day: weekDayIndex(y, 11, 4, 4), duration: 1 },
    { name: "平安夜", day: dayIndex(y, 12, 24), duration: 1 },
    { name: "圣诞节", day: dayIndex(y, 12, 25), duration: 1 },
  ]

  // 第四格「更多」由前三类自动续排，不再读取自定义纪念日
  return { legal, folk, intl, exclusive: [] }
}

/** 构建四类节日的未来倒计时（按天数升序） */
export function buildHolidayGroups(config: WidgetConfig, now = new Date()): HolidayGroups {
  const todayDay = dayIndex(now.getFullYear(), now.getMonth() + 1, now.getDate())
  const categories: HolidayCategory[] = ["legal", "folk", "intl", "exclusive"]
  const seen: Record<HolidayCategory, Set<string>> = {
    legal: new Set(),
    folk: new Set(),
    intl: new Set(),
    exclusive: new Set(),
  }
  const groups: HolidayGroups = { legal: [], folk: [], intl: [], exclusive: [] }

  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    const entries = buildFestEntries(y, config)
    for (const cat of categories) {
      for (const entry of entries[cat]) {
        if (seen[cat].has(entry.name)) continue
        const diff = entry.day - todayDay
        const priority = SPECIAL_PRIORITY[entry.name] ?? BASE_PRIORITY[cat]
        // 落在节日持续期内（含今天）按今天算，否则只保留未来
        if (diff > 0) {
          seen[cat].add(entry.name)
          groups[cat].push({ name: entry.name, diff, priority })
        } else if (diff > -entry.duration) {
          seen[cat].add(entry.name)
          groups[cat].push({ name: entry.name, diff: 0, priority })
        }
      }
    }
  }

  for (const cat of categories) {
    if (config.holidayPrioritySort) {
      groups[cat].sort((a, b) => a.diff - b.diff || b.priority - a.priority)
    } else {
      groups[cat].sort((a, b) => a.diff - b.diff)
    }
  }

  // 「更多」那一格已经取消，四类分组只留给背景变色判断使用
  return groups
}

/** 节气在同一天时的排序权重：排在节日后面 */
const SOLAR_TERM_PRIORITY = 0

/**
 * 节日与 24 节气合并成一张倒计时清单，按剩余天数升序。
 * 法定、民俗、国际不再分格，也不再单列标签。
 */
export function buildHolidayTimeline(config: WidgetConfig, now = new Date()): HolidayItem[] {
  const todayDay = dayIndex(now.getFullYear(), now.getMonth() + 1, now.getDate())
  const seen = new Set<string>()
  const items: HolidayItem[] = []

  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    const entries = buildFestEntries(y, config)
    for (const cat of ["legal", "folk", "intl"] as const) {
      for (const entry of entries[cat]) {
        if (seen.has(entry.name)) continue
        const diff = entry.day - todayDay
        // 落在节日持续期内（含今天）按今天算，否则只保留未来
        if (diff > 0 || diff > -entry.duration) {
          seen.add(entry.name)
          items.push({
            name: entry.name,
            diff: Math.max(0, diff),
            priority: SPECIAL_PRIORITY[entry.name] ?? BASE_PRIORITY[cat],
            kind: "festival",
          })
        }
      }
    }
    for (let i = 0; i < SOLAR_TERM_NAMES.length; i++) {
      const name = SOLAR_TERM_NAMES[i]
      if (seen.has(name)) continue
      const diff = solarTermDayIndex(y, i) - todayDay
      // 节气只显示今天和以后的
      if (diff >= 0) {
        seen.add(name)
        items.push({ name, diff, priority: SOLAR_TERM_PRIORITY, kind: "solarTerm" })
      }
    }
  }

  if (config.holidayPrioritySort) {
    items.sort((a, b) => a.diff - b.diff || b.priority - a.priority)
  } else {
    items.sort((a, b) => a.diff - b.diff)
  }
  return items
}

/** 今天是否节日 / 周末（用于背景变色） */
export function getHolidayThemeKind(
  config: WidgetConfig,
  now = new Date()
): "festival" | "weekend" | null {
  if (!config.holidayWeekendTheme) return null
  const groups = buildHolidayGroups(config, now)
  const isFestival = (["legal", "folk", "intl", "exclusive"] as const).some(cat =>
    groups[cat].some(item => item.diff === 0)
  )
  if (isFestival) return "festival"
  const day = now.getDay()
  return day === 0 || day === 6 ? "weekend" : null
}

/** 倒计时文案：今天 / N天后 */
export function formatHolidayDiff(diff: number): string {
  return diff <= 0 ? "今天" : `${diff}天`
}

/** 十二月冬至的周期项（Meeus《天文算法》表 27.C） */
const SOLSTICE_TERMS: Array<[number, number, number]> = [
  [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186],
  [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443],
  [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513],
  [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
  [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417],
  [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029],
  [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756],
  [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
]

/**
 * 冬至当天所在的天序号（按东八区取日期）
 * 用天文算法按时序推算，不写死任何年份，每年自动变化
 */
export function winterSolsticeDayIndex(year: number): number {
  const Y = (year - 2000) / 1000
  const jde0 =
    2451900.05952 + 365242.74049 * Y - 0.06223 * Y * Y - 0.00823 * Y * Y * Y + 0.00032 * Y * Y * Y * Y
  const T = (jde0 - 2451545) / 36525
  const W = ((35999.373 * T - 2.47) * Math.PI) / 180
  const dLambda = 1 + 0.0334 * Math.cos(W) + 0.0007 * Math.cos(2 * W)
  let S = 0
  for (const term of SOLSTICE_TERMS) {
    S += term[0] * Math.cos(((term[1] + term[2] * T) * Math.PI) / 180)
  }
  const jde = jde0 + (0.00001 * S) / dLambda
  // 力学时 → 世界时（ΔT 近似式，2005-2050 足够准）
  const t = year - 2000
  const deltaT = 62.92 + 0.32217 * t + 0.005589 * t * t
  const jdUT = jde - deltaT / 86400
  const bjMs = (jdUT - 2440587.5) * 86400000 + 8 * 3600000
  const bj = new Date(bjMs)
  return dayIndex(bj.getUTCFullYear(), bj.getUTCMonth() + 1, bj.getUTCDate())
}

const SHUJIU_NAMES = ["一九", "二九", "三九", "四九", "五九", "六九", "七九", "八九", "九九"]

/**
 * 数九文案：冬至当天为「一九第 1 天」，九九第 9 天（第 81 天）结束。
 * 不在数九期内返回 null，组件上自动不显示。
 */
export function getShujiuText(now = new Date()): string | null {
  const y = now.getFullYear()
  const today = dayIndex(y, now.getMonth() + 1, now.getDate())
  let start = winterSolsticeDayIndex(y)
  if (today < start) start = winterSolsticeDayIndex(y - 1)
  const diff = today - start
  if (diff < 0 || diff > 80) return null
  const seg = Math.floor(diff / 9)
  const dayInSeg = (diff % 9) + 1
  return `数九中  ${SHUJIU_NAMES[seg]}第${dayInSeg}天`
}
