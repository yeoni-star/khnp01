import path from "node:path";
import PDFDocument from "pdfkit";
import { TAX_TYPE_LABELS } from "../tax";
import { groupByDate, slipTotals, type ExportSlip } from "../slip-export";

// 한글 글꼴. 배포(서버리스) 환경에도 포함되도록 next.config.ts의 outputFileTracingIncludes에 같은 경로가 있다.
const FONT_DIR = path.join(process.cwd(), "node_modules", "@expo-google-fonts", "nanum-gothic");
const REGULAR = path.join(FONT_DIR, "400Regular", "NanumGothic_400Regular.ttf");
const BOLD = path.join(FONT_DIR, "700Bold", "NanumGothic_700Bold.ttf");

const MARGIN = 36;
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const WIDTH = PAGE_WIDTH - MARGIN * 2;
const BOTTOM = PAGE_HEIGHT - MARGIN;
const ROW_HEIGHT = 16;
const HEADING_HEIGHT = 18;
const TOTAL_LINE_HEIGHT = 20;
const SLIP_GAP = 10;
const FONT_SIZE = 9;

type Align = "left" | "center" | "right";
type Column = { label: string; width: number; align: Align };

function columnsFor(taxable: boolean): Column[] {
  const fixed: Column[] = [
    { label: "번호", width: 28, align: "center" },
    { label: "품명", width: 0, align: "left" },
    { label: "단위", width: 38, align: "center" },
    { label: "수량", width: 40, align: "right" },
    { label: "단가", width: 58, align: "right" },
    { label: "금액", width: 70, align: "right" },
  ];
  if (taxable) fixed.push({ label: "세액", width: 56, align: "right" });
  fixed[1].width = WIDTH - fixed.reduce((sum, c) => sum + c.width, 0);
  return fixed;
}

const num = (n: number) => n.toLocaleString("ko-KR", { maximumFractionDigits: 3 });

/** 선택한 거래명세표를 A4 PDF 하나로 만든다. 날짜가 바뀌면 새 페이지, 업체 표는 가급적 잘리지 않게 배치. */
export function buildSlipsPdf(restaurantLabel: string, slips: ExportSlip[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, font: REGULAR, autoFirstPage: false });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  let y = MARGIN;

  function write(text: string, x: number, top: number, width: number, align: Align, bold = false, size = FONT_SIZE) {
    doc.font(bold ? BOLD : REGULAR).fontSize(size).fillColor("#111827");
    doc.text(text, x, top, { width, align });
  }

  function drawRow(columns: Column[], cells: string[], height: number, options: { bold?: boolean; fill?: boolean } = {}) {
    let x = MARGIN;
    columns.forEach((column, i) => {
      if (options.fill) doc.rect(x, y, column.width, height).fill("#f3f4f6");
      doc.rect(x, y, column.width, height).lineWidth(0.6).stroke("#9ca3af");
      const text = cells[i] ?? "";
      if (text) {
        doc.font(options.bold ? BOLD : REGULAR).fontSize(FONT_SIZE);
        const textHeight = doc.heightOfString(text, { width: column.width - 8 });
        write(text, x + 4, y + (height - textHeight) / 2, column.width - 8, options.fill ? "center" : column.align, options.bold);
      }
      x += column.width;
    });
    y += height;
  }

  for (const day of groupByDate(slips)) {
    const startPage = (continued: boolean) => {
      doc.addPage();
      y = MARGIN;
      if (continued) {
        write(`[${restaurantLabel}] 납품일자 ${day.date} (이어서)`, MARGIN, y, WIDTH, "right", true, 11);
        y += HEADING_HEIGHT;
        return;
      }
      write(`[${restaurantLabel}] 거래명세표`, MARGIN, y, WIDTH, "center", true, 22);
      y += 34;
      write(`납품일자 ${day.date}`, MARGIN, y, WIDTH, "right", true, 11);
      y += HEADING_HEIGHT;
    };
    startPage(false);
    const firstSlipTop = y;

    for (const slip of day.slips) {
      const taxable = slip.taxType === "TAXABLE";
      const columns = columnsFor(taxable);
      const totals = slipTotals(slip.items);
      doc.font(REGULAR).fontSize(FONT_SIZE);
      const heights = slip.items.map((item) =>
        Math.max(ROW_HEIGHT, doc.heightOfString(item.itemName, { width: columns[1].width - 8 }) + 4)
      );
      const tail = ROW_HEIGHT + TOTAL_LINE_HEIGHT; // 소계 줄 + 합계 줄
      const blockHeight = HEADING_HEIGHT + ROW_HEIGHT + heights.reduce((a, b) => a + b, 0) + tail;

      // 남은 공간에는 안 들어가지만 새 페이지에는 통째로 들어가면 넘겨서 시작한다.
      if (y > firstSlipTop && y + blockHeight > BOTTOM && blockHeight <= BOTTOM - MARGIN - HEADING_HEIGHT) {
        startPage(true);
      }

      const heading = () => {
        const status = slip.confirmed ? "" : " · 임시저장";
        write(`업체: ${slip.vendorName} · ${TAX_TYPE_LABELS[slip.taxType]}${status}`, MARGIN, y + 2, WIDTH, "left", true, 10);
        y += HEADING_HEIGHT;
        drawRow(columns, columns.map((c) => c.label), ROW_HEIGHT, { bold: true, fill: true });
      };
      heading();

      slip.items.forEach((item, index) => {
        // 마지막 품목은 소계·합계와 같은 페이지에 둔다(소계만 다음 장으로 넘어가지 않게).
        const needed = heights[index] + (index === slip.items.length - 1 ? tail : 0);
        if (y + needed > BOTTOM) {
          startPage(true);
          heading();
        }
        const cells = [
          String(index + 1),
          item.itemName,
          item.unit,
          num(item.quantity),
          num(item.unitPrice),
          num(item.amount),
        ];
        if (taxable) cells.push(num(item.taxAmount ?? 0));
        drawRow(columns, cells, heights[index]);
      });

      const subtotal = ["", "소계", "", "", "", num(totals.supply)];
      if (taxable) subtotal.push(num(totals.tax));
      drawRow(columns, subtotal, ROW_HEIGHT, { bold: true });
      write(`합계${taxable ? "(세액 포함)" : ""}: ${num(totals.total)}원`, MARGIN, y + 5, WIDTH, "right", true, 10);
      y += TOTAL_LINE_HEIGHT + SLIP_GAP;
    }

    if (day.slips.length > 1) {
      if (y + TOTAL_LINE_HEIGHT + 6 > BOTTOM) startPage(true);
      doc.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).lineWidth(1.5).stroke("#111827");
      const dayTotal = day.slips.reduce((sum, s) => sum + slipTotals(s.items).total, 0);
      write(`${day.date} 총액: ${num(dayTotal)}원`, MARGIN, y + 6, WIDTH, "right", true, 12);
    }
  }

  doc.end();
  return done;
}
