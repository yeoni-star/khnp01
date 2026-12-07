import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireSession } from "@/lib/session";
import { RESTAURANT_LABELS } from "@/lib/restaurants";
import { parseSlipIds } from "@/lib/slip-export";
import { loadExportSlips } from "@/lib/slip-export-query";
import { buildExportFile } from "@/lib/export-files";

/** ?ids=...&format=xlsx|pdf&split=1(날짜별 파일을 압축) */
export async function GET(request: NextRequest) {
  const session = await requireSession();
  const params = new URL(request.url).searchParams;
  const slips = await loadExportSlips(session.restaurant, parseSlipIds(params.get("ids")));
  if (slips.length === 0) {
    return NextResponse.json({ message: "저장할 거래명세표를 선택해 주세요." }, { status: 400 });
  }

  const file = await buildExportFile(
    RESTAURANT_LABELS[session.restaurant],
    slips,
    params.get("format") === "pdf" ? "pdf" : "xlsx",
    params.get("split") === "1"
  );
  const extension = file.filename.slice(file.filename.lastIndexOf("."));

  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="slips${extension}"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
    },
  });
}
