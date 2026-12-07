import { describe, expect, it } from "vitest";
import { parsePeriod, periodLabel } from "./slip-period";

describe("parsePeriod", () => {
  it("올바른 시작·끝 날짜를 그대로 쓴다", () => {
    expect(parsePeriod("2026-11-01", "2026-11-13")).toEqual({ from: "2026-11-01", to: "2026-11-13" });
  });

  it("앞뒤가 바뀌면 바로잡는다", () => {
    expect(parsePeriod("2026-12-05", "2026-11-25")).toEqual({ from: "2026-11-25", to: "2026-12-05" });
  });

  it("하나라도 없거나 존재하지 않는 날짜면 null", () => {
    expect(parsePeriod("2026-11-01", undefined)).toBeNull();
    expect(parsePeriod("2026-02-30", "2026-03-01")).toBeNull();
    expect(parsePeriod("20261101", "2026-11-13")).toBeNull();
  });

  it("1년이 넘는 기간은 끝 날짜 기준으로 줄인다", () => {
    expect(parsePeriod("2020-01-01", "2026-12-31")).toEqual({ from: "2025-12-31", to: "2026-12-31" });
  });
});

describe("periodLabel", () => {
  it("같은 해면 월/일만, 해가 다르면 연도까지 보여준다", () => {
    expect(periodLabel({ from: "2026-11-01", to: "2026-11-13" })).toBe("11/1 ~ 11/13");
    expect(periodLabel({ from: "2026-12-28", to: "2027-01-05" })).toBe("2026.12/28 ~ 2027.1/5");
  });
});
