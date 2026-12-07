import ExcelJS from "exceljs";
import { TAX_TYPE_LABELS } from "../tax";
import { groupByDate, slipTotals, type ExportSlip } from "../slip-export";

const THIN = { style: "thin" as const };
const BORDER = { top: THIN, left: THIN, right: THIN, bottom: THIN };
const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F4F6" } };

/** 맨 위 큰 제목. 식당 구분이 한눈에 보이게 한다. */
function writeTitle(sheet: ExcelJS.Worksheet, columns: number, text: string) {
  sheet.mergeCells(1, 1, 1, columns);
  const title = sheet.getCell(1, 1);
  title.value = text;
  title.font = { bold: true, size: 22 };
  title.alignment = { horizontal: "center", vertical: "middle" };
  sheet.getRow(1).height = 34;
}

function writeHeader(sheet: ExcelJS.Worksheet, rowIdx: number, labels: string[]) {
  labels.forEach((label, i) => {
    const cell = sheet.getCell(rowIdx, i + 1);
    cell.value = label;
    cell.font = { bold: true };
    cell.fill = HEADER_FILL;
    cell.border = BORDER;
    cell.alignment = { horizontal: "center", vertical: "middle" };
  });
}

function writeRow(sheet: ExcelJS.Worksheet, rowIdx: number, values: (string | number)[], bold = false) {
  values.forEach((value, i) => {
    const cell = sheet.getCell(rowIdx, i + 1);
    cell.value = value;
    cell.border = BORDER;
    if (typeof value === "number") cell.numFmt = Number.isInteger(value) ? "#,##0" : "#,##0.##";
    if (bold) cell.font = { bold: true };
  });
}

function setupPrint(sheet: ExcelJS.Worksheet, widths: number[]) {
  widths.forEach((width, i) => {
    sheet.getColumn(i + 1).width = width;
  });
  sheet.pageSetup = { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
}

/** 선택한 거래명세표들을 "요약" 시트 + 납품일자별 시트로 만든다. */
export async function buildSlipsWorkbook(restaurantLabel: string, slips: ExportSlip[]): Promise<ExcelJS.Buffer> {
  const workbook = new ExcelJS.Workbook();

  const summary = workbook.addWorksheet("요약");
  writeTitle(summary, 8, `[${restaurantLabel}] 거래명세표 요약`);
  writeHeader(summary, 3, ["납품일자", "업체", "면세/과세", "상태", "품목 수", "공급가액", "세액", "합계"]);
  let rowIdx = 4;
  const grand = { count: 0, supply: 0, tax: 0, total: 0 };
  for (const slip of slips) {
    const t = slipTotals(slip.items);
    writeRow(summary, rowIdx++, [
      slip.date,
      slip.vendorName,
      TAX_TYPE_LABELS[slip.taxType],
      slip.confirmed ? "확정" : "임시저장",
      slip.items.length,
      t.supply,
      t.tax,
      t.total,
    ]);
    grand.count += slip.items.length;
    grand.supply += t.supply;
    grand.tax += t.tax;
    grand.total += t.total;
  }
  writeRow(summary, rowIdx, ["총 합계", "", "", "", grand.count, grand.supply, grand.tax, grand.total], true);
  setupPrint(summary, [13, 22, 10, 10, 8, 14, 12, 14]);

  const dates = groupByDate(slips);
  const sameYear = new Set(dates.map((d) => d.date.slice(0, 4))).size <= 1;
  for (const day of dates) {
    const sheet = workbook.addWorksheet(sameYear ? day.date.slice(5) : day.date);
    writeTitle(sheet, 7, `[${restaurantLabel}] 거래명세표`);
    sheet.getCell(2, 1).value = `납품일자 ${day.date}`;
    sheet.getCell(2, 1).font = { bold: true, size: 12 };

    let r = 4;
    const dayTotals = { supply: 0, tax: 0, total: 0 };
    for (const slip of day.slips) {
      sheet.mergeCells(r, 1, r, 7);
      const heading = sheet.getCell(r, 1);
      heading.value = `업체: ${slip.vendorName} · ${TAX_TYPE_LABELS[slip.taxType]}${slip.confirmed ? "" : " · 임시저장"}`;
      heading.font = { bold: true, size: 12 };
      r++;
      writeHeader(sheet, r++, ["번호", "품명", "단위", "수량", "단가", "금액", "세액"]);
      slip.items.forEach((item, index) => {
        writeRow(sheet, r++, [
          index + 1,
          item.itemName,
          item.unit,
          item.quantity,
          item.unitPrice,
          item.amount,
          item.taxAmount ?? "-",
        ]);
      });
      const t = slipTotals(slip.items);
      writeRow(sheet, r++, ["", "소계", "", "", "", t.supply, slip.taxType === "TAXABLE" ? t.tax : "-"], true);
      writeRow(sheet, r++, ["", "합계(세액 포함)", "", "", "", t.total, ""], true);
      r++; // 명세표 사이 빈 줄
      dayTotals.supply += t.supply;
      dayTotals.tax += t.tax;
      dayTotals.total += t.total;
    }
    if (day.slips.length > 1) {
      writeRow(sheet, r++, ["", "날짜 합계(공급가액·세액)", "", "", "", dayTotals.supply, dayTotals.tax], true);
      writeRow(sheet, r, ["", "날짜 총액", "", "", "", dayTotals.total, ""], true);
    }
    setupPrint(sheet, [6, 30, 8, 8, 12, 14, 12]);
  }

  return workbook.xlsx.writeBuffer();
}
