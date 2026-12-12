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
  | "ir.tab.adjustments"
  | "ir.tab.purchaseReceipts"
  | "ir.tab.stocktaking"
  | "ir.stk.reportView"
  | "ir.stk.view.summary"
  | "ir.stk.view.variance"
  | "ir.stk.view.warehouse"
  | "ir.stk.view.itemHistory"
  | "ir.stk.view.adjustments"
  | "ir.stk.varianceType"
  | "ir.stk.postingStatus"
  | "ir.stk.itemSearch"
  | "ir.stk.var.all"
  | "ir.stk.var.any"
  | "ir.stk.var.positive"
  | "ir.stk.var.negative"
  | "ir.stk.var.zero"
  | "ir.stk.post.all"
  | "ir.stk.post.pending"
  | "ir.stk.post.applied"
  | "ir.stk.post.skipped"
  | "ir.stk.post.failed"
  | "ir.stk.metric.totalSessions"
  | "ir.stk.metric.periodic"
  | "ir.stk.metric.surprise"
  | "ir.stk.metric.counted"
  | "ir.stk.metric.matching"
  | "ir.stk.metric.variance"
  | "ir.stk.metric.posted"
  | "ir.stk.metric.byStatus"
  | "ir.stk.col.session"
  | "ir.stk.col.snapshot"
  | "ir.stk.col.postMoves"
  | "ir.stk.col.expected"
  | "ir.stk.col.physical"
  | "ir.stk.col.finalAdj"
  | "ir.stk.col.review"
  | "ir.stk.col.posting"
  | "ir.stk.col.lastDate"
  | "ir.stk.col.sessions"
  | "ir.stk.col.counted"
  | "ir.stk.col.unresolved"
  | "ir.stk.col.posted"
  | "ir.stk.col.variance"
  | "ir.stk.col.line"
  | "ir.stk.col.movement"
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
  | "ir.col.direction"
  | "ir.col.receipt"
  | "ir.col.po"
  | "ir.col.supplier"
  | "ir.col.lines"
  | "ir.dir.increase"
  | "ir.dir.decrease"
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
  | "ir.filter.itemType"
  | "ir.chartEmpty"
  | "ir.overviewNote"
  | "ir.detail"
  | "ir.kpi.value"
  | "ir.kpi.skus"
  | "ir.kpi.low"
  | "ir.kpi.slow"
  | "ir.kpi.movements"
  | "ir.chart.movementTrend"
  | "ir.chart.stockHealth"
  | "ir.chart.valueByWarehouse"
  | "ir.chart.topQty"
  | "ir.chart.inbound"
  | "ir.chart.outbound"
  | "ir.chart.health.available"
  | "ir.chart.health.low"
  | "ir.chart.health.out"
  | "ir.chart.granularity.daily"
  | "ir.chart.granularity.weekly"
  | "ir.chart.granularity.monthly";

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
  "ir.tab.adjustments": "Adjustments",
  "ir.tab.purchaseReceipts": "Purchase receipts",
  "ir.tab.stocktaking": "Stocktaking",
  "ir.stk.reportView": "Report",
  "ir.stk.view.summary": "Summary",
  "ir.stk.view.variance": "Variance",
  "ir.stk.view.warehouse": "By warehouse",
  "ir.stk.view.itemHistory": "Item history",
  "ir.stk.view.adjustments": "Adjustment history",
  "ir.stk.varianceType": "Variance",
  "ir.stk.postingStatus": "Posting",
  "ir.stk.itemSearch": "Item code or name",
  "ir.stk.var.all": "All lines",
  "ir.stk.var.any": "Any variance",
  "ir.stk.var.positive": "Positive",
  "ir.stk.var.negative": "Negative",
  "ir.stk.var.zero": "Zero",
  "ir.stk.post.all": "All posting",
  "ir.stk.post.pending": "Pending",
  "ir.stk.post.applied": "Posted",
  "ir.stk.post.skipped": "Skipped",
  "ir.stk.post.failed": "Failed",
  "ir.stk.metric.totalSessions": "Total sessions",
  "ir.stk.metric.periodic": "Periodic",
  "ir.stk.metric.surprise": "Surprise",
  "ir.stk.metric.counted": "Counted items",
  "ir.stk.metric.matching": "Matching items",
  "ir.stk.metric.variance": "Variance items",
  "ir.stk.metric.posted": "Posted adjustments",
  "ir.stk.metric.byStatus": "Sessions by status",
  "ir.stk.col.session": "Session",
  "ir.stk.col.snapshot": "Snapshot qty",
  "ir.stk.col.postMoves": "Post-snapshot moves",
  "ir.stk.col.expected": "Expected current",
  "ir.stk.col.physical": "Physical qty",
  "ir.stk.col.finalAdj": "Final adjustment",
  "ir.stk.col.review": "Review",
  "ir.stk.col.posting": "Posting",
  "ir.stk.col.lastDate": "Last stocktaking",
  "ir.stk.col.sessions": "Sessions",
  "ir.stk.col.counted": "Counted items",
  "ir.stk.col.unresolved": "Unresolved variances",
  "ir.stk.col.posted": "Posted adjustments",
  "ir.stk.col.variance": "Variance",
  "ir.stk.col.line": "Line",
  "ir.stk.col.movement": "Movement",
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
  "ir.col.direction": "Direction",
  "ir.col.receipt": "Receipt",
  "ir.col.po": "Invoice",
  "ir.col.supplier": "Supplier",
  "ir.col.lines": "Lines",
  "ir.dir.increase": "Increase",
  "ir.dir.decrease": "Decrease",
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
  "ir.chartEmpty": "No inventory activity for the current filters.",
  "ir.overviewNote":
    "Value is a catalog-cost estimate — not FIFO or landed cost.",
  "ir.detail": "Detail",
  "ir.kpi.value": "Inventory value",
  "ir.kpi.skus": "SKUs on hand",
  "ir.kpi.low": "Low stock",
  "ir.kpi.slow": "Slow-moving",
  "ir.kpi.movements": "Movements",
  "ir.chart.movementTrend": "Stock movement trend",
  "ir.chart.stockHealth": "Stock health",
  "ir.chart.valueByWarehouse": "Value by warehouse",
  "ir.chart.topQty": "Top items by qty",
  "ir.chart.inbound": "Inbound qty",
  "ir.chart.outbound": "Outbound qty",
  "ir.chart.health.available": "Available",
  "ir.chart.health.low": "Low",
  "ir.chart.health.out": "Out of stock",
  "ir.chart.granularity.daily": "Daily",
  "ir.chart.granularity.weekly": "Weekly",
  "ir.chart.granularity.monthly": "Monthly",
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
  "ir.tab.adjustments": "التسويات",
  "ir.tab.purchaseReceipts": "استلامات المشتريات",
  "ir.tab.stocktaking": "الجرد",
  "ir.stk.reportView": "التقرير",
  "ir.stk.view.summary": "ملخص",
  "ir.stk.view.variance": "الفروقات",
  "ir.stk.view.warehouse": "حسب المخزن",
  "ir.stk.view.itemHistory": "سجل الصنف",
  "ir.stk.view.adjustments": "سجل التسويات",
  "ir.stk.varianceType": "الفرق",
  "ir.stk.postingStatus": "الترحيل",
  "ir.stk.itemSearch": "كود أو اسم الصنف",
  "ir.stk.var.all": "كل البنود",
  "ir.stk.var.any": "أي فرق",
  "ir.stk.var.positive": "موجب",
  "ir.stk.var.negative": "سالب",
  "ir.stk.var.zero": "صفر",
  "ir.stk.post.all": "كل حالات الترحيل",
  "ir.stk.post.pending": "قيد الانتظار",
  "ir.stk.post.applied": "مُرحَّل",
  "ir.stk.post.skipped": "متخطى",
  "ir.stk.post.failed": "فشل",
  "ir.stk.metric.totalSessions": "إجمالي الجلسات",
  "ir.stk.metric.periodic": "دوري",
  "ir.stk.metric.surprise": "مفاجئ",
  "ir.stk.metric.counted": "أصناف معدودة",
  "ir.stk.metric.matching": "أصناف مطابقة",
  "ir.stk.metric.variance": "أصناف بفروقات",
  "ir.stk.metric.posted": "تسويات مُرحّلة",
  "ir.stk.metric.byStatus": "الجلسات حسب الحالة",
  "ir.stk.col.session": "الجلسة",
  "ir.stk.col.snapshot": "كمية اللقطة",
  "ir.stk.col.postMoves": "حركات بعد اللقطة",
  "ir.stk.col.expected": "الرصيد المتوقع",
  "ir.stk.col.physical": "الكمية الفعلية",
  "ir.stk.col.finalAdj": "التسوية النهائية",
  "ir.stk.col.review": "المراجعة",
  "ir.stk.col.posting": "الترحيل",
  "ir.stk.col.lastDate": "آخر جرد",
  "ir.stk.col.sessions": "الجلسات",
  "ir.stk.col.counted": "أصناف معدودة",
  "ir.stk.col.unresolved": "فروقات غير محسومة",
  "ir.stk.col.posted": "تسويات مُرحّلة",
  "ir.stk.col.variance": "الفرق",
  "ir.stk.col.line": "البند",
  "ir.stk.col.movement": "الحركة",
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
  "ir.col.direction": "الاتجاه",
  "ir.col.receipt": "الاستلام",
  "ir.col.po": "فاتورة الشراء",
  "ir.col.supplier": "المورد",
  "ir.col.lines": "البنود",
  "ir.dir.increase": "زيادة",
  "ir.dir.decrease": "نقص",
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
  "ir.chartEmpty": "لا توجد حركة مخزون للفلاتر الحالية.",
  "ir.overviewNote":
    "القيمة تقديرية من تكلفة الكتالوج — ليست FIFO ولا تكلفة وصول.",
  "ir.detail": "التفاصيل",
  "ir.kpi.value": "قيمة المخزون",
  "ir.kpi.skus": "أصناف في الرصيد",
  "ir.kpi.low": "منخفض المخزون",
  "ir.kpi.slow": "بطيء الحركة",
  "ir.kpi.movements": "حركات",
  "ir.chart.movementTrend": "اتجاه حركة المخزون",
  "ir.chart.stockHealth": "صحة المخزون",
  "ir.chart.valueByWarehouse": "القيمة حسب المخزن",
  "ir.chart.topQty": "أعلى الأصناف كميةً",
  "ir.chart.inbound": "كمية واردة",
  "ir.chart.outbound": "كمية صادرة",
  "ir.chart.health.available": "متوفر",
  "ir.chart.health.low": "منخفض",
  "ir.chart.health.out": "نافد",
  "ir.chart.granularity.daily": "يومي",
  "ir.chart.granularity.weekly": "أسبوعي",
  "ir.chart.granularity.monthly": "شهري",
};

export function tir(locale: Locale, key: InventoryReportsKey): string {
  return (locale === "ar" ? ar : en)[key];
}
