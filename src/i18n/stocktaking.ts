import type { Locale } from "@/types/i18n";

export type StocktakingKey =
  | "stk.title"
  | "stk.create"
  | "stk.search"
  | "stk.empty"
  | "stk.loading"
  | "stk.resultCount"
  | "stk.col.number"
  | "stk.col.warehouse"
  | "stk.col.kind"
  | "stk.col.status"
  | "stk.col.progress"
  | "stk.col.created"
  | "stk.col.variance"
  | "stk.kind.periodic"
  | "stk.kind.surprise"
  | "stk.status.draft"
  | "stk.status.in_progress"
  | "stk.status.counting_completed"
  | "stk.status.submitted"
  | "stk.status.approved"
  | "stk.status.applying"
  | "stk.status.applied"
  | "stk.status.cancelled"
  | "stk.status.failed"
  | "stk.filter.allKinds"
  | "stk.filter.allStatuses"
  | "stk.createTitle"
  | "stk.step.kind"
  | "stk.step.warehouse"
  | "stk.step.scope"
  | "stk.scope.ledger_all"
  | "stk.scope.selected"
  | "stk.scope.hintLedger"
  | "stk.scope.hintSelected"
  | "stk.scope.warnUnavailable"
  | "stk.scope.category"
  | "stk.scope.manufacturer"
  | "stk.scope.allCategories"
  | "stk.scope.allManufacturers"
  | "stk.notes"
  | "stk.createConfirm"
  | "stk.toast.created"
  | "stk.toast.counted"
  | "stk.toast.completed"
  | "stk.toast.submitted"
  | "stk.toast.approved"
  | "stk.toast.applied"
  | "stk.toast.cancelled"
  | "stk.toast.recount"
  | "stk.toast.error"
  | "stk.detail.notFound"
  | "stk.detail.back"
  | "stk.detail.count"
  | "stk.detail.review"
  | "stk.detail.activity"
  | "stk.detail.systemQty"
  | "stk.detail.physicalQty"
  | "stk.detail.variance"
  | "stk.detail.variancePct"
  | "stk.detail.estValue"
  | "stk.detail.estValueNote"
  | "stk.detail.unit"
  | "stk.detail.baseline"
  | "stk.detail.baseline.ledger"
  | "stk.detail.baseline.unavailable"
  | "stk.detail.uncounted"
  | "stk.detail.counted"
  | "stk.detail.searchLines"
  | "stk.detail.original"
  | "stk.detail.recount"
  | "stk.line.not_counted"
  | "stk.line.counted"
  | "stk.line.recount_required"
  | "stk.line.under_review"
  | "stk.line.approved"
  | "stk.filter.lines.all"
  | "stk.filter.lines.uncounted"
  | "stk.filter.lines.counted"
  | "stk.filter.lines.variance"
  | "stk.filter.lines.positive"
  | "stk.filter.lines.negative"
  | "stk.filter.lines.zero"
  | "stk.filter.lines.recount"
  | "stk.action.start"
  | "stk.action.completeCount"
  | "stk.action.submit"
  | "stk.action.approve"
  | "stk.action.apply"
  | "stk.action.cancel"
  | "stk.action.retryApply"
  | "stk.action.recount"
  | "stk.action.acceptLine"
  | "stk.action.saveRecount"
  | "stk.action.exportVariance"
  | "stk.confirm.submit"
  | "stk.confirm.approve"
  | "stk.confirm.apply"
  | "stk.confirm.cancel"
  | "stk.confirm.complete"
  | "stk.summary.total"
  | "stk.summary.counted"
  | "stk.summary.uncounted"
  | "stk.summary.matching"
  | "stk.summary.shortage"
  | "stk.summary.surplus"
  | "stk.summary.unavailable"
  | "stk.summary.completion"
  | "stk.summary.posted"
  | "stk.approveNote"
  | "stk.applyNote"
  | "stk.demoPersist"
  | "stk.import"
  | "stk.export"
  | "stk.importUnavailable"
  | "stk.toast.exported"
  | "stk.filter.allWarehouses"
  | "stk.close"
  | "stk.col.item"
  | "stk.confirm.ok"
  | "stk.recount.reason"
  | "stk.activity.empty"
  | "stk.activity.localNote"
  | "stk.ops.active"
  | "stk.ops.completed"
  | "stk.ops.review"
  | "stk.ops.unresolved"
  | "stk.ops.posted"
  | "stk.recon.title"
  | "stk.recon.snapshot"
  | "stk.recon.movements"
  | "stk.recon.expected"
  | "stk.recon.physical"
  | "stk.recon.finalAdj"
  | "stk.recon.blocked"
  | "stk.recon.empty"
  | "stk.link.warehouse"
  | "stk.link.movement"
  | "stk.toast.started"
  | "stk.recon.live"
  | "stk.recon.lines"
  | "stk.recon.none"
  | "stk.apply.pending"
  | "stk.apply.applied"
  | "stk.apply.skipped"
  | "stk.apply.failed"
  | "stk.empty.lines"
  | "stk.page.prev"
  | "stk.page.next"
  | "stk.step.back"
  | "stk.step.next"
  | "stk.aria.search"
  | "stk.aria.warehouse"
  | "stk.aria.kind"
  | "stk.aria.status"
  | "stk.aria.lineFilter"
  | "stk.aria.physicalQty"
  | "stk.aria.tabs"
  | "stk.error.generic"
  | "stk.error.uncounted-lines"
  | "stk.error.empty-scope"
  | "stk.error.inactive-warehouse"
  | "stk.error.invalid-qty"
  | "stk.error.unresolved-recounts"
  | "stk.error.incomplete-counts"
  | "stk.error.not-found"
  | "stk.error.invalid-transition"
  | "stk.error.session-immutable"
  | "stk.mov.receipt"
  | "stk.mov.issue"
  | "stk.mov.transfer_out"
  | "stk.mov.transfer_in"
  | "stk.mov.adjustment"
  | "stk.dash.title"
  | "stk.dash.viewReports"
  | "stk.dash.active"
  | "stk.dash.inProgress"
  | "stk.dash.underReview"
  | "stk.dash.completed"
  | "stk.dash.unresolvedSessions"
  | "stk.dash.countedItems"
  | "stk.dash.positiveVariance"
  | "stk.dash.negativeVariance"
  | "stk.dash.postedAdjustments"
  | "stk.dash.lastDate";

const en: Record<StocktakingKey, string> = {
  "stk.title": "Stocktaking",
  "stk.create": "New stocktaking",
  "stk.search": "Search by number or warehouse",
  "stk.empty": "No stocktaking sessions yet.",
  "stk.resultCount": "{count} sessions",
  "stk.loading": "Loading…",
  "stk.col.number": "Session",
  "stk.col.warehouse": "Warehouse",
  "stk.col.kind": "Type",
  "stk.col.status": "Status",
  "stk.col.progress": "Progress",
  "stk.col.created": "Created",
  "stk.col.variance": "Variance",
  "stk.kind.periodic": "Periodic",
  "stk.kind.surprise": "Surprise",
  "stk.status.draft": "Draft",
  "stk.status.in_progress": "In progress",
  "stk.status.counting_completed": "Counting completed",
  "stk.status.submitted": "Under review",
  "stk.status.approved": "Approved",
  "stk.status.applying": "Posting",
  "stk.status.applied": "Posted",
  "stk.status.cancelled": "Cancelled",
  "stk.status.failed": "Recovery required",
  "stk.filter.allKinds": "All types",
  "stk.filter.allStatuses": "All statuses",
  "stk.createTitle": "Create stocktaking",
  "stk.step.kind": "Type",
  "stk.step.warehouse": "Warehouse",
  "stk.step.scope": "Scope",
  "stk.scope.ledger_all": "All ledger-backed items in warehouse",
  "stk.scope.selected": "Selected items",
  "stk.scope.hintLedger":
    "Only items with warehouse ledger rows are included. Catalog-demo quantities are never used as the system baseline.",
  "stk.scope.hintSelected":
    "Items without a ledger row are included as unavailable baseline and cannot be reconciled until they have ledger stock.",
  "stk.scope.warnUnavailable":
    "Some selected items have no ledger baseline.",
  "stk.scope.category": "Category",
  "stk.scope.manufacturer": "Manufacturer",
  "stk.scope.allCategories": "All categories",
  "stk.scope.allManufacturers": "All manufacturers",
  "stk.notes": "Notes",
  "stk.createConfirm": "Create session",
  "stk.toast.created": "Stocktaking session created.",
  "stk.toast.counted": "Count saved.",
  "stk.toast.completed": "Counting marked complete.",
  "stk.toast.submitted": "Session submitted for review.",
  "stk.toast.approved": "Session approved (frontend-local).",
  "stk.toast.applied": "Adjustments posted.",
  "stk.toast.cancelled": "Session cancelled.",
  "stk.toast.recount": "Recount updated.",
  "stk.toast.error": "Could not complete the action.",
  "stk.detail.notFound": "Stocktaking session not found.",
  "stk.detail.back": "Back to list",
  "stk.detail.count": "Physical count",
  "stk.detail.review": "Variance review",
  "stk.detail.activity": "Activity",
  "stk.detail.systemQty": "System snapshot",
  "stk.detail.physicalQty": "Physical qty",
  "stk.detail.variance": "Variance",
  "stk.detail.variancePct": "Variance %",
  "stk.detail.estValue": "Est. variance (USD)",
  "stk.detail.estValueNote":
    "Estimated from catalog cost — not accounting-confirmed valuation.",
  "stk.detail.unit": "Unit",
  "stk.detail.baseline": "Baseline",
  "stk.detail.baseline.ledger": "Ledger",
  "stk.detail.baseline.unavailable": "Unavailable",
  "stk.detail.uncounted": "Uncounted",
  "stk.detail.counted": "Counted",
  "stk.detail.searchLines": "Search lines",
  "stk.detail.original": "Original count",
  "stk.detail.recount": "Recount",
  "stk.line.not_counted": "Not counted",
  "stk.line.counted": "Counted",
  "stk.line.recount_required": "Recount required",
  "stk.line.under_review": "Under review",
  "stk.line.approved": "Approved",
  "stk.filter.lines.all": "All lines",
  "stk.filter.lines.uncounted": "Uncounted",
  "stk.filter.lines.counted": "Counted",
  "stk.filter.lines.variance": "With variance",
  "stk.filter.lines.positive": "Positive variance",
  "stk.filter.lines.negative": "Negative variance",
  "stk.filter.lines.zero": "Zero variance",
  "stk.filter.lines.recount": "Recount required",
  "stk.action.start": "Start counting",
  "stk.action.completeCount": "Complete counting",
  "stk.action.submit": "Submit for review",
  "stk.action.approve": "Approve",
  "stk.action.apply": "Post adjustments",
  "stk.action.cancel": "Cancel session",
  "stk.action.retryApply": "Retry post",
  "stk.action.recount": "Request recount",
  "stk.action.acceptLine": "Accept count",
  "stk.action.saveRecount": "Save recount",
  "stk.action.exportVariance": "Export variance CSV",
  "stk.confirm.submit": "Submit this count for review?",
  "stk.confirm.approve":
    "Approve this session? Approval is frontend-local only — not server RBAC.",
  "stk.confirm.apply":
    "Post inventory adjustments for reconciled variances? This changes warehouse balances.",
  "stk.confirm.cancel": "Cancel this stocktaking session?",
  "stk.confirm.complete": "Mark counting complete for all ledger lines?",
  "stk.summary.total": "In scope",
  "stk.summary.counted": "Counted",
  "stk.summary.uncounted": "Uncounted",
  "stk.summary.matching": "Matching",
  "stk.summary.shortage": "Shortage",
  "stk.summary.surplus": "Surplus",
  "stk.summary.unavailable": "No baseline",
  "stk.summary.completion": "Complete",
  "stk.summary.posted": "Posted adj.",
  "stk.approveNote":
    "Approval is stamped for the demo session user. It is not multi-user authorization.",
  "stk.applyNote":
    "Each line posts an idempotent ledger adjustment after snapshot reconciliation. Not a database transaction.",
  "stk.demoPersist":
    "Browser-local stocktaking data. Not multi-user. Not a production database.",
  "stk.import": "Import",
  "stk.export": "Export",
  "stk.importUnavailable":
    "Bulk stocktaking import is not available in this frontend build.",
  "stk.toast.exported": "Export ready.",
  "stk.filter.allWarehouses": "All warehouses",
  "stk.close": "Close",
  "stk.col.item": "Item",
  "stk.confirm.ok": "Confirm",
  "stk.recount.reason": "Recount reason",
  "stk.activity.empty": "No activity events for this session yet.",
  "stk.activity.localNote":
    "Frontend activity feed only — not a server-secured audit log.",
  "stk.ops.active": "Active sessions",
  "stk.ops.completed": "Posted sessions",
  "stk.ops.review": "Under review",
  "stk.ops.unresolved": "Unresolved variances",
  "stk.ops.posted": "Posted adjustments",
  "stk.recon.title": "Reconciliation",
  "stk.recon.snapshot": "Snapshot qty",
  "stk.recon.movements": "Post-snapshot movements",
  "stk.recon.expected": "Expected current",
  "stk.recon.physical": "Physical count",
  "stk.recon.finalAdj": "Final adjustment",
  "stk.recon.blocked": "Posting blocked — reconciliation unreliable",
  "stk.recon.empty": "No post-snapshot movements for this line.",
  "stk.link.warehouse": "Warehouse",
  "stk.link.movement": "Ledger movement",
  "stk.toast.started": "Counting started.",
  "stk.recon.live": "Live qty",
  "stk.recon.lines": "variance lines",
  "stk.recon.none": "No variance lines to reconcile.",
  "stk.apply.pending": "Pending",
  "stk.apply.applied": "Posted",
  "stk.apply.skipped": "Skipped",
  "stk.apply.failed": "Failed",
  "stk.empty.lines": "No lines match the current filter.",
  "stk.page.prev": "Previous",
  "stk.page.next": "Next",
  "stk.step.back": "Back",
  "stk.step.next": "Next",
  "stk.aria.search": "Search stocktaking",
  "stk.aria.warehouse": "Filter by warehouse",
  "stk.aria.kind": "Filter by type",
  "stk.aria.status": "Filter by status",
  "stk.aria.lineFilter": "Filter count lines",
  "stk.aria.physicalQty": "Physical quantity",
  "stk.aria.tabs": "Stocktaking detail tabs",
  "stk.error.generic": "Could not complete the action.",
  "stk.error.uncounted-lines": "Count all ledger lines first.",
  "stk.error.empty-scope": "No items in scope.",
  "stk.error.inactive-warehouse": "Warehouse is inactive.",
  "stk.error.invalid-qty": "Quantity must be zero or greater.",
  "stk.error.unresolved-recounts": "Resolve recounts first.",
  "stk.error.incomplete-counts": "Some ledger lines are uncounted.",
  "stk.error.not-found": "Session not found.",
  "stk.error.invalid-transition": "This action is not allowed in the current status.",
  "stk.error.session-immutable": "This session can no longer be edited.",
  "stk.mov.receipt": "Receipt",
  "stk.mov.issue": "Issue",
  "stk.mov.transfer_out": "Transfer out",
  "stk.mov.transfer_in": "Transfer in",
  "stk.mov.adjustment": "Adjustment",
  "stk.dash.title": "Stocktaking",
  "stk.dash.viewReports": "Reports",
  "stk.dash.active": "Active sessions",
  "stk.dash.inProgress": "In progress",
  "stk.dash.underReview": "Under review",
  "stk.dash.completed": "Completed",
  "stk.dash.unresolvedSessions": "Unresolved variance sessions",
  "stk.dash.countedItems": "Items counted",
  "stk.dash.positiveVariance": "Positive variance items",
  "stk.dash.negativeVariance": "Negative variance items",
  "stk.dash.postedAdjustments": "Posted adjustments",
  "stk.dash.lastDate": "Last stocktaking",
};

const ar: Record<StocktakingKey, string> = {
  "stk.title": "الجرد",
  "stk.create": "جرد جديد",
  "stk.search": "بحث بالرقم أو المخزن",
  "stk.empty": "لا توجد جلسات جرد بعد.",
  "stk.resultCount": "{count} جلسة",
  "stk.loading": "جاري التحميل…",
  "stk.col.number": "الجلسة",
  "stk.col.warehouse": "المخزن",
  "stk.col.kind": "النوع",
  "stk.col.status": "الحالة",
  "stk.col.progress": "التقدم",
  "stk.col.created": "الإنشاء",
  "stk.col.variance": "الفروقات",
  "stk.kind.periodic": "دوري",
  "stk.kind.surprise": "مفاجئ",
  "stk.status.draft": "مسودة",
  "stk.status.in_progress": "قيد التنفيذ",
  "stk.status.counting_completed": "اكتمل العد",
  "stk.status.submitted": "قيد المراجعة",
  "stk.status.approved": "معتمد",
  "stk.status.applying": "جاري الترحيل",
  "stk.status.applied": "مُرحَّل",
  "stk.status.cancelled": "ملغى",
  "stk.status.failed": "يتطلب استعادة",
  "stk.filter.allKinds": "كل الأنواع",
  "stk.filter.allStatuses": "كل الحالات",
  "stk.createTitle": "إنشاء جلسة جرد",
  "stk.step.kind": "النوع",
  "stk.step.warehouse": "المخزن",
  "stk.step.scope": "النطاق",
  "stk.scope.ledger_all": "كل أصناف الدفتر في المخزن",
  "stk.scope.selected": "أصناف محددة",
  "stk.scope.hintLedger":
    "يُدرج فقط ما له صفوف دفتر مخزني. كميات العرض التجريبية في الكتالوج لا تُستخدم كرصيد نظام.",
  "stk.scope.hintSelected":
    "الأصناف بلا صف دفتر تُدرج كأساس غير متاح ولا تُسوّى حتى يوجد رصيد دفتري.",
  "stk.scope.warnUnavailable":
    "بعض الأصناف المحددة بلا أساس دفتري.",
  "stk.scope.category": "الفئة",
  "stk.scope.manufacturer": "الشركة المصنعة",
  "stk.scope.allCategories": "كل الفئات",
  "stk.scope.allManufacturers": "كل المصنّعين",
  "stk.notes": "ملاحظات",
  "stk.createConfirm": "إنشاء الجلسة",
  "stk.toast.created": "تم إنشاء جلسة الجرد.",
  "stk.toast.counted": "تم حفظ العد.",
  "stk.toast.completed": "تم تعليم اكتمال العد.",
  "stk.toast.submitted": "تم إرسال الجلسة للمراجعة.",
  "stk.toast.approved": "تم اعتماد الجلسة (محلي).",
  "stk.toast.applied": "تم ترحيل التسويات.",
  "stk.toast.cancelled": "تم إلغاء الجلسة.",
  "stk.toast.recount": "تم تحديث إعادة العد.",
  "stk.toast.error": "تعذر إكمال الإجراء.",
  "stk.detail.notFound": "جلسة الجرد غير موجودة.",
  "stk.detail.back": "العودة للقائمة",
  "stk.detail.count": "العد الفعلي",
  "stk.detail.review": "مراجعة الفروقات",
  "stk.detail.activity": "النشاط",
  "stk.detail.systemQty": "لقطة النظام",
  "stk.detail.physicalQty": "الكمية الفعلية",
  "stk.detail.variance": "الفرق",
  "stk.detail.variancePct": "نسبة الفرق",
  "stk.detail.estValue": "فرق تقديري (USD)",
  "stk.detail.estValueNote":
    "تقدير من تكلفة الكتالوج — ليس تقييمًا محاسبيًا مؤكدًا.",
  "stk.detail.unit": "الوحدة",
  "stk.detail.baseline": "الأساس",
  "stk.detail.baseline.ledger": "دفتر",
  "stk.detail.baseline.unavailable": "غير متاح",
  "stk.detail.uncounted": "غير معدود",
  "stk.detail.counted": "معدود",
  "stk.detail.searchLines": "بحث في البنود",
  "stk.detail.original": "العد الأصلي",
  "stk.detail.recount": "إعادة العد",
  "stk.line.not_counted": "غير معدود",
  "stk.line.counted": "معدود",
  "stk.line.recount_required": "مطلوب إعادة عد",
  "stk.line.under_review": "قيد المراجعة",
  "stk.line.approved": "معتمد",
  "stk.filter.lines.all": "كل البنود",
  "stk.filter.lines.uncounted": "غير معدود",
  "stk.filter.lines.counted": "معدود",
  "stk.filter.lines.variance": "بفروقات",
  "stk.filter.lines.positive": "فرق موجب",
  "stk.filter.lines.negative": "فرق سالب",
  "stk.filter.lines.zero": "فرق صفري",
  "stk.filter.lines.recount": "مطلوب إعادة عد",
  "stk.action.start": "بدء العد",
  "stk.action.completeCount": "إكمال العد",
  "stk.action.submit": "إرسال للمراجعة",
  "stk.action.approve": "اعتماد",
  "stk.action.apply": "ترحيل التسويات",
  "stk.action.cancel": "إلغاء الجلسة",
  "stk.action.retryApply": "إعادة الترحيل",
  "stk.action.recount": "طلب إعادة عد",
  "stk.action.acceptLine": "قبول العد",
  "stk.action.saveRecount": "حفظ إعادة العد",
  "stk.action.exportVariance": "تصدير فروقات CSV",
  "stk.confirm.submit": "إرسال هذا العد للمراجعة؟",
  "stk.confirm.approve":
    "اعتماد هذه الجلسة؟ الاعتماد محلي في الواجهة فقط — ليس صلاحيات خادم.",
  "stk.confirm.apply":
    "ترحيل تسويات المخزون للفروقات بعد المطابقة؟ سيُغيّر أرصدة المخزن.",
  "stk.confirm.cancel": "إلغاء جلسة الجرد؟",
  "stk.confirm.complete": "تعليم اكتمال العد لكل بنود الدفتر؟",
  "stk.summary.total": "ضمن النطاق",
  "stk.summary.counted": "معدود",
  "stk.summary.uncounted": "غير معدود",
  "stk.summary.matching": "مطابق",
  "stk.summary.shortage": "نقص",
  "stk.summary.surplus": "زيادة",
  "stk.summary.unavailable": "بلا أساس",
  "stk.summary.completion": "الاكتمال",
  "stk.summary.posted": "تسويات مُرحّلة",
  "stk.approveNote":
    "يُسجَّل الاعتماد لمستخدم الجلسة التجريبي. ليس تفويضًا متعدد المستخدمين.",
  "stk.applyNote":
    "كل بند يرحّل تسوية دفترية غير قابلة للتكرار بعد مطابقة اللقطة. ليست معاملة قاعدة بيانات.",
  "stk.demoPersist":
    "بيانات جرد محلية في المتصفح. ليست متعددة المستخدمين وليست قاعدة إنتاج.",
  "stk.import": "استيراد",
  "stk.export": "تصدير",
  "stk.importUnavailable":
    "استيراد الجرد بالجملة غير متاح في هذا البناء الواجهي.",
  "stk.toast.exported": "التصدير جاهز.",
  "stk.filter.allWarehouses": "كل المخازن",
  "stk.close": "إغلاق",
  "stk.col.item": "الصنف",
  "stk.confirm.ok": "تأكيد",
  "stk.recount.reason": "سبب إعادة العد",
  "stk.activity.empty": "لا توجد أحداث نشاط لهذه الجلسة بعد.",
  "stk.activity.localNote":
    "سجل نشاط واجهي فقط — ليس تدقيقًا مؤمَّنًا على الخادم.",
  "stk.ops.active": "جلسات نشطة",
  "stk.ops.completed": "جلسات مُرحّلة",
  "stk.ops.review": "قيد المراجعة",
  "stk.ops.unresolved": "فروقات غير محسومة",
  "stk.ops.posted": "تسويات مُرحّلة",
  "stk.recon.title": "المطابقة",
  "stk.recon.snapshot": "كمية اللقطة",
  "stk.recon.movements": "حركات بعد اللقطة",
  "stk.recon.expected": "الرصيد المتوقع",
  "stk.recon.physical": "العد الفعلي",
  "stk.recon.finalAdj": "التسوية النهائية",
  "stk.recon.blocked": "الترحيل موقوف — المطابقة غير موثوقة",
  "stk.recon.empty": "لا توجد حركات بعد اللقطة لهذا البند.",
  "stk.link.warehouse": "المخزن",
  "stk.link.movement": "حركة الدفتر",
  "stk.toast.started": "بدأ العد.",
  "stk.recon.live": "الرصيد الحالي",
  "stk.recon.lines": "بنود بفروقات",
  "stk.recon.none": "لا توجد بنود فروقات للمطابقة.",
  "stk.apply.pending": "قيد الانتظار",
  "stk.apply.applied": "مُرحَّل",
  "stk.apply.skipped": "متخطى",
  "stk.apply.failed": "فشل",
  "stk.empty.lines": "لا توجد بنود مطابقة للفلتر الحالي.",
  "stk.page.prev": "السابق",
  "stk.page.next": "التالي",
  "stk.step.back": "رجوع",
  "stk.step.next": "التالي",
  "stk.aria.search": "بحث الجرد",
  "stk.aria.warehouse": "تصفية بالمخزن",
  "stk.aria.kind": "تصفية بالنوع",
  "stk.aria.status": "تصفية بالحالة",
  "stk.aria.lineFilter": "تصفية بنود العد",
  "stk.aria.physicalQty": "الكمية الفعلية",
  "stk.aria.tabs": "تبويبات تفاصيل الجرد",
  "stk.error.generic": "تعذر إكمال الإجراء.",
  "stk.error.uncounted-lines": "أكمل عد كل بنود الدفتر أولاً.",
  "stk.error.empty-scope": "لا توجد أصناف ضمن النطاق.",
  "stk.error.inactive-warehouse": "المخزن غير نشط.",
  "stk.error.invalid-qty": "الكمية يجب أن تكون صفرًا أو أكثر.",
  "stk.error.unresolved-recounts": "احسم طلبات إعادة العد أولاً.",
  "stk.error.incomplete-counts": "بعض بنود الدفتر غير معدودة.",
  "stk.error.not-found": "الجلسة غير موجودة.",
  "stk.error.invalid-transition": "هذا الإجراء غير مسموح في الحالة الحالية.",
  "stk.error.session-immutable": "لم يعد يمكن تعديل هذه الجلسة.",
  "stk.mov.receipt": "استلام",
  "stk.mov.issue": "صرف",
  "stk.mov.transfer_out": "تحويل صادر",
  "stk.mov.transfer_in": "تحويل وارد",
  "stk.mov.adjustment": "تسوية",
  "stk.dash.title": "الجرد",
  "stk.dash.viewReports": "التقارير",
  "stk.dash.active": "جلسات نشطة",
  "stk.dash.inProgress": "قيد التنفيذ",
  "stk.dash.underReview": "قيد المراجعة",
  "stk.dash.completed": "مكتملة",
  "stk.dash.unresolvedSessions": "جلسات بفروقات غير محسومة",
  "stk.dash.countedItems": "أصناف معدودة",
  "stk.dash.positiveVariance": "فروقات موجبة",
  "stk.dash.negativeVariance": "فروقات سالبة",
  "stk.dash.postedAdjustments": "تسويات مُرحّلة",
  "stk.dash.lastDate": "آخر جرد",
};

export function tst(locale: Locale, key: StocktakingKey): string {
  return (locale === "ar" ? ar : en)[key];
}
