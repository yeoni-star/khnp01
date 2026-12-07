import { describe, expect, it } from "vitest";
import { buildVendorOptions } from "./slip-vendor-options";

describe("buildVendorOptions", () => {
  it("계약이 유효한 업체는 명세표가 없어도 0건으로 보여준다", () => {
    const result = buildVendorOptions(
      [{ vendorId: "b", vendorName: "나업체", supply: 1000 }],
      [
        { vendorId: "a", vendorName: "가업체", categoryLabel: "육류" },
        { vendorId: "b", vendorName: "나업체", categoryLabel: "공산품" },
      ]
    );
    expect(result).toEqual([
      { id: "a", name: "가업체", categoryLabel: "육류", count: 0, supply: 0 },
      { id: "b", name: "나업체", categoryLabel: "공산품", count: 1, supply: 1000 },
    ]);
  });

  it("계약이 없어도 명세표가 있는 업체는 포함하고 건수·금액을 합산한다", () => {
    const result = buildVendorOptions(
      [
        { vendorId: "c", vendorName: "다업체", supply: 500 },
        { vendorId: "c", vendorName: "다업체", supply: 700 },
      ],
      []
    );
    expect(result).toEqual([{ id: "c", name: "다업체", categoryLabel: null, count: 2, supply: 1200 }]);
  });
});
