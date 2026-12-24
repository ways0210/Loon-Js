import {
  AppIntentManager,
  AppIntentProtocol,
  Intent,
  Notification,
  Widget,
  VStack,
  Text
} from 'scripting'

import {
  createManualBackup,
  loadBackups,
  restoreBackup
} from './backup'

// 系统确认界面：手动备份
export const BackupConfirmationSnippet = AppIntentManager.register({
  name: 'BoxJSBackupConfirmationSnippet',
  protocol: AppIntentProtocol.SnippetIntent,
  perform: async () => {
    return (
      <VStack padding={16} spacing={8}>
        <Text font="headline">确认手动备份</Text>
        <Text>将当前 BoxJS 数据保存为一份新备份。</Text>
      </VStack>
    )
  }
})

// 系统确认界面：恢复最近备份
export const RestoreConfirmationSnippet = AppIntentManager.register({
  name: 'BoxJSRestoreConfirmationSnippet',
  protocol: AppIntentProtocol.SnippetIntent,
  perform: async () => {
    return (
      <VStack padding={16} spacing={8}>
        <Text font="headline">确认恢复最近备份</Text>
        <Text>当前 BoxJS 数据将被备份内容替换，恢复前会自动保存当前数据。</Text>
      </VStack>
    )
  }
})

// 小组件：确认后创建一份手动备份
export const ManualBackupIntent = AppIntentManager.register({
  name: 'BoxJSManualBackup',
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    await Intent.requestConfirmation('create', BackupConfirmationSnippet(), {
      dialog: {
        full: '确定要备份 BoxJS 数据吗？',
        supporting: '将保存当前数据，历史备份最多保留最近三份。'
      }
    })

    const result = await createManualBackup()
    console.log(`小组件手动备份成功：${result.name}`)
    Widget.reloadAll()
  }
})

// 小组件：确认后恢复最近一份历史备份
// 恢复前会自动保存当前状态，安全备份不会被覆盖
export const RestoreLatestBackupIntent = AppIntentManager.register({
  name: 'BoxJSRestoreLatestBackup',
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    const backups = await loadBackups()
    if (backups.length === 0) {
      throw new Error('暂无历史备份可恢复')
    }

    await Intent.requestConfirmation('set', RestoreConfirmationSnippet(), {
      dialog: {
        full: '确定要恢复最近一份备份吗？',
        supporting: '当前 BoxJS 数据将被替换；恢复前会自动创建安全备份。'
      }
    })

    const result = await restoreBackup(backups[0].path)
    console.log(
      `小组件恢复成功：${backups[0].name}；恢复前备份：${result.safetyBackup.name}`
    )

    // 恢复完成后发送系统通知；通知失败不影响已经完成的恢复操作
    try {
      await Notification.schedule({
        title: 'BoxJS 恢复成功',
        body: `已恢复：${backups[0].name}\\n恢复前安全备份：${result.safetyBackup.name}`,
        trigger: null
      })
    } catch (e) {
      console.log('恢复成功通知发送失败：', String(e))
    }

    Widget.reloadAll()
  }
})
