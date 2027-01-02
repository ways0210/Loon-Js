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
  TextField,
  Script,
  useEffect,
  useState
} from 'scripting'

import { getSettings, saveSettings, computeSnapshot, money, resetSettings } from './salary'
import { getThemeMode, setThemeMode, panelPalette, type ThemeMode } from './theme'

function SalaryPage() {
  const dismiss = Navigation.useDismiss()

  const [themeMode, setThemeModeState] = useState<ThemeMode>(getThemeMode())
  const [payText, setPayText] = useState('')
  const [dayText, setDayText] = useState('')
  const [overrideText, setOverrideText] = useState('')
  const [status, setStatus] = useState('填好下面的月薪和发薪日，点保存就生效')
  const [saved, setSaved] = useState(false)

  const P = panelPalette(themeMode)

  useEffect(() => {
    const s = getSettings()
    setPayText(s.pay > 0 ? String(s.pay) : '')
    setDayText(String(s.day))
    setOverrideText(s.totalOverride != null ? String(s.totalOverride) : '')
  }, [])

  const settings = getSettings()
  const snapshot = computeSnapshot(settings)

  // 面板里实时预览: 用输入框里的值算, 还没保存也能看效果
  function previewPay(): number {
    const n = Number(payText.replace(/[^\d.]/g, ''))
    return Number.isFinite(n) && n > 0 ? n : 0
  }

  function previewDay(): number {
    const n = Math.round(Number(dayText.replace(/[^\d]/g, '')))
    return Number.isFinite(n) && n >= 1 ? Math.min(28, n) : 15
  }

  const preview = computeSnapshot({
    pay: previewPay(),
    day: previewDay(),
    totalOverride: (() => {
      const raw = overrideText.replace(/[^\d.]/g, '')
      const n = Number(raw)
      return raw && Number.isFinite(n) && n > 0 ? n : null
    })(),
  })

  function changeTheme(mode: ThemeMode) {
    setThemeMode(mode)
    setThemeModeState(mode)
  }

  function save() {
    const pay = previewPay()
    if (pay <= 0) {
      setStatus('月薪要填一个大于 0 的数字')
      return
    }

    const day = previewDay()
    const raw = overrideText.replace(/[^\d.]/g, '')
    const override = raw && Number(raw) > 0 ? Number(raw) : null

    saveSettings({ pay, day, totalOverride: override })
    setSaved(true)
    setStatus(`已保存：月薪 ¥${money(pay)} · 每月 ${day} 日发薪，桌面组件会自己刷新`)
  }

  function clearAll() {
    resetSettings()
    setPayText('')
    setDayText('15')
    setOverrideText('')
    setSaved(false)
    setStatus('已清空，重新填一次就好')
  }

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

  function StatCell(props: { label: string; value: string; strong?: boolean }) {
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
          minScaleFactor={0.6}
        >
          {props.value}
        </Text>
      </VStack>
    )
  }

  function ActionButton(props: { title: string; symbol: string; onTap: () => void; disabled?: boolean; primary?: boolean }) {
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

  function TextButton(props: { title: string; onTap: () => void; tint?: string }) {
    return (
      <Button action={props.onTap} buttonStyle="plain">
        <Text font={13} fontWeight="medium" foregroundStyle={props.tint ?? P.tint} padding={{ horizontal: 4, vertical: 2 }}>
          {props.title}
        </Text>
      </Button>
    )
  }

  function FieldRow(props: { title: string; prompt: string; value: string; onChanged: (v: string) => void; suffix?: string }) {
    return (
      <HStack spacing={8} alignment="center" frame={{ maxWidth: 'infinity' }}>
        <Text font={13} fontWeight="medium" foregroundStyle={P.text}>{props.title}</Text>
        <Spacer minLength={4} />
        <HStack
          spacing={6}
          alignment="center"
          padding={{ horizontal: 10, vertical: 7 }}
          background={<RoundedRectangle cornerRadius={10} style="continuous" fill={P.cell} />}
        >
          <TextField
            prompt={props.prompt}
            value={props.value}
            onChanged={props.onChanged}
            keyboardType="numberPad"
            multilineTextAlignment="trailing"
            frame={{ width: 110 }}
          />
          {props.suffix ? (
            <Text font={11} foregroundStyle={P.sub}>{props.suffix}</Text>
          ) : null}
        </HStack>
      </HStack>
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
        <Image systemName="banknote.fill" font={22} foregroundStyle={P.accent} frame={{ width: 26, height: 26 }} />
        <VStack alignment="leading" spacing={1}>
          <Text font={20} fontWeight="semibold" foregroundStyle={P.text}>工资记录</Text>
          <Text font={11} foregroundStyle={P.sub}>月薪 · 年累计 · 发薪倒计时</Text>
        </VStack>
        <Spacer minLength={6} />
        <TextButton title="关闭" onTap={() => dismiss()} />
      </HStack>

      <ScrollView axes="vertical">
        <VStack spacing={12} padding={{ horizontal: 16, vertical: 4 }}>

          {/* 概览 */}
          <Card>
            <HStack spacing={8} alignment="center" frame={{ maxWidth: 'infinity' }}>
              <Circle fill={snapshot.configured ? P.accent : P.warn} frame={{ width: 8, height: 8 }} />
              <Text font={12} fontWeight="medium" foregroundStyle={snapshot.configured ? P.accent : P.warn}>
                {snapshot.configured ? '就绪' : '还没设置'}
              </Text>
              <Spacer minLength={4} />
              <Text font={10} foregroundStyle={P.sub}>
                {snapshot.configured ? `每月 ${snapshot.day} 日发薪` : '填下面的数字就能用'}
              </Text>
            </HStack>

            <HStack spacing={10} alignment="firstTextBaseline" frame={{ maxWidth: 'infinity' }}>
              <Text font={20} fontWeight="semibold" foregroundStyle={P.sub}>¥</Text>
              <Text font={36} fontWeight="bold" fontDesign="rounded" monospacedDigit foregroundStyle={P.text}>
                {money(snapshot.yearTotal)}
              </Text>
              <Text font={12} foregroundStyle={P.sub}>{`${snapshot.year} 年累计`}</Text>
              <Spacer minLength={2} />
            </HStack>

            <VStack spacing={7} frame={{ maxWidth: 'infinity' }}>
              <HStack spacing={7}>
                <StatCell label={`${snapshot.lastPaidLabel}`} value={snapshot.lastPaidMonth ? `¥${money(snapshot.lastPaidAmount)}` : '--'} strong />
                <StatCell label="今年已发" value={`${snapshot.paidCount} 次`} strong />
              </HStack>
              <HStack spacing={7}>
                <StatCell label="下次发薪" value={snapshot.nextLabel} />
                <StatCell label="还有" value={`${snapshot.daysToNext} 天`} />
              </HStack>
            </VStack>

            <Text font={11} foregroundStyle={P.sub} lineLimit={3}>{status}</Text>
          </Card>

          {/* 设置 */}
          <Card>
            <SectionTitle
              title="月薪与发薪日"
              right={<Text font={10} foregroundStyle={P.sub}>{saved ? '已保存' : '待保存'}</Text>}
            />
            <FieldRow title="月薪" prompt="例如 8000" value={payText} onChanged={setPayText} suffix="元" />
            <FieldRow title="发薪日" prompt="1-28" value={dayText} onChanged={setDayText} suffix="日" />
            <Text font={10} foregroundStyle={P.sub} lineLimit={3}>
              发薪日填 1 到 28。如果实际是 30/31 号发，填 28 就只差两三天。
            </Text>
            <HStack spacing={8} frame={{ maxWidth: 'infinity' }}>
              <ActionButton title={saved ? '保存好了' : '保存设置'} symbol="checkmark.circle.fill" onTap={save} primary />
              <ActionButton title="清空重填" symbol="arrow.counterclockwise" onTap={clearAll} />
            </HStack>
          </Card>

          {/* 年累计修正 */}
          <Card>
            <SectionTitle title="年累计修正" right={<Text font={10} foregroundStyle={P.sub}>可选</Text>} />
            <Text font={11} foregroundStyle={P.sub} lineLimit={4}>
              默认按「已发次数 × 月薪」算。如果今年调过薪、想跟真实到账完全一致，就把今年已经到账的总数填进来。
            </Text>
            <FieldRow title="今年已到账" prompt="留空自动算" value={overrideText} onChanged={setOverrideText} suffix="元" />
            <Text font={10} foregroundStyle={P.sub} lineLimit={2}>
              {overrideText.trim() ? '当前使用手动修正值' : '当前按自动计算'}
            </Text>
          </Card>

          {/* 外观 */}
          <Card>
            <SectionTitle title="小组件外观" />
            <Text font={11} foregroundStyle={P.sub} lineLimit={2}>
              红色就是参考图那种红卡；改完桌面会自己刷新
            </Text>
            <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
              <ThemeOption mode="red" title="红色" symbol="flame.fill" />
              <ThemeOption mode="auto" title="跟随系统" symbol="circle.lefthalf.filled" />
            </HStack>
            <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
              <ThemeOption mode="dark" title="深色" symbol="moon.fill" />
              <ThemeOption mode="light" title="浅色" symbol="sun.max.fill" />
            </HStack>
          </Card>

          {/* 预览提示 */}
          <Card>
            <SectionTitle title="这一版会显示什么" />
            <VStack alignment="leading" spacing={3}>
              <Text font={11} foregroundStyle={P.sub} lineLimit={2}>
                {`小号：最近一次工资 + 年累计 + 下次发薪天数`}
              </Text>
              <Text font={11} foregroundStyle={P.sub} lineLimit={2}>
                {`中号：加上月薪、今年还剩几次`}
              </Text>
              <Text font={11} foregroundStyle={P.sub} lineLimit={2}>
                {`大号：六格明细（累计、已发、剩余、月薪、下次、天数）`}
              </Text>
              <Text font={11} foregroundStyle={P.sub} lineLimit={2}>
                {`按现在的输入：下次发薪 ${preview.nextLabel}，还有 ${preview.daysToNext} 天`}
              </Text>
            </VStack>
          </Card>

          <Text font={10} foregroundStyle={P.sub} padding={{ vertical: 8 }}>
            所有数字只存在这台手机里，不上传、不联网
          </Text>

        </VStack>
      </ScrollView>
    </VStack>
  )
}

async function main() {
  await Navigation.present({
    element: <SalaryPage />,
    modalPresentationStyle: 'fullScreen',
  })

  Script.exit()
}

void main()
