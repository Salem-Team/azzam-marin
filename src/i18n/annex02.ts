import type { Locale } from "@/types/i18n";

export type Annex02Key =
  | "annex02.alerts.title"
  | "annex02.alerts.subtitle"
  | "annex02.alerts.honesty"
  | "annex02.alerts.refresh"
  | "annex02.alerts.ack"
  | "annex02.alerts.dismiss"
  | "annex02.alerts.type.low_stock"
  | "annex02.alerts.type.overdue_ar"
  | "annex02.alerts.type.due_invoice"
  | "annex02.alerts.type.container_arrival"
  | "annex02.alerts.severity"
  | "annex02.alerts.severity.critical"
  | "annex02.alerts.severity.warning"
  | "annex02.alerts.severity.info"
  | "annex02.alerts.allTypes"
  | "annex02.alerts.disposition.acknowledged"
  | "annex02.alerts.disposition.dismissed"
  | "annex02.alerts.empty"
  | "annex02.alerts.thresholdsNote"
  | "annex02.sph.title"
  | "annex02.sph.subtitle"
  | "annex02.sph.distinctNote"
  | "annex02.sph.item"
  | "annex02.sph.supplier"
  | "annex02.sph.source"
  | "annex02.sph.last"
  | "annex02.sph.min"
  | "annex02.sph.max"
  | "annex02.sph.avg"
  | "annex02.sph.export"
  | "annex02.sph.masked"
  | "annex02.sph.source.po"
  | "annex02.sph.source.pi"
  | "annex02.sph.source.shipment"
  | "annex02.cvp.title"
  | "annex02.cvp.subtitle"
  | "annex02.cvp.honesty"
  | "annex02.cvp.role"
  | "annex02.cvp.class.item_cost"
  | "annex02.cvp.class.profitability"
  | "annex02.cvp.class.supplier_commercial"
  | "annex02.cvp.class.partner_capital"
  | "annex02.cvp.class.cash_detail"
  | "annex02.cvp.save"
  | "annex02.cvp.saved"
  | "annex02.import.title"
  | "annex02.import.template"
  | "annex02.import.duplicatePolicy"
  | "annex02.import.choosePolicy"
  | "annex02.import.policy.skip"
  | "annex02.import.policy.update"
  | "annex02.import.policy.reject"
  | "annex02.import.preview"
  | "annex02.import.commit"
  | "annex02.import.confirm"
  | "annex02.import.scaleNote"
  | "annex02.import.toast.done"
  | "annex02.honesty.feLocal"
  | "annex02.fy.title"
  | "annex02.fy.hint"
  | "annex02.fy.code"
  | "annex02.fy.nameEn"
  | "annex02.fy.nameAr"
  | "annex02.fy.start"
  | "annex02.fy.end"
  | "annex02.fy.status"
  | "annex02.fy.status.open"
  | "annex02.fy.status.closed"
  | "annex02.fy.create"
  | "annex02.fy.close"
  | "annex02.fy.empty"
  | "annex02.fy.current"
  | "annex02.fy.closeNote"
  | "annex02.ptr.title"
  | "annex02.ptr.hint"
  | "annex02.ptr.code"
  | "annex02.ptr.codeAuto"
  | "annex02.ptr.nameEn"
  | "annex02.ptr.nameAr"
  | "annex02.ptr.phone"
  | "annex02.ptr.entryDate"
  | "annex02.ptr.create"
  | "annex02.ptr.contribute"
  | "annex02.ptr.amount"
  | "annex02.ptr.percent"
  | "annex02.ptr.shareMode"
  | "annex02.ptr.shareMode.amount"
  | "annex02.ptr.shareMode.percent"
  | "annex02.ptr.shareHint"
  | "annex02.ptr.derivedAmount"
  | "annex02.ptr.ownership"
  | "annex02.ptr.ownership.proRata"
  | "annex02.ptr.ownership.manual"
  | "annex02.ptr.capitalTotal"
  | "annex02.ptr.empty"
  | "annex02.ptr.partners"
  | "annex02.ptr.allocated"
  | "annex02.ptr.withdrawals"
  | "annex02.ptr.outstanding"
  | "annex02.ptr.ownershipPct"
  | "annex02.ptr.capital"
  | "annex02.ptr.earnings"
  | "annex02.ptr.treasury"
  | "annex02.ptr.treasuryNone"
  | "annex02.ptr.cashbox"
  | "annex02.ptr.bank"
  | "annex02.ptr.currency"
  | "annex02.ptr.distribute"
  | "annex02.ptr.distributable"
  | "annex02.ptr.suggestedProfit"
  | "annex02.ptr.suggestedProfitHint"
  | "annex02.ptr.fiscalYear"
  | "annex02.ptr.openDetails"
  | "annex02.ptr.back"
  | "annex02.ptr.notFound"
  | "annex02.ptr.tab.overview"
  | "annex02.ptr.tab.contributions"
  | "annex02.ptr.tab.statement"
  | "annex02.ptr.tab.earnings"
  | "annex02.ptr.tab.withdrawals"
  | "annex02.ptr.tab.activity"
  | "annex02.ptr.stmt.opening"
  | "annex02.ptr.stmt.closing"
  | "annex02.ptr.masked"
  | "annex02.ptr.partner"
  | "annex02.ptr.status"
  | "annex02.apw.title"
  | "annex02.apw.hint"
  | "annex02.apw.feHonesty"
  | "annex02.apw.ruleCode"
  | "annex02.apw.operation"
  | "annex02.apw.threshold"
  | "annex02.apw.createRule"
  | "annex02.apw.pending"
  | "annex02.apw.status"
  | "annex02.apw.empty";

const EN: Record<Annex02Key, string> = {
  "annex02.alerts.title": "Smart Alerts",
  "annex02.alerts.subtitle":
    "Live operational alerts from inventory, AR/AP, and import shipments. In-app only — no push messaging.",
  "annex02.alerts.honesty":
    "Alerts refresh from browser-local data. Shared alert state across users requires backend scale (CR-SCALE-01).",
  "annex02.alerts.refresh": "Refresh",
  "annex02.alerts.ack": "Acknowledge",
  "annex02.alerts.dismiss": "Dismiss",
  "annex02.alerts.type.low_stock": "Low stock",
  "annex02.alerts.type.overdue_ar": "Overdue AR",
  "annex02.alerts.type.due_invoice": "Due invoice",
  "annex02.alerts.type.container_arrival": "Container arrival",
  "annex02.alerts.severity": "Severity",
  "annex02.alerts.severity.critical": "Critical",
  "annex02.alerts.severity.warning": "Warning",
  "annex02.alerts.severity.info": "Info",
  "annex02.alerts.allTypes": "All types",
  "annex02.alerts.disposition.acknowledged": "Acknowledged",
  "annex02.alerts.disposition.dismissed": "Dismissed",
  "annex02.alerts.empty": "No open alerts match the current data.",
  "annex02.alerts.thresholdsNote":
    "Interim thresholds until DEC-TA2-SAN-THR: due invoices within {beforeDue} days; sales credit terms {salesTerms} days; container ETA within {containerEta} days.",
  "annex02.sph.title": "Supplier Purchase Prices",
  "annex02.sph.subtitle":
    "Purchase unit prices from POs, supplier invoices, and import shipments — not sell-price or FX history.",
  "annex02.sph.distinctNote":
    "For selling price changes use Price History under Pricing & Exchange.",
  "annex02.sph.item": "Item",
  "annex02.sph.supplier": "Supplier",
  "annex02.sph.source": "Source",
  "annex02.sph.last": "Last price",
  "annex02.sph.min": "Min",
  "annex02.sph.max": "Max",
  "annex02.sph.avg": "Average",
  "annex02.sph.export": "Export CSV",
  "annex02.sph.masked": "Restricted",
  "annex02.sph.source.po": "Purchase (no invoice)",
  "annex02.sph.source.pi": "Purchase invoice",
  "annex02.sph.source.shipment": "Import shipment",
  "annex02.cvp.title": "Cost Visibility",
  "annex02.cvp.subtitle":
    "Configure which financial data classes are visible per demo role in the UI.",
  "annex02.cvp.honesty":
    "Browser masking is not tamper-proof authorization until server enforcement (CR-AUTH-01).",
  "annex02.cvp.role": "Role",
  "annex02.cvp.class.item_cost": "Item / purchase cost",
  "annex02.cvp.class.profitability": "Profitability metrics",
  "annex02.cvp.class.supplier_commercial": "Supplier commercial terms",
  "annex02.cvp.class.partner_capital": "Partner / capital figures",
  "annex02.cvp.class.cash_detail": "Cash position detail",
  "annex02.cvp.save": "Save preferences",
  "annex02.cvp.saved": "Cost visibility preferences saved.",
  "annex02.import.title": "Import items (CSV)",
  "annex02.import.template": "Download template",
  "annex02.import.duplicatePolicy": "Duplicate item codes",
  "annex02.import.choosePolicy": "Choose how to handle existing item codes to see the preview.",
  "annex02.import.policy.skip": "Skip existing",
  "annex02.import.policy.update": "Update existing",
  "annex02.import.policy.reject": "Reject duplicates",
  "annex02.import.preview": "Validate & preview",
  "annex02.import.commit": "Import valid rows",
  "annex02.import.confirm": "I confirm importing the valid rows shown.",
  "annex02.import.scaleNote":
    "Bulk import (~5,000 items) runs in the browser; durable multi-user import needs backend (CR-SCALE-01).",
  "annex02.import.toast.done": "Catalog import finished.",
  "annex02.honesty.feLocal":
    "Browser-local workflow only — not server-enforced authorization or durable multi-user audit.",
  "annex02.fy.title": "Fiscal years",
  "annex02.fy.hint":
    "Define configurable financial years (TA2-FY). Overlapping date ranges are rejected.",
  "annex02.fy.code": "Code",
  "annex02.fy.nameEn": "Name (EN)",
  "annex02.fy.nameAr": "Name (AR)",
  "annex02.fy.start": "Start date",
  "annex02.fy.end": "End date",
  "annex02.fy.status": "Status",
  "annex02.fy.status.open": "Open",
  "annex02.fy.status.closed": "Closed",
  "annex02.fy.create": "Add fiscal year",
  "annex02.fy.close": "Close year",
  "annex02.fy.empty": "No fiscal years defined yet.",
  "annex02.fy.current": "Current period",
  "annex02.fy.closeNote":
    "Operational snapshot close only — no double-entry GL posting (DEC-TA2-GL-01).",
  "annex02.ptr.title": "Partners & capital",
  "annex02.ptr.hint":
    "Partner capital on company equity (TA2-PIC). Codes are auto-assigned. Ownership defaults to capital pro-rata. Optional cash/bank posting links contributions and draws to treasury (financing — not operating revenue/expense).",
  "annex02.ptr.code": "Code",
  "annex02.ptr.codeAuto": "Assigned automatically",
  "annex02.ptr.nameEn": "Name (EN)",
  "annex02.ptr.nameAr": "Name (AR)",
  "annex02.ptr.phone": "Phone",
  "annex02.ptr.entryDate": "Entry date",
  "annex02.ptr.create": "Add partner",
  "annex02.ptr.contribute": "Record share",
  "annex02.ptr.amount": "Amount",
  "annex02.ptr.percent": "Ownership %",
  "annex02.ptr.shareMode": "Share as",
  "annex02.ptr.shareMode.amount": "Money",
  "annex02.ptr.shareMode.percent": "Percentage",
  "annex02.ptr.shareHint":
    "Percentage converts to capital using current company capital: C = T × P ÷ (100 − P). Requires existing posted capital.",
  "annex02.ptr.derivedAmount": "Derived contribution",
  "annex02.ptr.ownership": "Ownership method",
  "annex02.ptr.ownership.proRata": "From capital (pro-rata)",
  "annex02.ptr.ownership.manual": "Manual schedule",
  "annex02.ptr.capitalTotal": "Total company capital",
  "annex02.ptr.empty": "No partners yet.",
  "annex02.ptr.partners": "Partners",
  "annex02.ptr.allocated": "Allocated profit",
  "annex02.ptr.withdrawals": "Withdrawals",
  "annex02.ptr.outstanding": "Outstanding due",
  "annex02.ptr.ownershipPct": "Ownership",
  "annex02.ptr.capital": "Capital",
  "annex02.ptr.earnings": "Partner earnings",
  "annex02.ptr.treasury": "Treasury account",
  "annex02.ptr.treasuryNone": "No cash/bank posting",
  "annex02.ptr.cashbox": "Cashbox",
  "annex02.ptr.bank": "Bank",
  "annex02.ptr.currency": "Currency",
  "annex02.ptr.distribute": "Record approved distribution",
  "annex02.ptr.distributable": "Distributable profit",
  "annex02.ptr.suggestedProfit": "Suggested (gross estimate)",
  "annex02.ptr.suggestedProfitHint":
    "Estimate from sales × catalog cost — not net accounting profit. Approve an explicit distributable amount.",
  "annex02.ptr.fiscalYear": "Fiscal year",
  "annex02.ptr.openDetails": "Open details",
  "annex02.ptr.back": "Back to partners",
  "annex02.ptr.notFound": "Partner not found.",
  "annex02.ptr.tab.overview": "Overview",
  "annex02.ptr.tab.contributions": "Contributions",
  "annex02.ptr.tab.statement": "Statement",
  "annex02.ptr.tab.earnings": "Earnings",
  "annex02.ptr.tab.withdrawals": "Withdrawals",
  "annex02.ptr.tab.activity": "Activity",
  "annex02.ptr.stmt.opening": "Opening",
  "annex02.ptr.stmt.closing": "Closing",
  "annex02.ptr.masked": "Restricted",
  "annex02.ptr.partner": "Partner",
  "annex02.ptr.status": "Status",
  "annex02.apw.title": "Approvals",
  "annex02.apw.hint": "Configurable approval rules and requests (TA2-APW).",
  "annex02.apw.feHonesty":
    "Frontend workflow only — UI guidance and local records; not tamper-proof RBAC (CR-AUTH-01).",
  "annex02.apw.ruleCode": "Rule code",
  "annex02.apw.operation": "Operation",
  "annex02.apw.threshold": "Threshold",
  "annex02.apw.createRule": "Add rule",
  "annex02.apw.pending": "Pending requests",
  "annex02.apw.status": "Status",
  "annex02.apw.empty": "No approval rules yet.",
};

const AR: Record<Annex02Key, string> = {
  "annex02.alerts.title": "التنبيهات الذكية",
  "annex02.alerts.subtitle":
    "تنبيهات تشغيلية من المخزون والذمم والشحنات. داخل التطبيق فقط — بدون إشعارات دفع.",
  "annex02.alerts.honesty":
    "التنبيهات تُحدَّث من بيانات المتصفح. المشاركة بين المستخدمين تتطلب خادمًا (CR-SCALE-01).",
  "annex02.alerts.refresh": "تحديث",
  "annex02.alerts.ack": "إقرار",
  "annex02.alerts.dismiss": "تجاهل",
  "annex02.alerts.type.low_stock": "مخزون منخفض",
  "annex02.alerts.type.overdue_ar": "ذمم متأخرة",
  "annex02.alerts.type.due_invoice": "فاتورة مستحقة",
  "annex02.alerts.type.container_arrival": "وصول حاوية",
  "annex02.alerts.severity": "الأولوية",
  "annex02.alerts.severity.critical": "حرج",
  "annex02.alerts.severity.warning": "تحذير",
  "annex02.alerts.severity.info": "معلومة",
  "annex02.alerts.allTypes": "كل الأنواع",
  "annex02.alerts.disposition.acknowledged": "مُقرّ",
  "annex02.alerts.disposition.dismissed": "مُتجاهَل",
  "annex02.alerts.empty": "لا توجد تنبيهات مفتوحة وفق البيانات الحالية.",
  "annex02.alerts.thresholdsNote":
    "عتبات مؤقتة حتى DEC-TA2-SAN-THR: فواتير مستحقة خلال {beforeDue} يومًا؛ أجل مبيعات {salesTerms} يومًا؛ وصول حاوية خلال {containerEta} يومًا.",
  "annex02.sph.title": "أسعار شراء الموردين",
  "annex02.sph.subtitle":
    "أسعار الشراء من أوامر الشراء وفواتير الموردين والشحنات — ليست تاريخ أسعار البيع أو الصرف.",
  "annex02.sph.distinctNote":
    "لتغييرات أسعار البيع استخدم سجل الأسعار ضمن التسعير والصرف.",
  "annex02.sph.item": "الصنف",
  "annex02.sph.supplier": "المورد",
  "annex02.sph.source": "المصدر",
  "annex02.sph.last": "آخر سعر",
  "annex02.sph.min": "الأدنى",
  "annex02.sph.max": "الأعلى",
  "annex02.sph.avg": "المتوسط",
  "annex02.sph.export": "تصدير CSV",
  "annex02.sph.masked": "مقيّد",
  "annex02.sph.source.po": "مشتريات بدون فاتورة",
  "annex02.sph.source.pi": "فاتورة مورد",
  "annex02.sph.source.shipment": "شحنة استيراد",
  "annex02.cvp.title": "إظهار التكاليف",
  "annex02.cvp.subtitle":
    "ضبط إظهار فئات البيانات المالية لكل دور تجريبي في الواجهة.",
  "annex02.cvp.honesty":
    " الإخفاء في المتصفح ليس تفويضًا آمنًا حتى التنفيذ على الخادم (CR-AUTH-01).",
  "annex02.cvp.role": "الدور",
  "annex02.cvp.class.item_cost": "تكلفة الصنف / الشراء",
  "annex02.cvp.class.profitability": "مقاييس الربحية",
  "annex02.cvp.class.supplier_commercial": "شروط المورد التجارية",
  "annex02.cvp.class.partner_capital": "رأس المال / الشركاء",
  "annex02.cvp.class.cash_detail": "تفاصيل النقدية",
  "annex02.cvp.save": "حفظ التفضيلات",
  "annex02.cvp.saved": "تم حفظ إعدادات إظهار التكاليف.",
  "annex02.import.title": "استيراد أصناف (CSV)",
  "annex02.import.template": "تحميل القالب",
  "annex02.import.duplicatePolicy": "أكواد مكررة",
  "annex02.import.choosePolicy": "اختر طريقة التعامل مع الأكواد الموجودة لعرض المعاينة.",
  "annex02.import.policy.skip": "تخطي الموجود",
  "annex02.import.policy.update": "تحديث الموجود",
  "annex02.import.policy.reject": "رفض المكرر",
  "annex02.import.preview": "تحقق ومعاينة",
  "annex02.import.commit": "استيراد الصفوف الصالحة",
  "annex02.import.confirm": "أؤكد استيراد الصفوف الصالحة المعروضة.",
  "annex02.import.scaleNote":
    "الاستيراد الجماعي (~5000 صنف) في المتصفح؛ الاستيراد متعدد المستخدمين يحتاج خادمًا (CR-SCALE-01).",
  "annex02.import.toast.done": "اكتمل استيراد الكتالوج.",
  "annex02.honesty.feLocal":
    "سير عمل محلي في المتصفح فقط — ليس تفويضًا من الخادم ولا تدقيقًا دائمًا متعدد المستخدمين.",
  "annex02.fy.title": "السنوات المالية",
  "annex02.fy.hint":
    "تعريف السنوات المالية القابلة للتخصيص (TA2-FY). يُرفض تداخل الفترات.",
  "annex02.fy.code": "الرمز",
  "annex02.fy.nameEn": "الاسم (إنجليزي)",
  "annex02.fy.nameAr": "الاسم (عربي)",
  "annex02.fy.start": "تاريخ البداية",
  "annex02.fy.end": "تاريخ النهاية",
  "annex02.fy.status": "الحالة",
  "annex02.fy.status.open": "مفتوحة",
  "annex02.fy.status.closed": "مغلقة",
  "annex02.fy.create": "إضافة سنة مالية",
  "annex02.fy.close": "إقفال السنة",
  "annex02.fy.empty": "لا توجد سنوات مالية بعد.",
  "annex02.fy.current": "الفترة الحالية",
  "annex02.fy.closeNote":
    "إقفال لقطة تشغيلية فقط — بدون ترحيل دفتر أستاذ مزدوج (DEC-TA2-GL-01).",
  "annex02.ptr.title": "الشركاء ورأس المال",
  "annex02.ptr.hint":
    "رأس مال الشركاء على ملكية الشركة (TA2-PIC). الترميز تلقائي. الملكية افتراضيًا بنسبة رأس المال. يمكن ربط المساهمات والسحوبات بالصندوق/البنك (تمويل — وليست إيراد/مصروف تشغيل).",
  "annex02.ptr.code": "الرمز",
  "annex02.ptr.codeAuto": "يُعيَّن تلقائيًا",
  "annex02.ptr.nameEn": "الاسم (إنجليزي)",
  "annex02.ptr.nameAr": "الاسم (عربي)",
  "annex02.ptr.phone": "الهاتف",
  "annex02.ptr.entryDate": "تاريخ الانضمام",
  "annex02.ptr.create": "إضافة شريك",
  "annex02.ptr.contribute": "تسجيل المساهمة",
  "annex02.ptr.amount": "المبلغ",
  "annex02.ptr.percent": "نسبة الملكية %",
  "annex02.ptr.shareMode": "المساهمة كـ",
  "annex02.ptr.shareMode.amount": "مبلغ",
  "annex02.ptr.shareMode.percent": "نسبة مئوية",
  "annex02.ptr.shareHint":
    "النسبة تُحوَّل لمبلغ من رأس مال الشركة الحالي: C = T × P ÷ (100 − P). يلزم وجود رأس مال مسجّل.",
  "annex02.ptr.derivedAmount": "المساهمة المحسوبة",
  "annex02.ptr.ownership": "طريقة الملكية",
  "annex02.ptr.ownership.proRata": "من رأس المال (تناسبي)",
  "annex02.ptr.ownership.manual": "جدول يدوي",
  "annex02.ptr.capitalTotal": "إجمالي رأس مال الشركة",
  "annex02.ptr.empty": "لا يوجد شركاء بعد.",
  "annex02.ptr.partners": "الشركاء",
  "annex02.ptr.allocated": "الربح المخصص",
  "annex02.ptr.withdrawals": "السحوبات",
  "annex02.ptr.outstanding": "المستحق للشريك",
  "annex02.ptr.ownershipPct": "الملكية",
  "annex02.ptr.capital": "رأس المال",
  "annex02.ptr.earnings": "أرباح الشريك",
  "annex02.ptr.treasury": "حساب الخزينة",
  "annex02.ptr.treasuryNone": "بدون ترحيل صندوق/بنك",
  "annex02.ptr.cashbox": "صندوق",
  "annex02.ptr.bank": "بنك",
  "annex02.ptr.currency": "العملة",
  "annex02.ptr.distribute": "تسجيل توزيع معتمد",
  "annex02.ptr.distributable": "الربح القابل للتوزيع",
  "annex02.ptr.suggestedProfit": "مقترح (تقدير إجمالي)",
  "annex02.ptr.suggestedProfitHint":
    "تقدير من المبيعات × تكلفة الكتالوج — ليس صافي ربح محاسبي. اعتمد مبلغًا صريحًا للتوزيع.",
  "annex02.ptr.fiscalYear": "السنة المالية",
  "annex02.ptr.openDetails": "فتح التفاصيل",
  "annex02.ptr.back": "العودة للشركاء",
  "annex02.ptr.notFound": "الشريك غير موجود.",
  "annex02.ptr.tab.overview": "نظرة عامة",
  "annex02.ptr.tab.contributions": "المساهمات",
  "annex02.ptr.tab.statement": "كشف الحساب",
  "annex02.ptr.tab.earnings": "الأرباح",
  "annex02.ptr.tab.withdrawals": "السحوبات",
  "annex02.ptr.tab.activity": "النشاط",
  "annex02.ptr.stmt.opening": "افتتاحي",
  "annex02.ptr.stmt.closing": "ختامي",
  "annex02.ptr.masked": "مقيّد",
  "annex02.ptr.partner": "الشريك",
  "annex02.ptr.status": "الحالة",
  "annex02.apw.title": "الموافقات",
  "annex02.apw.hint": "قواعد وطلبات الموافقة (TA2-APW).",
  "annex02.apw.feHonesty":
    "سير عمل واجهة فقط — إرشاد محلي وليس RBAC مقاومًا للعبث (CR-AUTH-01).",
  "annex02.apw.ruleCode": "رمز القاعدة",
  "annex02.apw.operation": "العملية",
  "annex02.apw.threshold": "الحد",
  "annex02.apw.createRule": "إضافة قاعدة",
  "annex02.apw.pending": "طلبات معلّقة",
  "annex02.apw.status": "الحالة",
  "annex02.apw.empty": "لا توجد قواعد موافقة بعد.",
};

export function ta2(locale: Locale, key: Annex02Key): string {
  return (locale === "ar" ? AR : EN)[key] ?? EN[key] ?? key;
}