import {
  Button,
  Image,
  Navigation,
  Text,
  VStack,
  HStack,
  Spacer,
  ScrollView,
  RoundedRectangle,
  Capsule,
  Circle,
  DocumentInteraction,
  Script,
  Widget,
  useEffect,
  useState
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

import { getThemeMode, setThemeMode, palette, type ThemeMode } from './theme'

function BackupPage() {
  const dismiss = Navigation.useDismiss()

  const [backups, setBackups] = useState<BackupItem[]>([])
  const [status, setStatus] = useState('正在读取备份记录')
  const [busy, setBusy] = useState(false)
  const [folderStatus, setFolderStatus] = useState('检查中')
  const [lastOperation, setLastOperation] = useState<LastOperation | null>(null)
  const [autoBackupHours, setAutoBackupHours] = useState(6)
  const [themeMode, setThemeModeState] = useState<ThemeMode>(getThemeMode())

  const [stats, setStats] = useState({
    variables: '--',
    favoriteApps: '--',
    appSubscriptions: '--',
    sessions: '--',
    systemApps: '--',
    subscriptionCaches: '--'
  })

  const [statsStatus, setStatsStatus] = useState('正在读取 BoxJS 数据')

  const P = palette(themeMode)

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

  function changeTheme(mode: ThemeMode) {
    setThemeMode(mode)
    setThemeModeState(mode)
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

  // ── 组件 ────────────────────────────────────────────────
  function Card(props: { children?: any; radius?: number }) {
    return (
      <VStack
        alignment="leading"
        spacing={11}
        padding={14}
        frame={{ maxWidth: 'infinity', alignment: 'topLeading' }}
        background={<RoundedRectangle cornerRadius={props.radius ?? 18} style="continuous" fill={P.card} />}
      >
        {props.children}
      </VStack>
    )
  }

  function SectionTitle(props: { title: string; right?: any }) {
    return (
      <HStack spacing={8} alignment="center" frame={{ maxWidth: 'infinity' }}>
        <Text font={15} fontWeight="semibold" foregroundStyle={P.text}>{props.title}</Text>
        <Spacer minLength={4} />
        {props.right ?? null}
      </HStack>
    )
  }

  function StatCell(props: { label: string; value: string | number; strong?: boolean }) {
    return (
      <VStack
        alignment="leading"
        spacing={1}
        padding={{ horizontal: 10, vertical: 9 }}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
        background={<RoundedRectangle cornerRadius={12} style="continuous" fill={P.cell} />}
      >
        <Text font={10} foregroundStyle={P.sub} lineLimit={1}>{props.label}</Text>
        <Text
          font={props.strong ? 20 : 18}
          fontWeight="semibold"
          fontDesign="rounded"
          monospacedDigit
          foregroundStyle={P.text}
          lineLimit={1}
          minScaleFactor={0.7}
        >
          {String(props.value)}
        </Text>
      </VStack>
    )
  }

  function ActionButton(props: {
    title: string
    symbol: string
    onTap: () => void
    disabled?: boolean
    primary?: boolean
  }) {
    const fg = props.primary ? '#0B130C' : P.text
    const bg = props.primary ? P.accent : P.card
    return (
      <Button action={props.onTap} buttonStyle="plain" disabled={props.disabled}>
        <HStack
          spacing={6}
          alignment="center"
          justify="center"
          padding={{ vertical: 10 }}
          frame={{ maxWidth: 'infinity' }}
          background={<Capsule fill={bg} />}
        >
          <Image
            systemName={props.symbol}
            font={13}
            fontWeight="semibold"
            foregroundStyle={props.primary ? fg : P.sub}
          />
          <Text font={13} fontWeight="semibold" foregroundStyle={fg}>{props.title}</Text>
        </HStack>
      </Button>
    )
  }

  function TextButton(props: { title: string; onTap: () => void; disabled?: boolean; tint?: string }) {
    return (
      <Button action={props.onTap} buttonStyle="plain" disabled={props.disabled}>
        <Text
          font={13}
          fontWeight="medium"
          foregroundStyle={props.disabled ? P.sub : props.tint ?? P.tint}
          padding={{ horizontal: 4, vertical: 2 }}
        >
          {props.title}
        </Text>
      </Button>
    )
  }

  function ThemeOption(props: { mode: ThemeMode; title: string; symbol: string }) {
    const on = themeMode === props.mode
    return (
      <Button action={() => changeTheme(props.mode)} buttonStyle="plain">
        <VStack
          spacing={3}
          alignment="center"
          padding={{ vertical: 9 }}
          frame={{ maxWidth: 'infinity' }}
          background={<RoundedRectangle cornerRadius={12} style="continuous" fill={on ? P.accent : P.cell} />}
        >
          <Image
            systemName={props.symbol}
            font={16}
            fontWeight="semibold"
            foregroundStyle={on ? '#0B130C' : P.sub}
          />
          <Text font={11} fontWeight="semibold" foregroundStyle={on ? '#0B130C' : P.text} lineLimit={1}>
            {props.title}
          </Text>
        </VStack>
      </Button>
    )
  }

  return (
    <VStack
      spacing={0}
      background={<RoundedRectangle cornerRadius={0} fill={P.bg} />}
      frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}
    >

      {/* 顶部 */}
      <HStack spacing={10} padding={{ horizontal: 16, vertical: 14 }} frame={{ maxWidth: 'infinity' }}>
        <Image systemName="externaldrive.fill" font={22} foregroundStyle={P.accent} frame={{ width: 26, height: 26 }} />
        <VStack alignment="leading" spacing={1}>
          <Text font={20} fontWeight="semibold" foregroundStyle={P.text}>BoxJS 备份</Text>
          <Text font={11} foregroundStyle={P.sub}>数据保护 · 自动备份 · 历史管理</Text>
        </VStack>
        <Spacer minLength={6} />
        <TextButton title="关闭" onTap={() => dismiss()} tint={P.tint} />
      </HStack>

      <ScrollView axes="vertical">
        <VStack spacing={12} padding={{ horizontal: 16, vertical: 4 }}>

          {/* 概览 */}
          <Card>
            <HStack spacing={8} alignment="center" frame={{ maxWidth: 'infinity' }}>
              <Circle fill={busy ? P.warn : P.accent} frame={{ width: 8, height: 8 }} />
              <Text font={12} fontWeight="medium" foregroundStyle={busy ? P.warn : P.accent}>
                {busy ? '处理中' : '就绪'}
              </Text>
              <Spacer minLength={4} />
              <Text font={10} foregroundStyle={P.sub}>{`共享目录 ${folderStatus}`}</Text>
            </HStack>

            <HStack spacing={10} alignment="firstTextBaseline" frame={{ maxWidth: 'infinity' }}>
              <Text font={38} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle={P.text}>
                {String(backups.length)}
              </Text>
              <Text font={12} foregroundStyle={P.sub}>份历史备份</Text>
              <Spacer minLength={4} />
              <VStack alignment="trailing" spacing={1}>
                <Text font={17} fontWeight="semibold" fontDesign="rounded" monospacedDigit foregroundStyle={P.text}>
                  {formatSize(totalSize)}
                </Text>
                <Text font={10} foregroundStyle={P.sub}>占用空间</Text>
              </VStack>
            </HStack>

            <VStack alignment="leading" spacing={1}>
              <Text font={10} foregroundStyle={P.sub}>
                {lastOperation?.type === 'restore' ? '最近恢复' : '最近备份'}
              </Text>
              <Text font={12} foregroundStyle={P.text} lineLimit={1}>
                {lastOperation ? formatDate(lastOperation.date) : latest ? formatDate(latest.date) : '--'}
              </Text>
            </VStack>

            <Text font={11} foregroundStyle={P.sub} lineLimit={3}>{status}</Text>
          </Card>

          {/* 统计 */}
          <Card>
            <SectionTitle title="BoxJS 数据" right={<TextButton title="刷新" onTap={refreshStats} />} />
            <VStack spacing={7} frame={{ maxWidth: 'infinity' }}>
              <HStack spacing={7}>
                <StatCell label="变量数量" value={stats.variables} strong />
                <StatCell label="收藏应用" value={stats.favoriteApps} strong />
                <StatCell label="应用订阅" value={stats.appSubscriptions} strong />
              </HStack>
              <HStack spacing={7}>
                <StatCell label="会话数量" value={stats.sessions} />
                <StatCell label="系统应用" value={stats.systemApps} />
                <StatCell label="订阅缓存" value={stats.subscriptionCaches} />
              </HStack>
            </VStack>
            <Text font={10} foregroundStyle={P.sub} lineLimit={2}>{statsStatus}</Text>
          </Card>

          {/* 外观 */}
          <Card>
            <SectionTitle title="小组件外观" />
            <Text font={11} foregroundStyle={P.sub} lineLimit={2}>
              组件底色跟这里走，改完桌面会自己刷新
            </Text>
            <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
              <ThemeOption mode="auto" title="跟随系统" symbol="circle.lefthalf.filled" />
              <ThemeOption mode="dark" title="深色" symbol="moon.fill" />
              <ThemeOption mode="light" title="浅色" symbol="sun.max.fill" />
            </HStack>
          </Card>

          {/* 自动备份间隔 */}
          <Card>
            <SectionTitle title="自动备份间隔" right={<Text font={10} foregroundStyle={P.sub}>{`每 ${autoBackupHours} 小时`}</Text>} />
            <Text font={11} foregroundStyle={P.sub} lineLimit={2}>每天从 00:00 开始算，变化时才会真正写备份</Text>
            <HStack spacing={6} frame={{ maxWidth: 'infinity' }}>
              {[3, 6, 8, 12, 24].map(hours => {
                const on = autoBackupHours === hours
                return (
                  <Button
                    key={hours}
                    action={() => changeAutoBackupInterval(hours)}
                    buttonStyle="plain"
                    disabled={busy}
                  >
                    <VStack
                      spacing={0}
                      alignment="center"
                      padding={{ vertical: 7 }}
                      frame={{ maxWidth: 'infinity' }}
                      background={<Capsule fill={on ? P.accent : P.cell} />}
                    >
                      <Text font={12} fontWeight="semibold" foregroundStyle={on ? '#0B130C' : P.text} lineLimit={1}>
                        {String(hours)}
                      </Text>
                      <Text font={9} foregroundStyle={on ? '#0B130C' : P.sub} lineLimit={1}>小时</Text>
                    </VStack>
                  </Button>
                )
              })}
            </HStack>
          </Card>

          {/* 操作 */}
          <Card>
            <SectionTitle title="备份操作" />
            <HStack spacing={8} frame={{ maxWidth: 'infinity' }}>
              <ActionButton
                title={busy ? '处理中…' : '立即备份'}
                symbol="icloud.and.arrow.up"
                onTap={manualBackup}
                disabled={busy}
                primary
              />
              <ActionButton
                title="恢复最近备份"
                symbol="clock.arrow.circlepath"
                onTap={restoreLatest}
                disabled={busy || backups.length === 0}
              />
            </HStack>
            <Text font={10} foregroundStyle={P.sub} lineLimit={2}>
              恢复前会自动先备份一次当前数据
            </Text>
          </Card>

          {/* 历史 */}
          <HStack spacing={8} alignment="center" frame={{ maxWidth: 'infinity' }}>
            <Text font={15} fontWeight="semibold" foregroundStyle={P.text}>历史备份</Text>
            <Spacer minLength={4} />
            <Text font={10} foregroundStyle={P.sub}>{`${backups.length} 个文件`}</Text>
          </HStack>

          {backups.length === 0 ? (
            <Card>
              <HStack spacing={8} alignment="center" frame={{ maxWidth: 'infinity' }}>
                <Image systemName="tray" font={16} foregroundStyle={P.sub} />
                <Text font={12} foregroundStyle={P.text}>暂无历史备份</Text>
                <Spacer minLength={4} />
                <Text font={10} foregroundStyle={P.sub}>点「立即备份」创建</Text>
              </HStack>
            </Card>
          ) : (
            <VStack spacing={9} frame={{ maxWidth: 'infinity' }}>
              {backups.map((item, index) => (
                <VStack
                  key={item.name}
                  alignment="leading"
                  spacing={6}
                  padding={13}
                  frame={{ maxWidth: 'infinity', alignment: 'topLeading' }}
                  background={<RoundedRectangle cornerRadius={16} style="continuous" fill={P.card} />}
                >
                  <HStack spacing={7} alignment="center" frame={{ maxWidth: 'infinity' }}>
                    <Image
                      systemName={index === 0 ? 'pin.fill' : 'doc.text.fill'}
                      font={12}
                      foregroundStyle={index === 0 ? P.accent : P.sub}
                    />
                    <Text font={13} fontWeight="semibold" foregroundStyle={P.text} lineLimit={1}>
                      {index === 0 ? '最近备份' : `备份 ${index + 1}`}
                    </Text>
                    <Spacer minLength={4} />
                    <Text font={11} foregroundStyle={P.sub}>{formatSize(item.size)}</Text>
                  </HStack>

                  <Text font={10} foregroundStyle={P.sub} lineLimit={1}>{item.name}</Text>
                  <Text font={10} foregroundStyle={P.sub} lineLimit={1}>{formatDate(item.date)}</Text>

                  <HStack spacing={10} alignment="center" frame={{ maxWidth: 'infinity' }}>
                    <TextButton title="恢复" onTap={() => restoreItem(item)} disabled={busy} />
                    <TextButton title="导出" onTap={() => exportBackup(item)} />
                    <TextButton title="删除" onTap={() => removeBackup(item)} tint="#FF453A" />
                    <Spacer minLength={2} />
                  </HStack>
                </VStack>
              ))}
            </VStack>
          )}

          <Text font={10} foregroundStyle={P.sub} padding={{ vertical: 8 }}>
            备份文件保存在 App Group 共享目录中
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
