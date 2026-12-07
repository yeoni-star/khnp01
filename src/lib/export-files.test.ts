import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildExportFile } from "./export-files";
import type { ExportSlip } from "./slip-export";

const slip = (date: string, vendorName: string, itemCount: number): ExportSlip => ({
  date,
  vendorName,
  taxType: "TAXABLE",
  confirmed: true,
  items: Array.from({ length: itemCount }, (_, i) => ({
    itemName: `품목 ${i + 1}`,
    unit: "kg",
    quantity: 1,
    unitPrice: 1000,
    amount: 1000,
    taxAmount: 100,
  })),
});

const pageCount = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length;

describe("buildExportFile (PDF)", () => {
  it("하나의 파일: 날짜마다 새 페이지로 만든다", async () => {
    const file = await buildExportFile(
      "본부",
      [slip("2026-12-01", "가", 3), slip("2026-12-01", "나", 3), slip("2026-12-02", "가", 3)],
      "pdf",
      false
    );
    expect(file.contentType).toBe("application/pdf");
    expect(file.data.subarray(0, 4).toString()).toBe("%PDF");
    expect(pageCount(file.data)).toBe(2);
  });

  it("한 장에 안 들어가는 긴 명세표는 다음 장으로 이어진다", async () => {
    const file = await buildExportFile("본부", [slip("2026-12-01", "가", 80)], "pdf", false);
    expect(pageCount(file.data)).toBe(2);
  });

  it("날짜별 받기: 날짜마다 PDF 하나씩 담은 압축파일을 만든다", async () => {
    const file = await buildExportFile(
      "본부",
      [slip("2026-12-02", "세림글로벌", 2), slip("2026-12-01", "가", 2), slip("2026-12-01", "나", 2)],
      "pdf",
      true
    );
    expect(file.filename).toBe("본부_거래명세표_3개업체_2026-12-01~2026-12-02_PDF.zip");
    const zip = await JSZip.loadAsync(file.data);
    expect(Object.keys(zip.files)).toEqual([
      "본부_2026-12-01_거래명세표_2개업체.pdf",
      "본부_2026-12-02_거래명세표_세림글로벌.pdf",
    ]);
  });
});

describe("buildExportFile (엑셀)", () => {
  it("날짜별 받기: 날짜마다 엑셀 하나씩 담은 압축파일을 만든다", async () => {
    const file = await buildExportFile("본부", [slip("2026-12-01", "가", 1), slip("2026-12-02", "가", 1)], "xlsx", true);
    const zip = await JSZip.loadAsync(file.data);
    expect(Object.keys(zip.files)).toEqual(["본부_2026-12-01_거래명세표_가.xlsx", "본부_2026-12-02_거래명세표_가.xlsx"]);
  });
});
