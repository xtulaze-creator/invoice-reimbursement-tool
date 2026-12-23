import { costIndex, otherCosts, travelTotals } from "./rail.js";

// Points from the top left of the printed grid. Keep the two halves independent:
// a hotel receipt in the first cost slot is not tied to the first train journey.
export function drawTravelCover(ctx, rows, info) {
  const ink = "#000000";
  const x = [0, 16, 32, 91, 107, 123, 182, 211, 244, 289, 321, 370, 443, 477, 540];
  const money = (cents) => (cents / 100).toFixed(2);
  const tickets = rows.filter((row) => row.category === "RAIL");
  const costs = rows.filter((row) => row.category !== "RAIL");
  const totals = travelTotals(rows);
  ctx.save();
  ctx.translate(27.64, 82);
  ctx.strokeStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  function line(a, b, c, d, width = 0.6) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a, b);
    ctx.lineTo(c, d);
    ctx.stroke();
  }
  function text(value, center, y, width, size = 10, data = false) {
    if (!value) return;
    ctx.fillStyle = ink;
    ctx.font = `${data ? 500 : 600} ${size}px ${data ? 'Arial, "PingFang SC", "Microsoft YaHei", sans-serif' : '"Songti SC", "SimSun", "Noto Serif CJK SC", serif'}`;
    ctx.fillText(String(value), center, y, width);
  }
  function cell(value, col, y, span = 1, data = false, size = 9.5) {
    text(value, (x[col] + x[col + span]) / 2, y, x[col + span] - x[col] - 4, size, data);
  }
  const value = (label, col, y) => cell(label, col, y, 1, true, 9);
  text("出 差 旅 费 报 销 单", 270, -40, 182, 18);
  for (const y of [-29, -27.5]) line(182, y, 358, y, 0.7);
  text("部门：", 24, -10, 40);
  text(info.department, 112, -10, 136, 10, true);
  const [year, month, day] = (info.reportDate || "").split("-");
  text(year ? `${year} 年    ${month} 月    ${day} 日` : "　　　年　　　月　　　日", 270, -10, 150);
  text("金额单位：元", 499, -10, 78);

  ctx.lineWidth = 1.15;
  ctx.strokeRect(0, 0, 540, 236);
  for (const y of [22, 67, 175, 200]) line(0, y, 540, y, 0.85);
  for (let y = 85; y < 175; y += 18) line(0, y, 540, y);
  line(0, 38, x[6], 38);
  line(x[7], 38, 540, 38);
  line(x[11], 218, 540, 218);
  line(264, 0, 264, 22);
  for (const col of [1, 2, 4, 5]) line(x[col], 38, x[col], 175);
  line(x[3], 0, x[3], 175);
  line(x[6], 0, x[6], 175);
  for (const col of [7, 8, 9, 10, 11, 12, 13]) {
    line(x[col], [7, 9, 11].includes(col) ? 22 : 38, x[col], [9, 10, 11, 12].includes(col) ? 236 : 200);
  }

  cell("出 差 人", 0, 11, 3);
  cell(info.traveler, 3, 11, 3, true);
  text("出 差 事 由", 223, 11, 78);
  text(info.reason, 402, 11, 266, 10, true);
  cell("出　发", 0, 30, 3);
  cell("到　达", 3, 30, 3);
  cell("车、船、机费", 7, 30, 2);
  cell("出差补贴", 9, 30, 2);
  cell("其　他　费　用", 11, 30, 3);
  [..."交通工具"].forEach((char, i) => cell(char, 6, 28 + i * 10.8));
  ["月", "日", "地 点", "月", "日", "地 点", "", "", "金 额", "天数", "金 额", "项　目", "", "金 额"]
    .forEach((label, col) => cell(label, col, 52.5));
  for (const col of [7, 12]) {
    cell("单据", col, 47);
    cell("张数", col, 58);
  }
  tickets.forEach(({ journey, expenseDate, amountCents, sheetCount }, i) => {
    const y = 76 + 18 * i;
    const { from, to, train, arrival } = journey;
    const [, m, d] = expenseDate.split("-");
    const [, am, ad] = (arrival || "").split("-");
    [m, d, from, am, ad, to].forEach((label, col) => value(label, col, y));
    if (train) {
      cell("火车", 6, y - 4, 1, true, 7.5);
      cell(train, 6, y + 4, 1, true, 7.5);
    } else value("火车", 6, y);
    value(sheetCount, 7, y);
    value(money(amountCents), 8, y);
  });
  otherCosts.forEach((label, i) => cell(i === 4 && !costs.some(row => row.category === "MEAL") ? "不买卧铺补贴" : label, 11, 76 + 18 * i));
  for (const row of costs) {
    const y = 76 + 18 * costIndex(row.category);
    value(row.sheetCount, 12, y);
    value(money(row.amountCents), 13, y);
  }
  cell("合　　　　　　　计", 0, 187.5, 7);
  if (tickets.length) {
    value(totals.tickets, 7, 187.5);
    value(money(totals.fare), 8, 187.5);
  }
  cell("小　计", 11, 187.5);
  if (costs.length) {
    value(totals.receipts, 12, 187.5);
    value(money(totals.costs), 13, 187.5);
  }
  text("报销", 17, 211, 27);
  text("金额", 17, 225, 27);
  text("（大写）", 46, 218, 39);
  text(info.upper, 137, 218, 136, 10.5, true);
  text("￥", 218, 218, 14, 11);
  if (totals.total) text(money(totals.total), 256, 218, 59, 11, true);
  cell("预借", 9, 211);
  cell("旅费", 9, 225);
  cell("补领金额", 11, 209);
  cell("归还金额", 11, 227);
  text("部门负责人：", 42, 250, 81, 10.5);
  text("稽核：", 245, 250, 54, 10.5);
  text("报销人：", 420, 250, 70, 10.5);
  ctx.restore();
}
