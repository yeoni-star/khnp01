import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildSlipsWorkbook } from "./build-slips-workbook";
import { exportBaseName, parseSlipIds, type ExportSlip } from "../slip-export";

const item = (amount: number, taxAmount: number | null) => ({
  itemName: "품목",
  unit: "kg",
  quantity: 1,
  unitPrice: amount,
  amount,
  taxAmount,
});

const slips: ExportSlip[] = [
  { date: "2026-12-01", vendorName: "세림글로벌", taxType: "TAXABLE", confirmed: true, items: [item(1000, 100), item(2000, 199)] },
  { date: "2026-12-01", vendorName: "세림글로벌", taxType: "TAXABLE", confirmed: true, items: [item(500, 50)] },
  { date: "2026-12-02", vendorName: "세림글로벌", taxType: "EXEMPT", confirmed: false, items: [item(700, null)] },
];

async function load() {
  const buffer = await buildSlipsWorkbook("본부", slips);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return workbook;
}

describe("buildSlipsWorkbook", () => {
  it("요약 시트와 납품일자별 시트를 만든다(같은 날짜의 명세표는 한 시트)", async () => {
    const workbook = await load();
    expect(workbook.worksheets.map((s) => s.name)).toEqual(["요약", "12-01", "12-02"]);
  });

  it("요약 시트의 총 합계는 공급가액·세액·합계를 모두 더한 값이다", async () => {
    const summary = (await load()).getWorksheet("요약")!;
    expect(summary.getCell(1, 1).value).toBe("[본부] 거래명세표 요약");
    const total = summary.getRow(7);
    expect(total.getCell(1).value).toBe("총 합계");
    expect([total.getCell(6).value, total.getCell(7).value, total.getCell(8).value]).toEqual([4200, 349, 4549]);
  });

  it("날짜 시트에 명세표별 품목·합계와 날짜 총액이 들어간다", async () => {
    const sheet = (await load()).getWorksheet("12-01")!;
    const labelled = new Map<string, number[]>();
    sheet.eachRow((row) => {
      const label = String(row.getCell(2).value);
      labelled.set(label, [...(labelled.get(label) ?? []), row.getCell(6).value as number]);
    });
    expect(labelled.get("소계")).toEqual([3000, 500]);
    expect(labelled.get("합계(세액 포함)")).toEqual([3299, 550]);
    expect(labelled.get("날짜 총액")).toEqual([3849]);
  });
});

describe("parseSlipIds", () => {
  it("형식에 맞는 ID만 중복 없이 남긴다", () => {
    expect(parseSlipIds("abc123,abc123,../x,def456,")).toEqual(["abc123", "def456"]);
    expect(parseSlipIds(null)).toEqual([]);
  });
});

describe("exportBaseName", () => {
  it("업체가 하나면 업체명과 기간을 붙인다", () => {
    expect(exportBaseName("본부", slips)).toBe("본부_거래명세표_세림글로벌_2026-12-01~2026-12-02");
  });

  it("여러 업체면 업체 수를 붙인다", () => {
    expect(
      exportBaseName("교대", [
        { date: "2026-12-07", vendorName: "가" },
        { date: "2026-12-07", vendorName: "나" },
      ])
    ).toBe("교대_거래명세표_2개업체_2026-12-07");
  });
});
