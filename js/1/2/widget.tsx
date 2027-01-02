import {
  VStack,
  HStack,
  Button,
  Text,
  Image,
  Circle,
  Spacer,
  RoundedRectangle,
  Capsule,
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
import { palette } from './theme'

function splitTime(text: string) {
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/)
  if (!m) return { hm: '--:--', day: '', md: '--' }
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const now = new Date()
  const diff = Math.round(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - d.getTime()) / 86_400_000
  )
  return {
    hm: `${m[4]}:${m[5]}`,
    day: diff === 0 ? '今天' : diff === 1 ? '昨天' : `${Number(m[2])}/${Number(m[3])}`,
    md: `${Number(m[2])}/${Number(m[3])}`,
  }
}

async function main() {
  const P = palette()

  let statusText = '检查中'
  let ok = true
  let timeText = '--'
  let timeLabel = '上次备份'

  let variables = 0
  let favoriteApps = 0
  let appSubscriptions = 0
  let sessions = 0
  let systemApps = 0
  let subscriptionCaches = 0

  let count = 0
  let size = '--'

  try {
    const result = await runAutoBackup()
    if (result.status === 'success') {
      statusText = '已备份'
    } else if (result.status === 'unchanged' || result.status === 'skipped') {
      statusText = '已是最新'
    }
  } catch (e) {
    statusText = '备份失败'
    ok = false
  }

  try {
    const lastOperation = await getLastOperation()
    if (lastOperation) {
      timeLabel = lastOperation.type === 'restore' ? '上次恢复' : '上次备份'
      timeText = formatDate(lastOperation.date)
    }

    const backups = await loadBackups()
    count = backups.length
    if (backups.length > 0) {
      if (timeText === '--') timeText = formatDate(backups[0].date)
      size = formatSize(backups[0].size)
    }
  } catch (e) {
    console.log(String(e))
  }

  try {
    const stats = await getBoxJSStats()
    variables = stats.variables
    favoriteApps = stats.favoriteApps
    appSubscriptions = stats.appSubscriptions
    sessions = stats.sessions
    systemApps = stats.systemApps
    subscriptionCaches = stats.subscriptionCaches
  } catch (e) {
    console.log('统计读取失败：', String(e))
  }

  const autoBackupHours = await getAutoBackupInterval()
  const t = splitTime(timeText)
  const accent = ok ? P.accent : P.warn
  const family = Widget.family
  const isLarge = family === 'systemLarge'

  // ── 小零件 ──────────────────────────────────────────────
  function Dot() {
    return <Circle fill={accent} frame={{ width: 8, height: 8 }} />
  }

  function Title(props: { size?: number }) {
    const s = props.size ?? 15
    return (
      <HStack spacing={6} alignment="center">
        <Image
          systemName="externaldrive.fill"
          font={s - 3}
          foregroundStyle={accent}
          frame={{ width: s, height: s }}
        />
        <Text font={s} fontWeight="semibold" foregroundStyle={P.text}>BoxJS 备份</Text>
      </HStack>
    )
  }

  function StatusLine(props: { size?: number }) {
    const s = props.size ?? 12
    return (
      <HStack spacing={5} alignment="center">
        <Image
          systemName={ok ? 'checkmark.circle.fill' : 'exclamationmark.triangle.fill'}
          font={s + 1}
          fontWeight="semibold"
          foregroundStyle={accent}
        />
        <Text font={s} fontWeight="semibold" foregroundStyle={accent}>{statusText}</Text>
      </HStack>
    )
  }

  function TimeBlock(props: { size: number; compact?: boolean }) {
    return (
      <HStack spacing={7} alignment="firstTextBaseline">
        <Text
          font={props.size}
          fontWeight="bold"
          fontDesign="rounded"
          monospacedDigit
          foregroundStyle={P.text}
        >
          {t.hm}
        </Text>
        <VStack alignment="leading" spacing={0}>
          <Text font={props.compact ? 10 : 11} foregroundStyle={P.sub}>{t.day}</Text>
          <Text font={props.compact ? 10 : 11} foregroundStyle={P.sub}>{timeLabel}</Text>
        </VStack>
      </HStack>
    )
  }

  function Pill(props: { title: string; symbol: string; intent: any; width: number; height: number; font: number }) {
    return (
      <Button intent={props.intent} buttonStyle="plain">
        <HStack
          spacing={5}
          alignment="center"
          justify="center"
          frame={{ width: props.width, height: props.height }}
          background={<Capsule fill={P.card} />}
        >
          <Image
            systemName={props.symbol}
            font={props.font - 1}
            fontWeight="semibold"
            foregroundStyle={accent}
          />
          <Text font={props.font} fontWeight="semibold" foregroundStyle={P.text}>{props.title}</Text>
        </HStack>
      </Button>
    )
  }

  function Actions(props: { vertical?: boolean; width?: number; height?: number; font?: number }) {
    const w = props.width ?? 62
    const h = props.height ?? 30
    const f = props.font ?? 11
    const back = <Pill title="备份" symbol="icloud.and.arrow.up" intent={ManualBackupIntent()} width={w} height={h} font={f} />
    const restore = <Pill title="恢复" symbol="clock.arrow.circlepath" intent={RestoreLatestBackupIntent()} width={w} height={h} font={f} />
    if (props.vertical) {
      return <VStack spacing={8} frame={{ width: w }}>{back}{restore}</VStack>
    }
    return <HStack spacing={8} frame={{ maxWidth: 'infinity', alignment: 'center' }}>{back}{restore}</HStack>
  }

  function Cell(props: { label: string; value: string | number; strong?: boolean }) {
    return (
      <VStack
        alignment="leading"
        spacing={1}
        padding={{ horizontal: 10, vertical: 10 }}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
        background={<RoundedRectangle cornerRadius={12} style="continuous" fill={P.cell} />}
      >
        <Text font={10} foregroundStyle={P.sub} lineLimit={1}>{props.label}</Text>
        <Text
          font={props.strong ? 19 : 17}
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

  function Stat(props: { label: string; value: string; font?: number }) {
    return (
      <VStack
        alignment="leading"
        spacing={1}
        padding={{ horizontal: 10, vertical: 7 }}
        background={<RoundedRectangle cornerRadius={12} style="continuous" fill={P.cell} />}
      >
        <Text font={10} foregroundStyle={P.sub} lineLimit={1}>{props.label}</Text>
        <Text
          font={props.font ?? 17}
          fontWeight="semibold"
          fontDesign="rounded"
          monospacedDigit
          foregroundStyle={P.text}
          lineLimit={1}
        >
          {props.value}
        </Text>
      </VStack>
    )
  }

  // ── 小号 ────────────────────────────────────────────────
  function SmallWidget() {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        padding={{ horizontal: 13, vertical: 11 }}
        background={<RoundedRectangle cornerRadius={22} style="continuous" fill={P.bg} />}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <HStack spacing={0} alignment="center" frame={{ maxWidth: 'infinity' }}>
          <Title size={14} />
          <Spacer minLength={4} />
          <Dot />
        </HStack>

        <Spacer minLength={4} />
        <TimeBlock size={30} compact />

        <Spacer minLength={3} />
        <Text font={11} foregroundStyle={P.sub} lineLimit={1} minScaleFactor={0.8}>
          {`${variables} 条数据 · ${appSubscriptions} 订阅`}
        </Text>

        <Spacer minLength={2} />
        <StatusLine />

        <Spacer minLength={2} />
        <Text font={10} foregroundStyle={P.sub} lineLimit={1} minScaleFactor={0.8}>
          {`历史 ${count} 份 · ${size}`}
        </Text>

        <Spacer minLength={4} />
        <Actions width={62} height={30} font={11} />
      </VStack>
    )
  }

  // ── 中号 ────────────────────────────────────────────────
  function MediumWidget() {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        padding={{ horizontal: 16, vertical: 14 }}
        background={<RoundedRectangle cornerRadius={24} style="continuous" fill={P.bg} />}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <HStack spacing={12} alignment="top" frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }}>
          <VStack alignment="leading" spacing={2} frame={{ maxWidth: 'infinity', alignment: 'topLeading' }}>
            <Title size={17} />
            <Spacer minLength={6} />
            <TimeBlock size={34} />
            <Text font={12} foregroundStyle={P.sub} lineLimit={1} minScaleFactor={0.8}>
              {`${variables} 条数据 · ${appSubscriptions} 订阅 · ${favoriteApps} 收藏`}
            </Text>
            <Text font={11} foregroundStyle={P.sub} lineLimit={1} minScaleFactor={0.8}>
              {`历史 ${count} 份 · ${size}`}
            </Text>
            <Spacer minLength={5} />
            <StatusLine size={13} />
          </VStack>

          <Actions vertical width={118} height={40} font={14} />
        </HStack>
      </VStack>
    )
  }

  // ── 大号 ────────────────────────────────────────────────
  function LargeWidget() {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        padding={{ horizontal: 16, vertical: 15 }}
        background={<RoundedRectangle cornerRadius={26} style="continuous" fill={P.bg} />}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <HStack spacing={0} alignment="center" frame={{ maxWidth: 'infinity' }}>
          <Title size={18} />
          <Spacer minLength={6} />
          <StatusLine />
          <Spacer minLength={6} />
          <Dot />
        </HStack>

        <Spacer minLength={10} />
        <TimeBlock size={44} />

        <Spacer minLength={6} />
        <Text font={12} foregroundStyle={P.sub} lineLimit={1} minScaleFactor={0.8}>
          {`${t.md} · 最近文件 ${size} · 每 ${autoBackupHours} 小时自动检查`}
        </Text>

        <Spacer minLength={12} />
        <VStack spacing={8} frame={{ maxWidth: 'infinity' }}>
          <HStack spacing={8}>
            <Cell label="变量数量" value={variables} strong />
            <Cell label="收藏应用" value={favoriteApps} strong />
            <Cell label="应用订阅" value={appSubscriptions} strong />
          </HStack>
          <HStack spacing={8}>
            <Cell label="会话数量" value={sessions} />
            <Cell label="系统应用" value={systemApps} />
            <Cell label="订阅缓存" value={subscriptionCaches} />
          </HStack>
        </VStack>

        <Spacer minLength={8} />
        <Text font={10} foregroundStyle={P.sub} lineLimit={1}>
          {`自动检查 · 每 ${autoBackupHours} 小时 · 变化时备份`}
        </Text>

        <Spacer minLength={10} />
        <HStack spacing={8} alignment="center" frame={{ maxWidth: 'infinity' }}>
          <Stat label="历史备份" value={`${count} 份`} font={16} />
          <Spacer minLength={2} />
          <Actions width={134} height={44} font={15} />
        </HStack>
      </VStack>
    )
  }

  function Layout() {
    if (family === 'systemSmall') return <SmallWidget />
    if (isLarge) return <LargeWidget />
    return <MediumWidget />
  }

  Widget.present(<Layout />, {
    reloadPolicy: {
      policy: 'after',
      date: new Date(await getNextAutoBackupTime())
    }
  })

  Script.exit()
}

void main()
