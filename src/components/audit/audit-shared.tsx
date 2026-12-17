"use client";

import {
  Boxes,
  CircleCheck,
  CircleDashed,
  Coins,
  Flag,
  Landmark,
  Package,
  Settings2,
  ShieldUser,
  ShoppingCart,
  Truck,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import { StatusBadge, type StatusTone } from "@/components/dashboard/status-badge";
import { AM_CHART_PALETTE } from "@/config/chart-palette";
import { tal, type AuditLogHubKey } from "@/i18n/audit-log-hub";
import type { AuditReviewStatus } from "@/lib/audit/audit-log-hub";
import type { AuditActionKind, AuditModule, AuditSensitivity } from "@/lib/audit/audit-taxonomy";
import type { ClientActivityEvent } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { useLocale } from "@/providers/locale-provider";
import type { Locale } from "@/types/i18n";

export const MODULE_COLORS: Record<AuditModule, string> = {
  catalog: AM_CHART_PALETTE.primary,
  inventory: "var(--am-navy-800)",
  purchasing: AM_CHART_PALETTE.warning,
  sales: AM_CHART_PALETTE.secondary,
  pricing: AM_CHART_PALETTE.positive,
  finance: "var(--am-purple-600)",
  governance: AM_CHART_PALETTE.negative,
  system: AM_CHART_PALETTE.muted,
};

export const MODULE_ICONS: Record<AuditModule, LucideIcon> = {
  catalog: Package,
  inventory: Boxes,
  purchasing: Truck,
  sales: ShoppingCart,
  pricing: Coins,
  finance: Landmark,
  governance: ShieldUser,
  system: Settings2,
};

export const SENSITIVITY_COLORS: Record<AuditSensitivity, string> = {
  high: AM_CHART_PALETTE.negative,
  medium: AM_CHART_PALETTE.warning,
  low: AM_CHART_PALETTE.primary,
};

const SENS_TONE: Record<AuditSensitivity, StatusTone> = { high: "out", medium: "pending", low: "inTransit" };

const KIND_TONE: Record<AuditActionKind, StatusTone> = {
  create: "approved",
  update: "inTransit",
  delete: "out",
  status: "purchase",
  financial: "finance",
  stock: "inventory",
  pricing: "pricing",
  other: "inventory",
};

export const REVIEW_ICONS: Record<AuditReviewStatus | "none", LucideIcon> = {
  reviewed: CircleCheck,
  follow_up: Undo2,
  flagged: Flag,
  none: CircleDashed,
};

const REVIEW_TINT: Record<AuditReviewStatus | "none", string> = {
  reviewed: "bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  follow_up: "bg-[color-mix(in_srgb,var(--am-warning-600)_16%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
  flagged: "bg-[color-mix(in_srgb,var(--am-danger-600)_14%,var(--am-surface-raised))] text-[var(--am-danger-600)]",
  none: "bg-[var(--am-surface-page)] text-[var(--am-text-muted)]",
};

export const FIELD_CLASS =
  "am-focus-ring h-8 rounded-[7px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2 text-[12px] font-semibold text-[var(--am-text-primary)]";

/* ─────────────────────────── Labels ─────────────────────────── */

const ENTITY_LABELS: Record<string, { en: string; ar: string }> = {
  item: { en: "Item", ar: "صنف" },
  spare_part: { en: "Spare part", ar: "قطعة غيار" },
  marine_engine: { en: "Marine engine", ar: "محرك بحري" },
  brand: { en: "Brand", ar: "علامة تجارية" },
  "engine-compatibility": { en: "Engine compatibility", ar: "توافق المحركات" },
  item_supplier_link: { en: "Supplier link", ar: "ربط مورد" },
  warehouse: { en: "Warehouse", ar: "مخزن" },
  stock: { en: "Stock", ar: "مخزون" },
  "stock-movement": { en: "Stock movement", ar: "حركة مخزون" },
  "stock-transfer": { en: "Stock transfer", ar: "تحويل مخزون" },
  "stock-adjustment": { en: "Stock adjustment", ar: "تسوية مخزون" },
  stocktaking: { en: "Stocktaking", ar: "جرد" },
  "goods-receipt": { en: "Goods receipt", ar: "استلام بضاعة" },
  supplier: { en: "Supplier", ar: "مورد" },
  purchase_order: { en: "Purchase order", ar: "أمر شراء" },
  "purchase-invoice": { en: "Purchase invoice", ar: "فاتورة شراء" },
  purchase_invoice: { en: "Purchase invoice", ar: "فاتورة شراء" },
  "import-shipment": { en: "Import shipment", ar: "شحنة استيراد" },
  import_shipment: { en: "Import shipment", ar: "شحنة استيراد" },
  "import-cost": { en: "Import cost", ar: "تكلفة استيراد" },
  customer: { en: "Customer", ar: "عميل" },
  quotation: { en: "Quotation", ar: "عرض سعر" },
  "sales-invoice": { en: "Sales invoice", ar: "فاتورة بيع" },
  sales_invoice: { en: "Sales invoice", ar: "فاتورة بيع" },
  "sales-return": { en: "Sales return", ar: "مرتجع مبيعات" },
  "exchange-rate": { en: "Exchange rate", ar: "سعر الصرف" },
  price_list: { en: "Price list", ar: "قائمة أسعار" },
  bulk_price_update: { en: "Bulk price update", ar: "تحديث جماعي للأسعار" },
  auto_reprice_rule: { en: "Repricing rule", ar: "قاعدة إعادة تسعير" },
  "receipt-payment": { en: "Receipt / payment", ar: "سند قبض / صرف" },
  cashbox: { en: "Cashbox", ar: "خزينة" },
  expense: { en: "Expense", ar: "مصروف" },
  "expense-type": { en: "Expense type", ar: "نوع مصروف" },
  "purchase-return": { en: "Purchase return", ar: "مرتجع مشتريات" },
  "settlement-discount": { en: "Settlement discount", ar: "خصم سداد" },
  "treasury-voucher": { en: "Deposit / withdrawal", ar: "توريد / صرف" },
  cheque: { en: "Cheque", ar: "شيك" },
  "treasury-transfer": { en: "Transfer / conversion", ar: "تحويل / تحويل عملة" },
  "stock-permit": { en: "Issue / receipt permit", ar: "إذن صرف / استلام" },
  salesperson: { en: "Salesperson", ar: "مندوب" },
  "job-title": { en: "Job title", ar: "مسمى وظيفي" },
  "net-worth-snapshot": { en: "Net-worth snapshot", ar: "لقطة صافي الثروة" },
  "bank-account": { en: "Bank account", ar: "حساب بنكي" },
  fiscal_year: { en: "Fiscal year", ar: "سنة مالية" },
  fiscal_close: { en: "Fiscal close", ar: "إقفال السنة" },
  partner: { en: "Partner", ar: "شريك" },
  partner_ownership: { en: "Partner ownership", ar: "ملكية الشركاء" },
  partner_contribution: { en: "Capital contribution", ar: "مساهمة رأس مال" },
  partner_withdrawal: { en: "Partner withdrawal", ar: "مسحوبات شريك" },
  partner_distribution: { en: "Profit distribution", ar: "توزيع أرباح" },
  user: { en: "User", ar: "مستخدم" },
  approval_rule: { en: "Approval rule", ar: "قاعدة اعتماد" },
  approval_request: { en: "Approval request", ar: "طلب اعتماد" },
  audit_review: { en: "Audit review", ar: "مراجعة سجل" },
  company_settings: { en: "Company settings", ar: "إعدادات الشركة" },
  cost_visibility: { en: "Cost visibility", ar: "رؤية التكلفة" },
  document_numbering: { en: "Document numbering", ar: "ترقيم المستندات" },
  hardware_settings: { en: "Hardware settings", ar: "إعدادات الأجهزة" },
  browser_backup: { en: "Backup", ar: "النسخ الاحتياطي" },
  demo_data: { en: "Demo data", ar: "بيانات تجريبية" },
};

export function entityLabel(entityType: string, locale: Locale): string {
  const hit = ENTITY_LABELS[entityType.trim().toLowerCase()];
  if (hit) return locale === "ar" ? hit.ar : hit.en;
  const text = entityType.replace(/[_-]+/g, " ").trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "—";
}

export function moduleLabel(m: AuditModule, locale: Locale): string {
  return tal(locale, `alx.mod.${m}` as AuditLogHubKey);
}

export function kindLabel(k: AuditActionKind, locale: Locale): string {
  return tal(locale, `alx.kind.${k}` as AuditLogHubKey);
}

export function summaryOf(e: ClientActivityEvent, locale: Locale): string {
  return locale === "ar" ? e.summaryAr || e.summaryEn : e.summaryEn || e.summaryAr;
}

export function actorName(e: Pick<ClientActivityEvent, "actorUserId" | "actorNameEn" | "actorNameAr">, locale: Locale): string {
  if (!e.actorUserId?.trim()) return tal(locale, "alx.unknownUser");
  return (locale === "ar" ? e.actorNameAr || e.actorNameEn : e.actorNameEn || e.actorNameAr) || e.actorUserId;
}

export function actorRole(e: Pick<ClientActivityEvent, "actorRoleEn" | "actorRoleAr">, locale: Locale): string {
  return locale === "ar" ? e.actorRoleAr || e.actorRoleEn : e.actorRoleEn || e.actorRoleAr;
}

/* ─────────────────────────── Chips ─────────────────────────── */

export function SensitivityBadge({ level }: { level: AuditSensitivity }) {
  const { locale } = useLocale();
  return <StatusBadge label={tal(locale, `alx.sens.${level}` as AuditLogHubKey)} tone={SENS_TONE[level]} />;
}

export function KindBadge({ kind }: { kind: AuditActionKind }) {
  const { locale } = useLocale();
  return <StatusBadge label={kindLabel(kind, locale)} tone={KIND_TONE[kind]} />;
}

export function ModuleChip({ module, className }: { module: AuditModule; className?: string }) {
  const { locale } = useLocale();
  const Icon = MODULE_ICONS[module];
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--am-text-secondary)]", className)}>
      <span
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-[6px] text-white"
        style={{ background: MODULE_COLORS[module] }}
        aria-hidden
      >
        <Icon className="size-3" />
      </span>
      <span className="truncate">{moduleLabel(module, locale)}</span>
    </span>
  );
}

export function ReviewBadge({ status, compact }: { status: AuditReviewStatus | null; compact?: boolean }) {
  const { locale } = useLocale();
  const key = status ?? "none";
  const Icon = REVIEW_ICONS[key];
  const label = tal(locale, `alx.rv.${key}` as AuditLogHubKey);
  return (
    <span
      className={cn("inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold leading-4", REVIEW_TINT[key])}
      title={compact ? label : undefined}
    >
      <Icon className="size-3 shrink-0" aria-hidden />
      {compact ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
    </span>
  );
}

export function ActorAvatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0))
    .join("")
    .toUpperCase();
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--am-navy-800),var(--am-blue-700))] font-bold text-white"
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) }}
      aria-hidden
    >
      {initials || "?"}
    </span>
  );
}
