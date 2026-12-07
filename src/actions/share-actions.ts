"use server";

import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireSession } from "@/lib/session";
import { parseSlipIds } from "@/lib/slip-export";
import { createShareToken, MAX_SHARE_SLIPS, SHARE_LINK_DAYS } from "@/lib/share-token";

type ShareLinkResult = { ok: true; path: string; expiresAt: number } | { ok: false; message: string };

/** 선택한 거래명세표를 로그인 없이 내려받을 수 있는 기간 한정 링크(경로)를 만든다. */
export async function createSlipShareLink(
  slipIds: string[],
  format: "pdf" | "xlsx",
  split: boolean
): Promise<ShareLinkResult> {
  const session = await requireSession();
  const requested = parseSlipIds(slipIds.join(","));
  if (requested.length > MAX_SHARE_SLIPS) {
    return { ok: false, message: `링크 하나에는 ${MAX_SHARE_SLIPS}건까지 담을 수 있어요. 나눠서 보내 주세요.` };
  }
  const own = await db.deliverySlip.findMany({
    where: { id: { in: requested }, restaurant: session.restaurant },
    select: { id: true },
  });
  if (own.length === 0) return { ok: false, message: "보낼 거래명세표를 선택해 주세요." };

  const expiresAt = Date.now() + SHARE_LINK_DAYS * 86_400_000;
  const token = createShareToken(
    { restaurant: session.restaurant, ids: own.map((s) => s.id), format, split, expiresAt },
    env.APP_SECRET
  );
  return { ok: true, path: `/api/shared-download?t=${token}`, expiresAt };
}
