import {
  Device,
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

/** 标题：红色竖条 + 文字（整体左对齐） */
function TitleRow({ text, palette }: { text: string; palette: Palette }) {
  return (
    <HStack alignment="center" spacing={5}>
      <Text font={18} fontWeight="black" foregroundStyle={palette.accent as Color} lineLimit={1}>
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
        minScaleFactor={0.7}
      >
        {`距离${item.diff}天`}
      </Text>
    </HStack>
  )
}

/**
 * 行距跟着组件实际高度走：条数少就拉开、条数多就收紧，
 * 这样大号填 8 条不会吊在顶上留一大片空，填 10 条也不会挤到卡片。
 */
function adaptiveRowSpacing(
  rows: number,
  fontSize: number,
  reserved: number,
  fallbackHeight: number
): number {
  const height = Widget.displaySize?.height || fallbackHeight
  const count = Math.max(1, rows)
  if (count <= 1) return 4
  const usable = height - reserved - count * fontSize * 1.45
  return Math.max(1, Math.min(14, Math.round(usable / (count - 1))))
}

/** 大号底卡 + 底栏 + 上下留白，先按偏大的值预留，宁可多留一点也不让它溢出 */
const LARGE_CARD_RESERVED = 90

/**
 * 大号行距：按组件实际高度算，条数少自动拉开、条数多自动收紧。
 * 留白一律给「清单与卡片之间」的那条弹性空隙吃掉，卡片贴着底栏，底部不再空一条。
 */
function largeMetrics(config: JieriConfig, rows: number) {
  const height = Widget.displaySize?.height || 354
  const titleH = config.showTitle ? 32 : 2
  const footerH = config.showFooter ? 16 : 0
  const listSpace = height - 26 - titleH - LARGE_CARD_RESERVED - footerH - 10
  const count = Math.max(1, rows)
  const fontSize = 12.5
  const lineH = fontSize * 1.45
  const rowSpacing =
    count > 1
      ? Math.max(0, Math.min(30, Math.floor((listSpace - count * lineH) / (count - 1))))
      : 0
  return { fontSize, rowSpacing }
}

/** 两列清单：先填满左列再填右列（和原版一致），条数由 rows 决定，不写死 */
function JieriList({
  items,
  rows,
  palette,
  fontSize,
  rowSpacing,
  columnSpacing,
  columnWidth,
  flexColumns = false,
}: {
  items: JieriItem[]
  /** true：两列均分、各自左对齐，宽度不写死（大号用，桌面和预览都不会撑出去） */
  flexColumns?: boolean
  rows: number
  palette: Palette
  fontSize: number
  rowSpacing: number
  /** 左右两列的间距 */
  columnSpacing: number
  /** 单列宽度：固定住，右列位置就不会随名字长短跑（flexColumns 时不生效） */
  columnWidth: number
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
  const left = shown.slice(0, half)
  const right = shown.slice(half)

  const rowsOf = (list: JieriItem[]) =>
    list.map(item => (
      <ItemRow key={`${item.name}-${item.day}`} item={item} palette={palette} fontSize={fontSize} />
    ))

  if (flexColumns) {
    return (
      <HStack
        alignment="top"
        spacing={columnSpacing}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
      >
        <VStack
          alignment="leading"
          spacing={rowSpacing}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
        >
          {rowsOf(left)}
        </VStack>
        <VStack
          alignment="leading"
          spacing={rowSpacing}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
        >
          {rowsOf(right)}
        </VStack>
      </HStack>
    )
  }

  return (
    <HStack alignment="top" spacing={columnSpacing}>
      <VStack alignment="leading" spacing={rowSpacing} frame={{ width: columnWidth, alignment: "leading" }}>
        {rowsOf(left)}
      </VStack>
      <VStack alignment="leading" spacing={rowSpacing}>
        {rowsOf(right)}
      </VStack>
    </HStack>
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
  const fontSize = 13.5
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
    <HStack alignment="top" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <JieriList
        items={list}
        rows={config.mediumRows}
        palette={palette}
        fontSize={11}
        rowSpacing={adaptiveRowSpacing(config.mediumRows, 11, 84, 158)}
        columnSpacing={18}
        columnWidth={92}
      />
      <Spacer />
      <VStack
        alignment="center"
        spacing={3}
        padding={{ horizontal: 6, vertical: 8 }}
        frame={{ width: 96 }}
        background={cardBackground(palette, 16)}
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

/** 大号：两列清单 + 底部整条统计卡片，卡片贴底栏，中间留白由弹性空隙吸收 */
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
  const metrics = largeMetrics(config, config.largeRows)
  return (
    <VStack
      alignment="leading"
      spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
    >
      <JieriList
        items={list}
        rows={config.largeRows}
        palette={palette}
        fontSize={metrics.fontSize}
        rowSpacing={metrics.rowSpacing}
        columnSpacing={24}
        columnWidth={132}
        flexColumns
      />
      <Spacer />
      <HStack
        alignment="center"
        spacing={10}
        padding={{ horizontal: 13, vertical: 11 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        background={cardBackground(palette, 14)}
      >
        <NearestBlock nearest={nearest} palette={palette} nameFont={21} countFont={19} width={94} />
        {config.showStats ? <StatsBlock stats={stats} palette={palette} /> : <Spacer />}
      </HStack>
      <Rectangle fill={"rgba(0,0,0,0)" as Color} frame={{ maxWidth: "infinity", height: 10 }} />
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
      alignment="leading"
      spacing={0}
      padding={{ horizontal: 13, vertical: 12 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      widgetBackground={palette.bg as Color}
    >
      {config.showTitle ? <TitleRow text={config.titleText} palette={palette} /> : null}
      <Rectangle
        fill={"rgba(0,0,0,0)" as Color}
        frame={{ maxWidth: "infinity", height: config.showTitle ? (isLarge ? 8 : 6) : 2 }}
      />
      {body}
      {config.showFooter && family !== "systemSmall" && !isLarge ? <Spacer /> : null}
      {config.showFooter ? (
        <FooterRow now={now} palette={palette} showShujiu={config.showShujiu} />
      ) : null}
    </VStack>
  )
}
