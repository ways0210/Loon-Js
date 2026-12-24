
const BACKUP_PREFIX = 'BoxJS_Backup_'
const BACKUP_FOLDER = '/BoxJS备份'
const AUTO_BACKUP_INTERVAL_FILE = 'BoxJS_AutoBackup_Interval.json'
const DEFAULT_AUTO_BACKUP_HOURS = 6
const ALLOWED_AUTO_BACKUP_HOURS = [3, 6, 8, 12, 24]
const AUTO_STATE_FILE = 'BoxJS_AutoBackup_State.json'
const LAST_OPERATION_FILE = 'BoxJS_LastOperation.json'

export type BackupItem = {
  name: string
  path: string
  size: number
  date: number
}

export type BoxJSStats = {
  variables: number
  favoriteApps: number
  appSubscriptions: number
  sessions: number
  systemApps: number
  subscriptionCaches: number
}

export function formatSize(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)} KB`
  return `${(size / 1024 / 1024).toFixed(2)} MB`
}

export function formatDate(value: number) {
  const time = value < 1000000000000 ? value * 1000 : value
  const date = new Date(time)

  if (isNaN(date.getTime())) return '--'

  const pad = (n: number) => String(n).padStart(2, '0')

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function makeFileName() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')

  return `${BACKUP_PREFIX}${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.json`
}

// 自动备份间隔设置：仅允许 3、6、8、12、24 小时，默认保持原来的 6 小时
export async function getAutoBackupInterval(): Promise<number> {
  try {
    const folder = await getBackupFolder()
    const value = JSON.parse(
      await FileManager.readAsString(folder + '/' + AUTO_BACKUP_INTERVAL_FILE)
    )
    if (ALLOWED_AUTO_BACKUP_HOURS.includes(value.hours)) return value.hours
  } catch (e) {
    // 首次使用时采用默认值
  }
  return DEFAULT_AUTO_BACKUP_HOURS
}

export async function setAutoBackupInterval(hours: number) {
  if (!ALLOWED_AUTO_BACKUP_HOURS.includes(hours)) {
    throw new Error('不支持的自动备份间隔')
  }
  const folder = await getBackupFolder()
  await FileManager.writeAsString(
    folder + '/' + AUTO_BACKUP_INTERVAL_FILE,
    JSON.stringify({ hours })
  )
  return hours
}

// 获取每天的自动检查周期
function getAutoSlot(now: number, intervalHours: number) {
  const AUTO_BACKUP_INTERVAL = intervalHours * 60 * 60 * 1000;
  const date = new Date(now)

  // 当天 00:00
  const midnight = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime()

  // 当前属于第几个检查周期
  const slot = Math.floor(
    (now - midnight) / AUTO_BACKUP_INTERVAL
  )

  const pad = (n: number) => String(n).padStart(2, '0')

  const dateKey =
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

  return {
    key: `${dateKey}_${intervalHours}_${slot}`,
    nextTime: midnight + (slot + 1) * AUTO_BACKUP_INTERVAL
  }
}

// 获取下一次自动检查时间，供小组件使用
export async function getNextAutoBackupTime(now = Date.now()) {
  const intervalHours = await getAutoBackupInterval()
  return getAutoSlot(now, intervalHours).nextTime
}

export async function getBackupFolder() {
  const root = FileManager.appGroupDocumentsDirectory
  if (!root) throw new Error('App Group 目录不可用')

  const folder = root + BACKUP_FOLDER
  await FileManager.createDirectory(folder, true)

  return folder
}

// 获取 BoxJS 原始数据对象
async function fetchBoxJSData(): Promise<any> {
  const response = await fetch('https://boxjs.com/query/boxdata')

  if (!response.ok) {
    throw new Error(`BoxJS 请求失败：HTTP ${response.status}`)
  }

  const data = await response.json()

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('BoxJS 返回的数据结构异常')
  }

  if (!data.datas || typeof data.datas !== 'object' || Array.isArray(data.datas)) {
    throw new Error('BoxJS 数据中缺少 datas 字段')
  }

  return data
}

// 获取 BoxJS 完整数据
export async function getBoxJSData() {
  const data = await fetchBoxJSData()
  const json = JSON.stringify(data, null, 2)

  if (!json || json.length < 10) {
    throw new Error('返回的数据为空或异常')
  }

  return json
}

// 获取 BoxJS 数据统计
export async function getBoxJSStats(): Promise<BoxJSStats> {
  const data = await fetchBoxJSData()
  const usercfgs = data.usercfgs || {}

  return {
    variables: Object.keys(data.datas || {}).length,
    favoriteApps: Array.isArray(usercfgs.favapps)
      ? usercfgs.favapps.length
      : 0,
    appSubscriptions: Array.isArray(usercfgs.appsubs)
      ? usercfgs.appsubs.length
      : 0,
    sessions: Array.isArray(data.sessions)
      ? data.sessions.length
      : 0,
    systemApps: Array.isArray(data.sysapps)
      ? data.sysapps.length
      : 0,
    subscriptionCaches:
      data.appSubCaches &&
      typeof data.appSubCaches === 'object' &&
      !Array.isArray(data.appSubCaches)
        ? Object.keys(data.appSubCaches).length
        : 0,
  }
}

// 记录最近一次成功操作，供小组件和管理面板显示
export type LastOperation = {
  type: 'backup' | 'restore'
  date: number
}

async function saveLastOperation(type: LastOperation['type'], date = Date.now()) {
  const folder = await getBackupFolder()
  await FileManager.writeAsString(
    folder + '/' + LAST_OPERATION_FILE,
    JSON.stringify({ type, date })
  )
}

export async function getLastOperation(): Promise<LastOperation | null> {
  try {
    const folder = await getBackupFolder()
    const value = JSON.parse(
      await FileManager.readAsString(folder + '/' + LAST_OPERATION_FILE)
    )
    if (
      (value.type === 'backup' || value.type === 'restore') &&
      typeof value.date === 'number'
    ) return value as LastOperation
  } catch (e) {
    // 首次使用或尚无操作记录
  }
  return null
}

// 写入备份并校验
export async function saveBackup(json: string) {
  const folder = await getBackupFolder()
  const name = makeFileName()
  const path = folder + '/' + name

  await FileManager.writeAsString(path, json)

  const check = await FileManager.readAsString(path)

  if (check !== json) {
    throw new Error('文件内容校验不一致')
  }

  JSON.parse(check)

  const result = {
    name,
    path,
    size: check.length,
    date: Date.now(),
  }

  // 最多保留最近三份；新文件校验成功后，再清理更早的备份。
  // 清理失败只记录日志，不影响已经完成的新备份。
  try {
    const backups = await loadBackups()
    for (const oldBackup of backups.slice(3)) {
      try {
        await FileManager.remove(oldBackup.path)
        console.log(`已清理超出上限的旧备份：${oldBackup.name}`)
      } catch (e) {
        console.log(`清理旧备份失败：${oldBackup.name}`, e)
      }
    }
  } catch (e) {
    console.log('检查旧备份数量失败：', e)
  }

  return result
}

// 手动备份：不受自动备份间隔限制
export async function createManualBackup() {
  const json = await getBoxJSData()
  const result = await saveBackup(json)
  await saveLastOperation('backup', result.date)
  return result
}

// 读取历史备份
export async function loadBackups(): Promise<BackupItem[]> {
  const folder = await getBackupFolder()
  const names = await FileManager.readDirectory(folder)

  const files = names
    .filter(name => /^BoxJS_Backup_.*\.json$/i.test(name))
    .sort()
    .reverse()

  const result: BackupItem[] = []

  for (const name of files) {
    const path = folder + '/' + name

    try {
      const info = await FileManager.stat(path)

      result.push({
        name,
        path,
        size: info.size,
        date: info.modificationDate,
      })
    } catch (e) {
      console.log(`读取文件信息失败：${name}`, e)
    }
  }

  return result
}

// 保存自动检查状态
async function saveAutoState(
  statePath: string,
  slotKey: string,
  now: number
) {
  await FileManager.writeAsString(
    statePath,
    JSON.stringify({
      lastSlotKey: slotKey,
      lastCheck: now,
    })
  )
}

// 自动备份：每天从 00:00 开始计算周期
export async function runAutoBackup() {
  const folder = await getBackupFolder()
  const statePath = folder + '/' + AUTO_STATE_FILE
  const now = Date.now()
  const intervalHours = await getAutoBackupInterval()

  const slot = getAutoSlot(now, intervalHours)

  // 检查当前周期是否已经执行
  try {
    const stateText = await FileManager.readAsString(statePath)
    const state = JSON.parse(stateText)

    let previousSlotKey = state.lastSlotKey

    // 兼容旧版本的 lastCheck 状态文件
    if (
      !previousSlotKey &&
      typeof state.lastCheck === 'number'
    ) {
      previousSlotKey = getAutoSlot(state.lastCheck, intervalHours).key
    }

    if (previousSlotKey === slot.key) {
      return {
        status: 'skipped',
        message: '当前周期已经检查过',
        nextTime: slot.nextTime,
      }
    }
  } catch (e) {
    // 首次运行或状态文件不存在，继续检查
  }

  // 获取最新 BoxJS 数据
  // 请求失败时不更新检查状态，下次可以重试
  const json = await getBoxJSData()

  // 比较最近一次备份
  const backups = await loadBackups()

  if (backups.length > 0) {
    const latest = await FileManager.readAsString(backups[0].path)

    if (latest === json) {
      await saveAutoState(statePath, slot.key, now)

      return {
        status: 'unchanged',
        message: '数据没有变化，无需重复备份',
        nextTime: slot.nextTime,
      }
    }
  }

  // 数据有变化，创建新备份
  const result = await saveBackup(json)

  // 备份成功后才更新检查状态
  await saveAutoState(statePath, slot.key, now)
  await saveLastOperation('backup', result.date)

  return {
    status: 'success',
    message: `自动备份成功：${result.name}`,
    backup: result,
    nextTime: slot.nextTime,
  }
}

// 删除备份
export async function deleteBackup(path: string) {
  await FileManager.remove(path)
}


// 向 BoxJS 写入全局备份 API
async function postBoxJSAPI(api: string, body: any): Promise<any> {
  const response = await fetch(`https://boxjs.com/api/${api}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })

  if (!response.ok) {
    throw new Error(`BoxJS API 请求失败：HTTP ${response.status}`)
  }

  const result = await response.json()
  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    throw new Error('BoxJS API 返回数据异常')
  }

  if (result.code === -1) {
    throw new Error(result.message || 'BoxJS API 执行失败')
  }

  return result
}

// 从本地历史备份恢复 BoxJS；恢复前同时保存本地和 BoxJS 安全备份
export async function restoreBackup(path: string) {
  const json = await FileManager.readAsString(path)
  const boxData = JSON.parse(json)

  if (
    !boxData ||
    typeof boxData !== 'object' ||
    !boxData.datas ||
    typeof boxData.datas !== 'object' ||
    Array.isArray(boxData.datas)
  ) {
    throw new Error('备份文件结构异常，无法恢复')
  }

  // 先读取 BoxJS 当前全局备份索引，记录旧备份 ID，稍后只清理这些旧记录
  const currentBoxData = await fetchBoxJSData()
  const previousGlobalBackups = Array.isArray(currentBoxData.globalbaks)
    ? currentBoxData.globalbaks
    : []

  // 第一步：先把当前状态保存到本地，确保始终有回退文件
  const safetyBackup = await createManualBackup()

  // 第二步：再在 BoxJS 自身备份列表中保存一份当前状态
  const now = Date.now()
  const safetyId = `BoxJS_BeforeRestore_${now}`
  await postBoxJSAPI('saveGlobalBak', {
    id: safetyId,
    name: `恢复前自动备份 ${formatDate(now)}`,
    date: now
  })

  // 将 BoxJS 查询数据转换成 BoxJS 全局备份内部格式
  const backupData: Record<string, any> = {
    chavy_boxjs_userCfgs: boxData.usercfgs || {},
    chavy_boxjs_sessions: boxData.sessions || [],
    chavy_boxjs_cur_sessions: boxData.curSessions || {},
    chavy_boxjs_app_subCaches: boxData.appSubCaches || {}
  }
  Object.assign(backupData, boxData.datas)

  // 第三步：导入所选历史备份，再由 BoxJS 官方恢复接口执行还原
  const restoreId = `BoxJS_Restore_${now}`
  await postBoxJSAPI('impGlobalBak', {
    id: restoreId,
    name: `从本地恢复 ${formatDate(now)}`,
    date: now,
    bak: backupData
  })

  const restored = await postBoxJSAPI('revertGlobalBak', {
    id: restoreId
  })

  if (!restored.datas || typeof restored.datas !== 'object') {
    throw new Error('BoxJS 未返回有效恢复结果；恢复前备份已保留')
  }

  // 恢复确认成功后再清理 BoxJS 全局备份列表：
  // 保留本次恢复前的安全备份，删除旧记录和本次临时导入记录。
  // 清理失败只记日志，不影响已经完成的恢复；本地 JSON 历史备份不受影响。
  const idsToDelete = [
    ...previousGlobalBackups
      .map((item: any) => item && item.id)
      .filter((id: any) => typeof id === 'string' && id && id !== safetyId),
    restoreId
  ]

  for (const id of Array.from(new Set(idsToDelete))) {
    try {
      await postBoxJSAPI('delGlobalBak', { id })
      console.log(`已清理 BoxJS 旧全局备份：${id}`)
    } catch (e) {
      console.log(`清理 BoxJS 全局备份失败：${id}`, e)
    }
  }

  await saveLastOperation('restore', Date.now())

  return {
    safetyBackup,
    restoredVariables: Object.keys(restored.datas).length
  }
}
