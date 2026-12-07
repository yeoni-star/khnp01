"use client";

import { useEffect, useState } from "react";
import { createSlipShareLink } from "@/actions/share-actions";
import { exportBaseName, groupByDate } from "@/lib/slip-export";
import { SHARE_LINK_DAYS } from "@/lib/share-token-limits";

export type ExportRow = { id: string; date: string; vendorName: string };

const exportUrl = (rows: ExportRow[], format: "pdf" | "xlsx", split: boolean) =>
  `/api/slips/export?ids=${rows.map((r) => r.id).join(",")}&format=${format}${split ? "&split=1" : ""}`;

const CHOICE =
  "block w-full rounded border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-40";
const PRIMARY =
  "block w-full rounded bg-primary-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-primary-700 disabled:opacity-50";
const HINT = "mt-0.5 block text-xs font-normal text-gray-500";

type Step =
  | { name: "start" }
  | { name: "layout"; format: "pdf" | "xlsx" }
  | { name: "creating" }
  | { name: "ready"; url: string; expiresAt: number };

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
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const days = groupByDate(rows);
  const subject = exportBaseName(rows).replace(/_/g, " ");
  const messageFor = (url: string, expiresAt: number) => {
    const until = new Date(expiresAt);
    return `${subject}\n아래 주소를 누르면 파일을 받을 수 있습니다. (${until.getMonth() + 1}/${until.getDate()}까지)\n${url}`;
  };

  async function createLink(format: "pdf" | "xlsx", split: boolean) {
    setNotice(null);
    setStep({ name: "creating" });
    try {
      const result = await createSlipShareLink(
        rows.map((r) => r.id),
        format,
        split
      );
      if (!result.ok) {
        setNotice(result.message);
        setStep({ name: "layout", format });
        return;
      }
      setStep({ name: "ready", url: window.location.origin + result.path, expiresAt: result.expiresAt });
    } catch {
      setNotice("링크를 만들지 못했습니다. 다시 시도해 주세요.");
      setStep({ name: "layout", format });
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("링크를 복사했어요. 카톡이나 메일에 붙여넣으세요.");
    } catch {
      setNotice("복사하지 못했어요. 위 주소를 길게 눌러 복사해 주세요.");
    }
  }

  async function share(url: string, expiresAt: number) {
    setNotice(null);
    if (!navigator.share) {
      await copy(url);
      return;
    }
    try {
      await navigator.share({ title: subject, text: messageFor(url, expiresAt) });
    } catch (e) {
      // 공유 창을 그냥 닫은 경우는 오류가 아니다.
      if (e instanceof DOMException && e.name === "AbortError") return;
      await copy(url);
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

          {mode === "mail" && step.name === "start" && (
            <>
              <button type="button" onClick={() => setStep({ name: "layout", format: "pdf" })} className={CHOICE}>
                PDF로 보내기
              </button>
              <button type="button" onClick={() => setStep({ name: "layout", format: "xlsx" })} className={CHOICE}>
                엑셀로 보내기
              </button>
              <p className="text-xs text-gray-500">파일을 받을 수 있는 링크를 보냅니다.</p>
            </>
          )}

          {mode === "mail" && step.name === "layout" && (
            <>
              <button type="button" onClick={() => createLink(step.format, false)} className={CHOICE}>
                하나의 파일
                <span className={HINT}>{step.format === "pdf" ? "PDF 1개" : "엑셀 1개 (날짜별 시트)"}</span>
              </button>
              <button type="button" onClick={() => createLink(step.format, true)} className={CHOICE}>
                날짜별 파일 (압축파일)
                <span className={HINT}>
                  날짜별 {step.format === "pdf" ? "PDF" : "엑셀"} {days.length}개를 zip으로
                </span>
              </button>
            </>
          )}

          {mode === "mail" && step.name === "creating" && (
            <p className="py-6 text-center text-sm text-gray-500">링크를 만드는 중...</p>
          )}

          {mode === "mail" && step.name === "ready" && (
            <>
              <p className="max-h-20 overflow-y-auto break-all rounded border border-gray-200 bg-gray-50 p-3 text-[11px] text-gray-600">
                {step.url}
              </p>
              <a
                href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(messageFor(step.url, step.expiresAt))}`}
                className={PRIMARY}
              >
                Gmail로 보내기
              </a>
              <button type="button" onClick={() => share(step.url, step.expiresAt)} className={CHOICE}>
                카톡 등으로 공유
              </button>
              <button type="button" onClick={() => copy(step.url)} className={CHOICE}>
                링크 복사
              </button>
              <p className="text-xs text-amber-700">
                이 링크를 가진 사람은 {SHARE_LINK_DAYS}일 동안 로그인 없이 파일을 받을 수 있어요. 받을 분에게만 보내
                주세요.
              </p>
            </>
          )}

          {notice && <p className="text-sm text-primary-700">{notice}</p>}
        </div>
      </div>
    </div>
  );
}
