import type { Locale } from "@/types/i18n";

export type ImportFinanceKey =
  | "ish.title"
  | "ish.add"
  | "ish.number"
  | "ish.supplier"
  | "ish.po"
  | "ish.status"
  | "ish.shipDate"
  | "ish.expected"
  | "ish.actual"
  | "ish.container"
  | "ish.seal"
  | "ish.vessel"
  | "ish.bl"
  | "ish.shippingCompany"
  | "ish.loadingPort"
  | "ish.arrivalPort"
  | "ish.detail.back"
  | "ish.detail.notFound"
  | "ish.notes"
  | "ish.empty"
  | "ish.import"
  | "ish.export"
  | "ish.importUnavailable"
  | "ish.toast.exported"
  | "ish.status.draft"
  | "ish.status.in_transit"
  | "ish.status.arrived"
  | "ish.status.cleared"
  | "ish.status.closed"
  | "ish.status.cancelled"
  | "ic.title"
  | "ic.shipment"
  | "ic.charges"
  | "ic.allocate"
  | "ic.method"
  | "ic.method.value"
  | "ic.method.quantity"
  | "ic.method.weight"
  | "ic.method.manual"
  | "ic.chargeMethod"
  | "ic.chargeMethod.default"
  | "ic.preview"
  | "ic.previewRun"
  | "ic.approveCatalog"
  | "ic.charge.freight"
  | "ic.charge.customs"
  | "ic.charge.insurance"
  | "ic.charge.other"
  | "ic.manualShare"
  | "ic.catalogApplied"
  | "ic.allocated"
  | "ic.empty"
  | "ic.import"
  | "ic.export"
  | "ic.importUnavailable"
  | "ic.toast.exported"
  | "ic.toast.allocated"
  | "ic.grDraft"
  | "ic.postStock"
  | "ic.toast.stockPosted"
  | "ic.toast.stockAlready"
  | "ic.toast.useGoodsReceipt"
  | "fin.title"
  | "fin.cashUsd"
  | "fin.cashEgp"
  | "fin.bankUsd"
  | "fin.bankEgp"
  | "fin.ar"
  | "fin.ap"
  | "fin.demoNote"
  | "cb.title"
  | "cb.add"
  | "cb.code"
  | "cb.balance"
  | "cb.empty"
  | "cb.import"
  | "cb.export"
  | "cb.importUnavailable"
  | "cb.toast.exported"
  | "cb.movements"
  | "cb.movementsEmpty"
  | "cb.col.when"
  | "cb.col.ref"
  | "cb.col.amount"
  | "cb.col.balanceAfter"
  | "cb.currency"
  | "cb.opening"
  | "bank.title"
  | "bank.add"
  | "bank.code"
  | "bank.name"
  | "bank.balance"
  | "bank.empty"
  | "bank.import"
  | "bank.export"
  | "bank.importUnavailable"
  | "bank.toast.exported"
  | "rp.title"
  | "rp.add"
  | "rp.number"
  | "rp.type"
  | "rp.type.receipt"
  | "rp.type.payment"
  | "rp.date"
  | "rp.receipt"
  | "rp.payment"
  | "rp.party"
  | "rp.amount"
  | "rp.post"
  | "rp.void"
  | "rp.empty"
  | "bal.empty"
  | "ar.agingEmpty"
  | "ap.agingEmpty"
  | "rp.import"
  | "rp.export"
  | "rp.importUnavailable"
  | "rp.toast.exported"
  | "rp.status"
  | "rp.status.draft"
  | "rp.status.posted"
  | "rp.status.void"
  | "bal.code"
  | "bal.name"
  | "bal.cust.title"
  | "bal.supp.title"
  | "bal.methodNote"
  | "bal.invoiced"
  | "bal.receipts"
  | "bal.balance"
  | "bal.balance.hint"
  | "bal.apAgingCol"
  | "bal.purchases"
  | "bal.poCommit"
  | "bal.payments"
  | "pi.title"
  | "pi.add"
  | "pi.empty"
  | "pi.post"
  | "pi.supplierInv"
  | "pi.due"
  | "pi.match"
  | "pi.agingTitle"
  | "pi.supplier"
  | "pi.po"
  | "pi.gr"
  | "pi.total"
  | "pi.outstanding"
  | "pi.linkedOutstanding"
  | "pi.linkedOutstanding.hint"
  | "pi.linkedPayments"
  | "pi.fifoAbsorbed"
  | "pi.fifoAbsorbed.hint"
  | "pi.apAgingRemaining"
  | "pi.apAgingRemaining.hint"
  | "pi.apBreakdownTitle"
  | "pi.lines"
  | "pi.col.item"
  | "pi.col.qty"
  | "pi.col.price"
  | "pi.col.line"
  | "ar.agingTitle"
  | "bal.returned"
  | "bal.creditSurplus"
  | "bal.creditSurplus.note"
  | "ar.col.invoice"
  | "ar.col.customer"
  | "ar.col.date"
  | "ar.col.outstanding"
  | "ar.col.bucket"
  | "rpt.pi.title"
  | "rpt.profit.title"
  | "rpt.profit.estimate"
  | "rpt.fin.title"
  | "rpt.export"
  | "rpt.fin.tab.snapshot"
  | "rpt.fin.tab.cash"
  | "rpt.fin.tab.bank"
  | "rpt.fin.tab.arAging"
  | "rpt.fin.tab.apAging"
  | "rpt.fin.tab.custStmt"
  | "rpt.fin.tab.suppStmt"
  | "rpt.fin.selectParty"
  | "rpt.fin.noLines"
  | "rpt.fin.col.account"
  | "rpt.fin.col.debit"
  | "rpt.fin.col.credit"
  | "rpt.fin.col.label"
  | "bank.transfer"
  | "bank.transferFrom"
  | "bank.transferTo"
  | "bank.transferAmount"
  | "bank.transferNotes"
  | "bank.toast.transferred"
  | "fin.overdueAr"
  | "fin.overdueAp"
  | "fin.quickLinks"
  | "fin.link.cashboxes"
  | "fin.link.banks"
  | "fin.link.vouchers"
  | "fin.link.reports"
  | "fin.link.ar"
  | "fin.link.ap"
  | "rp.salesInvoice"
  | "rp.purchaseInvoice"
  | "rp.none"
  | "fin.kpi.treasury"
  | "fin.kpi.sales"
  | "fin.kpi.purchases"
  | "fin.kpi.spread"
  | "fin.kpi.basis.treasury"
  | "fin.kpi.basis.ar"
  | "fin.kpi.basis.ap"
  | "fin.kpi.basis.sales"
  | "fin.kpi.basis.purchases"
  | "fin.kpi.basis.spread"
  | "fin.chart.salesPurchases"
  | "fin.chart.sales"
  | "fin.chart.purchases"
  | "fin.chart.spread"
  | "fin.chart.empty"
  | "fin.dist.title"
  | "fin.dist.empty"
  | "fin.dist.missingFx"
  | "fin.actions.title"
  | "fin.action.receipt"
  | "fin.action.payment"
  | "fin.action.transfer"
  | "fin.action.cashboxes"
  | "fin.action.ar"
  | "fin.action.ap"
  | "fin.action.reports"
  | "fin.action.fx"
  | "fin.recent.title"
  | "fin.recent.empty"
  | "fin.accounts.title"
  | "fin.accounts.empty"
  | "fin.accounts.kind.cashbox"
  | "fin.accounts.kind.bank"
  | "fin.ind.title"
  | "fin.ind.overdueArRatio"
  | "fin.ind.overdueApRatio"
  | "fin.ind.arAgingCount"
  | "fin.ind.apAgingCount"
  | "fin.unavailable"
  | "fin.period.hint"
  | "fin.aging.creditOnly"
  | "fin.aging.filterHint"
  | "rp.unallocated"
  | "rp.allocation"
  | "rp.allocation.invoiceLinked"
  | "rp.allocation.noInvoiceLink"
  | "rp.allocation.fifoHint"
  | "rp.allocation.draft"
  | "rp.err.insufficient-funds";

const en: Record<ImportFinanceKey, string> = {
  "ish.title": "Import shipments",
  "ish.add": "New shipment",
  "ish.number": "Shipment #",
  "ish.supplier": "Supplier",
  "ish.po": "Purchase order",
  "ish.status": "Status",
  "ish.shipDate": "Ship date",
  "ish.expected": "Expected arrival",
  "ish.actual": "Actual arrival",
  "ish.container": "Container",
  "ish.seal": "Seal number",
  "ish.vessel": "Vessel",
  "ish.bl": "Bill of lading",
  "ish.shippingCompany": "Shipping company",
  "ish.loadingPort": "Loading port",
  "ish.arrivalPort": "Arrival port",
  "ish.detail.back": "Back to shipments",
  "ish.detail.notFound": "Shipment not found.",
  "ish.notes": "Documents / notes",
  "ish.empty": "No import shipments yet.",
  "ish.import": "Import",
  "ish.export": "Export",
  "ish.importUnavailable": "Import is not available in this demo build.",
  "ish.toast.exported": "Shipments exported.",
  "ish.status.draft": "Draft",
  "ish.status.in_transit": "In transit",
  "ish.status.arrived": "Arrived",
  "ish.status.cleared": "Cleared",
  "ish.status.closed": "Closed",
  "ish.status.cancelled": "Cancelled",
  "ic.title": "Import costs",
  "ic.shipment": "Shipment",
  "ic.charges": "Charges",
  "ic.allocate": "Allocate to lines",
  "ic.method": "Allocation method",
  "ic.method.value": "By value",
  "ic.method.quantity": "By quantity",
  "ic.method.weight": "By weight",
  "ic.method.manual": "Manual shares",
  "ic.chargeMethod": "Charge allocation",
  "ic.chargeMethod.default": "Use shipment default",
  "ic.preview": "Allocation preview",
  "ic.previewRun": "Preview allocation",
  "ic.approveCatalog": "Approve to catalog landed cost",
  "ic.charge.freight": "Freight",
  "ic.charge.customs": "Customs",
  "ic.charge.insurance": "Insurance",
  "ic.charge.other": "Other",
  "ic.manualShare": "Manual share (USD)",
  "ic.catalogApplied": "Catalog landed applied",
  "ic.allocated": "Allocated",
  "ic.empty": "No import cost worksheets yet.",
  "ic.import": "Import",
  "ic.export": "Export",
  "ic.importUnavailable": "Import is not available in this demo build.",
  "ic.toast.exported": "Import costs exported.",
  "ic.toast.allocated": "Costs allocated to shipment lines.",
  "ic.grDraft": "Prepare GR draft reference",
  "ic.postStock": "Post to warehouse stock",
  "ic.toast.stockPosted": "Import lines posted to warehouse stock.",
  "ic.toast.stockAlready": "Stock already posted for this shipment.",
  "ic.toast.useGoodsReceipt":
    "This shipment is linked to a purchase order — receive via Goods Receipts so PO quantities stay consistent.",
  "fin.title": "Financial overview",
  "fin.cashUsd": "Cash (USD)",
  "fin.cashEgp": "Cash (EGP)",
  "fin.bankUsd": "Bank (USD)",
  "fin.bankEgp": "Bank (EGP)",
  "fin.ar": "Accounts receivable",
  "fin.ap": "Accounts payable",
  "fin.demoNote": "Browser-local aggregates — not server ACID.",
  "cb.title": "Cashboxes",
  "cb.add": "Add cashbox",
  "cb.code": "Code",
  "cb.balance": "Balance",
  "cb.empty": "No cashboxes.",
  "cb.import": "Import",
  "cb.export": "Export",
  "cb.importUnavailable": "Import is not available in this demo build.",
  "cb.toast.exported": "Cashboxes exported.",
  "cb.movements": "Statement / movements",
  "cb.movementsEmpty": "No movements in this period.",
  "cb.col.when": "When",
  "cb.col.ref": "Reference",
  "cb.col.amount": "Amount",
  "cb.col.balanceAfter": "Balance after",
  "cb.currency": "Currency",
  "cb.opening": "Opening balance",
  "bank.title": "Bank accounts",
  "bank.add": "Add account",
  "bank.code": "Code",
  "bank.name": "Name",
  "bank.balance": "Balance",
  "bank.empty": "No bank accounts.",
  "bank.import": "Import",
  "bank.export": "Export",
  "bank.importUnavailable": "Import is not available in this demo build.",
  "bank.toast.exported": "Bank accounts exported.",
  "rp.title": "Receipts & payments",
  "rp.add": "New voucher",
  "rp.number": "Number",
  "rp.type": "Type",
  "rp.type.receipt": "Receipt",
  "rp.type.payment": "Payment",
  "rp.date": "Date",
  "rp.receipt": "Receipt",
  "rp.payment": "Payment",
  "rp.party": "Party",
  "rp.amount": "Amount",
  "rp.post": "Post",
  "rp.void": "Void",
  "rp.empty": "No vouchers yet.",
  "bal.empty": "No balance rows.",
  "ar.agingEmpty": "No outstanding invoices.",
  "ap.agingEmpty": "No outstanding payables.",
  "rp.import": "Import",
  "rp.export": "Export",
  "rp.importUnavailable": "Import is not available in this demo build.",
  "rp.toast.exported": "Vouchers exported.",
  "rp.status": "Status",
  "rp.status.draft": "Draft",
  "rp.status.posted": "Posted",
  "rp.status.void": "Void",
  "bal.code": "Code",
  "bal.name": "Name",
  "bal.cust.title": "Customer balances",
  "bal.supp.title": "Supplier balances",
  "bal.methodNote": "Calculation method",
  "bal.invoiced": "Invoiced (posted)",
  "bal.receipts": "Receipts (posted)",
  "bal.balance": "AP aging balance",
  "bal.balance.hint":
    "After linked invoice payments and FIFO unallocated payments (same currency). Not the invoice linked-outstanding field alone.",
  "bal.apAgingCol": "AP after FIFO",
  "bal.purchases": "Purchases on record",
  "bal.poCommit": "PO commitments",
  "bal.payments": "Payments (posted)",
  "pi.title": "Purchase invoices",
  "pi.add": "New purchase invoice",
  "pi.empty": "No purchase invoices yet.",
  "pi.post": "Post invoice",
  "pi.supplierInv": "Supplier invoice #",
  "pi.due": "Due date",
  "pi.match": "Three-way match",
  "pi.agingTitle": "AP aging",
  "pi.supplier": "Supplier",
  "pi.po": "Purchase order",
  "pi.gr": "Goods receipts",
  "pi.total": "Total",
  "pi.outstanding": "Linked outstanding",
  "pi.linkedOutstanding": "Linked outstanding",
  "pi.linkedOutstanding.hint":
    "Invoice total minus payments posted with this invoice linked. Does not subtract unallocated FIFO payments.",
  "pi.linkedPayments": "Linked payments",
  "pi.fifoAbsorbed": "FIFO absorbed (unallocated)",
  "pi.fifoAbsorbed.hint":
    "Portion of linked outstanding covered by unallocated supplier payments in AP aging (FIFO).",
  "pi.apAgingRemaining": "AP aging remaining",
  "pi.apAgingRemaining.hint":
    "Authoritative supplier AP for this invoice after linked + FIFO unallocated payments.",
  "pi.apBreakdownTitle": "Payable breakdown",
  "pi.lines": "Lines",
  "pi.col.item": "Item",
  "pi.col.qty": "Qty",
  "pi.col.price": "Unit price",
  "pi.col.line": "Line total",
  "ar.agingTitle": "AR aging",
  "bal.returned": "Return credits",
  "bal.creditSurplus": "Credit surplus",
  "bal.creditSurplus.note":
    "Credits above invoiced AR — cash refund not in scope.",
  "ar.col.invoice": "Invoice",
  "ar.col.customer": "Customer",
  "ar.col.date": "Invoice date",
  "ar.col.outstanding": "Outstanding",
  "ar.col.bucket": "Bucket",
  "rpt.pi.title": "Purchasing & import",
  "rpt.profit.title": "Profit estimate",
  "rpt.profit.estimate": "Catalog unit cost × qty — estimate only.",
  "rpt.fin.title": "Financial reports",
  "rpt.export": "Export",
  "rpt.fin.tab.snapshot": "Snapshot",
  "rpt.fin.tab.cash": "Cash movement",
  "rpt.fin.tab.bank": "Bank movement",
  "rpt.fin.tab.arAging": "AR aging",
  "rpt.fin.tab.apAging": "AP aging",
  "rpt.fin.tab.custStmt": "Customer statement",
  "rpt.fin.tab.suppStmt": "Supplier statement",
  "rpt.fin.selectParty": "Select party",
  "rpt.fin.noLines": "No lines for the current criteria.",
  "rpt.fin.col.account": "Account",
  "rpt.fin.col.debit": "Debit",
  "rpt.fin.col.credit": "Credit",
  "rpt.fin.col.label": "Description",
  "bank.transfer": "Transfer",
  "bank.transferFrom": "From account",
  "bank.transferTo": "To account",
  "bank.transferAmount": "Amount",
  "bank.transferNotes": "Notes",
  "bank.toast.transferred": "Bank transfer posted.",
  "fin.overdueAr": "Overdue receivables",
  "fin.overdueAp": "Overdue payables",
  "fin.quickLinks": "Finance links",
  "fin.link.cashboxes": "Cashboxes",
  "fin.link.banks": "Bank accounts",
  "fin.link.vouchers": "Receipts & payments",
  "fin.link.reports": "Financial reports",
  "fin.link.ar": "Customer balances",
  "fin.link.ap": "Supplier balances",
  "rp.salesInvoice": "Sales invoice (optional)",
  "rp.purchaseInvoice": "Purchase invoice (optional)",
  "rp.none": "None",
  "fin.kpi.treasury": "Cash & banks",
  "fin.kpi.sales": "Posted sales",
  "fin.kpi.purchases": "Posted purchases",
  "fin.kpi.spread": "Sales − purchases",
  "fin.kpi.basis.treasury": "Active cashbox + bank balances",
  "fin.kpi.basis.ar": "Posted invoices − returns − receipts",
  "fin.kpi.basis.ap": "Posted purchase invoice outstanding",
  "fin.kpi.basis.sales": "Posted sales invoices in period",
  "fin.kpi.basis.purchases": "Posted purchase invoices in period",
  "fin.kpi.basis.spread": "Operational spread — not formal net profit",
  "fin.chart.salesPurchases": "Sales vs purchases",
  "fin.chart.sales": "Sales",
  "fin.chart.purchases": "Purchases",
  "fin.chart.spread": "Spread",
  "fin.chart.empty": "No posted sales or purchases in this window.",
  "fin.dist.title": "Treasury distribution",
  "fin.dist.empty": "No active cash or bank balances.",
  "fin.dist.missingFx": "USD→EGP rate missing — amounts shown by currency.",
  "fin.actions.title": "Quick actions",
  "fin.action.receipt": "Record receipt",
  "fin.action.payment": "Record payment",
  "fin.action.transfer": "Bank transfer",
  "fin.action.cashboxes": "Cashboxes",
  "fin.action.ar": "Customer balances",
  "fin.action.ap": "Supplier balances",
  "fin.action.reports": "Financial reports",
  "fin.action.fx": "Exchange rates",
  "fin.recent.title": "Recent finance activity",
  "fin.recent.empty": "No posted vouchers or finance activity yet.",
  "fin.accounts.title": "Cash & bank accounts",
  "fin.accounts.empty": "No active accounts.",
  "fin.accounts.kind.cashbox": "Cashbox",
  "fin.accounts.kind.bank": "Bank",
  "fin.ind.title": "Indicators",
  "fin.ind.overdueArRatio": "Overdue AR share",
  "fin.ind.overdueApRatio": "Overdue AP share",
  "fin.ind.arAgingCount": "AR aging rows",
  "fin.ind.apAgingCount": "AP aging rows",
  "fin.unavailable": "Unavailable",
  "fin.period.hint":
    "Date range applies to sales, purchases, and spread. Treasury and AR/AP are current.",
  "fin.aging.creditOnly":
    "Credit invoices after returns and receipts.",
  "fin.aging.filterHint": "Filtered by invoice / due date",
  "rp.unallocated": "No invoice link",
  "rp.allocation": "Allocation",
  "rp.allocation.invoiceLinked": "Invoice-linked",
  "rp.allocation.noInvoiceLink": "No invoice link",
  "rp.allocation.fifoHint": "FIFO aging may apply",
  "rp.allocation.draft": "Draft — not posted",
  "rp.err.insufficient-funds": "Insufficient cash/bank balance",
};

const ar: Record<ImportFinanceKey, string> = {
  "ish.title": "شحنات الاستيراد",
  "ish.add": "شحنة جديدة",
  "ish.number": "رقم الشحنة",
  "ish.supplier": "المورد",
  "ish.po": "أمر شراء",
  "ish.status": "الحالة",
  "ish.shipDate": "تاريخ الشحن",
  "ish.expected": "الوصول المتوقع",
  "ish.actual": "الوصول الفعلي",
  "ish.container": "الحاوية",
  "ish.seal": "رقم الختم",
  "ish.vessel": "السفينة",
  "ish.bl": "بوليصة الشحن",
  "ish.shippingCompany": "شركة الشحن",
  "ish.loadingPort": "ميناء التحميل",
  "ish.arrivalPort": "ميناء الوصول",
  "ish.detail.back": "العودة إلى الشحنات",
  "ish.detail.notFound": "الشحنة غير موجودة.",
  "ish.notes": "المستندات / ملاحظات",
  "ish.empty": "لا توجد شحنات استيراد بعد.",
  "ish.import": "استيراد",
  "ish.export": "تصدير",
  "ish.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "ish.toast.exported": "تم تصدير الشحنات.",
  "ish.status.draft": "مسودة",
  "ish.status.in_transit": "في الطريق",
  "ish.status.arrived": "وصلت",
  "ish.status.cleared": "تم التخليص",
  "ish.status.closed": "مغلقة",
  "ish.status.cancelled": "ملغاة",
  "ic.title": "تكاليف الاستيراد",
  "ic.shipment": "الشحنة",
  "ic.charges": "المصاريف",
  "ic.allocate": "توزيع على البنود",
  "ic.method": "أسلوب التوزيع",
  "ic.method.value": "حسب القيمة",
  "ic.method.quantity": "حسب الكمية",
  "ic.method.weight": "حسب الوزن",
  "ic.method.manual": "حصص يدوية",
  "ic.chargeMethod": "توزيع المصروف",
  "ic.chargeMethod.default": "افتراضي الشحنة",
  "ic.preview": "معاينة التوزيع",
  "ic.previewRun": "معاينة التوزيع",
  "ic.approveCatalog": "اعتماد تكلفة الوصول في الكتالوج",
  "ic.charge.freight": "شحن",
  "ic.charge.customs": "جمارك",
  "ic.charge.insurance": "تأمين",
  "ic.charge.other": "أخرى",
  "ic.manualShare": "الحصة اليدوية (دولار)",
  "ic.catalogApplied": "تطبيق تكلفة الوصول على الكتالوج",
  "ic.allocated": "تم التوزيع",
  "ic.empty": "لا توجد أوراق تكاليف بعد.",
  "ic.import": "استيراد",
  "ic.export": "تصدير",
  "ic.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "ic.toast.exported": "تم تصدير التكاليف.",
  "ic.toast.allocated": "تم توزيع التكاليف على بنود الشحنة.",
  "ic.grDraft": "إعداد مرجع مسودة استلام",
  "ic.postStock": "ترحيل إلى مخزون المخزن",
  "ic.toast.stockPosted": "تم ترحيل بنود الشحنة إلى مخزون المخزن.",
  "ic.toast.stockAlready": "المخزون مُرحّل مسبقاً لهذه الشحنة.",
  "ic.toast.useGoodsReceipt":
    "هذه الشحنة مرتبطة بأمر شراء — استلم عبر استلام البضائع للحفاظ على كميات الأمر.",
  "fin.title": "نظرة مالية",
  "fin.cashUsd": "نقد (دولار)",
  "fin.cashEgp": "نقد (جنيه)",
  "fin.bankUsd": "بنك (دولار)",
  "fin.bankEgp": "بنك (جنيه)",
  "fin.ar": "ذمم مدينة",
  "fin.ap": "ذمم دائنة",
  "fin.demoNote": "مجاميع محلية في المتصفح — ليست ACID على الخادم.",
  "cb.title": "الصناديق",
  "cb.add": "إضافة صندوق",
  "cb.code": "الرمز",
  "cb.balance": "الرصيد",
  "cb.empty": "لا توجد صناديق.",
  "cb.import": "استيراد",
  "cb.export": "تصدير",
  "cb.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "cb.toast.exported": "تم تصدير الصناديق.",
  "cb.movements": "كشف الحركة",
  "cb.movementsEmpty": "لا توجد حركات في هذه الفترة.",
  "cb.col.when": "الوقت",
  "cb.col.ref": "المرجع",
  "cb.col.amount": "المبلغ",
  "cb.col.balanceAfter": "الرصيد بعد",
  "cb.currency": "العملة",
  "cb.opening": "رصيد افتتاحي",
  "bank.title": "الحسابات البنكية",
  "bank.add": "إضافة حساب",
  "bank.code": "الرمز",
  "bank.name": "الاسم",
  "bank.balance": "الرصيد",
  "bank.empty": "لا توجد حسابات بنكية.",
  "bank.import": "استيراد",
  "bank.export": "تصدير",
  "bank.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "bank.toast.exported": "تم تصدير الحسابات.",
  "rp.title": "المقبوضات والمدفوعات",
  "rp.add": "سند جديد",
  "rp.number": "الرقم",
  "rp.type": "النوع",
  "rp.type.receipt": "قبض",
  "rp.type.payment": "صرف",
  "rp.date": "التاريخ",
  "rp.receipt": "مقبوض",
  "rp.payment": "مدفوع",
  "rp.party": "الطرف",
  "rp.amount": "المبلغ",
  "rp.post": "ترحيل",
  "rp.void": "إبطال",
  "rp.empty": "لا توجد سندات بعد.",
  "bal.empty": "لا توجد أرصدة.",
  "ar.agingEmpty": "لا فواتير مستحقة.",
  "ap.agingEmpty": "لا مستحقات موردين.",
  "rp.import": "استيراد",
  "rp.export": "تصدير",
  "rp.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "rp.toast.exported": "تم تصدير السندات.",
  "rp.status": "الحالة",
  "rp.status.draft": "مسودة",
  "rp.status.posted": "مرحّل",
  "rp.status.void": "ملغى",
  "bal.code": "الرمز",
  "bal.name": "الاسم",
  "bal.cust.title": "أرصدة العملاء",
  "bal.supp.title": "أرصدة الموردين",
  "bal.methodNote": "طريقة الحساب",
  "bal.invoiced": "المفوتر (مرحّل)",
  "bal.receipts": "المقبوض (مرحّل)",
  "bal.balance": "رصيد أعمار الذمم",
  "bal.balance.hint":
    "بعد مدفوعات الفاتورة المرتبطة ومدفوعات FIFO غير المخصصة (نفس العملة). ليس حقل المتبقي المرتبط على الفاتورة وحده.",
  "bal.apAgingCol": "الذمة بعد FIFO",
  "bal.purchases": "المشتريات على السجل",
  "bal.poCommit": "التزامات أوامر الشراء",
  "bal.payments": "المدفوعات (مرحّلة)",
  "pi.title": "فواتير المشتريات",
  "pi.add": "فاتورة مشتريات جديدة",
  "pi.empty": "لا توجد فواتير مشتريات بعد.",
  "pi.post": "ترحيل الفاتورة",
  "pi.supplierInv": "رقم فاتورة المورد",
  "pi.due": "تاريخ الاستحقاق",
  "pi.match": "مطابقة ثلاثية",
  "pi.agingTitle": "أعمار ذمم الموردين",
  "pi.supplier": "المورد",
  "pi.po": "أمر الشراء",
  "pi.gr": "إذون الاستلام",
  "pi.total": "الإجمالي",
  "pi.outstanding": "المتبقي المرتبط",
  "pi.linkedOutstanding": "المتبقي المرتبط",
  "pi.linkedOutstanding.hint":
    "إجمالي الفاتورة ناقص المدفوعات المرحّلة المرتبطة بهذه الفاتورة. لا يخصم مدفوعات FIFO غير المخصصة.",
  "pi.linkedPayments": "مدفوعات مرتبطة",
  "pi.fifoAbsorbed": "مغطى بـ FIFO (غير مخصص)",
  "pi.fifoAbsorbed.hint":
    "جزء المتبقي المرتبط الذي تغطيه مدفوعات المورد غير المخصصة في أعمار الذمم (FIFO).",
  "pi.apAgingRemaining": "متبقي أعمار الذمم",
  "pi.apAgingRemaining.hint":
    "ذمة المورد المعتمدة لهذه الفاتورة بعد المدفوعات المرتبطة وFIFO غير المخصص.",
  "pi.apBreakdownTitle": "تفصيل الذمة",
  "pi.lines": "البنود",
  "pi.col.item": "الصنف",
  "pi.col.qty": "الكمية",
  "pi.col.price": "سعر الوحدة",
  "pi.col.line": "إجمالي البند",
  "ar.agingTitle": "أعمار ذمم العملاء",
  "bal.returned": "ائتمان المرتجعات",
  "bal.creditSurplus": "فائض الائتمان",
  "bal.creditSurplus.note":
    "ائتمان أعلى من المفوتر — الرد النقدي خارج النطاق.",
  "ar.col.invoice": "الفاتورة",
  "ar.col.customer": "العميل",
  "ar.col.date": "تاريخ الفاتورة",
  "ar.col.outstanding": "المستحق",
  "ar.col.bucket": "الفئة",
  "rpt.pi.title": "المشتريات والاستيراد",
  "rpt.profit.title": "تقدير الربح",
  "rpt.profit.estimate": "تكلفة الوحدة في الكتالوج × الكمية — تقدير فقط.",
  "rpt.fin.title": "التقارير المالية",
  "rpt.export": "تصدير",
  "rpt.fin.tab.snapshot": "لمحة",
  "rpt.fin.tab.cash": "حركة الصندوق",
  "rpt.fin.tab.bank": "حركة البنوك",
  "rpt.fin.tab.arAging": "أعمار ذمم العملاء",
  "rpt.fin.tab.apAging": "أعمار ذمم الموردين",
  "rpt.fin.tab.custStmt": "كشف حساب عميل",
  "rpt.fin.tab.suppStmt": "كشف حساب مورد",
  "rpt.fin.selectParty": "اختر الطرف",
  "rpt.fin.noLines": "لا توجد بنود وفق المعايير الحالية.",
  "rpt.fin.col.account": "الحساب",
  "rpt.fin.col.debit": "مدين",
  "rpt.fin.col.credit": "دائن",
  "rpt.fin.col.label": "البيان",
  "bank.transfer": "تحويل",
  "bank.transferFrom": "من حساب",
  "bank.transferTo": "إلى حساب",
  "bank.transferAmount": "المبلغ",
  "bank.transferNotes": "ملاحظات",
  "bank.toast.transferred": "تم ترحيل التحويل البنكي.",
  "fin.overdueAr": "ذمم مدينة متأخرة",
  "fin.overdueAp": "ذمم دائنة متأخرة",
  "fin.quickLinks": "روابط المالية",
  "fin.link.cashboxes": "الصناديق",
  "fin.link.banks": "الحسابات البنكية",
  "fin.link.vouchers": "المقبوضات والمدفوعات",
  "fin.link.reports": "التقارير المالية",
  "fin.link.ar": "أرصدة العملاء",
  "fin.link.ap": "أرصدة الموردين",
  "rp.salesInvoice": "فاتورة مبيعات (اختياري)",
  "rp.purchaseInvoice": "فاتورة مشتريات (اختياري)",
  "rp.none": "بدون",
  "fin.kpi.treasury": "نقد وبنوك",
  "fin.kpi.sales": "مبيعات مرحّلة",
  "fin.kpi.purchases": "مشتريات مرحّلة",
  "fin.kpi.spread": "مبيعات − مشتريات",
  "fin.kpi.basis.treasury": "أرصدة الصناديق والبنوك النشطة",
  "fin.kpi.basis.ar": "فواتير مرحّلة − مرتجعات − مقبوضات",
  "fin.kpi.basis.ap": "مستحقات فواتير المشتريات المرحّلة",
  "fin.kpi.basis.sales": "فواتير البيع المرحّلة في الفترة",
  "fin.kpi.basis.purchases": "فواتير المشتريات المرحّلة في الفترة",
  "fin.kpi.basis.spread": "فرق تشغيلي — ليس صافي ربح محاسبي",
  "fin.chart.salesPurchases": "المبيعات مقابل المشتريات",
  "fin.chart.sales": "المبيعات",
  "fin.chart.purchases": "المشتريات",
  "fin.chart.spread": "الفرق",
  "fin.chart.empty": "لا توجد مبيعات أو مشتريات مرحّلة في هذه النافذة.",
  "fin.dist.title": "توزيع الخزينة",
  "fin.dist.empty": "لا توجد أرصدة نقد أو بنوك نشطة.",
  "fin.dist.missingFx": "سعر تحويل الدولار غير متاح — العرض حسب العملة.",
  "fin.actions.title": "إجراءات سريعة",
  "fin.action.receipt": "تسجيل مقبوض",
  "fin.action.payment": "تسجيل مدفوع",
  "fin.action.transfer": "تحويل بنكي",
  "fin.action.cashboxes": "الصناديق",
  "fin.action.ar": "أرصدة العملاء",
  "fin.action.ap": "أرصدة الموردين",
  "fin.action.reports": "التقارير المالية",
  "fin.action.fx": "أسعار الصرف",
  "fin.recent.title": "آخر النشاط المالي",
  "fin.recent.empty": "لا توجد سندات مرحّلة أو نشاط مالي بعد.",
  "fin.accounts.title": "حسابات النقد والبنوك",
  "fin.accounts.empty": "لا توجد حسابات نشطة.",
  "fin.accounts.kind.cashbox": "صندوق",
  "fin.accounts.kind.bank": "بنك",
  "fin.ind.title": "مؤشرات",
  "fin.ind.overdueArRatio": "نسبة الذمم المتأخرة",
  "fin.ind.overdueApRatio": "نسبة المستحقات المتأخرة",
  "fin.ind.arAgingCount": "صفوف أعمار العملاء",
  "fin.ind.apAgingCount": "صفوف أعمار الموردين",
  "fin.unavailable": "غير متاح",
  "fin.period.hint":
    "نطاق التاريخ للمبيعات والمشتريات والفرق. الخزينة والذمم أرصدة حالية.",
  "fin.aging.creditOnly":
    "فواتير آجلة بعد المرتجعات والمقبوضات.",
  "fin.aging.filterHint": "تصفية حسب تاريخ الفاتورة / الاستحقاق",
  "rp.unallocated": "بدون ربط فاتورة",
  "rp.allocation": "التوزيع",
  "rp.allocation.invoiceLinked": "مربوط بفاتورة",
  "rp.allocation.noInvoiceLink": "بدون ربط فاتورة",
  "rp.allocation.fifoHint": "قد يُطبَّق عبر FIFO",
  "rp.allocation.draft": "مسودة — غير مرحّل",
  "rp.err.insufficient-funds": "رصيد الصندوق/البنك غير كافٍ",
};

const packs: Record<Locale, Record<ImportFinanceKey, string>> = { en, ar };

export function tif(locale: Locale, key: ImportFinanceKey): string {
  return packs[locale][key] ?? packs.en[key] ?? key;
}