import {
  AnnotationFlags, PDFAnnotation, PDFDict, PDFDocument, PDFName, PDFStream,
  degrees, drawObject, popGraphicsState, pushGraphicsState, scale, translate,
} from "pdf-lib";

export const A4 = [595.2756, 841.8898];
const [sheetWidth, sheetHeight] = A4;
const halfHeight = sheetHeight / 2;
const margin = 6 * 72 / 25.4; // 6 mm of printer clearance around each slot.

// One half-sheet holds a single invoice page or two railway tickets. Keep a
// pending right-hand slot so intervening full-width invoices never waste it.
export function planInvoiceSheets(invoices) {
  const rows = [];
  let pending = null;
  for (const invoice of invoices) {
    const rail = invoice.category === "RAIL";
    for (let pageIndex = 0; pageIndex < invoice.pageCount; pageIndex++) {
      const entry = { invoice, pageIndex };
      if (rail && pending) {
        pending.push(entry);
        pending = null;
      } else {
        const row = [entry];
        rows.push(row);
        if (rail) pending = row;
      }
    }
  }
  const slots = rows.flatMap((row, i) => row.map(({ invoice, pageIndex }, col) => ({
    invoice, pageIndex, sheet: Math.floor(i / 2), bottom: i % 2 ? 0 : halfHeight,
    left: col * sheetWidth / 2, width: invoice.category === "RAIL" ? sheetWidth / 2 : sheetWidth,
  })));
  const order = new Map();
  for (const { invoice } of slots) if (!order.has(invoice.id)) order.set(invoice.id, order.size + 1);
  return { slots, order, pageCount: Math.ceil(rows.length / 2) };
}

// Form XObjects omit page annotations. Paint the normal appearance (notably
// electronic stamps) into the working copy before embedding the page.
function includeAppearances(page) {
  const context = page.doc.context;
  for (const ref of page.node.Annots()?.asArray() ?? []) {
    const dict = context.lookup(ref, PDFDict);
    const annotation = PDFAnnotation.fromDict(dict);
    if (annotation.hasFlag(AnnotationFlags.Hidden | AnnotationFlags.Invisible)) continue;
    if (annotation.hasFlag(AnnotationFlags.NoView) && !annotation.hasFlag(AnnotationFlags.Print)) continue;
    const rect = annotation.getRectangle();
    if (!rect.width || !rect.height) continue;
    let appearance = annotation.getAppearances()?.normal;
    const state = annotation.getAppearanceState();
    if (appearance instanceof PDFDict && state) appearance = appearance.lookup(state);
    if (!(appearance instanceof PDFStream)) {
      if (dict.lookup(PDFName.of("Subtype")) === PDFName.of("Stamp")) {
        throw new Error("发票印章没有可打印的外观，请检查原票");
      }
      continue;
    }

    // Fit the transformed appearance box, including non-zero origins, to /Rect.
    const box = appearance.dict.lookup(PDFName.of("BBox")).asRectangle();
    const matrix = appearance.dict.lookup(PDFName.of("Matrix"));
    const [a, b, c, d, e, f] = matrix
      ? matrix.asArray().map((n) => context.lookup(n).asNumber()) : [1, 0, 0, 1, 0, 0];
    const xs = [], ys = [];
    for (const x of [box.x, box.x + box.width]) {
      for (const y of [box.y, box.y + box.height]) {
        xs.push(a * x + c * y + e);
        ys.push(b * x + d * y + f);
      }
    }
    const width = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(...ys) - Math.min(...ys);
    if (!(width > 0 && height > 0)) throw new Error("发票批注尺寸无效");
    const key = page.node.newXObject("Appearance", context.getObjectRef(appearance) ?? context.register(appearance));
    page.pushOperators(
      pushGraphicsState(), translate(rect.x, rect.y), scale(rect.width / width, rect.height / height),
      translate(-Math.min(...xs), -Math.min(...ys)), drawObject(key), popGraphicsState(),
    );
  }
}

export async function appendInvoiceSheets(output, plan) {
  const sheets = Array.from({ length: plan.pageCount }, () => output.addPage(A4));
  const byInvoice = new Map();
  for (const slot of plan.slots) {
    if (!byInvoice.has(slot.invoice)) byInvoice.set(slot.invoice, []);
    byInvoice.get(slot.invoice).push(slot);
  }
  for (const [invoice, slots] of byInvoice) {
    const source = await PDFDocument.load(invoice.bytes.slice(0), { updateMetadata: false });
    if (source.getPageCount() !== slots.length) throw new Error("附件页数与识别结果不一致，请检查原票");
    for (const { sheet, bottom, left, width: slotWidth, pageIndex } of slots) {
      const page = source.getPage(pageIndex);
      includeAppearances(page);
      if (!page.node.Contents()) continue; // Preserve intentional blank pages.

      const { x, y, width, height } = page.getCropBox();
      let rotation = (page.getRotation().angle % 360 + 360) % 360;
      const landscape = rotation % 180 ? height > width : width > height;
      if (slotWidth < sheetWidth && landscape) rotation = (rotation + 90) % 360;
      const sideways = rotation === 90 || rotation === 270;
      const w = sideways ? height : width;
      const h = sideways ? width : height;
      if (!(w > 0 && h > 0)) throw new Error("发票页面尺寸无效");
      const ratio = Math.min((slotWidth - 2 * margin) / w, (halfHeight - 2 * margin) / h);
      const embedded = await output.embedPage(page, { left: x, bottom: y, right: x + width, top: y + height });
      // PDF /Rotate is clockwise; drawPage rotates the lower-left origin counterclockwise.
      sheets[sheet].drawPage(embedded, {
        x: left + (slotWidth - w * ratio) / 2 + (rotation >= 180 ? w * ratio : 0),
        y: bottom + (halfHeight - h * ratio) / 2 + (rotation === 90 || rotation === 180 ? h * ratio : 0),
        xScale: ratio, yScale: ratio, rotate: degrees(-rotation),
      });
    }
  }
}
