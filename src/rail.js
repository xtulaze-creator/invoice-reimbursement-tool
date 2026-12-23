export const otherCosts = ["住宿费", "市内车费", "邮电费", "办公用品费", "餐费", "其他"];

export function costIndex(category) {
  return ({ LODGING: 0, TAXI: 1, COMMUNICATION: 2, OFFICE: 3, MEAL: 4 })[category] ?? 5;
}

export function travelTotals(rows) {
  let fare = 0, costs = 0, tickets = 0, receipts = 0;
  for (const row of rows) {
    if (row.category === "RAIL") {
      fare += row.amountCents;
      tickets += row.sheetCount;
    } else {
      costs += row.amountCents;
      receipts += row.sheetCount;
    }
  }
  return { fare, costs, tickets, receipts, total: fare + costs };
}

export function makeJourney(invoices) {
  const sorted = [...invoices].sort((a, b) => a.invoiceDate.localeCompare(b.invoiceDate) ||
    (a.rail.time || "").localeCompare(b.rail.time || ""));
  const first = sorted[0], last = sorted.at(-1);
  return { from: first.rail.from || "", to: last.rail.to || "", train: "", arrival: last.rail.arrival || "" };
}

// Some railway PDFs store the train number after both stations. Reassemble
// text on each baseline before looking for the route, independent of stream order.
export function readRailTicket(items) {
  const lines = [];
  for (const item of items) {
    if (!item.str?.trim()) continue;
    const [, , , , x, y] = item.transform;
    let line = lines.find((entry) => Math.abs(entry.y - y) < 3);
    if (!line) lines.push(line = { y, parts: [] });
    line.parts.push({ x, str: item.str });
  }
  const text = lines.sort((a, b) => b.y - a.y).map(({ parts }) =>
    parts.sort((a, b) => a.x - b.x).map(({ str }) => str).join("").replace(/\s/g, ""),
  ).join("\n");
  const route = text.match(/([\u3400-\u9fff·]{1,14}?)站[-—→]*([A-Z]?\d{1,5})[-—→]*([\u3400-\u9fff·]{1,14}?)站/);
  const date = text.match(/(\d{4})年(\d{1,2})月(\d{1,2})日\s*(\d{1,2})[:：](\d{2})/);
  const fare = text.match(/票价[:：]?[¥￥]?([\d,]+\.\d{2})/);
  const amounts = [...text.matchAll(/[¥￥]([\d,]+\.\d{2})/g)];
  const adjustment = /退票费|改签费|红字|[-−][¥￥]|[¥￥][-−]/.test(text);
  return {
    time: date ? `${date[4].padStart(2, "0")}:${date[5]}` : "",
    departure: date ? `${date[1]}-${date[2].padStart(2, "0")}-${date[3].padStart(2, "0")}` : "",
    from: route?.[1] || "", train: route?.[2] || "", to: route?.[3] || "", arrival: "",
    fare: adjustment ? "" : fare?.[1] || (amounts.length === 1 ? amounts[0][1] : ""),
  };
}
