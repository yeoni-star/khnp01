"use client";

import { useEffect, useState } from "react";
import { dayFileName, exportBaseName, groupByDate } from "@/lib/slip-export";
import { describeBrowser } from "@/lib/browser-info";

export type ExportRow = { id: string; date: string; vendorName: string };

// 휴대폰 공유 창은 한 번에 보낼 수 있는 파일 수가 제한되어 있다.
const MAX_SHARE_FILES = 10;

const exportUrl = (rows: ExportRow[], format: "pdf" | "xlsx", split: boolean) =>
  `/api/slips/export?ids=${rows.map((r) => r.id).join(",")}&format=${format}${split ? "&split=1" : ""}`;

const CHOICE =
  "block w-full rounded border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-40";
const PRIMARY =
  "block w-full rounded bg-primary-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50";
const HINT = "mt-0.5 block text-xs font-normal text-gray-500";

type Step =
  | { name: "start" }
  | { name: "pdfShare" }
  | { name: "preparing" }
  | { name: "ready"; files: File[] }
  | { name: "excel" };

export default function ExportDialog({
  mode,
  rows,
  onClose,
}: {
  mode: "pdf" | "mail";
  rows: ExportRow[];
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>({ name: "start" });
  const [error, setError] = useState<string | null>(null);
  // 공유가 실패했을 때 원인 파악용(오류 종류 · 브라우저)
  const [failure, setFailure] = useState<string | null>(null);
  const browser = typeof navigator === "undefined" ? null : describeBrowser(navigator.userAgent);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const days = groupByDate(rows);
  const subject = exportBaseName(rows).replace(/_/g, " ");

  // 이미 만들어 둔 파일을 그대로 저장한다(압축 없이).
  function download(file: File) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  // 공유 창은 버튼을 누른 직후에만 열 수 있어서, 파일을 먼저 만든 뒤 "보내기"를 따로 누르게 한다.
  async function preparePdf(perDate: boolean) {
    setError(null);
    setFailure(null);
    setStep({ name: "preparing" });
    try {
      const groups = perDate
        ? days.map((d) => ({ rows: d.slips, name: dayFileName(d.date, d.slips) }))
        : [{ rows, name: exportBaseName(rows) }];
      const files: File[] = [];
      for (const group of groups) {
        const res = await fetch(exportUrl(group.rows, "pdf", false));
        if (!res.ok) throw new Error("export failed");
        files.push(new File([await res.blob()], `${group.name}.pdf`, { type: "application/pdf" }));
      }
      setStep({ name: "ready", files });
    } catch {
      setError("파일을 만들지 못했습니다. 다시 시도해 주세요.");
      setStep({ name: "pdfShare" });
    }
  }

  // simple: 파일 이름을 영문으로 바꾸고 제목 없이 보낸다(기본 방식이 거부될 때의 대안).
  async function share(files: File[], simple = false) {
    setError(null);
    const payload: ShareData = simple
      ? {
          files: files.map((f, i) => new File([f], `slips_${f.name.slice(0, 10).match(/^[\d-]+$/) ? f.name.slice(0, 10) : i + 1}.pdf`, { type: f.type })),
        }
      : { files, title: subject };
    const fail = (reason: string) => {
      setFailure(`${reason} · ${browser?.name ?? ""}`);
      setError("바로 첨부되지 않았어요. 위의 다른 방법을 써 주세요.");
    };
    if (!navigator.share || !navigator.canShare?.({ files: payload.files })) {
      fail("파일 공유 미지원");
      return;
    }
    try {
      await navigator.share(payload);
      onClose();
    } catch (e) {
      // 공유 창을 그냥 닫은 경우는 오류가 아니다.
      if (e instanceof DOMException && e.name === "AbortError") return;
      fail(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === "pdf" ? "PDF 저장" : "메일전송"}
        className="max-h-full w-full max-w-sm overflow-y-auto rounded-lg bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-base font-semibold text-gray-900">{mode === "pdf" ? "PDF 저장" : "메일전송"}</p>
            <p className="mt-0.5 text-xs text-gray-500">
              거래명세표 {rows.length}건 · 날짜 {days.length}개
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="rounded px-2 py-1 text-lg leading-none text-gray-400 hover:bg-gray-100"
          >
            ×
          </button>
        </div>

        <div className="space-y-2">
          {mode === "pdf" && (
            <>
              <a href={exportUrl(rows, "pdf", false)} onClick={onClose} className={CHOICE}>
                하나의 파일로 받기
                <span className={HINT}>PDF 1개 (날짜마다 새 페이지)</span>
              </a>
              <a href={exportUrl(rows, "pdf", true)} onClick={onClose} className={CHOICE}>
                날짜별 개별 다운받기
                <span className={HINT}>날짜별 PDF {days.length}개를 압축파일(zip)로</span>
              </a>
            </>
          )}

          {mode === "mail" && browser?.inApp && (
            <p className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {browser.name}에서는 첨부가 안 될 수 있어요. 메뉴에서 &quot;다른 브라우저로 열기&quot;를 눌러 Chrome에서 열어
              주세요.
            </p>
          )}

          {mode === "mail" && step.name === "start" && (
            <>
              <button type="button" onClick={() => setStep({ name: "pdfShare" })} className={CHOICE}>
                PDF로 보내기
                <span className={HINT}>Gmail에 PDF 파일이 바로 첨부됩니다</span>
              </button>
              <button type="button" onClick={() => setStep({ name: "excel" })} className={CHOICE}>
                엑셀로 보내기
                <span className={HINT}>압축파일을 내려받아 메일에 첨부합니다</span>
              </button>
            </>
          )}

          {mode === "mail" && step.name === "pdfShare" && (
            <>
              <button type="button" onClick={() => preparePdf(false)} className={CHOICE}>
                하나의 파일로 첨부
              </button>
              <button
                type="button"
                onClick={() => preparePdf(true)}
                disabled={days.length > MAX_SHARE_FILES}
                className={CHOICE}
              >
                날짜별 파일로 첨부
                <span className={HINT}>
                  {days.length > MAX_SHARE_FILES
                    ? `한 번에 ${MAX_SHARE_FILES}개까지예요. 날짜를 줄이거나 하나의 파일로 보내 주세요.`
                    : `PDF ${days.length}개`}
                </span>
              </button>
            </>
          )}

          {mode === "mail" && step.name === "preparing" && (
            <p className="py-6 text-center text-sm text-gray-500">PDF 파일을 만드는 중...</p>
          )}

          {mode === "mail" && step.name === "ready" && (
            <>
              <ul className="max-h-40 space-y-1 overflow-y-auto rounded border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
                {step.files.map((f) => (
                  <li key={f.name} className="break-all">
                    {f.name}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => share(step.files)} className={PRIMARY}>
                Gmail로 보내기
              </button>
              <p className="text-xs text-gray-500">공유 창이 열리면 Gmail을 선택하세요.</p>
              {failure && (
                <>
                  <button type="button" onClick={() => share(step.files, true)} className={CHOICE}>
                    간단한 파일 이름으로 다시 시도
                  </button>
                  {step.files.map((file) => (
                    <button key={file.name} type="button" onClick={() => download(file)} className={CHOICE}>
                      PDF 내려받기
                      <span className={`${HINT} break-all`}>{file.name}</span>
                    </button>
                  ))}
                  <a href={`mailto:?subject=${encodeURIComponent(subject)}`} className={CHOICE}>
                    메일 앱 열기
                    <span className={HINT}>첨부(클립) 버튼에서 방금 받은 파일을 고르세요 (다운로드 폴더)</span>
                  </a>
                  <p className="break-all text-[11px] text-gray-400">오류 정보: {failure}</p>
                </>
              )}
            </>
          )}

          {mode === "mail" && step.name === "excel" && (
            <>
              <a href={exportUrl(rows, "xlsx", true)} className={PRIMARY}>
                1. 엑셀 압축파일 내려받기
              </a>
              <a href={`mailto:?subject=${encodeURIComponent(subject)}`} className={CHOICE}>
                2. 메일 앱 열기
                <span className={HINT}>첨부(클립) 버튼에서 방금 받은 파일을 고르세요 (다운로드 폴더)</span>
              </a>
            </>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}
