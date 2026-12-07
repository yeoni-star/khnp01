"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CopySlipButton from "@/components/slips/CopySlipButton";
import ExportDialog from "@/components/slips/ExportDialog";
import { deleteSlips } from "@/actions/slip-actions";
import { MAX_EXPORT_SLIPS } from "@/lib/slip-export";

export type SlipListRow = {
  id: string;
  date: string;
  vendorName: string;
  taxLabel: string;
  itemCount: number;
  supply: number;
  confirmed: boolean;
};

// 카톡/메일공유(휴대폰 공유 창·메일 앱)는 휴대폰·태블릿에서만 쓸 수 있어 PC에서는 버튼을 숨긴다.
const isTouchDevice = () =>
  /Android|iPhone|iPad/i.test(navigator.userAgent) || window.matchMedia("(pointer: coarse)").matches;
const noSubscribe = () => () => {};

function StatusBadge({ confirmed }: { confirmed: boolean }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
        confirmed ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
      }`}
    >
      {confirmed ? "확정" : "임시저장"}
    </span>
  );
}

export default function SlipList({
  rows,
  emptyText,
  restaurantLabel,
}: {
  rows: SlipListRow[];
  emptyText: string;
  restaurantLabel: string;
}) {
  const router = useRouter();
  const canMail = useSyncExternalStore(noSubscribe, isTouchDevice, () => false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [exportMode, setExportMode] = useState<"pdf" | "mail" | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  useEffect(() => {
    if (!confirmingDelete) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setConfirmingDelete(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmingDelete]);

  const selectedRows = rows.filter((r) => selected.has(r.id));
  const allSelected = rows.length > 0 && selectedRows.length === rows.length;
  const selectedSupply = selectedRows.reduce((sum, r) => sum + r.supply, 0);
  const tooMany = selectedRows.length > MAX_EXPORT_SLIPS;
  const canExport = selectedRows.length > 0 && !tooMany;
  const idsParam = selectedRows.map((r) => r.id).join(",");

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function saveExcel() {
    window.location.href = `/api/slips/export?ids=${idsParam}`;
  }

  function openDeleteDialog() {
    setDeleteError(null);
    setConfirmingDelete(true);
  }

  function confirmDelete() {
    startDelete(async () => {
      const result = await deleteSlips(selectedRows.map((r) => r.id));
      if (!result.ok) {
        setDeleteError(result.message);
        return;
      }
      setConfirmingDelete(false);
      setSelected(new Set());
      router.refresh();
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));
  }

  return (
    <div className="space-y-2">
      {rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-1.5 text-sm text-gray-700 mobile:gap-3 mobile:py-2 mobile:pl-3">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} className="h-4 w-4 mobile:h-5 mobile:w-5" />
              전체 선택
            </label>
            <span className="text-sm text-gray-500">
              {selectedRows.length > 0
                ? `${selectedRows.length}건 선택 · ${selectedSupply.toLocaleString()}원`
                : `${rows.length}건`}
            </span>
          </div>
          <div className="flex items-center gap-2 mobile:hidden">
            {tooMany && <span className="text-xs text-red-600">한 번에 {MAX_EXPORT_SLIPS}건까지 저장할 수 있어요.</span>}
            <button
              type="button"
              disabled={!canExport}
              onClick={saveExcel}
              className="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
            >
              엑셀로 저장
            </button>
            <button
              type="button"
              disabled={!canExport}
              onClick={() => setExportMode("pdf")}
              className="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
            >
              PDF로 저장
            </button>
            {canMail && (
              <button
                type="button"
                disabled={!canExport}
                onClick={() => setExportMode("mail")}
                className="rounded border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
              >
                카톡/메일공유
              </button>
            )}
            <button
              type="button"
              disabled={!canExport}
              onClick={openDeleteDialog}
              className="ml-2 rounded border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
            >
              삭제
            </button>
          </div>
        </div>
      )}

      {/* 모바일: 표 대신 카드 목록 */}
      <div className="hidden space-y-2 mobile:block">
        {rows.map((s) => (
          <div key={s.id} className="rounded-md border border-gray-200 bg-white p-3">
            <div className="flex items-start justify-between gap-2">
              <label className="flex min-w-0 flex-1 items-start gap-3">
                <input
                  type="checkbox"
                  checked={selected.has(s.id)}
                  onChange={() => toggle(s.id)}
                  aria-label={`${s.date} ${s.vendorName} 선택`}
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <span className="min-w-0">
                  <span className="block truncate text-base font-semibold text-gray-900">{s.vendorName}</span>
                  <span className="mt-0.5 block text-xs text-gray-500">
                    {s.date} · {s.taxLabel} · 품목 {s.itemCount}개
                  </span>
                </span>
              </label>
              <StatusBadge confirmed={s.confirmed} />
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900">{s.supply.toLocaleString()}원</p>
              <div className="flex items-center gap-2 text-sm [&>button]:rounded [&>button]:border [&>button]:border-gray-300 [&>button]:px-3 [&>button]:py-2.5">
                <CopySlipButton slipId={s.id} />
                <Link
                  href={`/slips/${s.id}`}
                  className="rounded bg-primary-600 px-4 py-2.5 font-medium text-white hover:bg-primary-700"
                >
                  상세
                </Link>
              </div>
            </div>
          </div>
        ))}
        {rows.length === 0 && (
          <p className="rounded-md border border-gray-200 bg-white px-4 py-6 text-center text-sm text-gray-400">
            {emptyText}
          </p>
        )}
      </div>

      {selectedRows.length > 0 && (
        <div className="hidden mobile:sticky mobile:bottom-0 mobile:z-30 mobile:-mx-4 mobile:block mobile:border-t mobile:border-gray-200 mobile:bg-white mobile:px-4 mobile:py-3 mobile:shadow-[0_-2px_8px_rgba(0,0,0,0.06)]">
          <p className="mb-2 text-sm font-semibold text-gray-900">
            {selectedRows.length}건 선택 · {selectedSupply.toLocaleString()}원
          </p>
          {tooMany && <p className="mb-2 text-xs text-red-600">한 번에 {MAX_EXPORT_SLIPS}건까지 저장할 수 있어요.</p>}
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!canExport}
              onClick={saveExcel}
              className="flex-1 rounded border border-gray-300 bg-white text-gray-700 py-3 text-sm font-medium disabled:opacity-40"
            >
              엑셀 저장
            </button>
            <button
              type="button"
              disabled={!canExport}
              onClick={() => setExportMode("pdf")}
              className="flex-1 rounded border border-gray-300 bg-white text-gray-700 py-3 text-sm font-medium disabled:opacity-40"
            >
              PDF 저장
            </button>
            {canMail && (
              <button
                type="button"
                disabled={!canExport}
                onClick={() => setExportMode("mail")}
                className="flex-[1.5] whitespace-nowrap rounded bg-primary-600 py-3 text-sm font-medium text-white disabled:opacity-40"
              >
                카톡/메일공유
              </button>
            )}
            <button
              type="button"
              disabled={!canExport}
              onClick={openDeleteDialog}
              className="shrink-0 rounded border border-red-300 bg-white px-4 py-3 text-sm font-medium text-red-600 disabled:opacity-40"
            >
              삭제
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-md border border-gray-200 bg-white mobile:hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs font-medium text-gray-500">
            <tr>
              <th className="w-10 py-2 pl-4" />
              <th className="px-4 py-2">납품일자</th>
              <th className="px-4 py-2">업체</th>
              <th className="px-4 py-2">면세/과세</th>
              <th className="px-4 py-2">품목 수</th>
              <th className="px-4 py-2">합계금액</th>
              <th className="px-4 py-2">상태</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((s) => (
              <tr key={s.id} className={selected.has(s.id) ? "bg-primary-50" : undefined}>
                <td className="py-2 pl-4">
                  <input
                    type="checkbox"
                    checked={selected.has(s.id)}
                    onChange={() => toggle(s.id)}
                    aria-label={`${s.date} ${s.vendorName} 선택`}
                    className="h-4 w-4"
                  />
                </td>
                <td className="px-4 py-2 text-gray-600">{s.date}</td>
                <td className="px-4 py-2 font-medium text-gray-900">{s.vendorName}</td>
                <td className="px-4 py-2 text-gray-600">{s.taxLabel}</td>
                <td className="px-4 py-2 text-gray-600">{s.itemCount}</td>
                <td className="px-4 py-2 text-gray-600">{s.supply.toLocaleString()}원</td>
                <td className="px-4 py-2">
                  <StatusBadge confirmed={s.confirmed} />
                </td>
                <td className="px-4 py-2 text-right">
                  <div className="flex justify-end gap-3">
                    <CopySlipButton slipId={s.id} />
                    <Link href={`/slips/${s.id}`} className="text-primary-600 hover:underline">
                      상세
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-gray-400">
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {exportMode && (
        <ExportDialog
          mode={exportMode}
          rows={selectedRows}
          restaurantLabel={restaurantLabel}
          onClose={() => setExportMode(null)}
        />
      )}

      {confirmingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => !deleting && setConfirmingDelete(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="거래명세표 삭제 확인"
            className="flex max-h-full w-full max-w-sm flex-col rounded-lg bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-base font-semibold text-gray-900">
              거래명세표 {selectedRows.length}건을 삭제할까요?
            </p>
            <ul className="mt-3 min-h-0 max-h-48 space-y-1 overflow-y-auto rounded border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
              {selectedRows.map((r) => (
                <li key={r.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">
                    {r.date.slice(5)} {r.vendorName}
                    {r.confirmed ? "" : " (임시저장)"}
                  </span>
                  <span className="shrink-0">{r.supply.toLocaleString()}원</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm font-medium text-red-600">
              입력한 품목(미등록 품목 포함)도 함께 삭제되며, 되돌릴 수 없습니다.
            </p>
            {deleteError && <p className="mt-2 text-sm text-red-600">{deleteError}</p>}
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                autoFocus
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                className="flex-1 rounded border border-gray-300 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                취소
              </button>
              <button
                type="button"
                disabled={deleting || selectedRows.length === 0}
                onClick={confirmDelete}
                className="flex-1 rounded bg-red-600 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "삭제 중..." : "삭제 확인"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
