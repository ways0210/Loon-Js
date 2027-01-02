// 工资记录 / salary.ts
// 纯本机数据: 月薪 + 发薪日(+ 可选年累计修正), 不联网、不抓包

import { Widget } from 'scripting'

const AppStorage = Storage as unknown as {
  get<T = unknown>(key: string): T | null
  set(key: string, value: unknown): void
  remove(key: string): void
}

export type SalarySettings = {
  /** 月薪(税前税后随你, 只看数字) */
  pay: number
  /** 每月发薪日, 1-28 */
  day: number
  /** 年累计手动修正(可选); null 表示按 已发次数 x 月薪 自动算 */
  totalOverride: number | null
}

const KEY = 'salary.settings'

const DEFAULT_SETTINGS: SalarySettings = {
  pay: 0,
  day: 15,
  totalOverride: null,
}

function clampDay(day: number): number {
  if (!Number.isFinite(day)) return 15
  return Math.min(28, Math.max(1, Math.round(day)))
}

export function getSettings(): SalarySettings {
  const raw = AppStorage.get<Partial<SalarySettings>>(KEY)
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS }

  const pay = Number(raw.pay)
  const day = clampDay(Number(raw.day))
  const overrideRaw = raw.totalOverride
  const override = typeof overrideRaw === 'number' && Number.isFinite(overrideRaw) && overrideRaw > 0
    ? overrideRaw
    : null

  return {
    pay: Number.isFinite(pay) && pay > 0 ? pay : 0,
    day,
    totalOverride: override,
  }
}

export function saveSettings(next: Partial<SalarySettings>) {
  const merged: SalarySettings = {
    ...getSettings(),
    ...next,
  }

  merged.pay = Math.max(0, Math.round(Number(merged.pay) * 100) / 100)
  merged.day = clampDay(merged.day)
  merged.totalOverride =
    typeof merged.totalOverride === 'number' && Number.isFinite(merged.totalOverride) && merged.totalOverride > 0
      ? Math.round(merged.totalOverride * 100) / 100
      : null

  AppStorage.set(KEY, merged)
  Widget.reloadAll()

  return merged
}

export function resetSettings() {
  AppStorage.remove(KEY)
  Widget.reloadAll()
}

/** 金额格式化: 9,847 / 9,847.07 */
export function money(value: number): string {
  const rounded = Math.round(value * 100) / 100
  const hasDecimal = Math.abs(rounded % 1) > 0.001
  const text = hasDecimal ? rounded.toFixed(2) : rounded.toFixed(0)
  const parts = text.split('.')
  const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return parts[1] ? `${intPart}.${parts[1]}` : intPart
}

export type Snapshot = {
  /** 是否已经填过月薪 */
  configured: boolean
  pay: number
  day: number
  /** 今年已发次数 */
  paidCount: number
  /** 最近一次已发的月份(1-12), 0 表示今年还没发 */
  lastPaidMonth: number
  /** 例如 "11 月工资" */
  lastPaidLabel: string
  /** 最近一次已发金额(有修正时按修正值均摊, 否则就是月薪) */
  lastPaidAmount: number
  /** 今年累计 */
  yearTotal: number
  /** 今年累计是否用了手动修正 */
  totalIsManual: boolean
  /** 本月是否已经发过 */
  currentMonthPaid: boolean
  /** 下次发薪日期 */
  nextDate: Date
  /** 例如 "12 月 15 日" */
  nextLabel: string
  /** 距下次发薪天数 */
  daysToNext: number
  /** 今年还剩几次 */
  remainCount: number
  year: number
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function computeSnapshot(settings: SalarySettings, now: Date = new Date()): Snapshot {
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const date = now.getDate()
  const day = clampDay(settings.day)
  const configured = settings.pay > 0

  const currentMonthPaid = date >= day
  const paidCount = Math.min(12, now.getMonth() + (currentMonthPaid ? 1 : 0))
  const lastPaidMonth = paidCount

  // 下次发薪日: 本月还没发 -> 本月; 已发 -> 下月
  let nextDate: Date
  if (!currentMonthPaid) {
    nextDate = new Date(year, month - 1, day)
  } else {
    nextDate = new Date(year, month, day) // 下个月(month 是 1-based, 索引正好 +1)
  }
  if (nextDate.getDate() !== day) {
    // 目标月没有这一天时退回当月最后一天
    const last = new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0)
    nextDate = last
  }

  const daysToNext = Math.max(
    0,
    Math.round((startOfDay(nextDate).getTime() - startOfDay(now).getTime()) / 86_400_000)
  )

  const totalIsManual = settings.totalOverride != null
  const yearTotal = totalIsManual
    ? Math.round((settings.totalOverride as number) * 100) / 100
    : Math.round(settings.pay * paidCount * 100) / 100

  const lastPaidAmount = lastPaidMonth === 0
    ? 0
    : totalIsManual
      ? Math.round((yearTotal / paidCount) * 100) / 100
      : settings.pay

  const lastPaidLabel = lastPaidMonth === 0 ? '今年还没发' : `${lastPaidMonth} 月工资`

  return {
    configured,
    pay: settings.pay,
    day,
    paidCount,
    lastPaidMonth,
    lastPaidLabel,
    lastPaidAmount,
    yearTotal,
    totalIsManual,
    currentMonthPaid,
    nextDate,
    nextLabel: `${nextDate.getMonth() + 1} 月 ${nextDate.getDate()} 日`,
    daysToNext,
    remainCount: Math.max(0, 12 - paidCount),
    year,
  }
}
