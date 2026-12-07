import { describe, expect, it } from "vitest";
import { describeBrowser } from "./browser-info";

const ANDROID = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko)";

describe("describeBrowser", () => {
  it("삼성 인터넷은 Chrome이 아니라 삼성 인터넷으로 알려준다", () => {
    expect(describeBrowser(`${ANDROID} SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36`)).toEqual({
      name: "삼성 인터넷 27 (Android)",
      inApp: false,
    });
  });

  it("안드로이드 Chrome", () => {
    expect(describeBrowser(`${ANDROID} Chrome/131.0.0.0 Mobile Safari/537.36`).name).toBe("Chrome 131 (Android)");
  });

  it("카카오톡 안에서 열면 inApp으로 표시한다", () => {
    expect(describeBrowser(`${ANDROID} Chrome/125.0.0.0 Mobile Safari/537.36 KAKAOTALK 11.1.0`)).toEqual({
      name: "카카오톡 안의 브라우저",
      inApp: true,
    });
  });
});
