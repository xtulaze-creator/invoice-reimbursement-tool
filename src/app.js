import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument } from "pdf-lib";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  LoaderCircle,
  Plus,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  createIcons,
} from "lucide";
import "./styles.css";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const ICONS = {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  LoaderCircle,
  Plus,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
};

const CATEGORY_RULES = [
  {
    id: "MEAL",
    label: "餐费",
    keywords: ["早餐", "中餐", "午餐", "晚餐", "餐饮服务", "餐费", "饭店", "餐厅"],
  },
  {
    id: "COMMUNICATION",
    label: "通讯费",
    keywords: ["基础电信", "增值电信", "通信服务", "通讯服务", "手机费", "话费", "宽带", "网络服务"],
  },
  {
    id: "TAXI",
    label: "打车费",
    keywords: ["出租车", "网约车", "滴滴", "曹操", "t3出行", "首汽约车", "客运服务"],
  },
  {
    id: "FUEL",
    label: "油费",
    keywords: ["汽油", "柴油", "车用燃油", "加油", "92号", "95号", "98号"],
  },
  {
    id: "EV_CHARGE",
    label: "充电费",
    keywords: ["充电服务", "充电电费", "新能源充电", "充电桩"],
  },
  {
    id: "TOLL",
    label: "高速通行费",
    keywords: ["高速通行费", "道路通行费", "通行费", "etc", "路桥费"],
  },
  {
    id: "PARKING",
    label: "停车费",
    keywords: ["停车服务", "停车费", "停车场"],
  },
  {
    id: "LODGING",
    label: "住宿费",
    keywords: ["住宿服务", "酒店住宿", "客房", "住宿费"],
  },
  {
    id: "HOSPITALITY_GIFT",
    label: "招待礼品费",
    keywords: ["礼品", "礼盒", "伴手礼", "招待用品"],
  },
  {
    id: "OFFICE",
    label: "办公费",
    keywords: ["办公用品", "文具", "打印服务", "耗材"],
  },
  {
    id: "OTHER",
    label: "其他费用",
    keywords: [],
  },
];

const STATUS_CONFIG = {
  loading: { label: "识别中", className: "status-loading", icon: "loader-circle", spin: true },
  ready: { label: "可生成", className: "status-ready", icon: "check-circle-2" },
  warning: { label: "待确认", className: "status-warning", icon: "alert-triangle" },
  duplicate: { label: "重复", className: "status-warning", icon: "alert-triangle" },
  error: { label: "失败", className: "status-error", icon: "alert-triangle" },
};

const state = {
  invoices: [],
  merge: true,
};

const elements = {
  addFilesButton: document.querySelector("#addFilesButton"),
  batchCounter: document.querySelector("#batchCounter"),
  closePreviewButton: document.querySelector("#closePreviewButton"),
  dataStatus: document.querySelector("#dataStatus"),
  dropZone: document.querySelector("#dropZone"),
  fileInput: document.querySelector("#fileInput"),
  generateButton: document.querySelector("#generateButton"),
  grandTotal: document.querySelector("#grandTotal"),
  invoiceTableBody: document.querySelector("#invoiceTableBody"),
  mergeBar: document.querySelector("#mergeBar"),
  selectionInfo: document.querySelector("#selectionInfo"),
  clearSelection: document.querySelector("#clearSelection"),
  selectCategory: document.querySelector("#selectCategory"),
  mergeSelected: document.querySelector("#mergeSelected"),
  resetGroups: document.querySelector("#resetGroups"),
  rowLimit: document.querySelector("#rowLimit"),
  mergeToggle: document.querySelector("#mergeToggle"),
  noticeBar: document.querySelector("#noticeBar"),
  noticeText: document.querySelector("#noticeText"),
  previewButton: document.querySelector("#previewButton"),
  previewDialog: document.querySelector("#previewDialog"),
  previewImage: document.querySelector("#previewImage"),
  reportDate: document.querySelector("#reportDate"),
  resetButton: document.querySelector("#resetButton"),
  summaryList: document.querySelector("#summaryList"),
  toast: document.querySelector("#toast"),
  totalMeta: document.querySelector("#totalMeta"),
};

let toastTimer;

installReadableStreamAsyncIterator();
initialize();

// Safari 26 does not expose the stream async iterator used by PDF.js text extraction.
function installReadableStreamAsyncIterator() {
  if (
    typeof ReadableStream === "undefined" ||
    typeof Symbol.asyncIterator === "undefined" ||
    ReadableStream.prototype[Symbol.asyncIterator]
  ) {
    return;
  }

  Object.defineProperty(ReadableStream.prototype, Symbol.asyncIterator, {
    configurable: true,
    writable: true,
    value: async function* streamValues() {
      const reader = this.getReader();
      try {
        while (true) {
          const result = await reader.read();
          if (result.done) return;
          yield result.value;
        }
      } finally {
        reader.releaseLock();
      }
    },
  });
}

function initialize() {
  elements.reportDate.value = localDateString(new Date());
  bindEvents();
  renderAll();
}

function bindEvents() {
  elements.addFilesButton.addEventListener("click", () => elements.fileInput.click());
  elements.dropZone.addEventListener("click", () => elements.fileInput.click());
  elements.dropZone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      elements.fileInput.click();
    }
  });
  elements.fileInput.addEventListener("change", async (event) => {
    await addFiles([...event.target.files]);
    event.target.value = "";
  });

  for (const eventName of ["dragenter", "dragover"]) {
    elements.dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      elements.dropZone.classList.add("is-dragging");
    });
  }
  for (const eventName of ["dragleave", "drop"]) {
    elements.dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      elements.dropZone.classList.remove("is-dragging");
    });
  }
  elements.dropZone.addEventListener("drop", async (event) => {
    await addFiles([...event.dataTransfer.files]);
  });

  elements.invoiceTableBody.addEventListener("input", handleTableInput);
  elements.invoiceTableBody.addEventListener("change", handleTableChange);
  elements.invoiceTableBody.addEventListener("click", handleTableClick);
  elements.clearSelection.addEventListener("click", () => selectInvoices([]));
  elements.selectCategory.addEventListener("click", () => {
    const category = selectedInvoices()[0]?.category;
    selectInvoices(exportableInvoices().filter((invoice) => invoice.category === category));
  });
  elements.mergeSelected.addEventListener("click", mergeSelected);
  elements.summaryList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-split]");
    if (!button) return;
    const row = buildSummaryRows().find((item) => item.invoices[0].id === button.dataset.split);
    if (!row) return;
    // An explicit split must survive even when same-day auto merge is enabled.
    for (const invoice of row.invoices) invoice.manualGroup = invoice.id;
    selectInvoices([]);
    showToast(`已拆分为 ${row.sheetCount} 行`);
  });
  elements.resetGroups.addEventListener("click", () => {
    for (const invoice of state.invoices) invoice.manualGroup = null;
    selectInvoices([]);
  });

  elements.mergeToggle.addEventListener("change", () => {
    state.merge = elements.mergeToggle.checked;
    renderSummary();
  });
  elements.reportDate.addEventListener("change", renderSummary);
  elements.previewButton.addEventListener("click", previewCover);
  elements.generateButton.addEventListener("click", generatePdf);
  elements.closePreviewButton.addEventListener("click", () => elements.previewDialog.close());
  elements.resetButton.addEventListener("click", resetBatch);
}

async function addFiles(files) {
  const pdfFiles = files.filter(
    (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"),
  );
  if (!pdfFiles.length) {
    showToast("请选择 PDF 发票文件", true);
    return;
  }

  for (const file of pdfFiles) {
    const invoice = {
      id: crypto.randomUUID(),
      manualGroup: null,
      selected: false,
      file,
      fileName: file.name,
      fileSize: file.size,
      bytes: null,
      hash: "",
      invoiceNumber: "",
      invoiceDate: elements.reportDate.value,
      billingPeriod: "",
      category: "OTHER",
      content: "其他费用",
      autoContent: true,
      amountCents: 0,
      pageCount: 0,
      status: "loading",
      warnings: [],
      rawText: "",
    };
    state.invoices.push(invoice);
    renderAll();
    await parseInvoice(invoice);
    markDuplicates();
    renderAll();
  }

  showToast(`已处理 ${pdfFiles.length} 张发票`);
}

async function parseInvoice(invoice) {
  try {
    const buffer = await invoice.file.arrayBuffer();
    invoice.bytes = buffer;
    invoice.hash = await sha256(buffer);

    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer.slice(0)),
      isEvalSupported: false,
      useWorkerFetch: false,
    });
    const pdf = await loadingTask.promise;
    invoice.pageCount = pdf.numPages;

    const pageTexts = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pageTexts.push(content.items.map((item) => item.str).join(" "));
    }
    await loadingTask.destroy();

    invoice.rawText = pageTexts.join("\n");
    const extracted = extractInvoiceFields(invoice.rawText);
    invoice.invoiceNumber = extracted.invoiceNumber;
    invoice.invoiceDate = extracted.invoiceDate || invoice.invoiceDate;
    invoice.billingPeriod = extracted.billingPeriod;
    invoice.amountCents = extracted.amountCents;
    invoice.category = classifyExpense(invoice.rawText);
    invoice.content = categoryLabel(invoice.category);
    invoice.warnings = [];

    if (!invoice.rawText.trim()) invoice.warnings.push("未检测到文字层");
    if (!invoice.invoiceNumber) invoice.warnings.push("未识别发票号码");
    if (!extracted.invoiceDate) invoice.warnings.push("未识别开票日期");
    if (!invoice.amountCents) invoice.warnings.push("未识别价税合计");
    if (invoice.category === "OTHER") invoice.warnings.push("请确认费用类别");
    refreshInvoiceStatus(invoice);
  } catch (error) {
    console.error("PDF invoice parsing failed", error);
    invoice.status = "error";
    invoice.warnings = [friendlyError(error)];
  }
}

function extractInvoiceFields(text) {
  const compact = text.replace(/\s+/g, "");
  const invoiceNumber =
    compact.match(/发票号码[:：]?([0-9]{8,24})/)?.[1] ||
    text.match(/(?<!\d)(\d{20})(?!\d)/)?.[1] ||
    "";
  const dateMatch =
    compact.match(/开票日期[:：]?(\d{4})年(\d{1,2})月(\d{1,2})日/) ||
    compact.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  const invoiceDate = dateMatch
    ? `${dateMatch[1]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[3].padStart(2, "0")}`
    : "";
  const billingPeriod = compact.match(/账期[:：]?(\d{6})/)?.[1] || "";

  let amountCents = 0;
  const totalMatch = compact.match(
    /(?:价税合计.*?[（(]小写[）)]|[（(]小写[）)])[:：]?[¥￥]?([0-9,]+\.\d{2})/,
  );
  if (totalMatch) {
    amountCents = parseMoneyToCents(totalMatch[1]);
  } else {
    const currencyAmounts = [...compact.matchAll(/[¥￥]([0-9,]+\.\d{2})/g)]
      .map((match) => parseMoneyToCents(match[1]))
      .filter((value) => value > 0);
    amountCents = currencyAmounts.length ? Math.max(...currencyAmounts) : 0;
  }

  return { invoiceNumber, invoiceDate, billingPeriod, amountCents };
}

function classifyExpense(text) {
  const normalized = text.replace(/\s+/g, "").toLowerCase();
  for (const rule of CATEGORY_RULES) {
    if (rule.id === "OTHER") continue;
    if (rule.keywords.some((keyword) => normalized.includes(keyword.toLowerCase()))) {
      return rule.id;
    }
  }
  return "OTHER";
}

function markDuplicates() {
  const seenHashes = new Set();
  const seenNumbers = new Set();
  for (const invoice of state.invoices) {
    if (invoice.status === "loading" || invoice.status === "error") continue;
    const duplicateHash = invoice.hash && seenHashes.has(invoice.hash);
    const duplicateNumber = invoice.invoiceNumber && seenNumbers.has(invoice.invoiceNumber);
    if (duplicateHash || duplicateNumber) {
      invoice.status = "duplicate";
      invoice.warnings = ["重复发票，未计入合计"];
    } else {
      refreshInvoiceStatus(invoice);
      if (invoice.hash) seenHashes.add(invoice.hash);
      if (invoice.invoiceNumber) seenNumbers.add(invoice.invoiceNumber);
    }
  }
}

function refreshInvoiceStatus(invoice) {
  if (invoice.status === "error") return;
  invoice.status = invoice.warnings.length ? "warning" : "ready";
}

function selectedInvoices() {
  return exportableInvoices().filter((invoice) => invoice.selected);
}

function selectInvoices(invoices) {
  const selection = new Set(invoices);
  for (const invoice of state.invoices) invoice.selected = selection.has(invoice);
  renderAll();
}

function mergeSelected() {
  const selected = selectedInvoices();
  if (selected.length < 2 || new Set(selected.map((invoice) => invoice.category)).size !== 1) return;
  const group = crypto.randomUUID();
  for (const invoice of selected) invoice.manualGroup = group;
  selectInvoices([]);
  showToast(`已将 ${selected.length} 张${categoryLabel(selected[0].category)}合并为一行`);
}

function renderSelection() {
  const selected = selectedInvoices();
  const count = selected.length;
  const category = selected[0]?.category;
  const mixed = selected.some((invoice) => invoice.category !== category);
  elements.mergeBar.hidden = !state.invoices.length;
  elements.clearSelection.hidden = !count;
  elements.selectCategory.hidden = !count || mixed || !exportableInvoices().some(
    (invoice) => invoice.category === category && !invoice.selected,
  );
  elements.selectCategory.textContent = `全选${categoryLabel(category)}`;
  elements.mergeSelected.disabled = count < 2 || mixed;
  elements.selectionInfo.textContent = !count
    ? "勾选同类发票，可跨日期合并"
    : mixed ? "费用类别不同，请只勾选同一类发票"
    : `已选 ${count} 张${categoryLabel(category)} · ${formatCurrency(sum(selected.map((item) => item.amountCents)))}`;
}

function handleTableInput(event) {
  const field = event.target.dataset.field;
  const invoice = invoiceForElement(event.target);
  if (!field || !invoice) return;

  if (field === "content") {
    invoice.content = event.target.value;
    invoice.autoContent = false;
  }
  if (field === "amount") {
    invoice.amountCents = parseMoneyToCents(event.target.value);
  }
  renderSummary();
}

function handleTableChange(event) {
  const field = event.target.dataset.field;
  const invoice = invoiceForElement(event.target);
  if (invoice && event.target.matches(".invoice-check")) {
    invoice.selected = event.target.checked;
    renderSelection();
    return;
  }
  if (!field || !invoice) return;

  if (field === "date") invoice.invoiceDate = event.target.value;
  if (field === "category") {
    if (invoice.manualGroup && invoice.category !== event.target.value) {
      invoice.manualGroup = null;
      showToast("类别已更改，该发票已移出手动分组");
    }
    invoice.category = event.target.value;
    if (invoice.autoContent) invoice.content = categoryLabel(invoice.category);
  }
  if (field === "amount") invoice.amountCents = parseMoneyToCents(event.target.value);

  invoice.warnings = invoice.warnings.filter(
    (warning) =>
      !warning.startsWith("未识别开票日期") &&
      !warning.startsWith("未识别价税合计") &&
      !warning.startsWith("请确认费用类别"),
  );
  if (!invoice.invoiceDate) invoice.warnings.push("未识别开票日期");
  if (!invoice.amountCents) invoice.warnings.push("未识别价税合计");
  if (invoice.category === "OTHER") invoice.warnings.push("请确认费用类别");
  refreshInvoiceStatus(invoice);
  markDuplicates();
  renderAll();
}

function handleTableClick(event) {
  const button = event.target.closest("[data-action='remove']");
  if (!button) return;
  state.invoices = state.invoices.filter((invoice) => invoice.id !== button.dataset.id);
  markDuplicates();
  renderAll();
}

function invoiceForElement(element) {
  const row = element.closest("tr[data-id]");
  return row ? state.invoices.find((invoice) => invoice.id === row.dataset.id) : null;
}

function renderAll() {
  renderInvoiceTable();
  renderSummary();
  renderNotice();
  renderIcons();
}

function renderInvoiceTable() {
  const eligible = new Set(exportableInvoices());
  if (!state.invoices.length) {
    elements.invoiceTableBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="7">尚未添加发票</td>
      </tr>
    `;
  } else {
    elements.invoiceTableBody.innerHTML = state.invoices
      .map((invoice) => {
        const status = STATUS_CONFIG[invoice.status] || STATUS_CONFIG.warning;
        const rowClass = invoice.status === "duplicate" ? "is-duplicate" : invoice.status === "error" ? "is-error" : "";
        const disabled = invoice.status === "loading" ? "disabled" : "";
        if (!eligible.has(invoice)) invoice.selected = false;
        return `
          <tr data-id="${invoice.id}" class="${rowClass}">
            <td>
              <label class="file-cell">
                <input type="checkbox" class="invoice-check" aria-label="选择 ${escapeHtml(invoice.fileName)}"
                  ${invoice.selected ? "checked" : ""} ${eligible.has(invoice) ? "" : "disabled"} />
                <span class="file-meta">
                  <span class="file-name" title="${escapeHtml(invoice.fileName)}">${escapeHtml(invoice.fileName)}</span>
                  <span class="file-number">${escapeHtml(invoice.invoiceNumber || formatFileSize(invoice.fileSize))}</span>
                </span>
              </label>
            </td>
            <td>
              <input class="cell-input" data-field="date" type="date" value="${escapeHtml(invoice.invoiceDate)}" ${disabled} />
            </td>
            <td>
              <select class="cell-select" data-field="category" ${disabled}>
                ${CATEGORY_RULES.map(
                  (category) => `<option value="${category.id}" ${category.id === invoice.category ? "selected" : ""}>${category.label}</option>`,
                ).join("")}
              </select>
            </td>
            <td>
              <input class="cell-input" data-field="content" type="text" value="${escapeHtml(invoice.content)}" ${disabled} />
            </td>
            <td>
              <input class="cell-input amount-input" data-field="amount" inputmode="decimal" type="text" value="${invoice.amountCents ? formatCentsPlain(invoice.amountCents) : ""}" placeholder="0.00" ${disabled} />
            </td>
            <td>
              <span class="status-badge ${status.className}" title="${escapeHtml(invoice.warnings.join("；"))}">
                <i data-lucide="${status.icon}" class="${status.spin ? "spin" : ""}"></i>
                ${status.label}
              </span>
            </td>
            <td>
              <button class="icon-button" data-action="remove" data-id="${invoice.id}" type="button" title="移除发票">
                <i data-lucide="trash-2"></i>
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  elements.batchCounter.textContent = `${eligible.size} 张`;
  elements.dataStatus.textContent = state.invoices.length
    ? `${state.invoices.length} 个文件，仅保存在当前页面`
    : "未载入文件";
}

function renderSummary() {
  renderSelection();
  elements.resetGroups.hidden = !state.invoices.some((invoice) => invoice.manualGroup);
  const rows = buildSummaryRows();
  const totalCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
  const invoices = exportableInvoices();

  if (!rows.length) {
    elements.summaryList.innerHTML = '<div class="summary-empty">等待发票</div>';
  } else {
    elements.summaryList.innerHTML = rows
      .map(
        (row) => `
          <div class="summary-item">
            <strong title="${escapeHtml(row.content)}">${escapeHtml(row.content)}</strong>
            <strong class="summary-amount">${formatCurrency(row.amountCents)}</strong>
            <small>${escapeHtml(row.dateLabel)} · ${row.sheetCount} 张 · ${escapeHtml(row.attachmentLabel)}</small>
            ${row.sheetCount > 1 ? `
              <span class="group-kind">${row.manual ? "手动合并" : "自动合并"}</span>
              <button type="button" class="text-action" data-split="${row.invoices[0].id}">拆分</button>` : ""}
          </div>
        `,
      )
      .join("");
  }

  elements.grandTotal.textContent = formatCurrency(totalCents);
  elements.totalMeta.textContent = `${invoices.length} 张发票 · ${rows.length} 行费用`;
  elements.rowLimit.hidden = rows.length <= 8;
  elements.previewButton.disabled = !rows.length || rows.length > 8;
  elements.generateButton.disabled = elements.previewButton.disabled || state.invoices.some((invoice) => invoice.status === "loading");
}

function renderNotice() {
  const warnings = state.invoices.flatMap((invoice) => invoice.warnings.map((warning) => `${shortFileName(invoice.fileName)}：${warning}`));
  if (!warnings.length) {
    elements.noticeBar.hidden = true;
    return;
  }
  elements.noticeText.textContent = warnings.slice(0, 3).join("；") + (warnings.length > 3 ? `；另有 ${warnings.length - 3} 项` : "");
  elements.noticeBar.hidden = false;
}

function buildSummaryRows() {
  const invoices = exportableInvoices();
  const attachmentIndex = new Map(invoices.map((invoice, index) => [invoice.id, index + 1]));

  const groups = new Map();
  for (const invoice of invoices) {
    const key = invoice.manualGroup || (state.merge ? `${invoice.invoiceDate}|${invoice.category}` : invoice.id);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(invoice);
  }

  return [...groups.values()].map((members) => {
    const dates = [...new Set(members.map((invoice) => invoice.invoiceDate))].sort();
    const first = dates[0];
    const last = dates.at(-1);
    const showYear = first.slice(0, 4) !== last.slice(0, 4);
    const dateLabel = dates.length === 1 ? formatDateForDisplay(first) :
      [first, last].map((date) => showYear ? date : formatDateForDisplay(date)).join("至");
    return {
      expenseDate: dates.length === 1 ? first : null,
      dateLabel,
      manual: Boolean(members[0].manualGroup),
      category: members[0].category,
      content: contentForInvoices(members),
      sheetCount: members.length,
      amountCents: sum(members.map((invoice) => invoice.amountCents)),
      invoices: members,
      attachmentLabel: formatAttachments(members.map((invoice) => attachmentIndex.get(invoice.id))),
    };
  });
}

function formatAttachments(numbers) {
  const ranges = [];
  for (let i = 0; i < numbers.length; i++) {
    const start = numbers[i];
    while (numbers[i + 1] === numbers[i] + 1) i++;
    ranges.push(start === numbers[i] ? String(start) : `${start}-${numbers[i]}`);
  }
  return `附件${ranges.join("、")}`;
}

function contentForInvoices(invoices) {
  const first = invoices[0];
  const labels = new Set(invoices.map((item) => item.content.trim() || categoryLabel(item.category)));
  const baseContent = [...labels].join("、");
  if (first.category !== "COMMUNICATION" || baseContent.includes("（")) return baseContent;

  const periods = [...new Set(invoices.map((invoice) => invoice.billingPeriod).filter(Boolean))].sort();
  if (!periods.length) return baseContent;
  const years = new Set(periods.map((period) => period.slice(0, 4)));
  if (years.size !== 1) return `${baseContent}（${periods.join("、")}）`;

  const months = periods.map((period) => Number(period.slice(4, 6))).sort((a, b) => a - b);
  if (months.length === 1) return `${baseContent}（${months[0]}月）`;
  const consecutive = months.every((month, index) => index === 0 || month === months[index - 1] + 1);
  return consecutive
    ? `${baseContent}（${months[0]}-${months.at(-1)}月）`
    : `${baseContent}（${months.join("、")}月）`;
}

function exportableInvoices() {
  return state.invoices.filter(
    (invoice) =>
      invoice.status !== "loading" &&
      invoice.status !== "duplicate" &&
      invoice.status !== "error" &&
      invoice.amountCents > 0 &&
      Boolean(invoice.invoiceDate) &&
      invoice.bytes,
  );
}

function previewCover() {
  const rows = buildSummaryRows();
  if (!rows.length) return;
  const reportId = makeReportId(elements.reportDate.value, "PREVIEW");
  const canvas = createCoverCanvas(rows, reportId);
  elements.previewImage.src = canvas.toDataURL("image/png");
  elements.previewDialog.showModal();
  renderIcons();
}

async function generatePdf() {
  const rows = buildSummaryRows();
  const invoices = exportableInvoices();
  if (!rows.length || !invoices.length) return;

  const restoreButton = setButtonBusy(elements.generateButton, "生成中");
  try {
    const reportId = makeReportId(elements.reportDate.value);
    const coverCanvas = createCoverCanvas(rows, reportId);
    const coverPng = await canvasToBytes(coverCanvas);

    const output = await PDFDocument.create();
    output.setTitle(`报销单_${reportId}`);
    output.setAuthor("发票合并报销工具");
    output.setSubject("报销单及原始发票附件");
    output.setCreator("浏览器本地生成");

    const coverImage = await output.embedPng(coverPng);
    const coverPage = output.addPage([595.2756, 841.8898]);
    coverPage.drawImage(coverImage, { x: 0, y: 0, width: 595.2756, height: 841.8898 });

    for (const invoice of invoices) {
      const source = await PDFDocument.load(invoice.bytes.slice(0), {
        ignoreEncryption: true,
        updateMetadata: false,
      });
      const pages = await output.copyPages(source, source.getPageIndices());
      pages.forEach((page) => output.addPage(page));
    }

    const result = await output.save({ useObjectStreams: true });
    const totalCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
    const contentName = rows.length === 1 ? rows[0].content.replace(/[（）()、\s]/g, "") : "综合费用";
    downloadBytes(result, `报销单_${contentName}_${formatCentsPlain(totalCents)}元.pdf`);
    showToast(`已生成 ${1 + invoices.reduce((sum, invoice) => sum + invoice.pageCount, 0)} 页 PDF`);
  } catch (error) {
    console.error(error);
    showToast(`生成失败：${friendlyError(error)}`, true);
  } finally {
    restoreButton();
  }
}

function createCoverCanvas(rows, reportId) {
  if (rows.length > 8) throw new Error("当前报销单最多支持 8 行费用");

  const pageWidth = 595.2756;
  const pageHeight = 841.8898;
  const scale = 2.5;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(pageWidth * scale);
  canvas.height = Math.round(pageHeight * scale);
  const context = canvas.getContext("2d");
  context.scale(scale, scale);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, pageWidth, pageHeight);
  context.fillStyle = "#111111";
  context.strokeStyle = "#111111";
  context.lineCap = "butt";

  const reportDate = elements.reportDate.value || localDateString(new Date());
  const [year, month, day] = reportDate.split("-");
  const totalCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
  const invoiceCount = exportableInvoices().length;

  const titleY = pageHeight - 66;
  setCanvasFont(context, 20, 700, true);
  drawCenteredText(context, "报 销 单", pageWidth / 2, titleY);
  context.lineWidth = 0.7;
  drawLine(context, pageWidth / 2 - 42, titleY - 4, pageWidth / 2 + 42, titleY - 4);
  drawLine(context, pageWidth / 2 - 42, titleY - 6, pageWidth / 2 + 42, titleY - 6);

  setCanvasFont(context, 10.5, 500, true);
  drawCenteredText(context, `${year}年 ${month}月 ${day}日`, pageWidth / 2, titleY - 25);

  const tableLeft = 42;
  const tableWidth = 510;
  const tableTop = pageHeight - 132;
  const headerHeight = 18;
  const visibleRows = Math.max(5, rows.length);
  const rowHeight = Math.min(26, 130 / visibleRows);
  const totalHeight = 30;
  const signatureHeight = 42;
  const tableBottom = tableTop - 2 * headerHeight - visibleRows * rowHeight - totalHeight - signatureHeight;

  const boxWidth = 86;
  const boxHeight = 24;
  const boxLeft = tableLeft + tableWidth - boxWidth;
  const boxBottom = tableTop + 5;
  context.lineWidth = 0.9;
  strokeRectTop(context, boxLeft, boxBottom, boxWidth, boxHeight);
  drawTextInCell(context, `记账凭证附件 ${invoiceCount} 张`, boxLeft, boxBottom, boxWidth, boxHeight, 9, 650);

  const widths = [22, 22, 205, 36, ...Array(9).fill(17), 72];
  const x = [tableLeft];
  widths.forEach((width) => x.push(x.at(-1) + width));

  const header1Bottom = tableTop - headerHeight;
  const header2Bottom = tableTop - 2 * headerHeight;
  const dataBottom = header2Bottom - visibleRows * rowHeight;
  const totalBottom = dataBottom - totalHeight;

  context.lineWidth = 0.8;
  strokeRectTop(context, tableLeft, tableBottom, tableWidth, tableTop - tableBottom);
  drawLine(context, tableLeft, header2Bottom, tableLeft + tableWidth, header2Bottom);
  drawLine(context, tableLeft, dataBottom, tableLeft + tableWidth, dataBottom);
  drawLine(context, tableLeft, totalBottom, tableLeft + tableWidth, totalBottom);
  drawLine(context, tableLeft, header1Bottom, x[2], header1Bottom);
  drawLine(context, x[4], header1Bottom, x[13], header1Bottom);

  for (let index = 1; index < visibleRows; index += 1) {
    const y = header2Bottom - index * rowHeight;
    drawLine(context, tableLeft, y, tableLeft + tableWidth, y);
  }
  [x[2], x[3], x[4], x[13]].forEach((boundary) => drawLine(context, boundary, dataBottom, boundary, tableTop));
  drawLine(context, x[1], dataBottom, x[1], header1Bottom);
  x.slice(5, 13).forEach((boundary) => drawLine(context, boundary, totalBottom, boundary, header1Bottom));
  drawLine(context, x[4], tableBottom, x[4], dataBottom);
  drawLine(context, x[13], totalBottom, x[13], dataBottom);

  drawTextInCell(context, "发生日期", x[0], header1Bottom, widths[0] + widths[1], headerHeight, 9, 650);
  drawTextInCell(context, "月", x[0], header2Bottom, widths[0], headerHeight, 8);
  drawTextInCell(context, "日", x[1], header2Bottom, widths[1], headerHeight, 8);
  drawTextInCell(context, "报 销 内 容", x[2], header2Bottom, widths[2], 2 * headerHeight, 10, 650);
  drawTextInCell(context, "单据", x[3], header1Bottom, widths[3], headerHeight, 8);
  drawTextInCell(context, "张数", x[3], header2Bottom, widths[3], headerHeight, 8);
  drawTextInCell(context, "金 额", x[4], header1Bottom, sum(widths.slice(4, 13)), headerHeight, 10, 650);
  ["百", "十", "万", "千", "百", "十", "元", "角", "分"].forEach((label, index) => {
    drawTextInCell(context, label, x[4 + index], header2Bottom, widths[4 + index], headerHeight, 8);
  });
  drawTextInCell(context, "备 注", x[13], header2Bottom, widths[13], 2 * headerHeight, 9, 650);

  rows.forEach((row, index) => {
    const rowTop = header2Bottom - index * rowHeight;
    const rowBottom = rowTop - rowHeight;
    const [, expenseMonth, expenseDay] = row.expenseDate?.split("-") ?? [];
    drawTextInCell(context, expenseMonth || "—", x[0], rowBottom, widths[0], rowHeight, 8.5);
    drawTextInCell(context, expenseDay || "—", x[1], rowBottom, widths[1], rowHeight, 8.5);
    const description = row.expenseDate ? row.content : `${row.content}（${row.dateLabel}）`;
    drawLeftTextInCell(context, description, x[2], rowBottom, widths[2], rowHeight, 9.5, 650);
    drawTextInCell(context, String(row.sheetCount), x[3], rowBottom, widths[3], rowHeight, 9);
    amountToCells(row.amountCents).forEach((value, offset) => {
      drawTextInCell(context, value, x[4 + offset], rowBottom, widths[4 + offset], rowHeight, 8.5, 500, false);
    });
  });

  drawLeftTextInCell(
    context,
    `合计人民币（大写）：${amountToChinese(totalCents)}`,
    tableLeft,
    totalBottom,
    x[4] - tableLeft,
    totalHeight,
    10,
    650,
    8,
  );
  amountToCells(totalCents).forEach((value, offset) => {
    drawTextInCell(context, value, x[4 + offset], totalBottom, widths[4 + offset], totalHeight, 8.5, 500, false);
  });

  setCanvasFont(context, 10, 500, true);
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.fillText("主管意见", tableLeft + 8, pageY(tableBottom + signatureHeight - 15));
  context.fillText("报销人签章", x[4] + 8, pageY(tableBottom + signatureHeight - 15));

  const footerY = tableBottom - 23;
  setCanvasFont(context, 10.5, 600, true);
  context.fillText("复核", tableLeft + 5, pageY(footerY));
  context.textAlign = "center";
  context.fillText("出纳", tableLeft + tableWidth / 2 - 10, pageY(footerY));
  context.textAlign = "left";
  context.fillText("报销人：", tableLeft + tableWidth - 185, pageY(footerY));

  context.fillStyle = "#66716b";
  setCanvasFont(context, 7.5, 400, true);
  context.textAlign = "left";
  context.fillText(`批次号：${reportId}`, tableLeft + 5, pageY(footerY - 24));
  context.textAlign = "right";
  context.fillText(invoiceFooterText(), tableLeft + tableWidth, pageY(footerY - 24));
  context.fillStyle = "#111111";

  return canvas;
}

function invoiceFooterText() {
  const invoices = exportableInvoices();
  if (invoices.length === 1 && invoices[0].invoiceNumber) return `发票号：${invoices[0].invoiceNumber}`;
  return `原始发票：${invoices.length} 张`;
}

function setCanvasFont(context, size, weight = 400, serif = true) {
  const family = serif
    ? '"Songti SC", "Noto Serif CJK SC", "SimSun", serif'
    : 'Inter, "PingFang SC", "Microsoft YaHei", sans-serif';
  context.font = `${weight} ${size}px ${family}`;
}

function drawTextInCell(context, text, left, bottom, width, height, size, weight = 400, serif = true) {
  let fittedSize = size;
  setCanvasFont(context, fittedSize, weight, serif);
  while (fittedSize > 6 && context.measureText(text).width > width - 6) {
    fittedSize -= 0.25;
    setCanvasFont(context, fittedSize, weight, serif);
  }
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, left + width / 2, pageY(bottom + height / 2 + 0.5), width - 6);
}

function drawLeftTextInCell(context, text, left, bottom, width, height, size, weight = 400, padding = 4) {
  let fittedSize = size;
  setCanvasFont(context, fittedSize, weight, true);
  while (fittedSize > 6 && context.measureText(text).width > width - padding * 2) {
    fittedSize -= 0.25;
    setCanvasFont(context, fittedSize, weight, true);
  }
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillText(text, left + padding, pageY(bottom + height / 2 + 0.5), width - padding * 2);
}

function drawCenteredText(context, text, x, pdfY) {
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillText(text, x, pageY(pdfY));
}

function strokeRectTop(context, left, bottom, width, height) {
  context.strokeRect(left, pageY(bottom + height), width, height);
}

function drawLine(context, x1, y1, x2, y2) {
  context.beginPath();
  context.moveTo(x1, pageY(y1));
  context.lineTo(x2, pageY(y2));
  context.stroke();
}

function pageY(y) {
  return 841.8898 - y;
}

function amountToCells(cents) {
  const values = Array(9).fill(0);
  let remaining = Math.round(cents);
  for (let index = 8; index >= 0; index -= 1) {
    values[index] = remaining % 10;
    remaining = Math.floor(remaining / 10);
  }
  const firstNonZero = values.findIndex((value) => value !== 0);
  const result = Array(9).fill("");
  if (firstNonZero === -1) {
    result[5] = "¥";
    return result;
  }
  if (firstNonZero > 0) result[firstNonZero - 1] = "¥";
  for (let index = firstNonZero; index < values.length; index += 1) result[index] = String(values[index]);
  return result;
}

const CN_DIGITS = "零壹贰叁肆伍陆柒捌玖";
const CN_SMALL_UNITS = ["", "拾", "佰", "仟"];
const CN_GROUP_UNITS = ["", "万", "亿"];

function amountToChinese(cents) {
  const safeCents = Math.round(cents);
  const integer = Math.floor(safeCents / 100);
  const jiao = Math.floor((safeCents % 100) / 10);
  const fen = safeCents % 10;
  let result = `${integerToChinese(integer)}圆`;
  if (!jiao && !fen) return `${result}整`;
  if (jiao) result += `${CN_DIGITS[jiao]}角`;
  else if (fen) result += "零";
  if (fen) result += `${CN_DIGITS[fen]}分`;
  else if (jiao) result += "整";
  return result;
}

function integerToChinese(value) {
  if (value === 0) return "零";
  const groups = [];
  let remaining = value;
  while (remaining > 0) {
    groups.push(remaining % 10000);
    remaining = Math.floor(remaining / 10000);
  }
  const parts = [];
  let skipped = false;
  for (let index = groups.length - 1; index >= 0; index -= 1) {
    const group = groups[index];
    if (!group) {
      if (parts.length) skipped = true;
      continue;
    }
    if (parts.length && (skipped || group < 1000)) parts.push("零");
    parts.push(`${fourDigitsToChinese(group)}${CN_GROUP_UNITS[index]}`);
    skipped = false;
  }
  return parts.join("");
}

function fourDigitsToChinese(value) {
  const parts = [];
  let pendingZero = false;
  for (let position = 3; position >= 0; position -= 1) {
    const divisor = 10 ** position;
    const digit = Math.floor(value / divisor) % 10;
    if (!digit) {
      if (parts.length && value % divisor) pendingZero = true;
      continue;
    }
    if (pendingZero) {
      parts.push("零");
      pendingZero = false;
    }
    parts.push(`${CN_DIGITS[digit]}${CN_SMALL_UNITS[position]}`);
  }
  return parts.join("");
}

async function canvasToBytes(canvas) {
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("无法生成报销单首页"))), "image/png");
  });
  return new Uint8Array(await blob.arrayBuffer());
}

function downloadBytes(bytes, fileName) {
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function resetBatch() {
  if (state.invoices.length && !window.confirm("清空当前批次中的全部发票？")) return;
  state.invoices = [];
  elements.fileInput.value = "";
  renderAll();
  showToast("当前批次已清空");
}

function setButtonBusy(button, label) {
  const original = button.innerHTML;
  button.disabled = true;
  button.innerHTML = `<i data-lucide="loader-circle" class="spin"></i>${label}`;
  renderIcons();
  return () => {
    button.innerHTML = original;
    button.disabled = false;
    renderSummary();
    renderIcons();
  };
}

function renderIcons() {
  createIcons({ icons: ICONS, attrs: { "stroke-width": 1.8 } });
}

function categoryLabel(categoryId) {
  return CATEGORY_RULES.find((category) => category.id === categoryId)?.label || "其他费用";
}

function parseMoneyToCents(value) {
  const normalized = String(value ?? "")
    .replace(/[¥￥,\s]/g, "")
    .replace(/[^\d.]/g, "");
  if (!normalized) return 0;
  const [integerPart = "0", decimalPart = ""] = normalized.split(".");
  const cents = `${decimalPart}00`.slice(0, 2);
  const result = Number.parseInt(integerPart || "0", 10) * 100 + Number.parseInt(cents, 10);
  return Number.isFinite(result) ? result : 0;
}

function formatCurrency(cents) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

function formatCentsPlain(cents) {
  return (cents / 100).toFixed(2);
}

function formatDateForDisplay(date) {
  const parts = date.split("-");
  return parts.length === 3 ? `${parts[1]}月${parts[2]}日` : date;
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function shortFileName(name) {
  return name.length > 18 ? `${name.slice(0, 15)}...` : name;
}

function localDateString(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function makeReportId(date, suffix) {
  const datePart = (date || localDateString(new Date())).replaceAll("-", "");
  const randomPart = suffix || String(Date.now()).slice(-4);
  return `BX${datePart}-${randomPart}`;
}

async function sha256(buffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer.slice(0));
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function friendlyError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (/password|encrypted/i.test(message)) return "PDF 已加密，无法读取";
  if (/invalid|format|header/i.test(message)) return "PDF 文件格式无法识别";
  return message || "未知错误";
}

function showToast(message, error = false) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle("is-error", error);
  elements.toast.classList.add("is-visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 2800);
}

window.__invoiceTool = {
  buildSummaryRows,
  getState: () => state,
};
