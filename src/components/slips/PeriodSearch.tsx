"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import DateTextInput from "@/components/common/DateTextInput";

const INPUT = "rounded border border-gray-300 px-2 py-1.5 text-sm focus:border-primary-500 focus:outline-none mobile:py-2.5";

/** 조회 기간 입력칸. 지금 보고 있는 범위(기본: 그 달 1일~말일)가 채워져 있다. */
export default function PeriodSearch({
  defaultFrom,
  defaultTo,
  vendorId,
}: {
  defaultFrom: string;
  defaultTo: string;
  vendorId: string | null;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);

  function search(nextFrom: string, nextTo: string) {
    if (!nextFrom || !nextTo) return;
    const [start, end] = nextFrom <= nextTo ? [nextFrom, nextTo] : [nextTo, nextFrom];
    const vendor = vendorId ? `&vendor=${vendorId}` : "";
    router.push(`/slips?month=${end.slice(0, 7)}&from=${start}&to=${end}${vendor}`, { scroll: false });
  }

  return (
    <div className="mb-3 flex items-center gap-2 mobile:flex-wrap">
      <div className="w-40 mobile:min-w-0 mobile:flex-1">
        <DateTextInput value={from} onChange={setFrom} onEnter={(v) => search(v, to)} className={INPUT} />
      </div>
      <span className="text-sm text-gray-500">~</span>
      <div className="w-40 mobile:min-w-0 mobile:flex-1">
        <DateTextInput value={to} onChange={setTo} onEnter={(v) => search(from, v)} className={INPUT} />
      </div>
      <button
        type="button"
        disabled={!from || !to}
        onClick={() => search(from, to)}
        className="shrink-0 rounded bg-primary-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-40 mobile:w-full mobile:py-2.5"
      >
        조회
      </button>
    </div>
  );
}
