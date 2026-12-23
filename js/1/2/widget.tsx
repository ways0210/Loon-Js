
import {
  VStack,
  HStack,
  Button,
  Text,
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
  getNextAutoBackupTime
} from './backup'

import {
  ManualBackupIntent,
  RestoreLatestBackupIntent
} from './app_intents'

async function main() {
  let status = '检查中'
  let detail = '正在读取 BoxJS'
  let count = 0
  let time = '--'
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
      icon = '⏳'
    }
  } catch (e) {
    status = '备份失败'
    detail = '请检查 BoxJS 连接'
    icon = '⚠️'
  }

  try {
    const backups = await loadBackups()
    count = backups.length

    if (count > 0) {
      time = formatDate(backups[0].date)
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

  // 小号专用短时间，避免日期被截断
  const shortTime = time.replace(
    /^\d{4}-(\d{2})-(\d{2}) (\d{2}:\d{2}).*$/,
    '$1/$2 $3'
  )

  // 小号：只显示最重要的信息
  function SmallWidget() {
    return (
      <VStack
        spacing={7}
        padding={11}
        backgroundColor="#FFFFFF"
        cornerRadius={20}
      >
        <HStack spacing={4}>
          <Text>☁️</Text>
          <Text font="headline">BoxJS</Text>
          <Spacer />
          <Text>{icon}</Text>
        </HStack>

        <VStack
          spacing={4}
          padding={9}
          backgroundColor="#F0F5FF"
          cornerRadius={12}
        >
          <Text font="caption">备份状态</Text>
          <Text font="headline">{status}</Text>
          <Text font="caption">{detail}</Text>
        </VStack>

        <VStack spacing={3}>
          <Text font="caption">最近备份</Text>
          <Text>{shortTime}</Text>
          <HStack>
            <Text>📁 {count} 份</Text>
            <Spacer />
            <Text>💾 {size}</Text>
          </HStack>
        </VStack>
      </VStack>
        <HStack spacing={8}>
          <Button title="☁️ 备份" intent={ManualBackupIntent(undefined)} />
          <Button title="↩️ 恢复" intent={RestoreLatestBackupIntent(undefined)} />
        </HStack>
    )
  }

  // 中号：恢复之前验证正常的紧凑布局
  function MediumWidget() {
    return (
      <VStack
        spacing={7}
        padding={12}
        backgroundColor="#FFFFFF"
        cornerRadius={20}
      >
        <HStack spacing={6}>
          <Text>☁️</Text>
          <Text>BoxJS 备份</Text>
          <Spacer />
          <Text>{icon} {status}</Text>
        </HStack>

        <HStack spacing={8}>
          <VStack spacing={4}>
            <Text>最近一次备份</Text>
            <Text>{time}</Text>
            <Text>{detail}</Text>
          </VStack>

          <Spacer />

          <VStack
            spacing={4}
            padding={7}
            backgroundColor="#F4F1FF"
            cornerRadius={12}
          >
            <Text>变量：{variables}</Text>
            <Text>收藏：{favoriteApps}</Text>
            <Text>订阅：{appSubscriptions}</Text>
          </VStack>
        </HStack>

        <HStack>
          <VStack spacing={3}>
            <Text>📁 历史备份</Text>
            <Text>{count} 份</Text>
          </VStack>

          <Spacer />

          <VStack spacing={3}>
            <Text>💾 最近文件</Text>
            <Text>{size}</Text>
          </VStack>
        </HStack>
      </VStack>
        <HStack spacing={8}>
          <Button title="☁️ 备份" intent={ManualBackupIntent(undefined)} />
          <Button title="↩️ 恢复" intent={RestoreLatestBackupIntent(undefined)} />
        </HStack>
    )
  }

  // 大号：保留完整统计布局，缩短顶部标题
  function LargeWidget() {
    return (
      <VStack
        spacing={10}
        padding={14}
        backgroundColor="#FFFFFF"
        cornerRadius={20}
      >
        <HStack spacing={6}>
          <Text>☁️</Text>
          <Text font="headline">BoxJS 备份</Text>
          <Spacer />
          <Text>{icon} {status}</Text>
        </HStack>

        <HStack
          padding={12}
          backgroundColor="#F0F5FF"
          cornerRadius={14}
        >
          <VStack spacing={5}>
            <Text font="caption">最近一次备份</Text>
            <Text font="headline">{time}</Text>
            <Text font="caption">{detail}</Text>
          </VStack>

          <Spacer />

          <VStack spacing={5}>
            <Text font="caption">历史备份</Text>
            <Text font="title">{count} 份</Text>
            <Text font="caption">最近文件：{size}</Text>
          </VStack>
        </HStack>

        <Text font="headline">📊 BoxJS 数据统计</Text>

        <HStack>
          <VStack
            flex={1}
            spacing={5}
            padding={10}
            backgroundColor="#F4F1FF"
            cornerRadius={12}
          >
            <Text font="caption">变量数量</Text>
            <Text font="title">{variables}</Text>
          </VStack>

          <VStack
            flex={1}
            spacing={5}
            padding={10}
            backgroundColor="#F4F1FF"
            cornerRadius={12}
          >
            <Text font="caption">收藏应用</Text>
            <Text font="title">{favoriteApps}</Text>
          </VStack>

          <VStack
            flex={1}
            spacing={5}
            padding={10}
            backgroundColor="#F4F1FF"
            cornerRadius={12}
          >
            <Text font="caption">应用订阅</Text>
            <Text font="title">{appSubscriptions}</Text>
          </VStack>
        </HStack>

        <HStack>
          <VStack
            flex={1}
            spacing={5}
            padding={10}
            backgroundColor="#F0F8F2"
            cornerRadius={12}
          >
            <Text font="caption">会话数量</Text>
            <Text font="title">{sessions}</Text>
          </VStack>

          <VStack
            flex={1}
            spacing={5}
            padding={10}
            backgroundColor="#F0F8F2"
            cornerRadius={12}
          >
            <Text font="caption">系统应用</Text>
            <Text font="title">{systemApps}</Text>
          </VStack>

          <VStack
            flex={1}
            spacing={5}
            padding={10}
            backgroundColor="#F0F8F2"
            cornerRadius={12}
          >
            <Text font="caption">订阅缓存</Text>
            <Text font="title">{subscriptionCaches}</Text>
          </VStack>
        </HStack>

        <Text font="caption">
          自动检查 · 每6小时一次 · 数据变化时自动备份
        </Text>
      </VStack>
        <HStack spacing={8}>
          <Button title="☁️ 备份" intent={ManualBackupIntent(undefined)} />
          <Button title="↩️ 恢复" intent={RestoreLatestBackupIntent(undefined)} />
        </HStack>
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
