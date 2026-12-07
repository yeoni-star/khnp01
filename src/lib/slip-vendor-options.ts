export type VendorOption = {
  id: string;
  name: string;
  categoryLabel: string | null;
  count: number;
  supply: number;
};

/**
 * 업체별 보기 목록. 명세표가 있는 업체에, 선택한 날짜에 계약이 유효한 업체(명세표가 없어도)를 합친다.
 * 업체명 가나다순.
 */
export function buildVendorOptions(
  slips: { vendorId: string; vendorName: string; supply: number }[],
  contracts: { vendorId: string; vendorName: string; categoryLabel: string }[]
): VendorOption[] {
  const options = new Map<string, VendorOption>();
  for (const c of contracts) {
    options.set(c.vendorId, { id: c.vendorId, name: c.vendorName, categoryLabel: c.categoryLabel, count: 0, supply: 0 });
  }
  for (const s of slips) {
    const option = options.get(s.vendorId) ?? {
      id: s.vendorId,
      name: s.vendorName,
      categoryLabel: null,
      count: 0,
      supply: 0,
    };
    option.count += 1;
    option.supply += s.supply;
    options.set(s.vendorId, option);
  }
  return [...options.values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
}
