// 工资记录 / theme.ts
// 外观设置: 跟随系统 / 深色 / 浅色 / 红色
// 红色只作用于小组件, 面板始终按系统深浅色走, 免得太花看不清

import { Device, Widget } from 'scripting'

const AppStorage = Storage as unknown as {
  get<T = unknown>(key: string): T | null
  set(key: string, value: unknown): void
  remove(key: string): void
}

export type ThemeMode = 'auto' | 'light' | 'dark' | 'red'

const KEY = 'salary.theme'

export function getThemeMode(): ThemeMode {
  const raw = AppStorage.get<string>(KEY)
  if (raw === 'light' || raw === 'dark' || raw === 'red') return raw
  return 'auto'
}

export function setThemeMode(mode: ThemeMode) {
  AppStorage.set(KEY, mode)
  Widget.reloadAll()
}

export function themeModeLabel(mode: ThemeMode): string {
  if (mode === 'light') return '浅色'
  if (mode === 'dark') return '深色'
  if (mode === 'red') return '红色'
  return '跟随系统'
}

/** 当前是否按深色渲染 */
export function resolveDark(mode = getThemeMode()): boolean {
  if (mode === 'light') return false
  if (mode === 'dark') return true
  if (mode === 'red') return false
  return Device.colorScheme === 'dark'
}

export type Palette = {
  dark: boolean
  /** 整卡底色 */
  bg: string
  /** 数据格子底 */
  cell: string
  /** 次级容器底 */
  card: string
  text: string
  sub: string
  line: string
  /** 正常 / 绿(红色主题下为浅金) */
  accent: string
  /** 提醒 / 橙 */
  warn: string
  /** 链接蓝 */
  tint: string
}

const DARK: Palette = {
  dark: true,
  bg: '#141416',
  card: '#232326',
  cell: '#1C1C1F',
  text: '#FFFFFF',
  sub: '#9C9CA3',
  line: '#2C2C31',
  accent: '#30D158',
  warn: '#FF9F0A',
  tint: '#0A84FF',
}

const LIGHT: Palette = {
  dark: false,
  bg: '#FFFFFF',
  card: '#EEF0F3',
  cell: '#F5F6F8',
  text: '#111114',
  sub: '#86868B',
  line: '#E4E5E9',
  accent: '#22C55E',
  warn: '#F59E0B',
  tint: '#007AFF',
}

// 参考图那种红卡: 红底 + 白字 + 亮红格子
const RED: Palette = {
  dark: true,
  bg: '#E8354B',
  card: '#F14A60',
  cell: '#F25068',
  text: '#FFFFFF',
  sub: '#FFD9DE',
  line: '#FF7C8C',
  accent: '#FFE9A8',
  warn: '#FFD9DE',
  tint: '#FFFFFF',
}

export function palette(mode = getThemeMode()): Palette {
  if (mode === 'red') return RED
  return resolveDark(mode) ? DARK : LIGHT
}

/** 面板用: 红色主题回落成系统深浅色, 保证页面文字可读 */
export function panelPalette(mode = getThemeMode()): Palette {
  if (mode === 'red') return Device.colorScheme === 'dark' ? DARK : LIGHT
  return resolveDark(mode) ? DARK : LIGHT
}
