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
  Script,
  useState
} from 'scripting'

import { getSettings, saveSettings, computeSnapshot, money, resetSettings } from './salary'
import { getThemeMode, setThemeMode, panelPalette, type ThemeMode } from './theme'

type EditKey = 'pay' | 'day' | 'override'

function SalaryPage() {
  const dismiss = Navigation.useDismiss()

  const [themeMode, setThemeModeState] = useState<ThemeMode>(getThemeMode())
  const [, bump] = useState(0)
  const [status, setStatus] = useState('点「月薪」或「发薪日」，下面会冒出小键盘')
  const [editing, setEditing] = useState<EditKey | null>(null)
  const [buffer, setBuffer] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  const P = panelPalette(themeMode)
  const settings = getSettings()
  const snapshot = computeSnapshot(settings)

  function refresh() {
    bump(n => n + 1)
  }

  function changeTheme(mode: ThemeMode) {
    setThemeMode(mode)
    setThemeModeState(mode)
  }

  // ── 面板内小键盘: 不弹窗、不依赖输入框 ────────────────────
  function beginEdit(key: EditKey) {
    setConfirmClear(false)
    setEditing(key)
    if (key === 'pay') setBuffer(settings.pay > 0 ? String(settings.pay) : '')
    else if (key === 'day') setBuffer(String(settings.day))
    else setBuffer(settings.totalOverride != null ? String(settings.totalOverride) : '')
    setStatus(key === 'pay' ? '按数字键填月薪，填好点「确定」' : key === 'day' ? '按数字键填发薪日（1-28）' : '按数字键填今年已到账，清空就自动算')
  }

  function press(ch: string) {
    if (!editing) return

    if (editing === 'day') {
      if (ch === '.') return
      if (buffer.length >= 2) return
      setBuffer(buffer + ch)
      return
    }

    if (ch === '.') {
      if (buffer.includes('.')) return
      setBuffer(buffer === '' ? '0.' : buffer + '.')
      return
    }

    if (buffer.replace('.', '').length >= 8) return
    setBuffer(buffer + ch)
  }

  function backspace() {
    setBuffer(buffer.slice(0, -1))
  }

  function cancelEdit() {
    setEditing(null)
    setBuffer('')
    setStatus('已取消，什么都没改')
  }

  function commit() {
    if (!editing) return

    if (editing === 'pay') {
      const value = Number(buffer)
      if (!Number.isFinite(value) || value <= 0) {
        setStatus('月薪要填一个大于 0 的数字')
        return
      }
      saveSettings({ pay: value })
      setEditing(null)
      setBuffer('')
      refresh()
      setStatus(`已保存：月薪 ¥${money(value)}`)
      return
    }

    if (editing === 'day') {
      const value = Math.round(Number(buffer === '' ? '0' : buffer))
      if (!(value >= 1 && value <= 28)) {
        setStatus('发薪日只能填 1 到 28')
        return
      }
      saveSettings({ day: value })
      setEditing(null)
      setBuffer('')
      refresh()
      setStatus(`已保存：每月 ${value} 日发薪`)
      return
    }

    // override
    if (buffer === '' || buffer === '0') {
      saveSettings({ totalOverride: null })
      setEditing(null)
      refresh()
      setStatus('已改回自动计算：已发次数 × 月薪')
      return
    }

    const value = Number(buffer)
    if (!Number.isFinite(value) || value <= 0) {
      setStatus('要填一个大于 0 的数字，或者按「清空」')
      return
    }
    saveSettings({ totalOverride: value })
    setEditing(null)
    setBuffer('')
    refresh()
    setStatus(`已保存：今年累计按 ¥${money(value)} 显示`)
  }

  function doClear() {
    resetSettings()
    setConfirmClear(false)
    setEditing(null)
    refresh()
    setStatus('已清空，重新填一次就好')
  }

  function editTitle(key: EditKey): string {
    if (key === 'pay') return '正在填：月薪'
    if (key === 'day') return '正在填：发薪日'
    return '正在填：今年已到账'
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

  /** 一整行都能点的取值行 */
  function ValueRow(props: { field: EditKey; title: string; value: string; placeholder: string; symbol: string }) {
    const on = editing === props.field
    const filled = props.value !== ''
    return (
      <Button action={() => beginEdit(props.field)} buttonStyle="plain">
        <HStack
          spacing={8}
          alignment="center"
          padding={{ horizontal: 12, vertical: 13 }}
          frame={{ maxWidth: 'infinity' }}
          background={<RoundedRectangle cornerRadius={11} style="continuous" fill={P.cell} />}
        >
          <Image
            systemName={on ? 'pencil.circle.fill' : props.symbol}
            font={13}
            fontWeight="semibold"
            foregroundStyle={on ? P.accent : P.tint}
          />
          <Text font={14} fontWeight="medium" foregroundStyle={P.text}>{props.title}</Text>
          <Spacer minLength={6} />
          <Text
            font={14}
            fontWeight="semibold"
            fontDesign="rounded"
            monospacedDigit
            foregroundStyle={on ? P.accent : filled ? P.text : P.sub}
            lineLimit={1}
            minScaleFactor={0.7}
          >
            {on ? (buffer === '' ? '按下面数字' : buffer) : filled ? props.value : props.placeholder}
          </Text>
          <Image
            systemName={on ? 'chevron.down' : 'chevron.right'}
            font={11}
            fontWeight="semibold"
            foregroundStyle={on ? P.accent : P.sub}
          />
        </HStack>
      </Button>
    )
  }

  /** 小键盘 */
  function Keypad() {
    if (!editing) return null

    function numKey(title: string, action: () => void, primary?: boolean) {
      const fg = primary ? '#0B130C' : P.text
      const bg = primary ? P.accent : P.cell
      return (
        <Button action={action} buttonStyle="plain">
          <VStack
            alignment="center"
            justify="center"
            frame={{ maxWidth: 'infinity', minHeight: 46 }}
            background={<RoundedRectangle cornerRadius={11} style="continuous" fill={bg} />}
          >
            <Text font={20} fontWeight="semibold" fontDesign="rounded" foregroundStyle={fg}>{title}</Text>
          </VStack>
        </Button>
      )
    }

    return (
      <VStack
        alignment="leading"
        spacing={8}
        padding={11}
        frame={{ maxWidth: 'infinity', alignment: 'topLeading' }}
        background={<RoundedRectangle cornerRadius={14} style="continuous" fill={P.cell} />}
      >
        <HStack spacing={6} alignment="center" frame={{ maxWidth: 'infinity' }}>
          <Image systemName="pencil.circle.fill" font={12} foregroundStyle={P.accent} />
          <Text font={12} fontWeight="semibold" foregroundStyle={P.accent}>{editTitle(editing)}</Text>
          <Spacer minLength={4} />
          <Text font={12} fontWeight="semibold" fontDesign="rounded" monospacedDigit foregroundStyle={P.text}>
            {buffer === '' ? '—' : buffer}
          </Text>
        </HStack>

        <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
          {numKey('1', () => press('1'))}
          {numKey('2', () => press('2'))}
          {numKey('3', () => press('3'))}
        </HStack>
        <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
          {numKey('4', () => press('4'))}
          {numKey('5', () => press('5'))}
          {numKey('6', () => press('6'))}
        </HStack>
        <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
          {numKey('7', () => press('7'))}
          {numKey('8', () => press('8'))}
          {numKey('9', () => press('9'))}
        </HStack>
        <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
          {editing === 'day' ? numKey('清空', () => setBuffer('')) : numKey('.', () => press('.'))}
          {numKey('0', () => press('0'))}
          {numKey('⌫', backspace)}
        </HStack>
        <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
          {numKey('取消', cancelEdit)}
          {numKey('确定', commit, true)}
        </HStack>
      </VStack>
    )
  }

  function ActionButton(props: { title: string; symbol: string; onTap: () => void; primary?: boolean; tint?: string }) {
    const fg = props.primary ? '#0B130C' : props.tint ?? P.text
    const bg = props.primary ? P.accent : P.card
    return (
      <Button action={props.onTap} buttonStyle="plain">
        <HStack
          spacing={6}
          alignment="center"
          justify="center"
          padding={{ vertical: 11 }}
          frame={{ maxWidth: 'infinity' }}
          background={<Capsule fill={bg} />}
        >
          <Image systemName={props.symbol} font={13} fontWeight="semibold" foregroundStyle={props.primary ? fg : P.sub} />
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
          <Image systemName={props.symbol} font={16} fontWeight="semibold" foregroundStyle={on ? '#0B130C' : P.sub} />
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
                <StatCell
                  label={snapshot.lastPaidLabel}
                  value={snapshot.lastPaidMonth ? `¥${money(snapshot.lastPaidAmount)}` : '--'}
                  strong
                />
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
              right={<Text font={10} foregroundStyle={P.sub}>{settings.pay > 0 ? '已设置' : '待设置'}</Text>}
            />
            <ValueRow
              field="pay"
              title="月薪"
              symbol="yensign.circle.fill"
              value={settings.pay > 0 ? `¥${money(settings.pay)}` : ''}
              placeholder="点这行填"
            />
            <ValueRow
              field="day"
              title="发薪日"
              symbol="calendar"
              value={`每月 ${settings.day} 日`}
              placeholder="点这行填"
            />
            <Keypad />
            {!editing ? (
              <Text font={10} foregroundStyle={P.sub} lineLimit={3}>
                点上面任意一行，这里会出现 0-9 小键盘，按数字就行，不用系统键盘。
              </Text>
            ) : null}
          </Card>

          {/* 年累计修正 */}
          <Card>
            <SectionTitle
              title="年累计修正"
              right={<Text font={10} foregroundStyle={P.sub}>{settings.totalOverride != null ? '手动' : '自动'}</Text>}
            />
            <Text font={11} foregroundStyle={P.sub} lineLimit={4}>
              默认按「已发次数 × 月薪」算。如果今年调过薪、想跟真实到账完全对上，就填今年已到账的总数。
            </Text>
            <ValueRow
              field="override"
              title="今年已到账"
              symbol="sum"
              value={settings.totalOverride != null ? `¥${money(settings.totalOverride)}` : ''}
              placeholder="留空自动算"
            />
            {editing === 'override' ? <Keypad /> : null}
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

          {/* 会显示什么 */}
          <Card>
            <SectionTitle title="这一版会显示什么" />
            <VStack alignment="leading" spacing={3}>
              <Text font={11} foregroundStyle={P.sub} lineLimit={2}>小号：最近一次工资 + 年累计 + 下次发薪天数</Text>
              <Text font={11} foregroundStyle={P.sub} lineLimit={2}>中号：加上月薪、今年还剩几次</Text>
              <Text font={11} foregroundStyle={P.sub} lineLimit={2}>大号：六格明细（累计、已发、剩余、月薪、下次、天数）</Text>
              <Text font={11} foregroundStyle={P.sub} lineLimit={2}>
                {`当前：下次发薪 ${snapshot.nextLabel}，还有 ${snapshot.daysToNext} 天`}
              </Text>
            </VStack>

            {confirmClear ? (
              <HStack spacing={7} frame={{ maxWidth: 'infinity' }}>
                <ActionButton title="确定清空" symbol="trash.fill" onTap={doClear} primary tint="#FF453A" />
                <ActionButton title="不清了" symbol="xmark" onTap={() => { setConfirmClear(false); setStatus('没清，数据都还在') }} />
              </HStack>
            ) : (
              <ActionButton title="清空重填" symbol="arrow.counterclockwise" onTap={() => { setConfirmClear(true); setStatus('再点一次「确定清空」才会删') }} />
            )}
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
