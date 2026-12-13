"use client";

import { useEffect, useState } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

import {
  EXPENSE_TYPES_STORAGE_KEY,
  EXPENSES_STORAGE_KEY,
  reloadExpensesFromStorage,
} from "@/lib/expenses-store";
import {
  PURCHASE_RETURNS_STORAGE_KEY,
  reloadPurchaseReturnsFromStorage,
} from "@/lib/purchase-returns-store";
import {
  SETTLEMENT_DISCOUNTS_STORAGE_KEY,
  reloadSettlementDiscountsFromStorage,
} from "@/lib/settlement-discounts-store";
import {
  TREASURY_VOUCHERS_STORAGE_KEY,
  reloadTreasuryVouchersFromStorage,
} from "@/lib/treasury-vouchers-store";
import { CHEQUES_STORAGE_KEY, reloadChequesFromStorage } from "@/lib/cheques-store";
import { reloadTreasuryTransfersFromStorage, TREASURY_TRANSFERS_STORAGE_KEY } from "@/lib/treasury-transfers-store";
import { reloadStockPermitsFromStorage, STOCK_PERMITS_STORAGE_KEY } from "@/lib/stock-permits-store";
import { JOB_TITLES_STORAGE_KEY, reloadSalespeopleFromStorage, SALESPEOPLE_STORAGE_KEY } from "@/lib/salespeople-store";
import { NET_WORTH_STORAGE_KEY, reloadNetWorthFromStorage } from "@/lib/net-worth-store";
import {
  GOODS_RECEIPTS_STORAGE_KEY,
  reloadGoodsReceiptsFromStorage,
} from "@/lib/goods-receipts-store";
import {
  INVENTORY_STOCK_STORAGE_KEY,
  reloadInventoryStockFromStorage,
} from "@/lib/inventory-stock-store";
import {
  PURCHASE_INVOICES_STORAGE_KEY,
  reloadPurchaseInvoicesFromStorage,
} from "@/lib/purchase-invoices-store";
import {
  PURCHASE_ORDERS_STORAGE_KEY,
  reloadPurchaseOrdersFromStorage,
} from "@/lib/purchase-orders-store";
import {
  RECEIPTS_PAYMENTS_STORAGE_KEY,
  reloadReceiptsPaymentsFromStorage,
} from "@/lib/receipts-payments-store";
import {
  SALES_INVOICES_STORAGE_KEY,
  reloadSalesInvoicesFromStorage,
} from "@/lib/sales-invoices-store";
import {
  subscribeEntityWrites,
  type CrossTabWriteEvent,
} from "@/lib/cross-tab-sync";
import { reloadRegisteredStores } from "@/lib/storage-transaction";
import {
  RELOAD_SIGNAL_KEY,
  WORKSPACE_FLAG_KEY,
} from "@/lib/storage-workspace";
import { workspaceSwitchAction } from "@/lib/workspace-switch-guard";
import { useLocale } from "@/providers/locale-provider";

const RELOADERS: Record<string, () => void> = {
  [INVENTORY_STOCK_STORAGE_KEY]: reloadInventoryStockFromStorage,
  [GOODS_RECEIPTS_STORAGE_KEY]: reloadGoodsReceiptsFromStorage,
  [PURCHASE_ORDERS_STORAGE_KEY]: reloadPurchaseOrdersFromStorage,
  [PURCHASE_INVOICES_STORAGE_KEY]: reloadPurchaseInvoicesFromStorage,
  [SALES_INVOICES_STORAGE_KEY]: reloadSalesInvoicesFromStorage,
  [RECEIPTS_PAYMENTS_STORAGE_KEY]: reloadReceiptsPaymentsFromStorage,
  [EXPENSES_STORAGE_KEY]: reloadExpensesFromStorage,
  [EXPENSE_TYPES_STORAGE_KEY]: reloadExpensesFromStorage,
  [PURCHASE_RETURNS_STORAGE_KEY]: reloadPurchaseReturnsFromStorage,
  [SETTLEMENT_DISCOUNTS_STORAGE_KEY]: reloadSettlementDiscountsFromStorage,
  [TREASURY_VOUCHERS_STORAGE_KEY]: reloadTreasuryVouchersFromStorage,
  [CHEQUES_STORAGE_KEY]: reloadChequesFromStorage,
  [TREASURY_TRANSFERS_STORAGE_KEY]: reloadTreasuryTransfersFromStorage,
  [STOCK_PERMITS_STORAGE_KEY]: reloadStockPermitsFromStorage,
  [SALESPEOPLE_STORAGE_KEY]: reloadSalespeopleFromStorage,
  [JOB_TITLES_STORAGE_KEY]: reloadSalespeopleFromStorage,
  [NET_WORTH_STORAGE_KEY]: reloadNetWorthFromStorage,
};

/**
 * Listens for other-tab entity writes, reloads matching in-memory stores,
 * and surfaces a non-blocking refresh notice. Not multi-user ACID.
 */
export function CrossTabStoreBridge() {
  const { locale } = useLocale();
  const [banner, setBanner] = useState<{
    keys: string[];
    at: number;
  } | null>(null);

  const [switchHeld, setSwitchHeld] = useState(false);

  // Workspace switch (real ↔ demo) or backup restore in another tab: this
  // page's in-memory stores are stale and its storage access is refused
  // (saves fail instead of writing to the wrong workspace). Reload at once
  // unless the user is editing — then keep their input on screen and ask.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== WORKSPACE_FLAG_KEY && event.key !== RELOAD_SIGNAL_KEY) return;
      if (workspaceSwitchAction(document) === "reload") {
        window.location.reload();
      } else {
        setSwitchHeld(true);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    return subscribeEntityWrites((event: CrossTabWriteEvent) => {
      // AM-11: besides the hand-wired stores, every store that registered a
      // storage reloader (36 of them, e.g. customers, quotations) re-reads the
      // key, so this tab's next save no longer overwrites the other tab's record.
      const reload = RELOADERS[event.storageKey];
      let handled = false;
      if (reload) {
        try {
          reload();
        } catch {
          /* ignore bad payloads — still notify so the tab is aware */
        }
        handled = true;
      }
      if (reloadRegisteredStores(event.storageKey)) handled = true;
      if (!handled) return;
      // Always surface awareness after a mapped remote write.
      setBanner({
        keys: [event.storageKey],
        at: event.at,
      });
    });
  }, []);

  if (switchHeld) {
    return (
      <div
        role="alert"
        data-workspace-switch-held
        className="fixed inset-x-0 top-0 z-[200] flex justify-center px-3 pt-3"
      >
        <div className="flex max-w-xl items-start gap-3 rounded-[var(--am-radius-lg)] border border-[var(--am-state-warning)] bg-[var(--am-surface-raised)] px-4 py-3 text-[13px] shadow-[var(--am-shadow-md)]">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-state-warning)]" aria-hidden />
          <span className="min-w-0 flex-1 text-[var(--am-text-primary)]">
            {locale === "ar"
              ? "تم تغيير البيانات في نافذة أخرى (تبديل مساحة البيانات أو استعادة نسخة احتياطية). لا يمكن الحفظ من هذه النافذة. انسخ أي نص غير محفوظ ثم أعد التحميل."
              : "Data was changed in another tab (workspace switch or backup restore). This tab can no longer save. Copy any unsaved text, then reload."}
          </span>
          <button
            type="button"
            data-workspace-reload
            className="am-focus-ring shrink-0 rounded-md bg-[var(--am-blue-700)] px-3 py-1.5 text-[12px] font-semibold text-white"
            onClick={() => window.location.reload()}
          >
            {locale === "ar" ? "إعادة التحميل" : "Reload now"}
          </button>
        </div>
      </div>
    );
  }

  if (!banner) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--am-bottom-chrome-offset)+4.5rem)] z-[84] flex justify-center px-3 lg:bottom-20">
      <div className="pointer-events-auto flex max-w-lg items-center gap-2 rounded-[var(--am-radius-lg)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-3 py-2 text-[12px] shadow-[var(--am-shadow-md)]">
        <RefreshCw className="size-3.5 shrink-0 text-[var(--am-blue-700)]" aria-hidden />
        <span className="min-w-0 flex-1 text-[var(--am-text-secondary)]">
          {locale === "ar"
            ? "تم مزامنة بيانات من نافذة أخرى (تخزين المتصفح فقط)."
            : "Synced data from another tab (browser storage only)."}
        </span>
        <button
          type="button"
          className="am-focus-ring rounded-md px-2 py-1 text-[12px] font-semibold text-[var(--am-blue-700)]"
          onClick={() => setBanner(null)}
        >
          {locale === "ar" ? "إخفاء" : "Hide"}
        </button>
      </div>
    </div>
  );
}
