"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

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
import {
  RELOAD_SIGNAL_KEY,
  WORKSPACE_FLAG_KEY,
} from "@/lib/storage-workspace";
import { useLocale } from "@/providers/locale-provider";

const RELOADERS: Record<string, () => void> = {
  [INVENTORY_STOCK_STORAGE_KEY]: reloadInventoryStockFromStorage,
  [GOODS_RECEIPTS_STORAGE_KEY]: reloadGoodsReceiptsFromStorage,
  [PURCHASE_ORDERS_STORAGE_KEY]: reloadPurchaseOrdersFromStorage,
  [PURCHASE_INVOICES_STORAGE_KEY]: reloadPurchaseInvoicesFromStorage,
  [SALES_INVOICES_STORAGE_KEY]: reloadSalesInvoicesFromStorage,
  [RECEIPTS_PAYMENTS_STORAGE_KEY]: reloadReceiptsPaymentsFromStorage,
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

  // Workspace switch (real ↔ demo) or backup restore in another tab: this
  // page's in-memory stores are stale and its storage access is refused, so
  // reload to pick up the current workspace.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === WORKSPACE_FLAG_KEY || event.key === RELOAD_SIGNAL_KEY) {
        window.location.reload();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    return subscribeEntityWrites((event: CrossTabWriteEvent) => {
      const reload = RELOADERS[event.storageKey];
      if (!reload) return;
      try {
        reload();
      } catch {
        /* ignore bad payloads — still notify so the tab is aware */
      }
      // Always surface awareness after a mapped remote write.
      setBanner({
        keys: [event.storageKey],
        at: event.at,
      });
    });
  }, []);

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
