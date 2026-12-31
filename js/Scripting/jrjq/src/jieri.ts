/**
 * 节日·节气核心逻辑
 *
 * 关键点（也是「不写死」的地方）：
 * 1. 24 节气按太阳视黄经迭代求解，不写任何年份的日期表，也不用手动更新冬至日期；
 * 2. 农历走 1900–2100 的农历数据表，农历节日每年自动换算出公历日期，自动避开闰月；
 * 3. 节日清单在 src/festivals.ts 里维护，加一行就多一个节日。
 */
import { LUNAR_INFO } from "./lunarTable"
import { LUNAR_FESTIVALS, SOLAR_FESTIVALS } from "./festivals"

const DAY_MS = 86400000
/** 1900-01-31（农历 1900 年正月初一）的天序号 */
const LUNAR_BASE = Math.floor(Date.UTC(1900, 0, 31) / DAY_MS)

/** 24 节气名称，索引 0 = 小寒 … 23 = 冬至 */
export const SOLAR_TERM_NAMES = [
  "小寒", "大寒", "立春", "雨水", "惊蛰", "春分", "清明", "谷雨",
  "立夏", "小满", "芒种", "夏至", "小暑", "大暑", "立秋", "处暑",
  "白露", "秋分", "寒露", "霜降", "立冬", "小雪", "大雪", "冬至",
]

/** 24 节气相对基准的分钟偏移（只用来算迭代初值，不决定最终日期） */
const SOLAR_TERM_MINUTES = [
  0, 21208, 42467, 63836, 85337, 107014, 128867, 150921, 173149, 195551,
  218072, 240693, 263343, 285989, 308563, 331033, 353350, 375494, 397447,
  419210, 440795, 462224, 483532, 504758,
]

/** 公历 → 天序号（UTC，避免时区漂移） */
export function dayIndex(y: number, m: number, d: number): number {
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS)
}

/** Date → 天序号 */
export function dateToDayIndex(date: Date): number {
  return dayIndex(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

function roughSolarTermDay(y: number, n: number): number {
  const ms =
    31556925974.7 * (y - 1900) +
    SOLAR_TERM_MINUTES[n - 1] * 60000 +
    Date.UTC(1900, 0, 6, 2, 5)
  // 统一到东八区取日期
  return Math.floor((ms + 8 * 3600000) / DAY_MS)
}

function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360
}

/** 太阳视黄经（度），jdUT 为世界时儒略日 */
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

function deltaTSeconds(year: number): number {
  const t = year - 2000
  return 62.92 + 0.32217 * t + 0.005589 * t * t
}

/** 第 index 个节气（0 起：0 = 小寒 … 23 = 冬至）落在东八区的哪一天 */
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

// ===== 农历数据表换算 =====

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
export function lunarDayIndex(y: number, m: number, d: number): number {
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

export interface LunarDate {
  /** 农历年（干支用这个，不是公历年） */
  year: number
  month: number
  day: number
  isLeap: boolean
}

/** 天序号 → 农历（用于底部「丙午年冬月廿三」这种文案） */
export function lunarFromDayIndex(day: number): LunarDate {
  let rest = day - LUNAR_BASE
  let y = 1900
  while (rest >= lunarYearDays(y)) {
    rest -= lunarYearDays(y)
    y++
    if (y > 2100) break
  }
  const leap = lunarLeapMonth(y)
  let m = 1
  let isLeap = false
  for (; m <= 12; m++) {
    const days = lunarMonthDays(y, m)
    if (rest < days) break
    rest -= days
    if (leap === m) {
      const leapDays = LUNAR_INFO[y - 1900] & 0x10000 ? 30 : 29
      if (rest < leapDays) {
        isLeap = true
        break
      }
      rest -= leapDays
    }
  }
  return { year: y, month: m, day: rest + 1, isLeap }
}

const GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]
const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"]
const LUNAR_MONTH_NAMES = [
  "正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "腊月",
]
const LUNAR_DAY_NAMES = [
  "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
  "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
]

function mod(n: number, base: number): number {
  return ((n % base) + base) % base
}

/** 「丙午年冬月廿三」 */
export function lunarText(lunar: LunarDate): string {
  const gz = GAN[mod(lunar.year - 4, 10)] + ZHI[mod(lunar.year - 4, 12)]
  const month = (lunar.isLeap ? "闰" : "") + LUNAR_MONTH_NAMES[mod(lunar.month - 1, 12)]
  return `${gz}年${month}${LUNAR_DAY_NAMES[mod(lunar.day - 1, 30)]}`
}

// ===== 合并清单 =====

export type JieriKind = "festival" | "lunar" | "solarTerm"

export interface JieriItem {
  name: string
  /** 天序号 */
  day: number
  /** 距今天数，0 = 今天 */
  diff: number
  kind: JieriKind
  /** 同一天时的排序权重 */
  priority: number
}

/**
 * 节日 + 24 节气合并成一张清单：只保留今天及以后，按日期升序，同名节日只取最近一次。
 * 跨年自动补进来年的节日，所以 12 月也不会出现只剩两三条的情况。
 */
export function buildTimeline(now = new Date()): JieriItem[] {
  const todayDay = dateToDayIndex(now)
  const year = now.getFullYear()
  const items: JieriItem[] = []
  const seen = new Set<string>()

  const push = (name: string, day: number, kind: JieriKind, priority: number) => {
    if (day < todayDay) return
    if (seen.has(name)) return
    seen.add(name)
    items.push({ name, day, diff: day - todayDay, kind, priority })
  }

  for (const y of [year, year + 1]) {
    for (let i = 0; i < SOLAR_TERM_NAMES.length; i++) {
      push(SOLAR_TERM_NAMES[i], solarTermDayIndex(y, i), "solarTerm", 0)
    }
    for (const f of SOLAR_FESTIVALS) {
      push(f.name, dayIndex(y, f.month, f.day), "festival", 3)
    }
    for (const f of LUNAR_FESTIVALS) {
      push(f.name, lunarDayIndex(y, f.month, f.day), "lunar", 2)
    }
  }

  items.sort((a, b) => a.day - b.day || b.priority - a.priority)
  return items
}

// ===== 季节 / 全年 / 节气统计 =====

/** 四立：立春、立夏、立秋、立冬 的节气索引 */
const SEASON_START_INDEX = [2, 8, 14, 20]
const SEASON_NAMES = ["春季", "夏季", "秋季", "冬季"]

export interface SeasonStats {
  /** 当前季节，比如「冬季」 */
  seasonName: string
  /** 这个季节在哪个节气结束，比如「立春」 */
  seasonEndName: string
  /** 距这个季节结束还有几天 */
  seasonRemainDays: number
  /** 当年总天数 */
  yearTotalDays: number
  /** 当年还剩几天 */
  yearRemainDays: number
  /** 从立春起算，已经过去的节气数 */
  termPassed: number
  /** 还剩几个节气 */
  termRemain: number
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
}

export function buildSeasonStats(now = new Date()): SeasonStats {
  const todayDay = dateToDayIndex(now)
  const year = now.getFullYear()
  const starts = SEASON_START_INDEX.map(i => solarTermDayIndex(year, i))

  // 立春前还算上一年的冬季，这样 1 月不会出现「春季已过 300 天」
  let seasonIdx = 3
  if (todayDay >= starts[0] && todayDay < starts[1]) seasonIdx = 0
  else if (todayDay >= starts[1] && todayDay < starts[2]) seasonIdx = 1
  else if (todayDay >= starts[2] && todayDay < starts[3]) seasonIdx = 2
  else seasonIdx = 3

  let seasonEndName: string
  let seasonEndDay: number
  if (seasonIdx < 3) {
    seasonEndName = SOLAR_TERM_NAMES[SEASON_START_INDEX[seasonIdx + 1]]
    seasonEndDay = starts[seasonIdx + 1]
  } else {
    seasonEndName = "立春"
    seasonEndDay =
      todayDay >= starts[3]
        ? solarTermDayIndex(year + 1, 2)
        : starts[0]
  }

  // 已过节气：从立春算第 1 个，到冬至是第 22 个
  const termYear = todayDay >= starts[0] ? year : year - 1
  let termPassed = 0
  for (let i = 2; i < 24; i++) {
    if (solarTermDayIndex(termYear, i) <= todayDay) termPassed++
  }
  termPassed = Math.max(0, Math.min(22, termPassed))

  return {
    seasonName: SEASON_NAMES[seasonIdx],
    seasonEndName,
    seasonRemainDays: Math.max(0, seasonEndDay - todayDay),
    yearTotalDays: isLeapYear(year) ? 366 : 365,
    yearRemainDays: Math.max(0, dayIndex(year, 12, 31) - todayDay),
    termPassed,
    termRemain: 24 - termPassed,
  }
}

// ===== 数九 =====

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

/** 冬至当天所在的天序号（天文算法，不写死年份） */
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
  const t = year - 2000
  const deltaT = 62.92 + 0.32217 * t + 0.005589 * t * t
  const jdUT = jde - deltaT / 86400
  const bjMs = (jdUT - 2440587.5) * 86400000 + 8 * 3600000
  const bj = new Date(bjMs)
  return dayIndex(bj.getUTCFullYear(), bj.getUTCMonth() + 1, bj.getUTCDate())
}

const SHUJIU_NAMES = ["一九", "二九", "三九", "四九", "五九", "六九", "七九", "八九", "九九"]

/** 数九文案，不在数九期内返回 null */
export function getShujiuText(now = new Date()): string | null {
  const today = dateToDayIndex(now)
  const y = now.getFullYear()
  let start = winterSolsticeDayIndex(y)
  if (today < start) start = winterSolsticeDayIndex(y - 1)
  const diff = today - start
  if (diff < 0 || diff > 80) return null
  const seg = Math.floor(diff / 9)
  return `数九中 · ${SHUJIU_NAMES[seg]}第${(diff % 9) + 1}天`
}

/** 距今天数文案：今天 / N天 */
export function formatDiff(diff: number): string {
  return diff <= 0 ? "今天" : `${diff}天`
}
