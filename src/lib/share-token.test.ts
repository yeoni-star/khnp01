import { describe, expect, it } from "vitest";
import { createShareToken, verifyShareToken, type SharePayload } from "./share-token";

const SECRET = "test-secret";
const payload: SharePayload = {
  restaurant: "A",
  ids: ["abc123", "def456"],
  format: "pdf",
  split: true,
  expiresAt: 2_000_000,
};

describe("share token", () => {
  it("만든 링크 정보를 그대로 돌려준다", () => {
    expect(verifyShareToken(createShareToken(payload, SECRET), SECRET, 1_000_000)).toEqual(payload);
  });

  it("만료 시각이 지나면 거부한다", () => {
    expect(verifyShareToken(createShareToken(payload, SECRET), SECRET, 2_000_001)).toBeNull();
  });

  it("내용을 바꾸거나 다른 비밀키로 만든 링크는 거부한다", () => {
    const [data, signature] = createShareToken(payload, SECRET).split(".");
    const forged = Buffer.from(JSON.stringify({ r: "B", i: "zzz999", f: "pdf", s: 0, e: 9_999_999 })).toString("base64url");
    expect(verifyShareToken(`${forged}.${signature}`, SECRET, 1_000_000)).toBeNull();
    expect(verifyShareToken(`${data}.${signature}x`, SECRET, 1_000_000)).toBeNull();
    expect(verifyShareToken(createShareToken(payload, "other"), SECRET, 1_000_000)).toBeNull();
    expect(verifyShareToken(null, SECRET)).toBeNull();
    expect(verifyShareToken("garbage", SECRET)).toBeNull();
  });
});
