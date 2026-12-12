"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PackageSearch } from "lucide-react";

import { PageFrame } from "@/components/layout/page-frame";
import { tc } from "@/i18n/catalog";
import { useLocale } from "@/providers/locale-provider";

import {
  decodeRecordParam,
  itemDetailsHref,
  sparePartDetailsHref,
} from "@/lib/record-routes";
import {
  getSparePartByPartNumber,
  useSpareParts,
  useSparePartsHydrated,
} from "@/lib/spare-parts-store";
import {
  listItems,
  useItems,
  useItemsHydrated,
} from "@/lib/items-store";

/**
 * Legacy product route → live spare-part or catalog item detail.
 * Resolves from browser stores after hydrate (not seed-only).
 */
export default function ProductDetailsRedirectPage() {
  "use no memo"; // reads stores by key during render (React Compiler staleness)
  const params = useParams<{ partNumber: string }>();
  const router = useRouter();
  const { locale } = useLocale();
  const spareHydrated = useSparePartsHydrated();
  const itemsHydrated = useItemsHydrated();
  useSpareParts();
  useItems();

  const ready = spareHydrated && itemsHydrated;
  const partNumber = decodeRecordParam(params.partNumber ?? "");
  let target: string | null = null;
  if (ready) {
    const spare = getSparePartByPartNumber(partNumber);
    if (spare) {
      target = sparePartDetailsHref(spare.id);
    } else {
      const key = partNumber.trim().toLowerCase();
      const item = listItems().find(
        (row) =>
          row.partNumber?.toLowerCase() === key ||
          row.itemCode.toLowerCase() === key,
      );
      if (item) target = itemDetailsHref(item.itemCode);
    }
  }
  // FE-12: an unknown part number used to land on /items with no message.
  const notFound = ready && target == null;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (notFound) {
    return (
      <PageFrame className="am-page--flow gap-3">
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-[14px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-10 text-center shadow-[var(--am-shadow-card)]">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
            <PackageSearch className="size-6" aria-hidden />
          </span>
          <p className="text-[15px] font-bold text-[var(--am-text-primary)]">{tc(locale, "products.legacy.notFound")}</p>
          <Link href="/items" className="am-btn am-btn--secondary am-focus-ring">
            {tc(locale, "products.legacy.openItems")}
          </Link>
        </div>
      </PageFrame>
    );
  }

  return (
    <div className="flex min-h-[40vh] items-center justify-center px-4 text-[13px] text-[var(--am-text-secondary)]">
      …
    </div>
  );
}
