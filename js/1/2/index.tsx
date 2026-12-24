import {
  Button,
  Navigation,
  Text,
  VStack,
  HStack,
  Spacer,
  ScrollView,
  useState,
  useEffect,
  DocumentInteraction,
  Script
} from 'scripting'

import {
  createManualBackup,
  restoreBackup,
  loadBackups,
  formatDate,
  formatSize,
  deleteBackup,
  getBackupFolder,
  getBoxJSStats,
  type BackupItem,
  type LastOperation,
  getLastOperation,
  getAutoBackupInterval,
  setAutoBackupInterval
} from './backup'

function BackupPage() {
  const dismiss = Navigation.useDismiss()

  const [backups, setBackups] = useState<BackupItem[]>([])
  const [status, setStatus] = useState('正在读取备份记录')
  const [busy, setBusy] = useState(false)
  const [folderStatus, setFolderStatus] = useState('检查中')
  const [lastOperation, setLastOperation] = useState<LastOperation | null>(null)
  const [autoBackupHours, setAutoBackupHours] = useState(6)

  const [stats, setStats] = useState({
    variables: '--',
    favoriteApps: '--',
    appSubscriptions: '--',
    sessions: '--',
    systemApps: '--',
    subscriptionCaches: '--'
  })

  const [statsStatus, setStatsStatus] = useState('正在读取 BoxJS 数据')

  async function refresh() {
    try {
      const list = await loadBackups()
      setBackups(list)
      setLastOperation(await getLastOperation())
      setStatus(`共有 ${list.length} 份历史备份`)
    } catch (e) {
      setStatus(`读取失败：${String(e)}`)
    }
  }

  async function checkFolder() {
    try {
      await getBackupFolder()
      setFolderStatus('正常')
    } catch (e) {
      setFolderStatus('不可用')
    }
  }

  async function refreshStats() {
    try {
      const result = await getBoxJSStats()

      setStats({
        variables: String(result.variables),
        favoriteApps: String(result.favoriteApps),
        appSubscriptions: String(result.appSubscriptions),
        sessions: String(result.sessions),
        systemApps: String(result.systemApps),
        subscriptionCaches: String(result.subscriptionCaches)
      })

      setStatsStatus('BoxJS 数据读取正常')
    } catch (e) {
      setStatsStatus(`统计读取失败：${String(e)}`)
    }
  }

  useEffect(() => {
    void refresh()
    void checkFolder()
    void refreshStats()
    void getAutoBackupInterval().then(setAutoBackupHours)
  }, [])

  async function changeAutoBackupInterval(hours: number) {
    if (busy || hours === autoBackupHours) return
    try {
      await setAutoBackupInterval(hours)
      setAutoBackupHours(hours)
      setStatus(`自动备份间隔已设为每 ${hours} 小时`)
    } catch (e) {
      setStatus(`设置自动备份间隔失败：${String(e)}`)
    }
  }

  async function manualBackup() {
    if (busy) return

    setBusy(true)
    setStatus('正在获取 BoxJS 数据……')

    try {
      const result = await createManualBackup()
      setStatus(`备份成功：${result.name}`)
      await refresh()
      await checkFolder()
      await refreshStats()
    } catch (e) {
      setStatus(`备份失败：${String(e)}`)
    }

    setBusy(false)
  }

  async function restoreItem(item: BackupItem) {
    if (busy) return

    setBusy(true)
    setStatus(`正在恢复：${item.name}，先自动备份当前数据……`)

    try {
      const result = await restoreBackup(item.path)
      await refresh()
      await refreshStats()
      setStatus(`恢复成功：${item.name}；恢复前备份：${result.safetyBackup.name}`)
    } catch (e) {
      setStatus(`恢复失败：${String(e)}`)
    }

    setBusy(false)
  }

  async function restoreLatest() {
    if (backups.length === 0) {
      setStatus('暂无历史备份可恢复')
      return
    }
    await restoreItem(backups[0])
  }

  async function exportBackup(item: BackupItem) {
    try {
      setStatus(`正在导出：${item.name}`)

      // 优先使用系统完整导出菜单；部分 Scripting 版本未提供该方法，需安全降级。
      const optionsMenu = (DocumentInteraction as any)?.optionsMenu

      if (typeof optionsMenu === 'function') {
        const result = await optionsMenu(item.path)

        if (result == null) {
          setStatus('导出菜单已关闭或操作已完成')
          return
        }

        setStatus(`已打开导出方式：${item.name}`)
        return
      }

      // 兼容没有导出菜单的版本：复制到 Files 可见的 Scripting/Documents 目录。
      const exportFolder = FileManager.documentsDirectory + '/BoxJS备份导出'
      const exportPath = exportFolder + '/' + item.name

      await FileManager.createDirectory(exportFolder, true)

      if (await FileManager.exists(exportPath)) {
        await FileManager.remove(exportPath)
      }

      await FileManager.copyFile(item.path, exportPath)

      setStatus(`系统导出菜单不可用，已复制到“文件”App：Scripting/BoxJS备份导出/${item.name}`)
    } catch (e) {
      setStatus(`导出失败：${String(e)}`)
    }
  }

  async function removeBackup(item: BackupItem) {
    try {
      await deleteBackup(item.path)
      setStatus(`已删除：${item.name}`)
      await refresh()
    } catch (e) {
      setStatus(`删除失败：${String(e)}`)
    }
  }

  const latest = backups.length > 0 ? backups[0] : null
  const totalSize = backups.reduce((sum, item) => sum + item.size, 0)

  return (
    <VStack spacing={0}>

      {/* 固定顶部标题栏 */}
      <VStack padding={18} spacing={0}>
        <HStack>
          <VStack spacing={3}>
            <Text font="title">☁️ Boxjs 备份与恢复</Text>
            <Text font="caption">数据保护 · 自动备份 · 历史管理</Text>
          </VStack>
          <Spacer />
          <Button title="关闭" action={() => dismiss()} />
        </HStack>
      </VStack>

      {/* 下方内容独立滚动 */}
      <ScrollView axes="vertical">
        <VStack spacing={16} padding={18}>

          <VStack
            spacing={12}
            padding={16}
            backgroundColor="#F2F2F7"
            cornerRadius={16}
          >
            <HStack>
              <Text font="headline">备份概览</Text>
              <Spacer />
              <Text>{busy ? '⏳ 处理中' : '● 就绪'}</Text>
            </HStack>

            <Text>{status}</Text>

            <HStack>
              <VStack spacing={4}>
                <Text font="caption">历史备份</Text>
                <Text font="title">{backups.length} 份</Text>
              </VStack>

              <Spacer />

              <VStack spacing={4}>
                <Text font="caption">占用空间</Text>
                <Text font="title">{formatSize(totalSize)}</Text>
              </VStack>
            </HStack>

            <VStack spacing={5}>
              <Text font="caption">{lastOperation?.type === 'restore' ? '最近恢复' : '最近备份'}</Text>
              <Text>{lastOperation ? formatDate(lastOperation.date) : latest ? formatDate(latest.date) : '--'}</Text>
            </VStack>

            <HStack>
              <Text font="caption">共享目录</Text>
              <Spacer />
              <Text>{folderStatus}</Text>
            </HStack>
          </VStack>

          <VStack
            spacing={12}
            padding={16}
            backgroundColor="#F2F2F7"
            cornerRadius={16}
          >
            <HStack>
              <Text font="headline">📊 BoxJS 数据统计</Text>
              <Spacer />
              <Button title="刷新" action={refreshStats} />
            </HStack>

            <Text font="caption">{statsStatus}</Text>

            <HStack>
              <VStack spacing={4}>
                <Text font="caption">变量数量</Text>
                <Text font="title">{stats.variables}</Text>
              </VStack>

              <Spacer />

              <VStack spacing={4}>
                <Text font="caption">收藏应用</Text>
                <Text font="title">{stats.favoriteApps}</Text>
              </VStack>

              <Spacer />

              <VStack spacing={4}>
                <Text font="caption">应用订阅</Text>
                <Text font="title">{stats.appSubscriptions}</Text>
              </VStack>
            </HStack>

            <HStack>
              <VStack spacing={4}>
                <Text font="caption">会话数量</Text>
                <Text font="title">{stats.sessions}</Text>
              </VStack>

              <Spacer />

              <VStack spacing={4}>
                <Text font="caption">系统应用</Text>
                <Text font="title">{stats.systemApps}</Text>
              </VStack>

              <Spacer />

              <VStack spacing={4}>
                <Text font="caption">订阅缓存</Text>
                <Text font="title">{stats.subscriptionCaches}</Text>
              </VStack>
            </HStack>
          </VStack>

          <VStack
            spacing={10}
            padding={16}
            backgroundColor="#F2F2F7"
            cornerRadius={16}
          >
            <Text font="headline">⏱ 自动备份间隔</Text>
            <Text font="caption">每天从 00:00 开始计算，当前设置：每 {autoBackupHours} 小时</Text>
            <HStack spacing={6}>
              {[3, 6, 8, 12, 24].map(hours => (
                <Button
                  key={hours}
                  title={autoBackupHours === hours ? `✓ ${hours}小时` : `${hours}小时`}
                  action={() => changeAutoBackupInterval(hours)}
                  disabled={busy}
                />
              ))}
            </HStack>
          </VStack>

          <VStack spacing={10}>
            <Text font="headline">备份操作</Text>

            <HStack spacing={10}>
              <Button
                title={busy ? '处理中…' : '☁️ 备份'}
                action={manualBackup}
                disabled={busy}
              />
              <Button
                title="恢复最近备份"
                action={restoreLatest}
                disabled={busy || backups.length === 0}
              />
            </HStack>

            <Button
              title="刷新历史记录"
              action={refresh}
              disabled={busy}
            />
          </VStack>

          <HStack>
            <Text font="headline">历史备份</Text>
            <Spacer />
            <Text font="caption">{backups.length} 个文件</Text>
          </HStack>

          {backups.length === 0 ? (
            <VStack padding={24} spacing={8}>
              <Text>📂 暂无历史备份</Text>
              <Text font="caption">创建备份后会显示在这里</Text>
            </VStack>
          ) : (
            <VStack spacing={12}>
              {backups.map((item, index) => (
                <VStack
                  key={item.name}
                  spacing={9}
                  padding={14}
                  backgroundColor="#F2F2F7"
                  cornerRadius={14}
                >
                  <HStack>
                    <Text font="headline">
                      {index === 0 ? '📌 最近备份' : `备份 ${index + 1}`}
                    </Text>
                    <Spacer />
                    <Text font="caption">{formatSize(item.size)}</Text>
                  </HStack>

                  <Text font="caption">{item.name}</Text>
                  <Text font="caption">{formatDate(item.date)}</Text>

                  <HStack spacing={10}>
                    <Button
                      title="恢复此备份"
                      action={() => restoreItem(item)}
                      disabled={busy}
                    />
                    <Button
                      title="导出"
                      action={() => exportBackup(item)}
                    />
                    <Button
                      title="删除"
                      action={() => removeBackup(item)}
                    />
                  </HStack>
                </VStack>
              ))}
            </VStack>
          )}

          <Text font="caption">
            备份文件保存在 App Group 共享目录中。
          </Text>

        </VStack>
      </ScrollView>
    </VStack>
  )
}

async function main() {
  await Navigation.present({
    element: <BackupPage />,
    modalPresentationStyle: 'fullScreen'
  })

  // 面板关闭后彻底结束脚本，避免残留后台运行实例。
  Script.exit()
}

void main()