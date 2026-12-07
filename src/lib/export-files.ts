import JSZip from "jszip";
import { buildSlipsWorkbook } from "./excel/build-slips-workbook";
import { buildSlipsPdf } from "./pdf/build-slips-pdf";
import { dayFileName, exportBaseName, groupByDate, type ExportSlip } from "./slip-export";

export type ExportFormat = "xlsx" | "pdf";

const CONTENT_TYPES: Record<ExportFormat, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

async function buildOne(restaurantLabel: string, slips: ExportSlip[], format: ExportFormat): Promise<Buffer> {
  if (format === "pdf") return buildSlipsPdf(restaurantLabel, slips);
  return Buffer.from(await buildSlipsWorkbook(restaurantLabel, slips));
}

/** split이 false면 파일 하나, true면 날짜별 파일을 압축파일(zip) 하나로 만든다. */
export async function buildExportFile(
  restaurantLabel: string,
  slips: ExportSlip[],
  format: ExportFormat,
  split: boolean
): Promise<{ filename: string; contentType: string; data: Buffer }> {
  if (!split) {
    return {
      filename: `${exportBaseName(restaurantLabel, slips)}.${format}`,
      contentType: CONTENT_TYPES[format],
      data: await buildOne(restaurantLabel, slips, format),
    };
  }

  const zip = new JSZip();
  for (const day of groupByDate(slips)) {
    zip.file(`${dayFileName(restaurantLabel, day.date, day.slips)}.${format}`, await buildOne(restaurantLabel, day.slips, format));
  }
  return {
    filename: `${exportBaseName(restaurantLabel, slips)}_${format === "pdf" ? "PDF" : "엑셀"}.zip`,
    contentType: "application/zip",
    data: await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
  };
}
