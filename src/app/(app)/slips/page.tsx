import Link from "next/link";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { TAX_TYPE_LABELS } from "@/lib/tax";
import { CATEGORY_LABELS } from "@/lib/categories";
import SlipList from "@/components/slips/SlipList";
import MonthCalendar from "@/components/common/MonthCalendar";
import ProfitCalculatorButton from "@/components/slips/ProfitCalculatorButton";
import { getMonthRange, parseMonthParam, parseDateParam, todayStr } from "@/lib/month-range";
import { getMonthlyMaterialCost } from "@/lib/monthly-material-cost";
import { buildVendorOptions } from "@/lib/slip-vendor-options";

export default async function SlipsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; date?: string; vendor?: string }>;
}) {
  const sp = await searchParams;
  const month = parseMonthParam(sp.month);
  const { start, end } = getMonthRange(month);
  // 처음 진입(월/날짜 파라미터가 전혀 없을 때)은 오늘 날짜만 기본으로 보여준다.
  const selectedDate = parseDateParam(sp.date) ?? (sp.month === undefined && sp.date === undefined ? todayStr() : null);

  const session = await getSession();
  const monthSlips = await db.deliverySlip.findMany({
    where: { restaurant: session!.restaurant, deliveryDate: { gte: start, lte: end } },
    orderBy: { deliveryDate: "desc" },
    include: { vendor: true, items: true },
  });

  // 새 거래명세표 버튼만 누르고 저장을 안 한(품목이 없는 임시저장) 내역은 숨김
  const visibleMonthSlips = monthSlips
    .filter((s) => s.status === "CONFIRMED" || s.items.length > 0)
    .map((s) => ({
      ...s,
      date: s.deliveryDate.toISOString().slice(0, 10),
      supply: s.items.reduce((sum, i) => sum + i.amount, 0),
    }));

  // 날짜를 고르면 그날 계약이 유효한 업체도 함께 보여준다(과거 날짜는 당시 계약 기준).
  const dayContracts = selectedDate
    ? await db.contract.findMany({
        where: { startDate: { lte: new Date(selectedDate) }, endDate: { gte: new Date(selectedDate) } },
        include: { vendor: true },
      })
    : [];
  const scopeSlips = selectedDate ? visibleMonthSlips.filter((s) => s.date === selectedDate) : visibleMonthSlips;
  const vendorOptions = buildVendorOptions(
    scopeSlips.map((s) => ({ vendorId: s.vendorId, vendorName: s.vendor.name, supply: s.supply })),
    dayContracts.map((c) => ({
      vendorId: c.vendorId,
      vendorName: c.vendor.name,
      categoryLabel: CATEGORY_LABELS[c.category],
    }))
  );

  const vendorId = sp.vendor || null;
  const selectedVendorName = vendorId
    ? (vendorOptions.find((v) => v.id === vendorId)?.name ??
      (await db.vendor.findUnique({ where: { id: vendorId }, select: { name: true } }))?.name ??
      null)
    : null;

  const vendorMonthSlips = vendorId ? visibleMonthSlips.filter((s) => s.vendorId === vendorId) : visibleMonthSlips;
  const markedDates = [...new Set(vendorMonthSlips.map((s) => s.date))];
  const draftDates = [...new Set(vendorMonthSlips.filter((s) => s.status === "DRAFT").map((s) => s.date))];
  const visibleSlips = vendorId ? scopeSlips.filter((s) => s.vendorId === vendorId) : scopeSlips;

  const monthlyMaterialCost = await getMonthlyMaterialCost(month);
  const monthNumber = Number(month.slice(5));
  const dayLabel = selectedDate ? `${Number(selectedDate.slice(5, 7))}/${Number(selectedDate.slice(8))}` : null;
  const listHref = (id: string | null, date: string | null) =>
    `/slips?month=${month}${date ? `&date=${date}` : ""}${id ? `&vendor=${id}` : ""}`;

  const vendorButtonClass = (active: boolean) =>
    `flex items-center justify-between gap-3 rounded border px-3 py-2 text-sm mobile:flex-col mobile:items-start mobile:justify-center mobile:gap-0.5 mobile:py-2.5 ${
      active ? "border-primary-600 bg-primary-50 text-primary-700" : "border-gray-200 text-gray-800 hover:bg-gray-50"
    }`;
  const tabClass = (active: boolean) =>
    `rounded px-3 py-1 text-xs font-medium mobile:py-2 ${
      active ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-900"
    }`;
  const emptyText = selectedDate
    ? "해당 날짜에 등록된 거래명세표가 없습니다."
    : `${monthNumber}월에 등록된 거래명세표가 없습니다.`;

  return (
    <div className="space-y-6 mobile:space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">거래명세표</h1>
          <p className="mt-1 text-sm text-gray-600 mobile:hidden">일별 거래명세표를 입력하고 관리합니다.</p>
        </div>
        <Link
          href="/slips/new"
          className="shrink-0 whitespace-nowrap rounded bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700 mobile:px-4 mobile:py-2.5"
        >
          새 거래명세표
        </Link>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <MonthCalendar
          basePath="/slips"
          month={month}
          markedDates={markedDates}
          legendLabel="거래명세표가 있는 날짜"
          draftDates={draftDates}
          draftLegendLabel="임시저장된 거래명세표가 있는 날짜"
          selectedDate={selectedDate ?? undefined}
          extraQuery={vendorId ? `vendor=${vendorId}` : undefined}
          headerAction={<ProfitCalculatorButton month={month} cost={monthlyMaterialCost} />}
        />

        <div className="w-full min-w-0 rounded-md border border-gray-200 bg-white p-4 mobile:p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-gray-900">
              {dayLabel ? `${dayLabel} 계약 업체` : `${monthNumber}월 납품 업체`}
            </h2>
            {selectedDate && (
              <div className="flex gap-1 rounded bg-gray-100 p-0.5">
                <span className={tabClass(true)}>{dayLabel}</span>
                <Link href={listHref(vendorId, null)} scroll={false} className={tabClass(false)}>
                  {monthNumber}월 전체
                </Link>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link href={listHref(null, selectedDate)} scroll={false} className={vendorButtonClass(!vendorId)}>
              <span className="font-medium">전체 업체</span>
              <span className="text-xs text-gray-500">{scopeSlips.length}건</span>
            </Link>
            {vendorOptions.map((v) => (
              <Link
                key={v.id}
                href={listHref(v.id, selectedDate)}
                scroll={false}
                className={vendorButtonClass(vendorId === v.id)}
              >
                <span className="min-w-0 max-w-full truncate font-medium">
                  {v.name}
                  {v.categoryLabel && <span className="ml-1 text-xs font-normal text-gray-400">{v.categoryLabel}</span>}
                </span>
                <span className="shrink-0 text-xs text-gray-500">
                  {v.count > 0 ? `${v.count}건 · ${v.supply.toLocaleString()}원` : "입력 없음"}
                </span>
              </Link>
            ))}
          </div>
          {vendorOptions.length === 0 && (
            <p className="mt-3 text-xs text-gray-400">
              {dayLabel ? `${dayLabel}에 계약 중인 업체가 없습니다.` : emptyText}
            </p>
          )}
        </div>
      </div>

      {selectedVendorName && (
        <p className="text-sm font-semibold text-gray-900">
          {selectedVendorName} · {selectedDate ?? `${monthNumber}월 전체`}
        </p>
      )}

      <SlipList
        key={`${month}|${selectedDate ?? ""}|${vendorId ?? ""}`}
        emptyText={emptyText}
        rows={visibleSlips.map((s) => ({
          id: s.id,
          date: s.date,
          vendorName: s.vendor.name,
          taxLabel: TAX_TYPE_LABELS[s.taxType],
          itemCount: s.items.length,
          supply: s.supply,
          confirmed: s.status === "CONFIRMED",
        }))}
      />
    </div>
  );
}
