import crypto from "node:crypto";
import { isRestaurantCode, type RestaurantCode } from "./restaurants";
import { parseSlipIds } from "./slip-export";

export { SHARE_LINK_DAYS, MAX_SHARE_SLIPS } from "./share-token-limits";

export type SharePayload = {
  restaurant: RestaurantCode;
  ids: string[];
  format: "pdf" | "xlsx";
  split: boolean;
  /** 만료 시각(ms) */
  expiresAt: number;
};

// 로그인 쿠키 서명과 섞이지 않도록 링크 전용 키를 따로 만든다.
const keyFrom = (secret: string) => crypto.createHmac("sha256", secret).update("slip-share-link:v1").digest();
const sign = (data: string, secret: string) => crypto.createHmac("sha256", keyFrom(secret)).update(data).digest("base64url");

export function createShareToken(payload: SharePayload, secret: string): string {
  const compact = {
    r: payload.restaurant,
    i: payload.ids.join(","),
    f: payload.format,
    s: payload.split ? 1 : 0,
    e: payload.expiresAt,
  };
  const data = Buffer.from(JSON.stringify(compact)).toString("base64url");
  return `${data}.${sign(data, secret)}`;
}

/** 서명이 틀리거나 만료됐으면 null. */
export function verifyShareToken(token: string | null | undefined, secret: string, now = Date.now()): SharePayload | null {
  if (!token) return null;
  const [data, signature, extra] = token.split(".");
  if (!data || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(data, secret));
  const actual = Buffer.from(signature);
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;

  try {
    const compact = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!isRestaurantCode(compact.r) || typeof compact.e !== "number" || compact.e < now) return null;
    const ids = parseSlipIds(String(compact.i));
    if (ids.length === 0) return null;
    return {
      restaurant: compact.r,
      ids,
      format: compact.f === "pdf" ? "pdf" : "xlsx",
      split: compact.s === 1,
      expiresAt: compact.e,
    };
  } catch {
    return null;
  }
}
