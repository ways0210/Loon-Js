import {
  VStack,
  HStack,
  Text,
  Image,
  Circle,
  ZStack,
  Spacer,
  Widget,
  Script
} from 'scripting'

import {
  runAutoBackup,
  loadBackups,
  formatDate,
  formatSize,
  getBoxJSStats,
  getNextAutoBackupTime,
  getLastOperation,
  createManualBackup,
  restoreBackup
} from './backup'

async function main() {
  let status = '检查中'
  let detail = '正在读取 BoxJS'
  let count = 0
  let time = '--'
  let timeLabel = '最近备份'
  let size = '--'
  let icon = '☁️'

  let variables = '--'
  let favoriteApps = '--'
  let appSubscriptions = '--'
  let sessions = '--'
  let systemApps = '--'
  let subscriptionCaches = '--'

  const family = Widget.family

  try {
    const result = await runAutoBackup()

    if (result.status === 'success') {
      status = '备份成功'
      detail = '数据已安全保存'
      icon = '✅'
    } else if (result.status === 'unchanged') {
      status = '运行正常'
      detail = '数据没有变化'
      icon = '🟢'
    } else if (result.status === 'skipped') {
      status = '已完成检查'
      detail = '等待下个检查周期'
      icon = ''
    }
  } catch (e) {
    status = '备份失败'
    detail = '请检查 BoxJS 连接'
    icon = '⚠️'
  }

  try {
    const lastOperation = await getLastOperation()
    if (lastOperation) {
      timeLabel = lastOperation.type === 'restore' ? '最近恢复' : '最近备份'
      time = formatDate(lastOperation.date)
    }

    const backups = await loadBackups()
    count = backups.length

    if (count > 0) {
      if (time === '--') time = formatDate(backups[0].date)
      size = formatSize(backups[0].size)
    }
  } catch (e) {
    console.log(String(e))
  }

  try {
    const stats = await getBoxJSStats()
    variables = String(stats.variables)
    favoriteApps = String(stats.favoriteApps)
    appSubscriptions = String(stats.appSubscriptions)
    sessions = String(stats.sessions)
    systemApps = String(stats.systemApps)
    subscriptionCaches = String(stats.subscriptionCaches)
  } catch (e) {
    console.log('统计读取失败：', String(e))
  }

  const shortTime = time.replace(
    /^\d{4}-(\d{2})-(\d{2}) (\d{2}:\d{2}).*$/,
    '$1/$2 $3'
  )

  // 小组件操作统一改为长按 1 秒，避免轻触误操作。
  async function manualBackupAction() {
    try {
      const result = await createManualBackup()
      console.log(`小组件手动备份成功：${result.name}`)
      Widget.reloadAll()
    } catch (e) {
      console.log('小组件手动备份失败：', String(e))
    }
  }

  async function restoreLatestAction() {
    try {
      const backups = await loadBackups()
      if (backups.length === 0) {
        console.log('暂无历史备份可恢复')
        return
      }

      const result = await restoreBackup(backups[0].path)
      console.log(`小组件恢复成功：${backups[0].name}；恢复前安全备份：${result.safetyBackup.name}`)
      Widget.reloadAll()
    } catch (e) {
      console.log('小组件恢复失败：', String(e))
    }
  }

  function ActionControl({
    title,
    file,
    action,
    iconOnly = false,
    width
  }: {
    title: string
    file: string
    action: () => Promise<void>
    iconOnly?: boolean
    width?: number
  }) {
    return (
      <HStack
        spacing={iconOnly ? 0 : 5}
        padding={iconOnly ? 4 : { horizontal: 7, vertical: 6 }}
        frame={width ? { width, minHeight: 48 } : iconOnly ? { width: 56, height: 56 } : { minHeight: 48 }}
        alignment="center"
        justify="center"
        backgroundColor="#E5EDFF"
        cornerRadius={14}
        onLongPressGesture={{
          minDuration: 1,
          maxDuration: 60,
          perform: () => {
            void action()
          }
        }}
      >
        <ZStack frame={{ width: iconOnly ? 48 : 36, height: iconOnly ? 48 : 36 }}>
          <Circle fill="#FFFFFF" />
          <Image
            filePath={Script.directory + '/' + file}
            resizable
            scaleToFit
            frame={{ width: iconOnly ? 44 : 32, height: iconOnly ? 44 : 32 }}
          />
        </ZStack>
        {iconOnly ? null : <Text font="caption" lineLimit={1}>{title}</Text>}
      </HStack>
    )
  }

  // 小号：标题、最近备份时间必须保留，底部按钮独占一排。
  function SmallWidget() {
    return (
      <VStack
        spacing={7}
        padding={11}
        backgroundColor="#F3F6FC"
        cornerRadius={22}
      >
        <HStack
          alignment="center"
          spacing={5}
          padding={{ horizontal: 9, vertical: 8 }}
          backgroundColor="#E5EDFF"
          cornerRadius={15}
          frame={{ minHeight: 52 }}
        >
          <ZStack frame={{ width: 40, height: 40 }}>
            <Image filePath={Script.directory + '/硬盘.png'} resizable scaleToFit frame={{ width: 32, height: 32 }} />
          </ZStack>
          <Text font="caption">Boxjs 备份</Text>
          <Spacer />
          <Text>{icon}</Text>
        </HStack>

        <VStack
          spacing={5}
          padding={10}
          backgroundColor="#FFFFFF"
          cornerRadius={15}
        >
          <Text font="caption">{timeLabel}</Text>
          <Text font="headline">{shortTime}</Text>
        </VStack>

        <Spacer />

        <HStack spacing={8}>
          <ActionControl title="备份" file="备份.png" action={manualBackupAction} iconOnly />
          <ActionControl title="恢复" file="恢复.png" action={restoreLatestAction} iconOnly />
        </HStack>
      </VStack>
    )
  }

  // 中号：左侧展示必要信息，右下角竖排操作按钮。
  function MediumWidget() {
    return (
      <VStack
        spacing={8}
        padding={13}
        backgroundColor="#F3F6FC"
        cornerRadius={22}
      >
        <HStack
          alignment="center"
          spacing={8}
          padding={{ horizontal: 10, vertical: 8 }}
          backgroundColor="#E5EDFF"
          cornerRadius={15}
          frame={{ minHeight: 68 }}
        >
          <ZStack frame={{ width: 44, height: 44 }}>
            <Image filePath={Script.directory + '/硬盘.png'} resizable scaleToFit frame={{ width: 36, height: 36 }} />
          </ZStack>
          <VStack spacing={2} alignment="leading">
            <Text font="headline" lineLimit={1}>Boxjs 备份与恢复</Text>
            <Text font="caption" lineLimit={1}>{icon} {status}</Text>
          </VStack>
        </HStack>

        <HStack spacing={8}>
          <VStack flex={1} spacing={7}>
            <VStack
              spacing={5}
              padding={10}
              backgroundColor="#FFFFFF"
              cornerRadius={14}
            >
              <Text font="caption">{timeLabel}时间</Text>
              <Text font="headline">{time}</Text>
              <Text font="caption">{detail}</Text>
            </VStack>

            <HStack
              spacing={8}
              padding={10}
              backgroundColor="#EAF1FF"
              cornerRadius={14}
            >
              <VStack spacing={4}>
                <Text font="caption">历史备份</Text>
                <Text font="title">{count} 份</Text>
              </VStack>
              <Spacer />
              <VStack spacing={4}>
                <Text font="caption">变量数量</Text>
                <Text font="title">{variables}</Text>
              </VStack>
            </HStack>

            <HStack spacing={8}>
              <Text font="caption">收藏 {favoriteApps}</Text>
              <Text font="caption">订阅 {appSubscriptions}</Text>
            </HStack>
          </VStack>

          <VStack spacing={8} justify="end">
            <ActionControl title="备份" file="备份.png" action={manualBackupAction} />
            <ActionControl title="恢复" file="恢复.png" action={restoreLatestAction} />
          </VStack>
        </HStack>
      </VStack>
    )
  }

  // 大号：完整统计信息保留，操作按钮在右侧纵向排列。
  function LargeWidget() {
    return (
      <VStack
        spacing={6}
        padding={12}
        backgroundColor="#F3F6FC"
        cornerRadius={22}
      >
        <HStack
          alignment="center"
          spacing={7}
          padding={{ horizontal: 10, vertical: 5 }}
          backgroundColor="#E5EDFF"
          cornerRadius={16}
        >
          <Image filePath={Script.directory + '/硬盘.png'} resizable scaleToFit frame={{ width: 32, height: 32 }} />
          <Text font="headline">Boxjs 备份与恢复</Text>
          <Spacer />
          <Text>{icon} {status}</Text>
        </HStack>

        <VStack spacing={6}>
          <VStack
            spacing={5}
            padding={9}
            backgroundColor="#FFFFFF"
            cornerRadius={16}
          >
            <Text font="caption">{timeLabel}</Text>
            <Text font="headline">{time}</Text>
            <Text font="caption">{detail}</Text>
            <HStack spacing={12}>
              <Text font="caption">历史备份：{count} 份</Text>
              <Spacer />
              <Text font="caption">最近文件：{size}</Text>
            </HStack>
          </VStack>

          <Text font="headline">📊 BoxJS 数据统计</Text>

          <HStack spacing={9} alignment="center">
            <VStack flex={1} spacing={9}>
              <HStack spacing={9}>
                <VStack
                  flex={1}
                  spacing={3}
                  padding={7}
                  backgroundColor="#EAF1FF"
                  cornerRadius={14}
                >
                  <Text font="caption">变量数量</Text>
                  <Text font="title">{variables}</Text>
                </VStack>

                <VStack
                  flex={1}
                  spacing={3}
                  padding={7}
                  backgroundColor="#EAF1FF"
                  cornerRadius={14}
                >
                  <Text font="caption">收藏应用</Text>
                  <Text font="title">{favoriteApps}</Text>
                </VStack>

                <VStack
                  flex={1}
                  spacing={3}
                  padding={7}
                  backgroundColor="#EAF1FF"
                  cornerRadius={14}
                >
                  <Text font="caption">应用订阅</Text>
                  <Text font="title">{appSubscriptions}</Text>
                </VStack>
              </HStack>

              <HStack spacing={9}>
                <VStack
                  flex={1}
                  spacing={3}
                  padding={7}
                  backgroundColor="#EAF5F0"
                  cornerRadius={14}
                >
                  <Text font="caption">会话数量</Text>
                  <Text font="title">{sessions}</Text>
                </VStack>

                <VStack
                  flex={1}
                  spacing={3}
                  padding={7}
                  backgroundColor="#EAF5F0"
                  cornerRadius={14}
                >
                  <Text font="caption">系统应用</Text>
                  <Text font="title">{systemApps}</Text>
                </VStack>

                <VStack
                  flex={1}
                  spacing={3}
                  padding={7}
                  backgroundColor="#EAF5F0"
                  cornerRadius={14}
                >
                  <Text font="caption">订阅缓存</Text>
                  <Text font="title">{subscriptionCaches}</Text>
                </VStack>
              </HStack>
            </VStack>

            <VStack spacing={9} justify="center" frame={{ width: 94 }}>
              <ActionControl title="备份" file="备份.png" action={manualBackupAction} width={94} />
              <ActionControl title="恢复" file="恢复.png" action={restoreLatestAction} width={94} />
            </VStack>
          </HStack>

          <Text font="caption">
            自动检查 · 每6小时 · 变化时备份
          </Text>
        </VStack>
      </VStack>
    )
  }

  function BackupWidget() {
    if (family === 'systemSmall') {
      return <SmallWidget />
    }

    if (family === 'systemLarge') {
      return <LargeWidget />
    }

    return <MediumWidget />
  }

  Widget.present(<BackupWidget />, {
    reloadPolicy: {
      policy: 'after',
      date: new Date(getNextAutoBackupTime())
    }
  })

  Script.exit()
}

void main()
