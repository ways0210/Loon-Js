/** 颜色：想换配色改这里就行，浅色 / 深色各一套 */
import type { Color } from "scripting"

export interface Palette {
  bg: string
  card: string
  text: string
  sub: string
  /** 标题左侧竖条、农历节日 */
  accent: string
  /** 公历节日 */
  festival: string
  /** 农历节日 */
  lunar: string
  /** 节气 */
  solar: string
  /** 统计里的橙色数字（季节名） */
  statWarm: string
  /** 统计里的蓝色数字 */
  statCool: string
  /** 弱化文字（数九的天数） */
  dim: string
}

export const LIGHT_PALETTE: Palette = {
  bg: "#F1F1F3",
  card: "#E4E4E6",
  text: "#1C1C1E",
  sub: "#5F5F63",
  accent: "#FF0000",
  festival: "#D16000",
  lunar: "#FF0000",
  solar: "#0066AA",
  statWarm: "#FF7820",
  statCool: "#0066CC",
  dim: "#AAAAAA",
}

export const DARK_PALETTE: Palette = {
  bg: "#1C1C1E",
  card: "#2C2C2E",
  text: "#F2F2F7",
  sub: "#A1A1A6",
  accent: "#FF453A",
  festival: "#FF9F0A",
  lunar: "#FF453A",
  solar: "#64B5F6",
  statWarm: "#FF9F0A",
  statCool: "#64B5F6",
  dim: "#8E8E93",
}

export function getPalette(isDark: boolean): Palette {
  return isDark ? DARK_PALETTE : LIGHT_PALETTE
}

export function tint(hex: string, alpha: number): Color {
  const raw = hex.replace("#", "")
  const r = parseInt(raw.slice(0, 2), 16)
  const g = parseInt(raw.slice(2, 4), 16)
  const b = parseInt(raw.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})` as Color
}
