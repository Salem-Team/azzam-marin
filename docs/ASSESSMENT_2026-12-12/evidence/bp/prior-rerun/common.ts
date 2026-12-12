import { setDay } from "./setup";
import { addExchangeRate } from "@/lib/exchange-rates-store";
import { createSupplier } from "@/lib/suppliers-store";
import { EMPTY_SUPPLIER_FORM } from "@/lib/suppliers/supplier-validation";
import { createCustomer, EMPTY_CUSTOMER_FORM } from "@/lib/customers-store";
import { createWarehouse, EMPTY_WAREHOUSE_FORM } from "@/lib/warehouses-store";
import { createItem } from "@/lib/items-store";
import { EMPTY_ITEM_FORM } from "@/lib/items/item-validation";
import { createCashbox } from "@/lib/cashboxes-store";
import { createBankAccount } from "@/lib/bank-accounts-store";
export { setDay };
export function fx(rate: number, date: string) { try { return addExchangeRate({ egpPerUsd: String(rate), effectiveDate: date, notes: "audit" } as any); } catch (e: any) { if (e?.message !== "duplicate" && e?.code !== "duplicate") throw e; } }
export function supplier(code: string) {
  return createSupplier({ ...EMPTY_SUPPLIER_FORM, code, nameEn: `Sup ${code}`, nameAr: `مورد ${code}`, phone: "+20-100-000-0001", email: `${code.toLowerCase()}@ex.com`, whatsapp: "+20-100-000-0001", status: "active" } as any);
}
export function customer(code: string) {
  return createCustomer({ ...EMPTY_CUSTOMER_FORM, code, nameEn: `Cus ${code}`, nameAr: `عميل ${code}`, status: "active" } as any);
}
export function warehouse(code: string) {
  return createWarehouse({ ...EMPTY_WAREHOUSE_FORM, code, nameEn: `WH ${code}`, nameAr: `مخزن ${code}`, status: "active" } as any);
}
export function item(code: string, costUsd: number, sellUsd: number, minStock = 0) {
  return createItem({ ...EMPTY_ITEM_FORM, itemCode: code, nameEn: `Item ${code}`, nameAr: `صنف ${code}`, status: "active", costUsd: String(costUsd), sellUsd: String(sellUsd), minStock: String(minStock), unitOfMeasure: "EA", itemType: "spare_part" } as any);
}
export function cashbox(code: string, currency: "USD" | "EGP", opening: number) {
  return createCashbox({ code, nameEn: `CB ${code}`, nameAr: `خزنة ${code}`, currency, status: "active", openingBalance: String(opening) } as any);
}
export function bank(code: string, currency: "USD" | "EGP", opening: number) {
  return createBankAccount({ code, nameEn: `BK ${code}`, nameAr: `بنك ${code}`, currency, status: "active", openingBalance: String(opening), bankName: "Audit Bank", accountNumber: "****0001" } as any);
}
