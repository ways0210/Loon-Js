import {
  AppIntentManager,
  AppIntentProtocol,
  Notification,
  Widget
} from 'scripting'

import {
  createManualBackup,
  loadBackups,
  restoreBackup
} from './backup'

// 小组件：立即创建一份手动备份
export const ManualBackupIntent = AppIntentManager.register({
  name: 'BoxJSManualBackup',
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    const result = await createManualBackup()
    console.log(`小组件手动备份成功：${result.name}`)
    Widget.reloadAll()
  }
})

// 小组件：恢复最近一份历史备份
// 恢复前会自动保存当前状态，安全备份不会被覆盖
export const RestoreLatestBackupIntent = AppIntentManager.register({
  name: 'BoxJSRestoreLatestBackup',
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    const backups = await loadBackups()
    if (backups.length === 0) {
      throw new Error('暂无历史备份可恢复')
    }

    const result = await restoreBackup(backups[0].path)
    console.log(
      `小组件恢复成功：${backups[0].name}；恢复前备份：${result.safetyBackup.name}`
    )

    // 恢复完成后发送系统通知；通知失败不影响已经完成的恢复操作
    try {
      await Notification.schedule({
        title: 'BoxJS 恢复成功',
        body: `已恢复：${backups[0].name}\n恢复前安全备份：${result.safetyBackup.name}`,
        trigger: null
      })
    } catch (e) {
      console.log('恢复成功通知发送失败：', String(e))
    }

    Widget.reloadAll()
  }
})
