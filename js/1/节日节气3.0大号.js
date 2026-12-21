// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: blue; icon-glyph: calendar;

const widget = new ListWidget();
widget.backgroundColor = new Color("#F1F1F3");

const mainText = new Color("#1C1C1E");
const festivalColor = new Color("#D16000");
const solarColor = new Color("#0066AA");
const subText = new Color("#5F5F63");
const accentColor = new Color("#FF0000");

const now = new Date();
const todayZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const currentYear = now.getFullYear();
const dayMs = 86400000;

function diffDay(targetDate) {
  const a = new Date(todayZero.getFullYear(), todayZero.getMonth(), todayZero.getDate()).getTime();
  const b = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();
  return Math.round((b - a) / dayMs);
}

const lunarFormatter = new Intl.DateTimeFormat("en-u-ca-chinese-nu-latn", {
  year: "numeric",
  month: "numeric",
  day: "numeric"
});

const lunarMonthText = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "腊月"];
const lunarDayText = ["初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
  "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十"];
const gan = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const zhi = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

function getLunarDate(date) {
  const parts = lunarFormatter.formatToParts(date);
  const values = {};
  for (const part of parts) {
    if (part.type === "month" || part.type === "day" || part.type === "relatedYear" || part.type === "year") {
      values[part.type] = part.value;
    }
  }

  const monthText = values.month || "";
  const monthMatch = monthText.match(/\d+/);
  const month = monthMatch ? Number(monthMatch[0]) : NaN;
  const day = Number.parseInt(values.day, 10);
  const lunarYear = Number.parseInt(values.relatedYear || values.year, 10);

  return {
    year: lunarYear,
    month,
    day,
    isLeap: /bis|闰|leap/i.test(monthText)
  };
}

function solarToLunar(sDate) {
  const lunar = getLunarDate(sDate);
  const gzYear = gan[(lunar.year - 4 + 600) % 10] + zhi[(lunar.year - 4 + 600) % 12];
  const mStr = lunar.isLeap ? "闰" + lunarMonthText[lunar.month - 1] : lunarMonthText[lunar.month - 1];
  return `${gzYear}年${mStr}${lunarDayText[lunar.day - 1]}`;
}

function getYearTotalDays(year) {
  if ((year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0)) {
    return 366
  } else {
    return 365
  }
}

const solarTermNames = [
  "小寒", "大寒", "立春", "雨水", "惊蛰", "春分",
  "清明", "谷雨", "立夏", "小满", "芒种", "夏至",
  "小暑", "大暑", "立秋", "处暑", "白露", "秋分",
  "寒露", "霜降", "立冬", "小雪", "大雪", "冬至"
];

const termTable = {
  2026: [[1, 5], [1, 20], [2, 4], [2, 19], [3, 6], [3, 21], [4, 5], [4, 20], [5, 6], [5, 21], [6, 6], [6, 21], [7, 7], [7, 23], [8, 8], [8, 23], [9, 8], [9, 23], [10, 8], [10, 23], [11, 7], [11, 22], [12, 7], [12, 22]],
  2027: [[1, 5], [1, 20], [2, 4], [2, 19], [3, 5], [3, 21], [4, 5], [4, 20], [5, 6], [5, 21], [6, 6], [6, 21], [7, 7], [7, 23], [8, 8], [8, 23], [9, 8], [9, 23], [10, 8], [10, 23], [11, 7], [11, 22], [12, 7], [12, 22]],
  2028: [[1, 6], [1, 21], [2, 4], [2, 19], [3, 5], [3, 20], [4, 4], [4, 19], [5, 5], [5, 20], [6, 5], [6, 21], [7, 6], [7, 22], [8, 7], [8, 22], [9, 7], [9, 22], [10, 8], [10, 23], [11, 7], [11, 22], [12, 7], [12, 21]],
  2029: [[1, 5], [1, 20], [2, 3], [2, 18], [3, 5], [3, 20], [4, 4], [4, 20], [5, 5], [5, 21], [6, 5], [6, 21], [7, 6], [7, 22], [8, 7], [8, 23], [9, 7], [9, 23], [10, 8], [10, 23], [11, 7], [11, 22], [12, 6], [12, 21]],
  2030: [[1, 5], [1, 20], [2, 4], [2, 19], [3, 5], [3, 21], [4, 5], [4, 20], [5, 6], [5, 21], [6, 6], [6, 21], [7, 7], [7, 23], [8, 8], [8, 23], [9, 8], [9, 23], [10, 8], [10, 23], [11, 7], [11, 22], [12, 7], [12, 22]]
};

function getSolarTermZeroDate(y, idx) {
  if (y >= 2026 && y <= 2030) {
    const [m, d] = termTable[y][idx];
    return new Date(y, m - 1, d);
  } else {
    const baseUtc = Date.UTC(2000, 0, 6, 5, 29);
    const dayMs = 86400000;
    const termOffset = [0, 15.218, 30.444, 45.673, 60.909, 76.149, 91.395, 106.642, 121.889, 137.139, 152.387, 167.633, 182.882, 198.126, 213.373, 228.618, 243.864, 259.108, 274.355, 289.601, 304.847, 320.093, 335.341, 350.586];
    const yearStartUtc = Date.UTC(y, 0, 1);
    const yShift = (yearStartUtc - Date.UTC(2000, 0, 1)) / dayMs;
    const rawUtc = baseUtc + (yShift + termOffset[idx]) * dayMs;
    const rawDate = new Date(rawUtc + 8 * 3600000);
    return new Date(rawDate.getFullYear(), rawDate.getMonth(), rawDate.getDate());
  }
}

//====季节、节气统计计算====
const nowDate = new Date();
const statYear = nowDate.getFullYear();
const yearDaysTotal = getYearTotalDays(statYear);
const allTerms = termTable[statYear];
let pastSolarTermCount = 0;
for(let i = 0; i < allTerms.length; i++){
  const [m,d] = allTerms[i];
const  termDate = new Date(statYear,m-1,d);
  if(nowDate >= termDate){
    pastSolarTermCount = i + 1;
  }
}
const remainSolarTermCount = 24 - pastSolarTermCount;
// 转换：脚本小寒起算 → 我们习惯立春为第1个
const rawCount = pastSolarTermCount;
let showCount;
if(rawCount <= 2){
  showCount = rawCount - 2 + 24;
}else{
  showCount = rawCount - 2;
}
const showRemain = 24 - showCount;

//判断当前季节
let currentSeason = "";
if(pastSolarTermCount >= 3 && pastSolarTermCount < 9) currentSeason = "春季";
else if(pastSolarTermCount >= 9 && pastSolarTermCount <15) currentSeason = "夏季";
else if(pastSolarTermCount >=15 && pastSolarTermCount <19) currentSeason = "秋季";
else currentSeason = "冬季";

//季节剩余天数
let seasonEndName = "";
if(pastSolarTermCount >= 3 && pastSolarTermCount < 9){
    seasonEndName = "立夏";
}else if(pastSolarTermCount >= 9 && pastSolarTermCount <15){
    seasonEndName = "立秋";
}else if(pastSolarTermCount >=15 && pastSolarTermCount <19){
    seasonEndName = "立冬";
}else{
    seasonEndName = "立春";
}
//季节剩余天数（沿用原版固定四立日期算法）
const y = nowDate.getFullYear();
function getSolarDate(year, month, day) {
    return new Date(year, month - 1, day);
}
let seasonEnd;
if(pastSolarTermCount >= 3 && pastSolarTermCount < 9){
    seasonEnd = getSolarDate(y,5,5);     //春→立夏5‑5
}else if(pastSolarTermCount >= 9 && pastSolarTermCount <15){
    seasonEnd = getSolarDate(y,8,7);     //夏→立秋8‑7
}else if(pastSolarTermCount >=15 && pastSolarTermCount <19){
    seasonEnd = getSolarDate(y,11,7);    //秋→立冬11‑7
}else{
    seasonEnd = getSolarDate(y+1,2,4);   //冬→下一年立春2‑4
}
const seasonRemainingDays = Math.ceil((seasonEnd.getTime() - nowDate.getTime()) / 86400000);

//全年剩余天数
const yearEnd = new Date(currentYear,11,31);
const yearRemainingDays = Math.ceil((yearEnd - nowDate)/(1000*86400));

const fixedFestivals = [
  { name: "元旦", month: 1, day: 1 },
  { name: "警察节", month: 1, day: 10 },
  { name: "情人节", month: 2, day: 14 },
  { name: "妇女节", month: 3, day: 8 },
  { name: "植树节", month: 3, day: 12 },
  { name: "愚人节", month: 4, day: 1 },
  { name: "劳动节", month: 5, day: 1 },
  { name: "青年节", month: 5, day: 4 },
  { name: "护士节", month: 5, day: 12 },
  { name: "儿童节", month: 6, day: 1 },
  { name: "建党节", month: 7, day: 1 },
  { name: "建军节", month: 8, day: 1 },
  { name: "医师节", month: 8, day: 19 },
  { name: "教师节", month: 9, day: 10 },
  { name: "九一八", month: 9, day: 18 },
  { name: "国庆", month: 10, day: 1 },
  { name: "记者节", month: 11, day: 8 }
];

const lunarFestivals = [
  { name: "春节", lunarMonth: 1, lunarDay: 1 },
  { name: "元宵节", lunarMonth: 1, lunarDay: 15 },
  { name: "龙头节", lunarMonth: 2, lunarDay: 2 },
  { name: "端午节", lunarMonth: 5, lunarDay: 5 },
  { name: "七夕节", lunarMonth: 7, lunarDay: 7 },
  { name: "中元节", lunarMonth: 7, lunarDay: 15 },
  { name: "中秋节", lunarMonth: 8, lunarDay: 15 },
  { name: "重阳节", lunarMonth: 9, lunarDay: 9 },
  { name: "寒衣节", lunarMonth: 10, lunarDay: 1 },
  { name: "腊八", lunarMonth: 12, lunarDay: 8 }
];


function getNextWinterSolstice(d) {
  let y = d.getFullYear();
  while (true) {
    const solstice = getSolarTermZeroDate(y, 23);
    if (solstice.getTime() >= new Date(y, 0, 1).getTime()) {
      return solstice;
    }
    y++;
  }
}

let itemList = [];

for (let i = 0; i < 24; i++) {
  let sd = getSolarTermZeroDate(currentYear, i);
  if (sd < todayZero) {
    sd = getSolarTermZeroDate(currentYear + 1, i);
  }
  itemList.push({ name: solarTermNames[i], date: sd, type: "solar" });
}

for (let f of fixedFestivals) {
  let dt = new Date(currentYear, f.month - 1, f.day);
  if (dt < todayZero) {
    dt = new Date(currentYear + 1, f.month - 1, f.day);
  }
  itemList.push({ name: f.name, date: dt, type: "festival" });
}

for (const f of lunarFestivals) {
  let matchedDate = null;

  // 从今天开始逐日读取系统农历，找到该节日最近的一次（跳过闰月）。
  for (let offset = 0; offset <= 800; offset++) {
    const checkDate = new Date(todayZero.getTime() + offset * dayMs);
    const lunar = getLunarDate(checkDate);

    if (!lunar.isLeap && lunar.month === f.lunarMonth && lunar.day === f.lunarDay) {
      matchedDate = new Date(checkDate.getFullYear(), checkDate.getMonth(), checkDate.getDate());
      break;
    }
  }

  if (matchedDate) {
    itemList.push({
      name: f.name.replace(/\/$/, ""),
      date: matchedDate,
      type: "lunarFestival"
    });
  }
}

itemList.sort((a, b) => a.date.getTime() - b.date.getTime());

const futureList = itemList.filter(it => diffDay(it.date) >= 0);
const nearestItem = futureList[0] || itemList[0];
const showList = futureList.slice(1, 17);

const lunarStr = solarToLunar(todayZero);
const weekArr = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
const weekStr = weekArr[todayZero.getDay()];

if (config.widgetFamily !== "large") {
  widget.addText("请使用大号4×4组件");
  Script.setWidget(widget);
  Script.complete();
}

widget.addSpacer(16);

const titleRow = widget.addStack();
titleRow.layoutHorizontally();
const mark = titleRow.addText("▌");
mark.font = Font.boldSystemFont(18);
mark.textColor = accentColor;
titleRow.addSpacer(8);
const titleText = titleRow.addText("中国节日 🇨🇳 二十四节气");
titleText.font = Font.boldSystemFont(18);
titleText.textColor = mainText;
titleRow.addSpacer();

widget.addSpacer(16);

const listWrap = widget.addStack();
listWrap.layoutHorizontally();
listWrap.spacing = 95;

const colA = listWrap.addStack();
colA.layoutVertically();
colA.spacing = 6;

const colB = listWrap.addStack();
colB.layoutVertically();
colB.spacing = 6;

const halfIdx = Math.ceil(showList.length / 2);
for (let i = 0; i < showList.length; i++) {
  const it = showList[i];
  const rowStack = i < halfIdx ? colA.addStack() : colB.addStack();
  rowStack.layoutHorizontally();
  rowStack.spacing = 5;

  const nText = rowStack.addText(it.name);
  nText.font = Font.systemFont(13);
  nText.textColor = it.type === "festival" ? festivalColor : (it.type === "lunarFestival" ? accentColor : solarColor);

  const sep = rowStack.addText("|");
  sep.font = Font.systemFont(13);
  sep.textColor = subText;

  const dText = rowStack.addText(`距离${diffDay(it.date)}天`);
  dText.font = Font.systemFont(13);
  dText.textColor = subText;
}

widget.addSpacer(20);
const badge = widget.addStack();
badge.layoutHorizontally();
badge.size = new Size(333,0);
badge.backgroundColor = new Color("#E4E4E6");
badge.cornerRadius = 10;
badge.addSpacer(10);

// 左侧竖排区域
let leftCol = badge.addStack()
leftCol.layoutVertically()
leftCol.spacing = 5
leftCol.setPadding(12,12,12,12) // ✅左侧内边距，解决整体偏右

// 节气/节日名称，套固定宽度容器，解决2字、3字对齐问题
let nameContainer = leftCol.addStack()
nameContainer.layoutHorizontally()
nameContainer.centerAlignContent()
nameContainer.size = new Size(60, 20) //固定宽度，2/3/4字通用，不合适再微调

let bigName = nameContainer.addText(nearestItem.name)
bigName.font = Font.boldSystemFont(18)
bigName.centerAlignText() //文字在容器内部居中
bigName.textColor = nearestItem.type === "festival" ? festivalColor : (nearestItem.type === "lunarFestival" ? accentColor : solarColor)

// 节气日期
let dateRow = leftCol.addStack()
dateRow.layoutHorizontally()
dateRow.centerAlignContent()
dateRow.size = new Size(80, 15)
dateRow.setPadding(0,-18,0,0)
let solarDateText = dateRow.addText(`${nearestItem.date.getMonth() + 1}月${nearestItem.date.getDate()}日`)
solarDateText.font = Font.systemFont(12)
solarDateText.leftAlignText()

// ✅使用脚本自带diffDay工具，不手写时间运算
let days = diffDay(nearestItem.date)
let remainStack = leftCol.addStack()
remainStack.layoutHorizontally()
if(days == 0){
    let todayText = remainStack.addText("  今  天 ")
    todayText.font = Font.boldSystemFont(20)
}else{
    let txt1 = remainStack.addText("距离")
    txt1.font = Font.boldSystemFont(20)

    let numPart = remainStack.addText(`${days}`)
    numPart.font = Font.boldSystemFont(20)
numPart.textColor = nearestItem.type === "festival" ? festivalColor : (nearestItem.type === "lunarFestival" ? accentColor : solarColor)

    let txt2 = remainStack.addText("天")
    txt2.font = Font.boldSystemFont(20)
}

badge.addSpacer(20);

// 右侧竖排，全部使用脚本已经预计算的全局变量，无硬编码
let rightCol = badge.addStack()
rightCol.layoutVertically()
rightCol.spacing = 7.5

//let seasonTitle = rightCol.addText(currentSeason)
//seasonTitle.font = Font.systemFont(12)
rightCol.addSpacer(5)
let row1Stack = rightCol.addStack()
row1Stack.layoutHorizontally()
row1Stack.addSpacer(10)
let t1 = row1Stack.addText(" 距 ")
t1.font = Font.boldSystemFont(16)

let seasonNameText = row1Stack.addText(currentSeason)
seasonNameText.font = Font.systemFont(16)
seasonNameText.textColor = new Color("#ff7820")

let tMid = row1Stack.addText(" 结束还剩 ")
tMid.font = Font.boldSystemFont(16)

let num1 = row1Stack.addText(`${seasonRemainingDays}`)
num1.font = Font.systemFont(16)
num1.textColor = new Color("#3478f6")

let tEndDay = row1Stack.addText(" 天 ")
tEndDay.font = Font.boldSystemFont(16)
row1Stack.addSpacer()

// 第2行
let row2Stack = rightCol.addStack()
row2Stack.layoutHorizontally()
row2Stack.addSpacer(6)
let t2 = row2Stack.addText("  全年 ")
t2.font = Font.boldSystemFont(16)

let num2 = row2Stack.addText(`${yearDaysTotal}`)
num2.font = Font.systemFont(16)
num2.textColor = new Color("#0066cc")

let dayWord1 = row2Stack.addText(" 天 ")
dayWord1.font = Font.boldSystemFont(16)

let tResidue2 = row2Stack.addText(" 剩余 ")
tResidue2.font = Font.boldSystemFont(16)

let num3 = row2Stack.addText(`${yearRemainingDays}`)
num3.font = Font.systemFont(16)
num3.textColor = new Color("#0066cc")

let dayWord2 = row2Stack.addText(" 天 ")
dayWord2.font = Font.boldSystemFont(16)
row2Stack.addSpacer()


// 第3行
let row3Stack = rightCol.addStack()
row3Stack.layoutHorizontally()
row3Stack.addSpacer(10)
let t3 = row3Stack.addText("已过节气")
t3.font = Font.boldSystemFont(16)
let num4 = row3Stack.addText(` ${showCount}` )
num4.font = Font.systemFont(16)
num4.textColor = new Color("#0066cc")
let geWord1 = row3Stack.addText(" 个 ")
geWord1.font = Font.boldSystemFont(16)
let tResidue3 = row3Stack.addText("剩余")
tResidue3.font = Font.boldSystemFont(16)
let num5 = row3Stack.addText(` ${showRemain}` )
num5.font = Font.systemFont(16)
num5.textColor = new Color("#0066cc")
let geWord2 = row3Stack.addText(" 个 ")
geWord2.font = Font.boldSystemFont(16)


widget.addSpacer(14);

const bottomRow = widget.addStack();
bottomRow.layoutHorizontally();
const dateStr = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${lunarStr} ${weekStr}`;
const bottomLeft = bottomRow.addText(dateStr);
bottomLeft.font = Font.systemFont(11);
bottomLeft.textColor = new Color("#000000");
bottomRow.addSpacer();

let rightTipText = "均以自然日0点计算";
const winterSolstice = getNextWinterSolstice(todayZero);
const dsDay = Math.floor((todayZero - winterSolstice) / dayMs);

if (dsDay >= 0 && dsDay <= 80) {
  const nineNum = Math.floor(dsDay / 9) + 1;
  const dayInNine = dsDay % 9 + 1;
  const cnNine = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];
  const tipStack = bottomRow.addStack();
  tipStack.layoutHorizontally();
  const t1 = tipStack.addText("数九中 · ");
  t1.font = Font.systemFont(11);
  const t2 = tipStack.addText(cnNine[nineNum - 1] + "九");
  t2.font = Font.systemFont(11);
  const t3 = tipStack.addText("第" + dayInNine + "天");
  t3.font = Font.systemFont(11);
  t3.textColor = new Color("#AAAAAA");
  rightTipText = null;
}

if (rightTipText !== null) {
  const bottomRight = bottomRow.addText(rightTipText);
  bottomRight.font = Font.systemFont(11);
  bottomRight.textColor = new Color("#000000");
}

Script.setWidget(widget);
Script.complete();