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

// 点击后立即备份，不增加长按或确认步骤。
export const ManualBackupIntent = AppIntentManager.register({
  name: 'BoxJSManualBackup',
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    const result = await createManualBackup()
    console.log(`小组件手动备份成功：${result.name}`)
    Widget.reloadAll()
  }
})

// 点击后立即恢复最近一份备份；恢复前自动创建安全备份。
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
      `小组件恢复成功：${backups[0].name}；恢复前安全备份：${result.safetyBackup.name}`
    )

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
