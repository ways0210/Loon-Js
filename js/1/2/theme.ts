// BoxJS 备份 / theme.ts
// 外观设置: 跟随系统 / 深色 / 浅色, 面板和小组件共用一份

import { Device, Widget } from 'scripting'

const AppStorage = Storage as unknown as {
  get<T = unknown>(key: string): T | null
  set(key: string, value: unknown): void
  remove(key: string): void
}

export type ThemeMode = 'auto' | 'light' | 'dark'

const KEY = 'boxjs.theme'

export function getThemeMode(): ThemeMode {
  const raw = AppStorage.get<string>(KEY)
  return raw === 'light' || raw === 'dark' ? raw : 'auto'
}

export function setThemeMode(mode: ThemeMode) {
  AppStorage.set(KEY, mode)
  Widget.reloadAll()
}

export function themeModeLabel(mode: ThemeMode): string {
  return mode === 'light' ? '浅色' : mode === 'dark' ? '深色' : '跟随系统'
}

/** 当前是否按深色渲染 */
export function resolveDark(mode = getThemeMode()): boolean {
  if (mode === 'light') return false
  if (mode === 'dark') return true
  return Device.colorScheme === 'dark'
}

export type Palette = {
  dark: boolean
  /** 整卡底色 */
  bg: string
  /** 胶囊按钮底 */
  card: string
  /** 数据格子底 */
  cell: string
  text: string
  sub: string
  line: string
  /** 正常 / 绿 */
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

export function palette(mode = getThemeMode()): Palette {
  return resolveDark(mode) ? DARK : LIGHT
}
