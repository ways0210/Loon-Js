/**
 * 节日清单（脚本里的「数据源」，想加节日就照格式往下加一行，不用改别的文件）
 *
 * 公历节日：month / day 是公历的月、日
 * 农历节日：month / day 是农历的月、日（会自动避开闰月）
 *
 * 24 节气不在这里写：节气按太阳黄经实时算出来，任何年份都不会错，也不用手动更新表格。
 */

export interface FestivalDef {
  name: string
  month: number
  day: number
}

/** 公历固定节日（橙色显示） */
export const SOLAR_FESTIVALS: FestivalDef[] = [
  { name: "元旦", month: 1, day: 1 },
  { name: "警察节", month: 1, day: 10 },
  { name: "情人节", month: 2, day: 14 },
  { name: "妇女节", month: 3, day: 8 },
  { name: "植树节", month: 3, day: 12 },
  { name: "愚人节", month: 4, day: 1 },
  { name: "劳动节", month: 5, day: 1 },
  { name: "青年节", month: 5, day: 4 },
  { name: "护士节", month: 5, day: 12 },
  { name: "儿童节", month: 6, day: 1 },
  { name: "建党节", month: 7, day: 1 },
  { name: "建军节", month: 8, day: 1 },
  { name: "医师节", month: 8, day: 19 },
  { name: "教师节", month: 9, day: 10 },
  { name: "九一八", month: 9, day: 18 },
  { name: "国庆", month: 10, day: 1 },
  { name: "记者节", month: 11, day: 8 },
]

/** 农历节日（红色显示） */
export const LUNAR_FESTIVALS: FestivalDef[] = [
  { name: "春节", month: 1, day: 1 },
  { name: "元宵节", month: 1, day: 15 },
  { name: "龙头节", month: 2, day: 2 },
  { name: "端午节", month: 5, day: 5 },
  { name: "七夕节", month: 7, day: 7 },
  { name: "中元节", month: 7, day: 15 },
  { name: "中秋节", month: 8, day: 15 },
  { name: "重阳节", month: 9, day: 9 },
  { name: "寒衣节", month: 10, day: 1 },
  { name: "腊八", month: 12, day: 8 },
]
