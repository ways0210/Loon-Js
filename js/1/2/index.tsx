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
  DocumentPicker,
  Data
} from 'scripting'

import {
  createManualBackup,
  loadBackups,
  formatDate,
  formatSize,
  deleteBackup,
  getBackupFolder,
  getBoxJSStats,
  type BackupItem
} from './backup'

function BackupPage() {
  const dismiss = Navigation.useDismiss()

  const [backups, setBackups] = useState<BackupItem[]>([])
  const [status, setStatus] = useState('正在读取备份记录')
  const [busy, setBusy] = useState(false)
  const [folderStatus, setFolderStatus] = useState('检查中')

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
  }, [])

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

  async function exportBackup(item: BackupItem) {
    try {
      setStatus(`正在导出：${item.name}`)

      const content = await FileManager.readAsString(item.path)
      const data = Data.fromRawString(content)
      if (!data) {
        throw new Error('备份内容转换失败，无法导出文件')
      }

      const exported = await DocumentPicker.exportFiles({
        files: [{ data, name: item.name }]
      })

      if (!exported || exported.length === 0) {
        setStatus('已取消导出')
        return
      }

      setStatus(`导出完成：${item.name}`)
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
            <Text font="title">☁️ BoxJS 备份管理</Text>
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
              <Text>{busy ? '⏳ 备份中' : '● 就绪'}</Text>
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
              <Text font="caption">最近备份</Text>
              <Text>{latest ? formatDate(latest.date) : '--'}</Text>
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

          <VStack spacing={10}>
            <Text font="headline">备份操作</Text>

            <Button
              title={busy ? '正在备份…' : '☁️ 立即备份'}
              action={manualBackup}
              disabled={busy}
            />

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

Navigation.present({
  element: <BackupPage />,
  modalPresentationStyle: 'fullScreen'
})