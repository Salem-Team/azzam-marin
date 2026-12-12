import {
  ArrowLeftRight,
  ArrowRightLeft,
  Bell,
  Banknote,
  Building2,
  Calculator,
  HandCoins,
  BadgePercent,
  ChartBar,
  ChartColumnIncreasing,
  ChartNoAxesCombined,
  CalendarRange,
  CircleDollarSign,
  ClipboardCheck,
  ClipboardList,
  Container,
  DatabaseBackup,
  FileChartColumn,
  FileText,
  GitCompareArrows,
  Hash,
  History,
  Landmark,
  Languages,
  Box,
  House,
  Settings,
  ShoppingCart,
  Users,
  ListChecks,
  Cog,
  PackageCheck,
  PackageSearch,
  PackageX,
  Printer,
  ReceiptText,
  PackageMinus,
  RefreshCw,
  ShieldCheck,
  ShieldUser,
  Ship,
  SlidersHorizontal,
  Tags,
  TrendingUp,
  Truck,
  Undo2,
  UserRoundCheck,
  UsersRound,
  Wallet,
  Warehouse,
  Handshake,
  BadgeCheck,
} from "lucide-react";

import type { NavGroup, NavItem, NavItemId } from "@/types/navigation";

export const NAVIGATION_GROUPS: readonly NavGroup[] = [
  {
    id: "main",
    labelKey: "nav.group.main",
    flat: true,
    items: [
      {
        id: "dashboard",
        href: "/dashboard",
        icon: House,
        labelKey: "nav.item.dashboard",
        permissionKey: "dashboard.view",
      },
      {
        id: "alerts",
        href: "/alerts",
        icon: Bell,
        labelKey: "nav.item.alerts",
        permissionKey: "alerts.view",
      },
    ],
  },
  {
    id: "products-inventory",
    labelKey: "nav.group.products-inventory",
    icon: Box,
    items: [
      {
        id: "items",
        href: "/items",
        icon: PackageSearch,
        labelKey: "nav.item.items",
        permissionKey: "products.view",
      },
      {
        id: "spare-parts",
        href: "/spare-parts",
        icon: Cog,
        labelKey: "nav.item.spare-parts",
        permissionKey: "spare_parts.view",
      },
      {
        id: "marine-engines",
        href: "/marine-engines",
        icon: Ship,
        labelKey: "nav.item.marine-engines",
        permissionKey: "engines.view",
      },
      {
        id: "cross-reference",
        href: "/cross-reference",
        icon: GitCompareArrows,
        labelKey: "nav.item.cross-reference",
        permissionKey: "cross_reference.view",
      },
      {
        id: "warehouses",
        href: "/warehouses",
        icon: Warehouse,
        labelKey: "nav.item.warehouses",
        permissionKey: "warehouses.view",
      },
      {
        id: "stock-movements",
        href: "/stock-movements",
        icon: ArrowLeftRight,
        labelKey: "nav.item.stock-movements",
        permissionKey: "stock.movements.view",
      },
      {
        id: "stock-transfers",
        href: "/stock-transfers",
        icon: ArrowRightLeft,
        labelKey: "nav.item.stock-transfers",
        permissionKey: "stock.transfers.view",
      },
      {
        id: "stock-adjustments",
        href: "/stock-adjustments",
        icon: SlidersHorizontal,
        labelKey: "nav.item.stock-adjustments",
        permissionKey: "stock.adjustments.view",
      },
      {
        id: "stocktaking",
        href: "/stocktaking",
        icon: ClipboardCheck,
        labelKey: "nav.item.stocktaking",
        permissionKey: "stock.stocktaking.view",
      },
      {
        id: "low-stock",
        href: "/low-stock",
        icon: PackageX,
        labelKey: "nav.item.low-stock",
        permissionKey: "stock.low.view",
      },
    ],
  },
  {
    id: "purchasing-import",
    labelKey: "nav.group.purchasing-import",
    icon: ShoppingCart,
    items: [
      {
        id: "suppliers",
        href: "/suppliers",
        icon: Truck,
        labelKey: "nav.item.suppliers",
        permissionKey: "suppliers.view",
      },
      {
        id: "supplier-purchase-prices",
        href: "/supplier-purchase-prices",
        icon: Tags,
        labelKey: "nav.item.supplier-purchase-prices",
        permissionKey: "purchasing.prices.view",
      },
      {
        id: "purchase-invoices",
        href: "/purchase-invoices",
        icon: ReceiptText,
        labelKey: "nav.item.purchase-invoices",
        permissionKey: "purchasing.invoices.view",
      },
      {
        id: "purchase-returns",
        href: "/purchase-returns",
        icon: PackageMinus,
        labelKey: "nav.item.purchase-returns",
        permissionKey: "purchasing.returns.view",
      },
      {
        id: "purchase-orders",
        href: "/purchase-orders",
        icon: ClipboardList,
        labelKey: "nav.item.purchase-orders",
        permissionKey: "purchasing.orders.view",
        /** Legacy archive only — CR-PURCHASE-INVOICE-02 */
        retired: true,
      },
      {
        id: "goods-receipts",
        href: "/goods-receipts",
        icon: PackageCheck,
        labelKey: "nav.item.goods-receipts",
        permissionKey: "purchasing.receipts.view",
      },
      {
        id: "import-shipments",
        href: "/import-shipments",
        icon: Container,
        labelKey: "nav.item.import-shipments",
        permissionKey: "import.shipments.view",
      },
      {
        id: "containers",
        href: "/containers",
        icon: Ship,
        labelKey: "nav.item.containers",
        permissionKey: "import.containers.view",
      },
      {
        id: "import-costs",
        href: "/import-costs",
        icon: Calculator,
        labelKey: "nav.item.import-costs",
        permissionKey: "import.costs.view",
      },
    ],
  },
  {
    id: "sales-customers",
    labelKey: "nav.group.sales-customers",
    icon: Users,
    items: [
      {
        id: "customers",
        href: "/customers",
        icon: UsersRound,
        labelKey: "nav.item.customers",
        permissionKey: "customers.view",
      },
      {
        id: "quotations",
        href: "/quotations",
        icon: FileText,
        labelKey: "nav.item.quotations",
        permissionKey: "sales.quotations.view",
      },
      {
        id: "sales-invoices",
        href: "/sales-invoices",
        icon: ReceiptText,
        labelKey: "nav.item.sales-invoices",
        permissionKey: "sales.invoices.view",
      },
      {
        id: "sales-returns",
        href: "/sales-returns",
        icon: Undo2,
        labelKey: "nav.item.sales-returns",
        permissionKey: "sales.returns.view",
      },
    ],
  },
  {
    id: "pricing-exchange",
    labelKey: "nav.group.pricing-exchange",
    icon: CircleDollarSign,
    items: [
      {
        id: "price-lists",
        href: "/price-lists",
        icon: Tags,
        labelKey: "nav.item.price-lists",
        permissionKey: "pricing.lists.view",
      },
      {
        id: "exchange-rates",
        href: "/exchange-rates",
        icon: CircleDollarSign,
        labelKey: "nav.item.exchange-rates",
        permissionKey: "pricing.rates.view",
      },
      {
        id: "bulk-price-updates",
        href: "/bulk-price-updates",
        icon: ListChecks,
        labelKey: "nav.item.bulk-price-updates",
        permissionKey: "pricing.bulk.view",
      },
      {
        id: "automatic-repricing",
        href: "/automatic-repricing",
        icon: RefreshCw,
        labelKey: "nav.item.automatic-repricing",
        permissionKey: "pricing.auto.view",
      },
      {
        id: "price-history",
        href: "/price-history",
        icon: History,
        labelKey: "nav.item.price-history",
        permissionKey: "pricing.history.view",
      },
    ],
  },
  {
    id: "finance",
    labelKey: "nav.group.finance",
    icon: Wallet,
    items: [
      {
        id: "financial-overview",
        href: "/finance",
        icon: ChartNoAxesCombined,
        labelKey: "nav.item.financial-overview",
        permissionKey: "finance.overview.view",
      },
      {
        id: "cashboxes",
        href: "/cashboxes",
        icon: Wallet,
        labelKey: "nav.item.cashboxes",
        permissionKey: "finance.cashboxes.view",
      },
      {
        id: "bank-accounts",
        href: "/bank-accounts",
        icon: Landmark,
        labelKey: "nav.item.bank-accounts",
        permissionKey: "finance.banks.view",
      },
      {
        id: "receipts-payments",
        href: "/receipts-payments",
        icon: Banknote,
        labelKey: "nav.item.receipts-payments",
        permissionKey: "finance.payments.view",
      },
      {
        id: "expenses",
        href: "/expenses",
        icon: HandCoins,
        labelKey: "nav.item.expenses",
        permissionKey: "finance.expenses.view",
      },
      {
        id: "settlement-discounts",
        href: "/settlement-discounts",
        icon: BadgePercent,
        labelKey: "nav.item.settlement-discounts",
        permissionKey: "finance.discounts.view",
      },
      {
        id: "treasury-vouchers",
        href: "/treasury-vouchers",
        icon: ArrowLeftRight,
        labelKey: "nav.item.treasury-vouchers",
        permissionKey: "finance.treasury_vouchers.view",
      },
      {
        id: "customer-balances",
        href: "/customer-balances",
        icon: UserRoundCheck,
        labelKey: "nav.item.customer-balances",
        permissionKey: "finance.customer_balances.view",
      },
      {
        id: "supplier-balances",
        href: "/supplier-balances",
        icon: Handshake,
        labelKey: "nav.item.supplier-balances",
        permissionKey: "finance.supplier_balances.view",
      },
      {
        id: "fiscal-years",
        href: "/fiscal-years",
        icon: CalendarRange,
        labelKey: "nav.item.fiscal-years",
        permissionKey: "finance.fiscal_years.view",
      },
      {
        id: "partners",
        href: "/partners",
        icon: UsersRound,
        labelKey: "nav.item.partners",
        permissionKey: "finance.partners.view",
      },
      {
        id: "approvals",
        href: "/approvals",
        icon: BadgeCheck,
        labelKey: "nav.item.approvals",
        permissionKey: "finance.approvals.view",
      },
    ],
  },
  {
    id: "reports-control",
    labelKey: "nav.group.reports-control",
    icon: ChartColumnIncreasing,
    items: [
      {
        id: "sales-reports",
        href: "/reports/sales",
        icon: ChartColumnIncreasing,
        labelKey: "nav.item.sales-reports",
        permissionKey: "reports.sales.view",
      },
      {
        id: "inventory-reports",
        href: "/reports/inventory",
        icon: ChartNoAxesCombined,
        labelKey: "nav.item.inventory-reports",
        permissionKey: "reports.inventory.view",
      },
      {
        id: "purchasing-import-reports",
        href: "/reports/purchasing-import",
        icon: ChartBar,
        labelKey: "nav.item.purchasing-import-reports",
        permissionKey: "reports.purchasing.view",
      },
      {
        id: "profit-reports",
        href: "/reports/profit",
        icon: TrendingUp,
        labelKey: "nav.item.profit-reports",
        permissionKey: "reports.profit.view",
      },
      {
        id: "profitability-dashboard",
        href: "/reports/profitability-dashboard",
        icon: ChartNoAxesCombined,
        labelKey: "nav.item.profitability-dashboard",
        permissionKey: "reports.profitability_dashboard.view",
      },
      {
        id: "financial-reports",
        href: "/reports/financial",
        icon: FileChartColumn,
        labelKey: "nav.item.financial-reports",
        permissionKey: "reports.financial.view",
      },
      {
        id: "audit-log",
        href: "/audit-log",
        icon: ShieldCheck,
        labelKey: "nav.item.audit-log",
        permissionKey: "audit.view",
      },
    ],
  },
  {
    id: "system-settings",
    labelKey: "nav.group.system-settings",
    icon: Settings,
    items: [
      {
        id: "users-permissions",
        href: "/settings/users",
        icon: ShieldUser,
        labelKey: "nav.item.users-permissions",
        permissionKey: "settings.users.view",
      },
      {
        id: "cost-visibility",
        href: "/settings/cost-visibility",
        icon: SlidersHorizontal,
        labelKey: "nav.item.cost-visibility",
        permissionKey: "settings.cost_visibility.view",
      },
      {
        id: "company-settings",
        href: "/settings/company",
        icon: Building2,
        labelKey: "nav.item.company-settings",
        permissionKey: "settings.company.view",
      },
      {
        id: "document-numbering",
        href: "/settings/document-numbering",
        icon: Hash,
        labelKey: "nav.item.document-numbering",
        permissionKey: "settings.numbering.view",
      },
      {
        id: "languages",
        href: "/settings/languages",
        icon: Languages,
        labelKey: "nav.item.languages",
        permissionKey: "settings.languages.view",
      },
      {
        id: "hardware-integration",
        href: "/settings/hardware",
        icon: Printer,
        labelKey: "nav.item.hardware-integration",
        permissionKey: "settings.hardware.view",
      },
      {
        id: "backup-restore",
        href: "/settings/backup",
        icon: DatabaseBackup,
        labelKey: "nav.item.backup-restore",
        permissionKey: "settings.backup.view",
      },
    ],
  },
] as const;

export const ALL_NAV_ITEMS: readonly NavItem[] = NAVIGATION_GROUPS.flatMap(
  (group) => group.items,
);

/** Active employee-facing leaves (excludes retired legacy routes). */
export const ACTIVE_NAV_ITEMS: readonly NavItem[] = ALL_NAV_ITEMS.filter(
  (item) => !item.retired,
);

export function findNavItemByHref(pathname: string): NavItem | undefined {
  const exact = ALL_NAV_ITEMS.find((item) => item.href === pathname);
  if (exact) return exact;
  return ALL_NAV_ITEMS.find(
    (item) => item.href !== "/" && pathname.startsWith(`${item.href}/`),
  );
}

export function findGroupForItem(itemId: NavItemId) {
  return NAVIGATION_GROUPS.find((group) =>
    group.items.some((item) => item.id === itemId),
  );
}

export function findNavItemById(itemId: NavItemId) {
  return ALL_NAV_ITEMS.find((item) => item.id === itemId);
}

/**
 * Leaf navigation count (active only).
 * Annex 01 baseline was 43 leaves; Annex 02 adds operational leaves.
 * CR-PURCHASE-INVOICE-02 retires purchase-orders from the active count.
 */
export const NAV_ITEM_COUNT = ACTIVE_NAV_ITEMS.length;
