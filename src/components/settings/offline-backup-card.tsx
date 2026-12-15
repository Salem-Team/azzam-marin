"use client";

import { Check, HardDrive, ServerCog, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { formatCount } from "@/lib/format";
import { useLocale } from "@/providers/locale-provider";

/** Offline install: real daily backups of the database and their second copy (TA-BK-01/02/03). */

interface Folder {
  dir: string;
  ok: boolean;
  files: { name: string; bytes: number }[];
}

const COPY = {
  en: {
    title: "Automatic daily backups",
    body: "Once a day the system copies the whole database and keeps the last 30 copies. To restore one, close the system and run restore-backup in the system folder.",
    main: "Main copy",
    second: "Second copy",
    none: "No second copy folder. Add a USB disk or cloud folder path to data\\backup-mirror.txt.",
    latest: "Latest",
    copies: "copies",
    missing: "Not reachable",
    failed: "Could not load backup status.",
  },
  ar: {
    title: "النسخ الاحتياطي اليومي التلقائي",
    body: "مرة كل يوم السيستم بياخد نسخة من قاعدة البيانات كلها ويحتفظ بآخر 30 نسخة. للاسترجاع: اقفل السيستم وشغّل restore-backup من فولدر السيستم.",
    main: "النسخة الأساسية",
    second: "النسخة التانية",
    none: "مفيش فولدر للنسخة التانية. اكتب مسار فلاشة أو فولدر سحابي في data\\backup-mirror.txt.",
    latest: "آخر نسخة",
    copies: "نسخة",
    missing: "غير متاح",
    failed: "تعذّر تحميل حالة النسخ الاحتياطي.",
  },
} as const;

function dayOf(name: string): string {
  return name.slice(6, 16);
}

export function OfflineBackupCard() {
  const { locale } = useLocale();
  const c = COPY[locale];
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/api/backups", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { folders: Folder[] }) => setFolders(data.folders))
      .catch(() => setError(true));
  }, []);

  return (
    <DashboardCard title={c.title} icon={<ServerCog className="size-3.5" aria-hidden />} headerTone="tab" className="min-h-0" bodyClassName="flex min-h-0 flex-1 flex-col gap-2.5 p-3">
      <p className="text-[11.5px] leading-snug text-[var(--am-text-secondary)]">{c.body}</p>
      {error ? <p className="text-[12px] font-semibold text-[var(--am-state-danger)]">{c.failed}</p> : null}
      <ul className="flex flex-col gap-1.5">
        {(folders ?? []).map((f, i) => {
          const good = f.ok && f.files.length > 0;
          return (
            <li key={f.dir} className="flex items-center gap-2.5 rounded-[8px] border border-[var(--am-border-default)] px-2.5 py-1.5">
              <HardDrive className="size-4 shrink-0 text-[var(--am-text-muted)]" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-semibold text-[var(--am-text-primary)]">{i === 0 ? c.main : c.second}</span>
                <span className="block truncate text-[11px] text-[var(--am-text-muted)]" dir="ltr">{f.dir}</span>
              </span>
              <span
                className={
                  good
                    ? "inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[var(--am-success-600)]"
                    : "inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[var(--am-warning-600)]"
                }
              >
                {good ? <Check className="size-3.5" aria-hidden /> : <TriangleAlert className="size-3.5" aria-hidden />}
                {good ? `${c.latest} ${dayOf(f.files[0]!.name)} · ${formatCount(f.files.length, locale)} ${c.copies}` : c.missing}
              </span>
            </li>
          );
        })}
        {folders && folders.length < 2 ? (
          <li className="flex items-center gap-2.5 rounded-[8px] border border-dashed border-[var(--am-border-default)] px-2.5 py-1.5 text-[11.5px] text-[var(--am-warning-600)]">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            {c.none}
          </li>
        ) : null}
      </ul>
    </DashboardCard>
  );
}
