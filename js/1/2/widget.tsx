import {
  VStack,
  HStack,
  Button,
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
  getAutoBackupInterval,
} from './backup'

import { ManualBackupIntent, RestoreLatestBackupIntent } from './app_intents'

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

  const autoBackupHours = await getAutoBackupInterval()

  const shortTime = time.replace(
    /^\d{4}-(\d{2})-(\d{2}) (\d{2}:\d{2}).*$/,
    '$1/$2 $3'
  )

  function ActionControl({
    title,
    file,
    intent,
    iconOnly = false,
    width
  }: {
    title: string
    file: string
    intent: any
    iconOnly?: boolean
    width?: number
  }) {
    return (
      <Button intent={intent} buttonStyle="plain">
        <HStack
          spacing={iconOnly ? 0 : 5}
          padding={iconOnly ? 4 : { horizontal: 7, vertical: 6 }}
          frame={width ? { width, minHeight: 48 } : iconOnly ? { width: 56, height: 56 } : { minHeight: 48 }}
          alignment="center"
          justify="center"
          backgroundColor="#E5EDFF"
          cornerRadius={14}
        >
          <ZStack frame={{ width: iconOnly ? 48 : 36, height: iconOnly ? 48 : 36 }}>
            <Circle fill="#FFFFFF" />
            <Image filePath={Script.directory + '/' + file} resizable scaleToFit frame={{ width: iconOnly ? 44 : 32, height: iconOnly ? 44 : 32 }} />
          </ZStack>
          {iconOnly ? null : <Text font="caption" lineLimit={1}>{title}</Text>}
        </HStack>
      </Button>
    )
  }

  // 小号：标题、最近备份时间必须保留，底部按钮独占一排。
  function SmallWidget() {
    return (
      <VStack
        spacing={-5}
        padding={6}
        backgroundColor="#F3F6FC"
        cornerRadius={30}
      >
        <HStack
          alignment="center"
          spacing={-10}
          padding={{ horizontal: 8, vertical: 8 }}
          backgroundColor="#E5EDFF"
          cornerRadius={15}
          frame={{ minHeight: 56 }}
        >
          <ZStack frame={{ width: 40, height: 40 }} padding={{ top: 5 }}>
            <Image filePath={Script.directory + '/硬盘.png'} resizable scaleToFit frame={{ width: 32, height: 32 }} />
          </ZStack>
          <Text font="caption">   Boxjs 备份</Text>
          <Spacer />
          <Text>{icon}</Text>
        </HStack>

        <VStack
          spacing={8}
          padding={5}
          backgroundColor="#FFFFFF"
          cornerRadius={15}
        >
          <Text font="caption">{timeLabel}</Text>
          <Text font="headline">{shortTime}</Text>
          <Text font="caption">订阅 · {appSubscriptions}</Text>
        </VStack>

        <Spacer />

        <HStack spacing={8}>
          <ActionControl title="备份" file="备份.png" intent={ManualBackupIntent()} iconOnly />
          <ActionControl title="恢复" file="恢复.png" intent={RestoreLatestBackupIntent()} iconOnly />
        </HStack>
      </VStack>
    )
  }

  // 中号：左侧展示必要信息，右下角竖排操作按钮。
  function MediumWidget() {
    return (
      <VStack
        alignment="leading"
        spacing={3}
        padding={10}
        backgroundColor="#F3F6FC"
        cornerRadius={15}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <HStack
          alignment="center"
          spacing={10}
          padding={{ horizontal: 10, vertical: 11 }}
          backgroundColor="#E5EDFF"
          cornerRadius={10}
          frame={{ maxWidth: 'infinity', minHeight: 76, alignment: 'leading' }}
        >
          <ZStack frame={{ width: 44, height: 44 }} padding={{ top: 4 }}>
            <Image filePath={Script.directory + '/硬盘.png'} resizable scaleToFit frame={{ width: 36, height: 36 }} />
          </ZStack>
          <VStack spacing={2} alignment="leading">
            <Text font="headline" lineLimit={1}>Boxjs 备份与恢复</Text>
            <Text font="caption" lineLimit={1}>{icon} {status}</Text>
          </VStack>
        </HStack>

        <HStack spacing={-3}>
          <VStack flex={1} spacing={-15}>
            <VStack
              spacing={-4}
              padding={5}
              backgroundColor="#FFFFFF"
              cornerRadius={5}
            >
              <Text font="caption">{timeLabel}时间</Text>
              <Text font="headline">{time}</Text>
              <Text font="caption">{detail}</Text>
            </VStack>

            <HStack
              spacing={2}
              padding={3}
              backgroundColor="#EAF1FF"
              cornerRadius={8}
            >
              <VStack spacing={2}>
                <Text font="caption">历史备份</Text>
                <Text font="title">{count} 份</Text>
              </VStack>
              <Spacer />
              <VStack spacing={4}>
                <Text font="caption">变量数量</Text>
                <Text font="title">{variables}</Text>
              </VStack>
            </HStack>

            <HStack spacing={6}>
              <Text font="caption">收藏 {favoriteApps}</Text>
              <Text font="caption">订阅 {appSubscriptions}</Text>
            </HStack>
          </VStack>

          <VStack spacing={8} justify="end">
            <ActionControl title="备份" file="备份.png" intent={ManualBackupIntent()} />
            <ActionControl title="恢复" file="恢复.png" intent={RestoreLatestBackupIntent()} />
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
              <ActionControl title="备份" file="备份.png" intent={ManualBackupIntent()} width={94} />
              <ActionControl title="恢复" file="恢复.png" intent={RestoreLatestBackupIntent()} width={94} />
            </VStack>
          </HStack>

          <Text font="caption">
            自动检查 · 每{autoBackupHours}小时 · 变化时备份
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
      date: new Date(await getNextAutoBackupTime())
    }
  })

  Script.exit()
}

void main()
