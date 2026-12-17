import type { Locale } from "@/types/i18n";

export type SettingsKey =
  | "set.company.title"
  | "set.company.hint"
  | "set.company.nameEn"
  | "set.company.nameAr"
  | "set.company.addressEn"
  | "set.company.addressAr"
  | "set.company.phone"
  | "set.company.email"
  | "set.company.taxId"
  | "set.company.logoNote"
  | "set.company.saved"
  | "set.doc.title"
  | "set.doc.hint"
  | "set.doc.kind.po"
  | "set.doc.kind.gr"
  | "set.doc.kind.invoice"
  | "set.doc.kind.quotation"
  | "set.doc.kind.return"
  | "set.doc.kind.shipment"
  | "set.doc.prefix"
  | "set.doc.next"
  | "set.doc.pad"
  | "set.doc.preview"
  | "set.doc.saved"
  | "set.lang.title"
  | "set.lang.hint"
  | "set.lang.shellNote"
  | "set.lang.preferenceNote"
  | "set.lang.useHeader"
  | "set.users.title"
  | "set.users.hint"
  | "set.users.syncNote"
  | "set.users.add"
  | "set.users.email"
  | "set.users.nameEn"
  | "set.users.nameAr"
  | "set.users.role"
  | "set.users.phone"
  | "set.users.status"
  | "set.users.pendingSync"
  | "set.users.browserLocal"
  | "set.users.rolePreviewNote"
  | "set.users.serverId"
  | "set.users.empty"
  | "set.users.saved"
  | "set.users.duplicateEmail"
  | "set.users.cannotDisableDemo"
  | "set.role.admin"
  | "set.role.warehouse_manager"
  | "set.role.warehouse_employee"
  | "set.role.sales"
  | "set.role.accounts"
  | "set.role.purchasing"
  | "set.role.readonly"
  | "set.hw.title"
  | "set.hw.banner"
  | "set.hw.hint"
  | "set.hw.scanner"
  | "set.hw.printer"
  | "set.hw.scale"
  | "set.hw.drawer"
  | "set.hw.notes"
  | "set.hw.nonOperational"
  | "set.hw.saved"
  | "set.backup.title"
  | "set.backup.hint"
  | "set.backup.browserOnly"
  | "set.backup.export"
  | "set.backup.import"
  | "set.backup.exported"
  | "set.backup.importConfirm"
  | "set.backup.importConfirmBody"
  | "set.backup.importSuccess"
  | "set.backup.importFailed"
  | "set.backup.invalidFile"
  | "set.backup.invalidValues"
  | "set.backup.keyCount"
  | "set.demo.title"
  | "set.demo.body"
  | "set.demo.enter"
  | "set.demo.enterConfirm"
  | "set.demo.enterConfirmBody"
  | "set.demo.demoBody"
  | "set.demo.exit"
  | "set.demo.exitConfirm"
  | "set.demo.exitConfirmBody"
  | "set.demo.willDiscard"
  | "set.demo.willKeep"
  | "set.demo.exitDone"
  | "set.demo.banner"
  | "set.demo.bannerAction"
  | "set.demo.legacyBanner"
  | "set.demo.legacyAction"
  | "set.demo.legacyTitle"
  | "set.demo.legacyBody"
  | "set.demo.legacyClean"
  | "set.demo.legacyConfirm"
  | "set.demo.legacyConfirmBody"
  | "set.demo.legacyDone"
  | "set.demo.linked"
  | "set.demo.stockConsumed"
  | "set.demo.cashConsumed"
  | "set.demo.failed"
  | "set.quarantine.title"
  | "set.quarantine.body"
  | "set.quarantine.here"
  | "set.quarantine.blocked"
  | "set.quarantine.review"
  | "set.activity.unsaved"
  | "set.demo.backupDisabled"
  | "set.demo.rec.salesInvoices"
  | "set.demo.rec.salesReturns"
  | "set.demo.rec.receiptsPayments"
  | "set.demo.rec.importShipments"
  | "set.demo.rec.purchaseOrders"
  | "set.demo.rec.purchaseInvoices";

const en: Record<SettingsKey, string> = {
  "set.company.title": "Company profile",
  "set.company.hint": "Legal identity shown on documents (browser-local until server sync).",
  "set.company.nameEn": "Name (English)",
  "set.company.nameAr": "Name (Arabic)",
  "set.company.addressEn": "Address (English)",
  "set.company.addressAr": "Address (Arabic)",
  "set.company.phone": "Phone",
  "set.company.email": "Email",
  "set.company.taxId": "Tax ID",
  "set.company.logoNote":
    "Logo uses the official file at /brand/azzam-marine-logo.png — uploads are not enabled in this phase.",
  "set.company.saved": "Company profile saved.",
  "set.doc.title": "Document numbering",
  "set.doc.hint":
    "Prefixes and next sequence for operational documents. Existing modules still use their current generators until wired.",
  "set.doc.kind.po": "Purchase order",
  "set.doc.kind.gr": "Goods receipt",
  "set.doc.kind.invoice": "Sales invoice",
  "set.doc.kind.quotation": "Quotation",
  "set.doc.kind.return": "Sales return",
  "set.doc.kind.shipment": "Import shipment",
  "set.doc.prefix": "Prefix",
  "set.doc.next": "Next sequence",
  "set.doc.pad": "Sequence width",
  "set.doc.preview": "Preview",
  "set.doc.saved": "Document numbering saved.",
  "set.lang.title": "Languages",
  "set.lang.hint": "Interface language is controlled by the shell — not a second language system.",
  "set.lang.shellNote":
    "Use the language control in the top bar. Your choice is stored in preferences and applied before paint via the preference store.",
  "set.lang.preferenceNote":
    "Arabic enables RTL layout; English enables LTR. Both use the same translation dictionaries.",
  "set.lang.useHeader": "Switch language from the header",
  "set.users.title": "Users & roles",
  "set.users.hint":
    "Directory for annex roles — stored in this browser until user APIs are connected.",
  "set.users.syncNote":
    "Users and roles are stored in this browser only. Role selection previews annex navigation — it does not enforce server permissions.",
  "set.users.add": "Add user",
  "set.users.email": "Email",
  "set.users.nameEn": "Name (English)",
  "set.users.nameAr": "Name (Arabic)",
  "set.users.role": "Role",
  "set.users.phone": "Phone",
  "set.users.status": "Status",
  "set.users.pendingSync": "Browser-local only",
  "set.users.browserLocal": "Browser-local",
  "set.users.rolePreviewNote": "Roles preview nav for this session. Server RBAC requires CR-AUTH-01.",
  "set.users.serverId": "Server user ID",
  "set.users.empty": "No users yet.",
  "set.users.saved": "User saved.",
  "set.users.duplicateEmail": "Email already used.",
  "set.users.cannotDisableDemo": "Demo session user cannot be disabled.",
  "set.role.admin": "Administrator",
  "set.role.warehouse_manager": "Warehouse manager",
  "set.role.warehouse_employee": "Warehouse employee",
  "set.role.sales": "Sales",
  "set.role.accounts": "Accounts",
  "set.role.purchasing": "Purchasing",
  "set.role.readonly": "Read-only",
  "set.hw.title": "Hardware integration",
  "set.hw.banner": "Not connected — annex hardware integration pending.",
  "set.hw.hint":
    "Values below are saved locally for planning only. No devices are contacted from this UI.",
  "set.hw.scanner": "Barcode scanner model",
  "set.hw.printer": "Label printer host / IP",
  "set.hw.scale": "Scale COM port",
  "set.hw.drawer": "Cash drawer (planned)",
  "set.hw.notes": "Notes",
  "set.hw.nonOperational": "Non-operational",
  "set.hw.saved": "Hardware draft saved (not connected).",
  "set.backup.title": "Backup & restore",
  "set.backup.hint":
    "Export and import browser localStorage as an Excel CSV spreadsheet — not a server or database backup. Legacy JSON backups still import.",
  "set.backup.browserOnly":
    "Server SQLite data (when deployed) is separate. Use this page only for demo browser state.",
  "set.backup.export": "Export Excel",
  "set.backup.import": "Import Excel",
  "set.backup.exported": "Browser backup spreadsheet downloaded.",
  "set.backup.importConfirm": "Restore browser data?",
  "set.backup.importConfirmBody":
    "This replaces the data saved in this browser with the file: records added after the backup are removed. Continue?",
  "set.backup.importSuccess": "Browser backup restored — reload recommended.",
  "set.backup.importFailed": "Import failed — no changes applied.",
  "set.backup.invalidFile": "Invalid backup file.",
  "set.backup.invalidValues": "Invalid backup file: {n} data sets are damaged ({keys}). Nothing was restored.",
  "set.backup.keyCount": "Keys in file",
  "set.demo.title":
    "Demo data",
  "set.demo.body":
    "Opens a separate demo workspace with sample invoices, shipments, stock and cash/bank balances. Your real records are not read, changed or shown while the demo is open.",
  "set.demo.enter":
    "Open demo workspace",
  "set.demo.enterConfirm":
    "Open demo workspace?",
  "set.demo.enterConfirmBody":
    "The app reloads into a separate demo workspace. Everything shown or entered there is demo data and is discarded on exit. Your real data stays untouched and returns when you exit.",
  "set.demo.demoBody":
    "You are in the demo workspace. Records here are samples kept apart from your real data.",
  "set.demo.exit":
    "Exit demo workspace",
  "set.demo.exitConfirm":
    "Exit demo workspace?",
  "set.demo.exitConfirmBody":
    "All demo data, including anything entered in the demo workspace, is discarded. Your real records are kept unchanged:",
  "set.demo.willDiscard":
    "Demo records to discard",
  "set.demo.willKeep":
    "Real records kept",
  "set.demo.exitDone":
    "Demo workspace closed: {keys} demo storage entries discarded. Real records unchanged.",
  "set.demo.banner":
    "Demo workspace — sample data kept separate from your real records. Anything entered here is discarded on exit.",
  "set.demo.bannerAction":
    "Exit demo",
  "set.demo.legacyBanner":
    "Demo records from an older version are mixed into your real data.",
  "set.demo.legacyAction":
    "Clean up",
  "set.demo.legacyTitle":
    "Old demo records in real data",
  "set.demo.legacyBody":
    "Older versions added sample invoices, shipments, stock and cash/bank opening balances to real data. Cleaning removes only those sample records.",
  "set.demo.legacyClean":
    "Remove old demo records",
  "set.demo.legacyConfirm":
    "Remove old demo records?",
  "set.demo.legacyConfirmBody":
    "Sample invoices, shipments, stock and cash/bank openings added by older versions are removed. Your own records are kept. Nothing is removed if a real document depends on a sample record.",
  "set.demo.legacyDone":
    "Removed {inv} invoices, {sh} shipments, {st} stock rows, {tr} opening balances. Kept {pinv} invoices, {psh} shipments, {pst} stock rows, {prp} receipts/payments, {pret} returns.",
  "set.demo.linked":
    "Nothing removed: these real documents reference demo invoices:",
  "set.demo.stockConsumed":
    "Nothing removed: real stock issues used demo stock for:",
  "set.demo.cashConsumed":
    "Nothing removed: real payments used demo opening balances in:",
  "set.demo.failed":
    "The action failed — no changes applied.",
  "set.quarantine.title": "Unreadable saved data was kept aside",
  "set.quarantine.body":
    "These saved lists could not be read in full. A copy of the original was kept in this browser and is included in Export. Do not clear browser data until it has been reviewed.",
  "set.quarantine.here": "Some saved data for this page could not be read. The original was kept aside and nothing was overwritten.",
  "set.quarantine.blocked": "Some saved data for this page could not be read or kept aside, so saving it is paused.",
  "set.quarantine.review": "Review in Backup",
  "set.activity.unsaved":
    "The activity log could not be saved in this browser. Entries added since will be lost on reload until storage is freed.",
  "set.demo.backupDisabled":
    "Backup and restore are unavailable in the demo workspace.",
  "set.demo.rec.salesInvoices":
    "Sales invoices",
  "set.demo.rec.salesReturns":
    "Sales returns",
  "set.demo.rec.receiptsPayments":
    "Receipts & payments",
  "set.demo.rec.importShipments":
    "Import shipments",
  "set.demo.rec.purchaseOrders":
    "Purchase orders",
  "set.demo.rec.purchaseInvoices":
    "Purchase invoices",
};

const ar: Record<SettingsKey, string> = {
  "set.company.title": "ملف الشركة",
  "set.company.hint": "الهوية القانونية للمستندات (محلية بالمتصفح حتى مزامنة الخادم).",
  "set.company.nameEn": "الاسم (إنجليزي)",
  "set.company.nameAr": "الاسم (عربي)",
  "set.company.addressEn": "العنوان (إنجليزي)",
  "set.company.addressAr": "العنوان (عربي)",
  "set.company.phone": "الهاتف",
  "set.company.email": "البريد",
  "set.company.taxId": "الرقم الضريبي",
  "set.company.logoNote":
    "الشعار يستخدم الملف الرسمي /brand/azzam-marine-logo.png — الرفع غير متاح في هذه المرحلة.",
  "set.company.saved": "تم حفظ ملف الشركة.",
  "set.doc.title": "ترقيم المستندات",
  "set.doc.hint":
    "البادئات والتسلسل التالي للمستندات. الوحدات الحالية ما زالت تستخدم مولّداتها إلى حين الربط.",
  "set.doc.kind.po": "أمر شراء",
  "set.doc.kind.gr": "استلام بضاعة",
  "set.doc.kind.invoice": "فاتورة مبيعات",
  "set.doc.kind.quotation": "عرض سعر",
  "set.doc.kind.return": "مرتجع مبيعات",
  "set.doc.kind.shipment": "شحنة استيراد",
  "set.doc.prefix": "البادئة",
  "set.doc.next": "التسلسل التالي",
  "set.doc.pad": "عرض الرقم",
  "set.doc.preview": "معاينة",
  "set.doc.saved": "تم حفظ ترقيم المستندات.",
  "set.lang.title": "اللغات",
  "set.lang.hint": "لغة الواجهة من القشرة — ليست نظام لغات منفصل.",
  "set.lang.shellNote":
    "استخدم التحكم في اللغة في الشريط العلوي. يُحفظ الاختيار في التفضيلات ويُطبَّق قبل العرض.",
  "set.lang.preferenceNote":
    "العربية تفعّل RTL والإنجليزية LTR مع نفس قواميس الترجمة.",
  "set.lang.useHeader": "بدّل اللغة من الرأس",
  "set.users.title": "المستخدمون والأدوار",
  "set.users.hint": "دليل أدوار الملحق — يُخزَّن في هذا المتصفح حتى ربط واجهات المستخدم.",
  "set.users.syncNote":
    "المستخدمون والأدوار يُحفظون في هذا المتصفح فقط. اختيار الدور يعرض معاينة للتنقل وفق الملحق — ولا يفرض صلاحيات خادم.",
  "set.users.add": "إضافة مستخدم",
  "set.users.email": "البريد",
  "set.users.nameEn": "الاسم (إنجليزي)",
  "set.users.nameAr": "الاسم (عربي)",
  "set.users.role": "الدور",
  "set.users.phone": "الهاتف",
  "set.users.status": "الحالة",
  "set.users.pendingSync": "محلي في المتصفح فقط",
  "set.users.browserLocal": "محلي في المتصفح",
  "set.users.rolePreviewNote": "الأدوار تعاين التنقل لهذه الجلسة. RBAC الخادم يتطلب CR-AUTH-01.",
  "set.users.serverId": "معرّف المستخدم في الخادم",
  "set.users.empty": "لا مستخدمين بعد.",
  "set.users.saved": "تم حفظ المستخدم.",
  "set.users.duplicateEmail": "البريد مستخدم مسبقًا.",
  "set.users.cannotDisableDemo": "لا يمكن تعطيل مستخدم الجلسة التجريبية.",
  "set.role.admin": "مدير النظام",
  "set.role.warehouse_manager": "مدير المخازن",
  "set.role.warehouse_employee": "موظف مخزن",
  "set.role.sales": "مبيعات",
  "set.role.accounts": "حسابات",
  "set.role.purchasing": "مشتريات",
  "set.role.readonly": "قراءة فقط",
  "set.hw.title": "تكامل الأجهزة",
  "set.hw.banner": "غير متصل — تكامل أجهزة الملحق قيد الانتظار.",
  "set.hw.hint": "القيم تُحفظ محليًا للتخطيط فقط. لا يتم الاتصال بأجهزة من هذه الشاشة.",
  "set.hw.scanner": "طراز ماسح الباركود",
  "set.hw.printer": "مضيف / IP طابعة الملصقات",
  "set.hw.scale": "منفذ COM للميزان",
  "set.hw.drawer": "درج النقود (مخطط)",
  "set.hw.notes": "ملاحظات",
  "set.hw.nonOperational": "غير تشغيلي",
  "set.hw.saved": "تم حفظ مسودة الأجهزة (غير متصل).",
  "set.backup.title": "نسخ احتياطي واستعادة",
  "set.backup.hint":
    "تصدير واستيراد localStorage كشيت Excel (CSV) — ليس نسخًا احتياطيًا للخادم أو قاعدة البيانات. ملفات JSON القديمة ما زالت تُستورد.",
  "set.backup.browserOnly":
    "بيانات SQLite على الخادم (عند النشر) منفصلة. استخدم هذه الصفحة لحالة المتصفح التجريبية فقط.",
  "set.backup.export": "تصدير Excel",
  "set.backup.import": "استيراد Excel",
  "set.backup.exported": "تم تنزيل شيت النسخة الاحتياطية للمتصفح.",
  "set.backup.importConfirm": "استعادة بيانات المتصفح؟",
  "set.backup.importConfirmBody":
    "سيستبدل البيانات المحفوظة في هذا المتصفح بمحتوى الملف، وتُحذف السجلات المضافة بعد النسخة. متابعة؟",
  "set.backup.importSuccess": "تمت الاستعادة — يُفضّل إعادة تحميل الصفحة.",
  "set.backup.importFailed": "فشل الاستيراد — لم يُجرَ أي تغيير.",
  "set.backup.invalidFile": "ملف نسخ احتياطي غير صالح.",
  "set.backup.invalidValues": "ملف نسخ احتياطي غير صالح: {n} من مجموعات البيانات تالفة ({keys}). لم تتم استعادة أي شيء.",
  "set.backup.keyCount": "مفاتيح في الملف",
  "set.demo.title":
    "بيانات العرض التجريبي",
  "set.demo.body":
    "يفتح مساحة عرض منفصلة بها فواتير وشحنات ومخزون وأرصدة خزينة وبنوك تجريبية. لا تُقرأ سجلاتك الحقيقية ولا تُعدَّل ولا تُعرض أثناء فتح العرض.",
  "set.demo.enter":
    "فتح مساحة العرض",
  "set.demo.enterConfirm":
    "فتح مساحة العرض؟",
  "set.demo.enterConfirmBody":
    "يُعاد تحميل التطبيق في مساحة عرض منفصلة. كل ما يُعرض أو يُدخل فيها بيانات تجريبية تُحذف عند الخروج. تبقى بياناتك الحقيقية دون تغيير وتعود عند الخروج.",
  "set.demo.demoBody":
    "أنت في مساحة العرض. السجلات هنا نماذج منفصلة عن بياناتك الحقيقية.",
  "set.demo.exit":
    "الخروج من مساحة العرض",
  "set.demo.exitConfirm":
    "الخروج من مساحة العرض؟",
  "set.demo.exitConfirmBody":
    "تُحذف كل بيانات العرض، بما فيها ما أُدخل في مساحة العرض. تبقى سجلاتك الحقيقية دون تغيير:",
  "set.demo.willDiscard":
    "سجلات عرض ستُحذف",
  "set.demo.willKeep":
    "سجلات حقيقية تبقى",
  "set.demo.exitDone":
    "أُغلقت مساحة العرض: حُذف {keys} من مدخلات تخزين العرض. السجلات الحقيقية دون تغيير.",
  "set.demo.banner":
    "مساحة عرض تجريبية — بيانات نموذجية منفصلة عن سجلاتك الحقيقية. كل ما يُدخل هنا يُحذف عند الخروج.",
  "set.demo.bannerAction":
    "الخروج من العرض",
  "set.demo.legacyBanner":
    "سجلات عرض من إصدار سابق مختلطة ببياناتك الحقيقية.",
  "set.demo.legacyAction":
    "تنظيف",
  "set.demo.legacyTitle":
    "سجلات عرض قديمة في البيانات الحقيقية",
  "set.demo.legacyBody":
    "أضافت إصدارات سابقة فواتير وشحنات ومخزونًا وأرصدة افتتاحية تجريبية إلى البيانات الحقيقية. التنظيف يحذف هذه السجلات التجريبية فقط.",
  "set.demo.legacyClean":
    "حذف سجلات العرض القديمة",
  "set.demo.legacyConfirm":
    "حذف سجلات العرض القديمة؟",
  "set.demo.legacyConfirmBody":
    "تُحذف الفواتير والشحنات والمخزون والأرصدة الافتتاحية التجريبية التي أضافتها إصدارات سابقة. تبقى سجلاتك. لا يُحذف شيء إذا اعتمد مستند حقيقي على سجل تجريبي.",
  "set.demo.legacyDone":
    "حُذف {inv} فاتورة و{sh} شحنة و{st} صف مخزون و{tr} رصيد افتتاحي. بقي {pinv} فاتورة و{psh} شحنة و{pst} صف مخزون و{prp} سند و{pret} مرتجع.",
  "set.demo.linked":
    "لم يُحذف شيء: هذه المستندات الحقيقية مرتبطة بفواتير العرض:",
  "set.demo.stockConsumed":
    "لم يُحذف شيء: حركات صرف حقيقية استخدمت مخزون العرض في:",
  "set.demo.cashConsumed":
    "لم يُحذف شيء: مدفوعات حقيقية استخدمت أرصدة العرض الافتتاحية في:",
  "set.demo.failed":
    "فشل الإجراء — لم يُجرَ أي تغيير.",
  "set.quarantine.title": "تم الاحتفاظ ببيانات محفوظة تعذّرت قراءتها",
  "set.quarantine.body":
    "تعذّرت قراءة هذه القوائم المحفوظة بالكامل. احتُفظ بنسخة من الأصل في هذا المتصفح وهي مضمّنة في التصدير. لا تمسح بيانات المتصفح قبل مراجعتها.",
  "set.quarantine.here": "تعذّرت قراءة بعض البيانات المحفوظة لهذه الصفحة. احتُفظ بالأصل جانبًا ولم يُستبدل شيء.",
  "set.quarantine.blocked": "تعذّرت قراءة بعض البيانات المحفوظة لهذه الصفحة أو الاحتفاظ بها، لذا أُوقف حفظها مؤقتًا.",
  "set.quarantine.review": "مراجعة في النسخ الاحتياطي",
  "set.activity.unsaved":
    "تعذّر حفظ سجل العمليات في هذا المتصفح. ستُفقد الإدخالات المضافة منذ ذلك عند إعادة التحميل حتى تُفرَّغ مساحة التخزين.",
  "set.demo.backupDisabled":
    "النسخ الاحتياطي والاستعادة غير متاحين في مساحة العرض.",
  "set.demo.rec.salesInvoices":
    "فواتير البيع",
  "set.demo.rec.salesReturns":
    "مرتجعات المبيعات",
  "set.demo.rec.receiptsPayments":
    "المقبوضات والمدفوعات",
  "set.demo.rec.importShipments":
    "شحنات الاستيراد",
  "set.demo.rec.purchaseOrders":
    "أوامر الشراء",
  "set.demo.rec.purchaseInvoices":
    "فواتير الشراء",
};

export function ts(locale: Locale, key: SettingsKey): string {
  return (locale === "ar" ? ar : en)[key];
}

const ROLE_KEYS = {
  admin: "set.role.admin",
  warehouse_manager: "set.role.warehouse_manager",
  warehouse_employee: "set.role.warehouse_employee",
  sales: "set.role.sales",
  accounts: "set.role.accounts",
  purchasing: "set.role.purchasing",
  readonly: "set.role.readonly",
} as const satisfies Record<string, SettingsKey>;

export function tsRole(
  locale: Locale,
  role: keyof typeof ROLE_KEYS,
): string {
  return ts(locale, ROLE_KEYS[role]);
}