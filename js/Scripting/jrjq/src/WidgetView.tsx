import {
  Device,
  Grid,
  GridRow,
  HStack,
  Rectangle,
  Spacer,
  Text,
  VStack,
  Widget,
  type Color,
} from "scripting"
import type { JieriConfig } from "./config"
import {
  buildSeasonStats,
  buildTimeline,
  dateToDayIndex,
  getShujiuText,
  lunarFromDayIndex,
  lunarText,
  type JieriItem,
  type SeasonStats,
} from "./jieri"
import { getPalette, type Palette } from "./theme"

const DAY_MS = 86400000
const WEEK_NAMES = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"]

/** 天序号 → 「1月5日」 */
function monthDayText(day: number): string {
  const d = new Date(day * DAY_MS)
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`
}

function itemColor(item: JieriItem, palette: Palette): Color {
  if (item.kind === "solarTerm") return palette.solar as Color
  if (item.kind === "lunar") return palette.lunar as Color
  return palette.festival as Color
}

/** 标题：红色竖条 + 文字 */
function TitleRow({ text, palette }: { text: string; palette: Palette }) {
  return (
    <HStack alignment="center" spacing={6}>
      <Text font={12} fontWeight="black" foregroundStyle={palette.accent as Color} lineLimit={1}>
        ▌
      </Text>
      <Text
        font={18}
        fontWeight="bold"
        foregroundStyle={palette.text as Color}
        lineLimit={1}
        minScaleFactor={0.7}
      >
        {text}
      </Text>
    </HStack>
  )
}

/** 一条「小寒 | 距离5天」 */
function ItemRow({
  item,
  palette,
  fontSize,
}: {
  item: JieriItem
  palette: Palette
  fontSize: number
}) {
  return (
    <HStack alignment="center" spacing={3}>
      <Text
        font={fontSize}
        foregroundStyle={itemColor(item, palette)}
        lineLimit={1}
        frame={{ width: Math.round(fontSize * 3.1), alignment: "leading" }}
      >
        {item.name}
      </Text>
      <Text font={fontSize} foregroundStyle={palette.sub as Color} opacity={0.85} lineLimit={1}>
        |
      </Text>
      <Text
        font={fontSize}
        foregroundStyle={palette.sub as Color}
        lineLimit={1}
        minScaleFactor={0.8}
        monospacedDigit
      >
        {`距离${item.diff}天`}
      </Text>
    </HStack>
  )
}

/** 两列清单：先填满左列再填右列（和原版一致），条数由 rows 决定，不写死 */
function JieriList({
  items,
  rows,
  palette,
  fontSize,
  rowSpacing,
  columnSpacing,
}: {
  items: JieriItem[]
  rows: number
  palette: Palette
  fontSize: number
  rowSpacing: number
  columnSpacing: number
}) {
  const shown = items.slice(0, Math.max(0, rows) * 2)
  if (shown.length === 0) {
    return (
      <Text font={fontSize} foregroundStyle={palette.sub as Color}>
        暂无
      </Text>
    )
  }
  const half = Math.ceil(shown.length / 2)
  const pairs: Array<[JieriItem | null, JieriItem | null]> = []
  for (let i = 0; i < half; i++) {
    pairs.push([shown[i] ?? null, shown[i + half] ?? null])
  }

  return (
    <Grid
      alignment="leading"
      horizontalSpacing={columnSpacing}
      verticalSpacing={rowSpacing}
      frame={{ maxWidth: "infinity", alignment: "topLeading" }}
    >
      {pairs.map(([left, right], index) => (
        <GridRow key={`jieri-row-${index}`}>
          {left ? (
            <ItemRow item={left} palette={palette} fontSize={fontSize} />
          ) : (
            <Text font={fontSize}> </Text>
          )}
          {right ? (
            <ItemRow item={right} palette={palette} fontSize={fontSize} />
          ) : (
            <Text font={fontSize}> </Text>
          )}
        </GridRow>
      ))}
    </Grid>
  )
}

/** 最近的一个节日 / 节气：名称、日期、倒计时 */
function NearestBlock({
  nearest,
  palette,
  nameFont,
  countFont,
  width,
}: {
  nearest: JieriItem
  palette: Palette
  nameFont: number
  countFont: number
  width: number
}) {
  const color = itemColor(nearest, palette)
  return (
    <VStack alignment="center" spacing={3} frame={{ width }}>
      <Text
        font={nameFont}
        fontWeight="bold"
        foregroundStyle={color}
        lineLimit={1}
        minScaleFactor={0.6}
      >
        {nearest.name}
      </Text>
      <Text font={11} foregroundStyle={palette.text as Color} lineLimit={1}>
        {monthDayText(nearest.day)}
      </Text>
      {nearest.diff > 0 ? (
        <HStack alignment="center" spacing={0}>
          <Text
            font={countFont}
            fontWeight="bold"
            foregroundStyle={palette.text as Color}
            lineLimit={1}
          >
            距离
          </Text>
          <Text
            font={countFont}
            fontWeight="bold"
            foregroundStyle={color}
            lineLimit={1}
            monospacedDigit
          >
            {`${nearest.diff}`}
          </Text>
          <Text
            font={countFont}
            fontWeight="bold"
            foregroundStyle={palette.text as Color}
            lineLimit={1}
          >
            天
          </Text>
        </HStack>
      ) : (
        <Text font={countFont} fontWeight="bold" foregroundStyle={color} lineLimit={1}>
          今天
        </Text>
      )}
    </VStack>
  )
}

/** 统计里的小字标签 / 数字 */
function StatLabel({ text, palette, fontSize }: { text: string; palette: Palette; fontSize: number }) {
  return (
    <Text font={fontSize} fontWeight="bold" foregroundStyle={palette.text as Color} lineLimit={1}>
      {text}
    </Text>
  )
}

function StatNumber({
  text,
  palette,
  fontSize,
}: {
  text: string
  palette: Palette
  fontSize: number
}) {
  return (
    <Text
      font={fontSize}
      fontWeight="semibold"
      foregroundStyle={palette.statCool as Color}
      lineLimit={1}
      monospacedDigit
    >
      {text}
    </Text>
  )
}

/** 大号右栏统计：距季节结束 / 全年 / 已过节气 */
function StatsBlock({ stats, palette }: { stats: SeasonStats; palette: Palette }) {
  const fontSize = 13
  return (
    <VStack alignment="leading" spacing={5}>
      <HStack alignment="center" spacing={3}>
        <StatLabel text="距" palette={palette} fontSize={fontSize} />
        <Text
          font={fontSize}
          fontWeight="bold"
          foregroundStyle={palette.statWarm as Color}
          lineLimit={1}
        >
          {stats.seasonName}
        </Text>
        <StatLabel text="结束还剩" palette={palette} fontSize={fontSize} />
        <StatNumber text={`${stats.seasonRemainDays}`} palette={palette} fontSize={fontSize} />
        <StatLabel text="天" palette={palette} fontSize={fontSize} />
      </HStack>
      <HStack alignment="center" spacing={3}>
        <StatLabel text="全年" palette={palette} fontSize={fontSize} />
        <StatNumber text={`${stats.yearTotalDays}`} palette={palette} fontSize={fontSize} />
        <StatLabel text="天 剩余" palette={palette} fontSize={fontSize} />
        <StatNumber text={`${stats.yearRemainDays}`} palette={palette} fontSize={fontSize} />
        <StatLabel text="天" palette={palette} fontSize={fontSize} />
      </HStack>
      <HStack alignment="center" spacing={3}>
        <StatLabel text="已过节气" palette={palette} fontSize={fontSize} />
        <StatNumber text={`${stats.termPassed}`} palette={palette} fontSize={fontSize} />
        <StatLabel text="个 剩余" palette={palette} fontSize={fontSize} />
        <StatNumber text={`${stats.termRemain}`} palette={palette} fontSize={fontSize} />
        <StatLabel text="个" palette={palette} fontSize={fontSize} />
      </HStack>
    </VStack>
  )
}

function FooterRow({
  now,
  palette,
  showShujiu,
}: {
  now: Date
  palette: Palette
  showShujiu: boolean
}) {
  const lunar = lunarText(lunarFromDayIndex(dateToDayIndex(now)))
  const week = WEEK_NAMES[now.getDay()]
  const dateText = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${lunar} ${week}`
  const shujiu = showShujiu ? getShujiuText(now) : null
  return (
    <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
      <Text font={10} foregroundStyle={palette.text as Color} lineLimit={1} minScaleFactor={0.7}>
        {dateText}
      </Text>
      <Spacer />
      {shujiu ? (
        <Text font={10} foregroundStyle={palette.sub as Color} lineLimit={1} minScaleFactor={0.7}>
          {shujiu}
        </Text>
      ) : null}
    </HStack>
  )
}

function cardBackground(palette: Palette, cornerRadius: number) {
  return {
    style: palette.card as Color,
    shape: { type: "rect" as const, cornerRadius, style: "continuous" as const },
  }
}

/** 中号：左侧两列清单 + 右侧倒计时小卡片 */
function MediumBody({
  config,
  palette,
  list,
  nearest,
}: {
  config: JieriConfig
  palette: Palette
  list: JieriItem[]
  nearest: JieriItem
}) {
  return (
    <HStack alignment="top" spacing={6} frame={{ maxWidth: "infinity" }}>
      <JieriList
        items={list}
        rows={config.mediumRows}
        palette={palette}
        fontSize={11}
        rowSpacing={3}
        columnSpacing={10}
      />
      <VStack
        alignment="center"
        spacing={3}
        padding={{ horizontal: 6, vertical: 8 }}
        background={cardBackground(palette, 16)}
        frame={{ width: 96 }}
      >
        <NearestBlock
          nearest={nearest}
          palette={palette}
          nameFont={18}
          countFont={16}
          width={82}
        />
      </VStack>
    </HStack>
  )
}

/** 大号：上面两列清单（8 条/列可调），下面整条统计卡片 */
function LargeBody({
  config,
  palette,
  list,
  nearest,
  stats,
}: {
  config: JieriConfig
  palette: Palette
  list: JieriItem[]
  nearest: JieriItem
  stats: SeasonStats
}) {
  return (
    <VStack
      alignment="leading"
      spacing={8}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
    >
      <JieriList
        items={list}
        rows={config.largeRows}
        palette={palette}
        fontSize={12}
        rowSpacing={5}
        columnSpacing={20}
      />
      <Spacer />
      <HStack
        alignment="center"
        spacing={10}
        padding={{ horizontal: 12, vertical: 9 }}
        background={cardBackground(palette, 14)}
        frame={{ maxWidth: "infinity" }}
      >
        <NearestBlock nearest={nearest} palette={palette} nameFont={20} countFont={18} width={92} />
        {config.showStats ? <StatsBlock stats={stats} palette={palette} /> : <Spacer />}
      </HStack>
    </VStack>
  )
}

export function JieriWidgetView({
  config,
  previewFamily,
}: {
  config: JieriConfig
  /** 仅用于设置页预览，正常运行时不传 */
  previewFamily?: string
}) {
  const isDark =
    config.themeMode === "light"
      ? false
      : config.themeMode === "dark"
        ? true
        : Device.colorScheme === "dark"
  const palette = getPalette(isDark)
  const now = new Date()
  const family = previewFamily ?? Widget.family
  const isLarge =
    family === "systemLarge" ||
    family === "systemExtraLarge" ||
    family === "systemExtraLargePortrait"

  const timeline = buildTimeline(now)
  const nearest = timeline[0]
  const rest = timeline.slice(1)
  const stats = buildSeasonStats(now)

  if (!nearest) {
    return (
      <VStack padding={14} widgetBackground={palette.bg as Color}>
        <Text font={13} foregroundStyle={palette.sub as Color}>
          节日数据不可用
        </Text>
      </VStack>
    )
  }

  // 锁屏附件：只放最近一个节日
  if (
    family === "accessoryRectangular" ||
    family === "accessoryCircular" ||
    family === "accessoryInline"
  ) {
    return (
      <VStack alignment="leading" spacing={1}>
        <Text font={12} fontWeight="semibold" lineLimit={1}>
          {`${nearest.name} · ${monthDayText(nearest.day)}`}
        </Text>
        <Text font={11} lineLimit={1}>
          {nearest.diff > 0 ? `距离${nearest.diff}天` : "今天"}
        </Text>
      </VStack>
    )
  }

  const body =
    family === "systemSmall" ? (
      <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity" }}>
        <NearestBlock nearest={nearest} palette={palette} nameFont={20} countFont={17} width={140} />
        <VStack alignment="leading" spacing={3}>
          {rest.slice(0, 3).map(item => (
            <ItemRow key={`${item.name}-${item.day}`} item={item} palette={palette} fontSize={10} />
          ))}
        </VStack>
      </VStack>
    ) : isLarge ? (
      <LargeBody config={config} palette={palette} list={rest} nearest={nearest} stats={stats} />
    ) : (
      <MediumBody config={config} palette={palette} list={rest} nearest={nearest} />
    )

  return (
    <VStack
      alignment="topLeading"
      spacing={0}
      padding={{ horizontal: 13, vertical: 12 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      widgetBackground={palette.bg as Color}
    >
      {config.showTitle ? <TitleRow text={config.titleText} palette={palette} /> : null}
      <Rectangle
        fill={"rgba(0,0,0,0)" as Color}
        frame={{ maxWidth: "infinity", height: config.showTitle ? (isLarge ? 10 : 6) : 2 }}
      />
      {body}
      {config.showFooter && family !== "systemSmall" ? <Spacer /> : null}
      {config.showFooter ? (
        <FooterRow now={now} palette={palette} showShujiu={config.showShujiu} />
      ) : null}
    </VStack>
  )
}
