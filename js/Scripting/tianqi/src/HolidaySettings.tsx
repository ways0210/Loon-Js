import {
  Form,
  HStack,
  Picker,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
} from "scripting"
import type { WidgetConfig } from "./config"

export type UpdateConfig = <K extends keyof WidgetConfig>(key: K, value: WidgetConfig[K]) => void

/** 节假日倒计时二级设置页 */
export function HolidaySettingsView({
  config,
  update,
}: {
  config: WidgetConfig
  update: UpdateConfig
}) {
  const dateRow = (
    title: string,
    hint: string,
    key:
      | "holidayQingming"
      | "holidaySpringBreak"
      | "holidayAutumnBreak"
  ) => (
    <HStack>
      <VStack alignment="leading" spacing={2}>
        <Text>{title}</Text>
        <Text font={11} foregroundStyle="gray">
          {hint}
        </Text>
      </VStack>
      <Spacer />
      <TextField
        foregroundStyle="gray"
        title=""
        value={config[key]}
        prompt="MM/DD"
        frame={{ width: 96 }}
        onChanged={v => update(key, v)}
      />
    </HStack>
  )


  return (
    <Form navigationTitle="节假日倒计时">
      <Section header={<Text>面板内容</Text>}>
        <Picker
          title="显示行数"
          value={String(config.holidayRows)}
          onChanged={(v: string) => update("holidayRows", Number(v) || 1)}
        >
          <Text tag="1">1 行 · 2 个</Text>
          <Text tag="2">2 行 · 4 个</Text>
          <Text tag="3">3 行 · 6 个</Text>
          <Text tag="4">4 行 · 8 个</Text>
          <Text tag="5">5 行 · 10 个</Text>
        </Picker>
        <VStack alignment="leading" spacing={4}>
          <Toggle
            title="优先级排序"
            value={config.holidayPrioritySort}
            onChanged={v => update("holidayPrioritySort", v)}
          />
          <Text font={11} foregroundStyle="gray">
            开启后，同一天的重点节日（春节、国庆等）优先展示。
          </Text>
        </VStack>
        <VStack alignment="leading" spacing={4}>
          <Toggle
            title="周末 / 节日变色"
            value={config.holidayWeekendTheme}
            onChanged={v => update("holidayWeekendTheme", v)}
          />
          <Text font={11} foregroundStyle="gray">
            周六周日切换蓝调背景，节日当天切换暖色调；天空照模式下以淡色叠层实现。
          </Text>
        </VStack>
        <Text font={11} foregroundStyle="gray">
          法定、民俗、国际节日与 24 节气合并成一张清单，按剩余天数升序排，每行 2 个、行数可调，不带分类标题。
        </Text>
      </Section>

      <Section header={<Text>法定节假日</Text>}>
        <Toggle
          title="显示春假 / 秋假"
          value={config.holidaySchoolBreaks}
          onChanged={v => update("holidaySchoolBreaks", v)}
        />
        {dateRow("清明节日期", "留空按天文节气自动计算", "holidayQingming")}
        {dateRow("春假日期", "留空默认清明前 3 天", "holidaySpringBreak")}
        {dateRow("秋假日期", "留空不显示秋假", "holidayAutumnBreak")}
      </Section>

    </Form>
  )
}
