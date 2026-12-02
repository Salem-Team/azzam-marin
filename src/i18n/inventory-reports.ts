import type { Locale } from "@/types/i18n";

export type InventoryReportsKey =
  | "ir.title"
  | "ir.export"
  | "ir.search"
  | "ir.empty"
  | "ir.loading"
  | "ir.allWarehouses"
  | "ir.consolidated"
  | "ir.byWarehouse"
  | "ir.inactivityDays"
  | "ir.fastMode.issue"
  | "ir.fastMode.allOutbound"
  | "ir.tab.qty"
  | "ir.tab.value"
  | "ir.tab.low"
  | "ir.tab.slow"
  | "ir.tab.best"
  | "ir.tab.fast"
  | "ir.tab.movements"
  | "ir.tab.transfers"
  | "ir.blocked.title"
  | "ir.value.basis"
  | "ir.value.totalUsd"
  | "ir.value.totalEgp"
  | "ir.value.unpriced"
  | "ir.col.item"
  | "ir.col.warehouse"
  | "ir.col.qty"
  | "ir.col.total"
  | "ir.col.min"
  | "ir.col.status"
  | "ir.col.deficit"
  | "ir.col.valueUsd"
  | "ir.col.valueEgp"
  | "ir.col.lastMove"
  | "ir.col.days"
  | "ir.col.periodQty"
  | "ir.col.class"
  | "ir.col.netSold"
  | "ir.col.issue"
  | "ir.col.transferOut"
  | "ir.col.outbound"
  | "ir.col.avgDaily"
  | "ir.col.date"
  | "ir.col.type"
  | "ir.col.in"
  | "ir.col.out"
  | "ir.col.balanceAfter"
  | "ir.col.ref"
  | "ir.col.from"
  | "ir.col.to"
  | "ir.col.xferStatus"
  | "ir.class.no_history"
  | "ir.class.no_movement_in_period"
  | "ir.class.slow"
  | "ir.class.active"
  | "ir.xfer.complete"
  | "ir.xfer.incomplete"
  | "ir.source.ledger"
  | "ir.pagination"
  | "ir.pageSize"
  | "ir.first"
  | "ir.prev"
  | "ir.next"
  | "ir.last"
  | "ir.type.all"
  | "ir.filter.itemType";

const en: Record<InventoryReportsKey, string> = {
  "ir.title": "Inventory reports",
  "ir.export": "Export",
  "ir.search": "Search",
  "ir.empty": "No rows for the current filters.",
  "ir.loading": "Loading…",
  "ir.allWarehouses": "All warehouses",
  "ir.consolidated": "Consolidated",
  "ir.byWarehouse": "By warehouse",
  "ir.inactivityDays": "Inactivity days",
  "ir.fastMode.issue": "Issues only",
  "ir.fastMode.allOutbound": "All outbound",
  "ir.tab.qty": "Qty per item",
  "ir.tab.value": "Inventory value",
  "ir.tab.low": "Low stock",
  "ir.tab.slow": "Slow-moving",
  "ir.tab.best": "Best-selling",
  "ir.tab.fast": "Fast-moving",
  "ir.tab.movements": "Movements",
  "ir.tab.transfers": "Transfers",
  "ir.blocked.title": "Report unavailable",
  "ir.value.basis": "Catalog cost estimate",
  "ir.value.totalUsd": "Total (USD)",
  "ir.value.totalEgp": "Total (EGP)",
  "ir.value.unpriced": "Unpriced lines",
  "ir.col.item": "Item",
  "ir.col.warehouse": "Warehouse",
  "ir.col.qty": "Qty",
  "ir.col.total": "Total",
  "ir.col.min": "Min",
  "ir.col.status": "Status",
  "ir.col.deficit": "Deficit",
  "ir.col.valueUsd": "Value USD",
  "ir.col.valueEgp": "Value EGP",
  "ir.col.lastMove": "Last movement",
  "ir.col.days": "Days",
  "ir.col.periodQty": "Period qty",
  "ir.col.class": "Class",
  "ir.col.netSold": "Net sold qty",
  "ir.col.issue": "Issue qty",
  "ir.col.transferOut": "Transfer out",
  "ir.col.outbound": "Outbound",
  "ir.col.avgDaily": "Avg daily",
  "ir.col.date": "Date",
  "ir.col.type": "Type",
  "ir.col.in": "In",
  "ir.col.out": "Out",
  "ir.col.balanceAfter": "Balance after",
  "ir.col.ref": "Reference",
  "ir.col.from": "From",
  "ir.col.to": "To",
  "ir.col.xferStatus": "Status",
  "ir.class.no_history": "No history",
  "ir.class.no_movement_in_period": "No movement in period",
  "ir.class.slow": "Slow",
  "ir.class.active": "Active",
  "ir.xfer.complete": "Complete",
  "ir.xfer.incomplete": "Incomplete",
  "ir.source.ledger": "Ledger",
  "ir.pagination": "Page",
  "ir.pageSize": "Rows",
  "ir.first": "First",
  "ir.prev": "Previous",
  "ir.next": "Next",
  "ir.last": "Last",
  "ir.type.all": "All types",
  "ir.filter.itemType": "Item type",
};

const ar: Record<InventoryReportsKey, string> = {
  "ir.title": "تقارير المخزون",
  "ir.export": "تصدير",
  "ir.search": "بحث",
  "ir.empty": "لا توجد صفوف للمرشحات الحالية.",
  "ir.loading": "جارٍ التحميل…",
  "ir.allWarehouses": "كل المخازن",
  "ir.consolidated": "مجمّع",
  "ir.byWarehouse": "حسب المخزن",
  "ir.inactivityDays": "أيام عدم الحركة",
  "ir.fastMode.issue": "صرف فقط",
  "ir.fastMode.allOutbound": "كل الحركات الخارجة",
  "ir.tab.qty": "الكمية للصنف",
  "ir.tab.value": "قيمة المخزون",
  "ir.tab.low": "منخفض المخزون",
  "ir.tab.slow": "بطيء الحركة",
  "ir.tab.best": "الأكثر مبيعًا",
  "ir.tab.fast": "سريع الحركة",
  "ir.tab.movements": "الحركات",
  "ir.tab.transfers": "التحويلات",
  "ir.blocked.title": "التقرير غير متاح",
  "ir.value.basis": "تقدير تكلفة الكتالوج",
  "ir.value.totalUsd": "الإجمالي (USD)",
  "ir.value.totalEgp": "الإجمالي (EGP)",
  "ir.value.unpriced": "بنود بلا تكلفة",
  "ir.col.item": "الصنف",
  "ir.col.warehouse": "المخزن",
  "ir.col.qty": "الكمية",
  "ir.col.total": "الإجمالي",
  "ir.col.min": "الحد",
  "ir.col.status": "الحالة",
  "ir.col.deficit": "العجز",
  "ir.col.valueUsd": "القيمة USD",
  "ir.col.valueEgp": "القيمة EGP",
  "ir.col.lastMove": "آخر حركة",
  "ir.col.days": "أيام",
  "ir.col.periodQty": "كمية الفترة",
  "ir.col.class": "التصنيف",
  "ir.col.netSold": "صافي الكمية المباعة",
  "ir.col.issue": "كمية الصرف",
  "ir.col.transferOut": "تحويل خارج",
  "ir.col.outbound": "إجمالي خارج",
  "ir.col.avgDaily": "متوسط يومي",
  "ir.col.date": "التاريخ",
  "ir.col.type": "النوع",
  "ir.col.in": "دخول",
  "ir.col.out": "خروج",
  "ir.col.balanceAfter": "الرصيد بعد",
  "ir.col.ref": "المرجع",
  "ir.col.from": "من",
  "ir.col.to": "إلى",
  "ir.col.xferStatus": "الحالة",
  "ir.class.no_history": "بدون سجل",
  "ir.class.no_movement_in_period": "لا حركة في الفترة",
  "ir.class.slow": "بطيء",
  "ir.class.active": "نشط",
  "ir.xfer.complete": "مكتمل",
  "ir.xfer.incomplete": "غير مكتمل",
  "ir.source.ledger": "دفتر",
  "ir.pagination": "صفحة",
  "ir.pageSize": "صفوف",
  "ir.first": "الأولى",
  "ir.prev": "السابق",
  "ir.next": "التالي",
  "ir.last": "الأخيرة",
  "ir.type.all": "كل الأنواع",
  "ir.filter.itemType": "نوع الصنف",
};

export function tir(locale: Locale, key: InventoryReportsKey): string {
  return (locale === "ar" ? ar : en)[key];
}
