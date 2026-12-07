import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { env } from "@/lib/env";
import { RESTAURANT_LABELS } from "@/lib/restaurants";
import { verifyShareToken } from "@/lib/share-token";
import { loadExportSlips } from "@/lib/slip-export-query";
import { buildExportFile } from "@/lib/export-files";

const PRIVATE_HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

function notice(message: string, status: number) {
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>거래명세표 다운로드</title></head><body style="font-family:sans-serif;padding:32px 20px;text-align:center;color:#111827"><p style="font-size:16px">${message}</p></body></html>`;
  return new NextResponse(html, { status, headers: { ...PRIVATE_HEADERS, "Content-Type": "text/html; charset=utf-8" } });
}

/**
 * 로그인 없이 열리는 유일한 데이터 경로(proxy.ts에서 제외). 서명된 토큰에 담긴 거래명세표만,
 * 만료 전까지 내려받을 수 있다.
 */
export async function GET(request: NextRequest) {
  const payload = verifyShareToken(new URL(request.url).searchParams.get("t"), env.APP_SECRET);
  if (!payload) return notice("링크가 만료되었거나 올바르지 않습니다.<br>보낸 분께 새 링크를 요청해 주세요.", 410);

  const slips = await loadExportSlips(payload.restaurant, payload.ids);
  if (slips.length === 0) return notice("해당 거래명세표가 삭제되었습니다.", 404);

  const file = await buildExportFile(RESTAURANT_LABELS[payload.restaurant], slips, payload.format, payload.split);
  const extension = file.filename.slice(file.filename.lastIndexOf("."));

  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      ...PRIVATE_HEADERS,
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="slips${extension}"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
    },
  });
}
