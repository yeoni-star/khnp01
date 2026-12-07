import { db } from "./db";
import type { RestaurantCode } from "./restaurants";
import type { ExportSlip } from "./slip-export";

/** 선택한 거래명세표를 현재 식당 것만, 납품일자·업체명 순으로 불러온다. */
export async function loadExportSlips(restaurant: RestaurantCode, ids: string[]): Promise<ExportSlip[]> {
  if (ids.length === 0) return [];
  const slips = await db.deliverySlip.findMany({
    where: { id: { in: ids }, restaurant },
    orderBy: [{ deliveryDate: "asc" }, { vendor: { name: "asc" } }, { createdAt: "asc" }],
    include: { vendor: true, items: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } },
  });
  return slips.map((s) => ({
    date: s.deliveryDate.toISOString().slice(0, 10),
    vendorName: s.vendor.name,
    taxType: s.taxType,
    confirmed: s.status === "CONFIRMED",
    items: s.items.map((i) => ({
      itemName: i.itemName,
      unit: i.unit,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      amount: i.amount,
      taxAmount: s.taxType === "TAXABLE" ? (i.taxAmount ?? 0) : null,
    })),
  }));
}
