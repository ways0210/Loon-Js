import {
  VStack,
  HStack,
  Text,
  Image,
  Circle,
  Spacer,
  RoundedRectangle,
  Widget,
  Script
} from 'scripting'

import { getSettings, computeSnapshot, money, type Snapshot } from './salary'
import { palette } from './theme'

async function main() {
  const P = palette()
  const settings = getSettings()
  const s: Snapshot = computeSnapshot(settings)
  const family = Widget.family
  const isLarge = family === 'systemLarge'

  // 每天 00:05 自动刷新一次(天数会变), 其余时间不用频繁跑
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 5, 0, 0)

  // ── 小零件 ──────────────────────────────────────────────
  function Dot() {
    return <Circle fill={s.configured ? P.accent : P.warn} frame={{ width: 8, height: 8 }} />
  }

  function Title(props: { size?: number }) {
    const n = props.size ?? 15
    return (
      <HStack spacing={6} alignment="center">
        <Image
          systemName="banknote.fill"
          font={n - 3}
          foregroundStyle={P.accent}
          frame={{ width: n, height: n }}
        />
        <Text font={n} fontWeight="semibold" foregroundStyle={P.text}>工资记录</Text>
      </HStack>
    )
  }

  function Amount(props: { size: number; value: number; prefix?: boolean }) {
    return (
      <HStack spacing={2} alignment="firstTextBaseline">
        {props.prefix === false ? null : (
          <Text font={Math.round(props.size * 0.45)} fontWeight="semibold" foregroundStyle={P.sub}>¥</Text>
        )}
        <Text
          font={props.size}
          fontWeight="bold"
          fontDesign="rounded"
          monospacedDigit
          foregroundStyle={P.text}
          lineLimit={1}
          minScaleFactor={0.5}
        >
          {money(props.value)}
        </Text>
      </HStack>
    )
  }

  function Cell(props: { label: string; value: string; strong?: boolean }) {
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
          minScaleFactor={0.6}
        >
          {props.value}
        </Text>
      </VStack>
    )
  }

  function BigCell(props: { label: string; value: string; note?: string }) {
    return (
      <VStack
        alignment="leading"
        spacing={1}
        padding={{ horizontal: 11, vertical: 9 }}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
        background={<RoundedRectangle cornerRadius={13} style="continuous" fill={P.cell} />}
      >
        <Text font={10} foregroundStyle={P.sub} lineLimit={1}>{props.label}</Text>
        <Text
          font={15}
          fontWeight="semibold"
          fontDesign="rounded"
          monospacedDigit
          foregroundStyle={P.text}
          lineLimit={1}
          minScaleFactor={0.6}
        >
          {props.value}
        </Text>
        {props.note ? (
          <Text font={9} foregroundStyle={P.sub} lineLimit={1}>{props.note}</Text>
        ) : null}
      </VStack>
    )
  }

  function EmptyTeam(props: { small?: boolean }) {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        padding={{ horizontal: 13, vertical: 12 }}
        background={<RoundedRectangle cornerRadius={22} style="continuous" fill={P.bg} />}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <HStack spacing={0} alignment="center" frame={{ maxWidth: 'infinity' }}>
          <Title size={props.small ? 13 : 15} />
          <Spacer minLength={4} />
          <Dot />
        </HStack>
        <Spacer minLength={6} />
        <Text font={props.small ? 20 : 22} fontWeight="bold" fontDesign="rounded" foregroundStyle={P.sub}>
          还没填
        </Text>
        <Spacer minLength={4} />
        <Text font={props.small ? 10 : 11} foregroundStyle={P.sub} lineLimit={3}>
          打开 Scripting 面板, 填月薪和发薪日就能用了
        </Text>
        <Spacer minLength={0} />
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
          <Title size={13} />
          <Spacer minLength={4} />
          <Dot />
        </HStack>

        <Spacer minLength={6} />
        <Amount size={28} value={s.lastPaidAmount} />

        <Spacer minLength={2} />
        <Text font={11} foregroundStyle={P.sub} lineLimit={1} minScaleFactor={0.8}>
          {s.lastPaidLabel}
        </Text>

        <Spacer minLength={3} />
        <Text font={11} foregroundStyle={P.sub} lineLimit={1} minScaleFactor={0.75}>
          {`年累计 ¥${money(s.yearTotal)}`}
        </Text>

        <Spacer minLength={5} />
        <HStack spacing={5} alignment="center">
          <Image systemName="calendar" font={10} fontWeight="semibold" foregroundStyle={P.accent} />
          <Text font={10} fontWeight="semibold" foregroundStyle={P.accent} lineLimit={1} minScaleFactor={0.8}>
            {`下次 ${s.nextLabel} · ${s.daysToNext} 天后`}
          </Text>
        </HStack>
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
          <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'topLeading' }}>
            <Title size={16} />
            <Spacer minLength={6} />
            <Amount size={34} value={s.lastPaidAmount} />
            <Text font={12} foregroundStyle={P.sub} lineLimit={1}>{s.lastPaidLabel}</Text>

            <Spacer minLength={5} />
            <Text font={11} foregroundStyle={P.sub} lineLimit={1} minScaleFactor={0.8}>
              {`${s.year} 年累计 ¥${money(s.yearTotal)} · 已发 ${s.paidCount} 次`}
            </Text>

            <Spacer minLength={5} />
            <HStack spacing={5} alignment="center">
              <Image systemName="calendar" font={11} fontWeight="semibold" foregroundStyle={P.accent} />
              <Text font={11} fontWeight="semibold" foregroundStyle={P.accent} lineLimit={1} minScaleFactor={0.8}>
                {`下次发薪 ${s.nextLabel} · 还有 ${s.daysToNext} 天`}
              </Text>
            </HStack>
          </VStack>

          <VStack spacing={8} frame={{ width: 104 }}>
            <BigCell label="月薪" value={`¥${money(s.pay)}`} />
            <BigCell label="今年还剩" value={`${s.remainCount} 次`} note={`每月 ${s.day} 日发`} />
          </VStack>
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
          <Text font={11} fontWeight="semibold" foregroundStyle={P.accent} lineLimit={1}>
            {`今年已发 ${s.paidCount} 次`}
          </Text>
          <Spacer minLength={6} />
          <Dot />
        </HStack>

        <Spacer minLength={10} />
        <Amount size={44} value={s.lastPaidAmount} />

        <Spacer minLength={4} />
        <Text font={12} foregroundStyle={P.sub} lineLimit={1}>
          {`${s.lastPaidLabel} · 每月 ${s.day} 日发放`}
        </Text>

        <Spacer minLength={10} />
        <HStack spacing={8} frame={{ maxWidth: 'infinity' }}>
          <Cell label="今年累计" value={`¥${money(s.yearTotal)}`} strong />
          <Cell label="已发次数" value={`${s.paidCount} 次`} strong />
          <Cell label="还剩次数" value={`${s.remainCount} 次`} />
        </HStack>

        <Spacer minLength={8} />
        <HStack spacing={8} frame={{ maxWidth: 'infinity' }}>
          <Cell label="月薪" value={`¥${money(s.pay)}`} />
          <Cell label="下次发薪" value={s.nextLabel} />
          <Cell label="还有" value={`${s.daysToNext} 天`} />
        </HStack>

        <Spacer minLength={0} />
        <Text font={10} foregroundStyle={P.sub} lineLimit={1}>
          {s.totalIsManual ? '今年累计为手动修正值 · 数据只存本机' : '按已发次数 × 月薪计算 · 数据只存本机'}
        </Text>
      </VStack>
    )
  }

  function Layout() {
    if (!s.configured) {
      if (family === 'systemSmall') return <EmptyTeam small />
      if (isLarge) return <EmptyTeam />
      return <EmptyTeam />
    }
    if (family === 'systemSmall') return <SmallWidget />
    if (isLarge) return <LargeWidget />
    return <MediumWidget />
  }

  Widget.present(<Layout />, {
    reloadPolicy: {
      policy: 'after',
      date: tomorrow,
    },
  })

  Script.exit()
}

void main()
