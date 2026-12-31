import {
  Button,
  Dialog,
  Form,
  Navigation,
  NavigationStack,
  Picker,
  Script,
  Section,
  Text,
  TextField,
  Toggle,
  Widget,
  useState,
} from "scripting"
import { DEFAULT_CONFIG, loadConfig, saveConfig, type JieriConfig } from "./src/config"

function rowOptions(min: number, max: number, unit: string): Array<[string, string]> {
  const out: Array<[string, string]> = []
  for (let n = min; n <= max; n++) out.push([`${n}`, `${n} ${unit}`])
  return out
}

function SettingsView() {
  const dismiss = Navigation.useDismiss()
  const [config, setConfig] = useState<JieriConfig>(() => loadConfig())

  function update<K extends keyof JieriConfig>(key: K, value: JieriConfig[K]) {
    setConfig(prev => ({ ...prev, [key]: value }))
  }

  async function handleSave() {
    saveConfig(config)
    Widget.reloadAll()
    await Dialog.alert({
      title: "已保存",
      message: "配置已保存，桌面小组件会马上刷新。",
    })
  }

  async function handlePreview(family: string) {
    saveConfig(config)
    await Widget.preview({ family })
  }

  return (
    <NavigationStack>
      <Form
        navigationTitle="节日·节气组件"
        toolbar={{
          cancellationAction: <Button title="完成" action={dismiss} />,
          confirmationAction: <Button title="保存" action={handleSave} />,
        }}
      >
        <Section header={<Text>预览</Text>}>
          <Button title="预览中号组件" action={() => handlePreview("systemMedium")} />
          <Button title="预览大号组件（4×4）" action={() => handlePreview("systemLarge")} />
          <Button title="预览小号组件" action={() => handlePreview("systemSmall")} />
        </Section>

        <Section
          header={<Text>显示内容</Text>}
          footer={
            <Text font={11} foregroundStyle="gray">
              节气日期按太阳黄经实时推算，农历节日每年自动换算，都不写死年份；要加节日改 src/festivals.ts 即可。
            </Text>
          }
        >
          <Toggle
            title="显示顶部标题"
            value={config.showTitle}
            onChanged={v => update("showTitle", v)}
          />
          <TextField
            title="标题文字"
            value={config.titleText}
            prompt="中国节日 🇨🇳 二十四节气"
            onChanged={v => update("titleText", v)}
          />
          <Picker
            title="中号每列条数"
            value={`${config.mediumRows}`}
            onChanged={(v: string) => update("mediumRows", Number(v) || DEFAULT_CONFIG.mediumRows)}
          >
            {rowOptions(1, 8, "条").map(([tag, text]) => (
              <Text tag={tag}>{text}</Text>
            ))}
          </Picker>
          <Picker
            title="大号每列条数"
            value={`${config.largeRows}`}
            onChanged={(v: string) => update("largeRows", Number(v) || DEFAULT_CONFIG.largeRows)}
          >
            {rowOptions(2, 10, "条").map(([tag, text]) => (
              <Text tag={tag}>{text}</Text>
            ))}
          </Picker>
          <Toggle
            title="大号显示季节 / 全年 / 节气统计"
            value={config.showStats}
            onChanged={v => update("showStats", v)}
          />
          <Toggle
            title="显示底部日期与星期"
            value={config.showFooter}
            onChanged={v => update("showFooter", v)}
          />
          <Toggle
            title="显示数九（冬至起）"
            value={config.showShujiu}
            onChanged={v => update("showShujiu", v)}
          />
        </Section>

        <Section header={<Text>外观</Text>}>
          <Picker
            title="主题"
            value={config.themeMode}
            onChanged={(v: string) =>
              update("themeMode", v === "light" ? "light" : v === "dark" ? "dark" : "system")
            }
          >
            <Text tag="system">跟随系统</Text>
            <Text tag="light">浅色</Text>
            <Text tag="dark">深色</Text>
          </Picker>
        </Section>

        <Section header={<Text>维护</Text>}>
          <Button
            title="立即刷新桌面小组件"
            action={() => {
              saveConfig(config)
              Widget.reloadAll()
            }}
          />
          <Button
            title="恢复默认设置"
            action={() => {
              setConfig({ ...DEFAULT_CONFIG })
            }}
          />
        </Section>
      </Form>
    </NavigationStack>
  )
}

async function main() {
  await Navigation.present({
    element: <SettingsView />,
  })
  Script.exit()
}

void main()
