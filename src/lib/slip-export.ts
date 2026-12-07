import type { TaxTypeCode } from "./tax";

export const MAX_EXPORT_SLIPS = 200;

export type ExportSlipItem = {
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  taxAmount: number | null;
};

export type ExportSlip = {
  date: string; // YYYY-MM-DD
  vendorName: string;
  taxType: TaxTypeCode;
  confirmed: boolean;
  items: ExportSlipItem[];
};

/** 쿼리 파라미터의 거래명세표 ID 목록(콤마 구분)을 검증한다. */
export function parseSlipIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const ids = raw.split(",").filter((id) => /^[a-z0-9]+$/i.test(id));
  return [...new Set(ids)].slice(0, MAX_EXPORT_SLIPS);
}

export function slipTotals(items: ExportSlipItem[]): { supply: number; tax: number; total: number } {
  const supply = items.reduce((sum, i) => sum + i.amount, 0);
  const tax = items.reduce((sum, i) => sum + (i.taxAmount ?? 0), 0);
  return { supply, tax, total: supply + tax };
}

/** 납품일자별로 묶는다. 날짜는 오름차순, 같은 날짜 안의 순서는 입력 순서를 유지한다. */
export function groupByDate<T extends { date: string }>(slips: T[]): { date: string; slips: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const slip of slips) {
    const list = groups.get(slip.date);
    if (list) list.push(slip);
    else groups.set(slip.date, [slip]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, list]) => ({ date, slips: list }));
}

/** 링크 안내의 첫머리. 예: "[본부] 세림글로벌(2026-12-02 ~ 2026-12-07) 거래명세표" */
export function shareHeadline(restaurantLabel: string, slips: { date: string; vendorName: string }[]): string {
  const dates = slips.map((s) => s.date).sort();
  const vendors = [...new Set(slips.map((s) => s.vendorName))].sort((a, b) => a.localeCompare(b, "ko"));
  const who = vendors.length <= 1 ? (vendors[0] ?? "") : `${vendors[0]} 외 ${vendors.length - 1}곳`;
  const first = dates[0] ?? "";
  const last = dates[dates.length - 1] ?? "";
  return `[${restaurantLabel}] ${who}(${first === last ? first : `${first} ~ ${last}`}) 거래명세표`;
}

/** 다운로드 링크와 함께 보내는 안내 문구. */
export function shareMessage(
  restaurantLabel: string,
  slips: { date: string; vendorName: string }[],
  url: string,
  expiresAt: number
): string {
  const until = new Date(expiresAt);
  return [
    `${shareHeadline(restaurantLabel, slips)}입니다.`,
    `아래 주소를 누르면 파일을 받을 수 있습니다.(${until.getMonth() + 1}/${until.getDate()}까지 다운로드 가능)`,
    url,
  ].join("\n");
}

/** 날짜별 파일 이름. 날짜를 앞에 둬서 파일 목록이 날짜순으로 정렬되게 한다. */
export function dayFileName(restaurantLabel: string, date: string, slips: { vendorName: string }[]): string {
  const vendors = [...new Set(slips.map((s) => s.vendorName))];
  const vendorPart = vendors.length === 1 ? vendors[0] : `${vendors.length}개업체`;
  return `${restaurantLabel}_${date}_거래명세표_${vendorPart}`.replace(/[\\/:*?"<>|]/g, "_");
}

/** 내보내기 파일명에 쓰는 이름. 업체가 하나면 업체명, 날짜가 하나면 날짜, 아니면 기간을 붙인다. */
export function exportBaseName(restaurantLabel: string, slips: { date: string; vendorName: string }[]): string {
  const dates = slips.map((s) => s.date).sort();
  const vendors = [...new Set(slips.map((s) => s.vendorName))];
  const vendorPart = vendors.length === 1 ? vendors[0] : `${vendors.length}개업체`;
  const first = dates[0] ?? "";
  const last = dates[dates.length - 1] ?? "";
  const datePart = first === last ? first : `${first}~${last}`;
  return `${restaurantLabel}_거래명세표_${vendorPart}_${datePart}`.replace(/[\\/:*?"<>|]/g, "_");
}
