import Link from "next/link";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { TAX_TYPE_LABELS } from "@/lib/tax";
import { CATEGORY_LABELS } from "@/lib/categories";
import SlipList from "@/components/slips/SlipList";
import MonthCalendar from "@/components/common/MonthCalendar";
import ProfitCalculatorButton from "@/components/slips/ProfitCalculatorButton";
import { getMonthRange, parseMonthParam, parseDateParam } from "@/lib/month-range";
import { getMonthlyMaterialCost } from "@/lib/monthly-material-cost";
import { buildVendorOptions } from "@/lib/slip-vendor-options";
import { parsePeriod, periodLabel } from "@/lib/slip-period";
import PeriodSearch from "@/components/slips/PeriodSearch";
import { RESTAURANT_LABELS } from "@/lib/restaurants";

export default async function SlipsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; date?: string; vendor?: string; from?: string; to?: string }>;
}) {
  const sp = await searchParams;
  const month = parseMonthParam(sp.month);
  const { start, end } = getMonthRange(month);
  // 기간 지정(며칠부터 며칠까지)이 있으면 날짜 선택보다 우선한다.
  const period = parsePeriod(sp.from, sp.to);
  // 날짜를 고르지 않으면(처음 진입 포함) 그 달 전체를 보여준다.
  const selectedDate = period ? null : parseDateParam(sp.date);

  const session = await getSession();
  const loadSlips = async (gte: Date, lte: Date) => {
    const slips = await db.deliverySlip.findMany({
      where: { restaurant: session!.restaurant, deliveryDate: { gte, lte } },
      orderBy: { deliveryDate: "desc" },
      include: { vendor: true, items: true },
    });
    // 새 거래명세표 버튼만 누르고 저장을 안 한(품목이 없는 임시저장) 내역은 숨김
    return slips
      .filter((s) => s.status === "CONFIRMED" || s.items.length > 0)
      .map((s) => ({
        ...s,
        date: s.deliveryDate.toISOString().slice(0, 10),
        supply: s.items.reduce((sum, i) => sum + i.amount, 0),
      }));
  };
  const visibleMonthSlips = await loadSlips(start, end);
  const periodSlips = period
    ? await loadSlips(new Date(period.from), new Date(`${period.to}T23:59:59.999Z`))
    : null;

  // 날짜나 기간을 고르면 그때 계약이 유효한 업체도 함께 보여준다(과거는 당시 계약 기준).
  const contractRange = period ?? (selectedDate ? { from: selectedDate, to: selectedDate } : null);
  const scopeContracts = contractRange
    ? await db.contract.findMany({
        where: { startDate: { lte: new Date(contractRange.to) }, endDate: { gte: new Date(contractRange.from) } },
        include: { vendor: true },
      })
    : [];
  const scopeSlips =
    periodSlips ?? (selectedDate ? visibleMonthSlips.filter((s) => s.date === selectedDate) : visibleMonthSlips);
  const vendorOptions = buildVendorOptions(
    scopeSlips.map((s) => ({ vendorId: s.vendorId, vendorName: s.vendor.name, supply: s.supply })),
    scopeContracts.map((c) => ({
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
  const scopeLabel = period ? periodLabel(period) : dayLabel;
  const scopeQuery = period ? `&from=${period.from}&to=${period.to}` : selectedDate ? `&date=${selectedDate}` : "";
  const listHref = (id: string | null) => `/slips?month=${month}${scopeQuery}${id ? `&vendor=${id}` : ""}`;
  // 날짜칸에는 지금 보고 있는 범위를 채운다(기본: 그 달 1일~말일).
  const shownFrom = period?.from ?? selectedDate ?? `${month}-01`;
  const shownTo = period?.to ?? selectedDate ?? end.toISOString().slice(0, 10);

  const vendorButtonClass = (active: boolean) =>
    `flex items-center justify-between gap-3 rounded border px-3 py-2 text-sm mobile:flex-col mobile:items-start mobile:justify-center mobile:gap-0.5 mobile:py-2.5 ${
      active ? "border-primary-600 bg-primary-50 text-primary-700" : "border-gray-200 text-gray-800 hover:bg-gray-50"
    }`;
  const emptyText = period
    ? "해당 기간에 등록된 거래명세표가 없습니다."
    : selectedDate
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
          <h2 className="mb-2 text-sm font-semibold text-gray-900">
            {period ? `${scopeLabel} 업체` : dayLabel ? `${dayLabel} 계약 업체` : `${monthNumber}월 납품 업체`}
          </h2>
          <PeriodSearch
            key={`${shownFrom}|${shownTo}`}
            defaultFrom={shownFrom}
            defaultTo={shownTo}
            vendorId={sp.vendor || null}
          />
          <div className="grid grid-cols-2 gap-2">
            <Link href={listHref(null)} scroll={false} className={vendorButtonClass(!vendorId)}>
              <span className="font-medium">전체 업체</span>
              <span className="text-xs text-gray-500">{scopeSlips.length}건</span>
            </Link>
            {vendorOptions.map((v) => (
              <Link
                key={v.id}
                href={listHref(v.id)}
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
              {scopeLabel ? `${scopeLabel}에 해당하는 업체가 없습니다.` : emptyText}
            </p>
          )}
        </div>
      </div>

      {selectedVendorName && (
        <p className="text-sm font-semibold text-gray-900">
          {selectedVendorName} · {period ? periodLabel(period) : (selectedDate ?? `${monthNumber}월 전체`)}
        </p>
      )}

      <SlipList
        key={`${month}|${scopeQuery}|${vendorId ?? ""}`}
        emptyText={emptyText}
        restaurantLabel={RESTAURANT_LABELS[session!.restaurant]}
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
