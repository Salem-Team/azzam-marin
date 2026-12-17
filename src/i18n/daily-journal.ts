import type { Locale } from "@/types/i18n";
import type { JournalDocType } from "@/lib/daily-journal";

/** Daily journal (Annex 03 Module 10 · TA3-DJR). */
const EN = {
  "dj.title": "Daily journal",
  "dj.subtitle": "Every posted document of the day in one list",
  "dj.export": "Export",
  "dj.search": "Search number, party or user",
  "dj.allTypes": "All document types",
  "dj.type": "Document type",
  "dj.byType": "Totals by document type",
  "dj.entries": "Entries",
  "dj.empty": "No posted documents in this period.",
  "dj.col.time": "Time",
  "dj.col.type": "Type",
  "dj.col.number": "Number",
  "dj.col.party": "Party / details",
  "dj.col.amount": "Amount",
  "dj.col.user": "User",
  "dj.col.count": "Count",
  "dj.units": "{n} units",
  "dj.kpi.docs": "Documents",
  "dj.kpi.docsFoot": "Posted in the period",
  "dj.kpi.sales": "Sales",
  "dj.kpi.in": "Money in",
  "dj.kpi.inFoot": "Receipts + deposits",
  "dj.kpi.out": "Money out",
  "dj.kpi.outFoot": "Payments + expenses + withdrawals",
  "dj.honesty": "Built from browser-local records. User and time come from this browser's activity log. Not a general-ledger journal.",
  "dj.t.sales_invoice": "Sales invoice",
  "dj.t.sales_return": "Sales return",
  "dj.t.purchase_invoice": "Purchase invoice",
  "dj.t.purchase_return": "Purchase return",
  "dj.t.receipt": "Receipt",
  "dj.t.payment": "Payment",
  "dj.t.expense": "Expense",
  "dj.t.deposit": "Deposit",
  "dj.t.withdrawal": "Withdrawal",
  "dj.t.discount_allowed": "Discount allowed",
  "dj.t.discount_earned": "Discount earned",
  "dj.t.transfer": "Transfer",
  "dj.t.permit_issue": "Issue permit",
  "dj.t.permit_receive": "Receipt permit",
  "dj.t.cheque_received": "Cheque received",
  "dj.t.cheque_issued": "Cheque issued",
  "dj.t.stock": "Stock operation",
};

export type DailyJournalKey = keyof typeof EN;

const AR: Record<DailyJournalKey, string> = {
  "dj.title": "اليومية",
  "dj.subtitle": "كل المستندات المرحّلة في اليوم في قائمة واحدة",
  "dj.export": "تصدير",
  "dj.search": "ابحث بالرقم أو الطرف أو المستخدم",
  "dj.allTypes": "كل أنواع المستندات",
  "dj.type": "نوع المستند",
  "dj.byType": "الإجماليات حسب نوع المستند",
  "dj.entries": "القيود",
  "dj.empty": "لا توجد مستندات مرحّلة في هذه الفترة.",
  "dj.col.time": "الوقت",
  "dj.col.type": "النوع",
  "dj.col.number": "الرقم",
  "dj.col.party": "الطرف / التفاصيل",
  "dj.col.amount": "المبلغ",
  "dj.col.user": "المستخدم",
  "dj.col.count": "العدد",
  "dj.units": "{n} وحدة",
  "dj.kpi.docs": "المستندات",
  "dj.kpi.docsFoot": "المرحّلة في الفترة",
  "dj.kpi.sales": "المبيعات",
  "dj.kpi.in": "المقبوضات",
  "dj.kpi.inFoot": "سندات قبض + إيداعات",
  "dj.kpi.out": "المدفوعات",
  "dj.kpi.outFoot": "سندات صرف + مصروفات + مسحوبات",
  "dj.honesty": "مبنية من سجلات محلية في المتصفح. المستخدم والوقت من سجل النشاط في هذا المتصفح. ليست يومية أستاذ عام.",
  "dj.t.sales_invoice": "فاتورة بيع",
  "dj.t.sales_return": "مرتجع بيع",
  "dj.t.purchase_invoice": "فاتورة شراء",
  "dj.t.purchase_return": "مرتجع شراء",
  "dj.t.receipt": "سند قبض",
  "dj.t.payment": "سند صرف",
  "dj.t.expense": "مصروف",
  "dj.t.deposit": "إيداع",
  "dj.t.withdrawal": "سحب",
  "dj.t.discount_allowed": "خصم مسموح به",
  "dj.t.discount_earned": "خصم مكتسب",
  "dj.t.transfer": "تحويل",
  "dj.t.permit_issue": "إذن صرف",
  "dj.t.permit_receive": "إذن استلام",
  "dj.t.cheque_received": "شيك وارد",
  "dj.t.cheque_issued": "شيك صادر",
  "dj.t.stock": "حركة مخزون",
};

export function tdj(locale: Locale, key: DailyJournalKey, vars?: Record<string, string>): string {
  let s = (locale === "ar" ? AR : EN)[key] ?? EN[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

export function journalTypeLabel(locale: Locale, t: JournalDocType): string {
  return tdj(locale, `dj.t.${t}` as DailyJournalKey);
}
