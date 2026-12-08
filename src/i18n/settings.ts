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
  | "set.backup.keyCount";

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
    "This overwrites matching localStorage keys in this browser. Continue?",
  "set.backup.importSuccess": "Browser backup restored — reload recommended.",
  "set.backup.importFailed": "Import failed — no changes applied.",
  "set.backup.invalidFile": "Invalid backup file.",
  "set.backup.keyCount": "Keys in file",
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
    "سيستبدل مفاتيح localStorage المطابقة في هذا المتصفح. متابعة؟",
  "set.backup.importSuccess": "تمت الاستعادة — يُفضّل إعادة تحميل الصفحة.",
  "set.backup.importFailed": "فشل الاستيراد — لم يُجرَ أي تغيير.",
  "set.backup.invalidFile": "ملف نسخ احتياطي غير صالح.",
  "set.backup.keyCount": "مفاتيح في الملف",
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