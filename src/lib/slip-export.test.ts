import { describe, expect, it } from "vitest";
import { shareHeadline, shareMessage } from "./slip-export";

const slip = (date: string, vendorName: string) => ({ date, vendorName });

describe("shareMessage", () => {
  it("업체명(기간) 거래명세표 안내 문구를 만든다", () => {
    const rows = [slip("2026-12-07", "세림글로벌"), slip("2026-12-02", "세림글로벌")];
    expect(shareMessage("본부", rows, "https://example.com/x", new Date(2026, 11, 15, 12).getTime())).toBe(
      "[본부] 세림글로벌(2026-12-02 ~ 2026-12-07) 거래명세표입니다.\n" +
        "아래 주소를 누르면 파일을 받을 수 있습니다.(12/15까지 다운로드 가능)\n" +
        "https://example.com/x"
    );
  });

  it("하루치는 날짜 하나, 여러 업체는 '외 N곳'으로 쓴다", () => {
    expect(shareHeadline("교대", [slip("2026-12-07", "세림글로벌")])).toBe("[교대] 세림글로벌(2026-12-07) 거래명세표");
    expect(
      shareHeadline("본부", [slip("2026-12-02", "세림글로벌"), slip("2026-12-02", "가림에프앤씨"), slip("2026-12-02", "경북유통")])
    ).toBe("[본부] 가림에프앤씨 외 2곳(2026-12-02) 거래명세표");
  });
});
