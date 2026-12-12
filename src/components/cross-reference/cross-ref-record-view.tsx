"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRightLeft,
  BadgeCheck,
  Boxes,
  Check,
  CircleAlert,
  Copy,
  Cog,
  Equal,
  ExternalLink,
  GitCompareArrows,
  Hash,
  LayoutDashboard,
  Link2,
  Lock,
  MoreHorizontal,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  Ship,
  Tags,
  Trash2,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import {
  CountPill,
  DEGREE_COLOR,
  DegreeMeter,
  EmptyState,
  ICON_BTN,
  ICON_BTN_DANGER,
  KindBadge,
  PartIdentity,
  StockChip,
  TH,
  THEAD,
  partName,
  useCrossRefData,
} from "@/components/cross-reference/cross-ref-shared";
import { CrossRefFormDrawer } from "@/components/cross-reference/cross-ref-form-drawer";
import { CrossRefReferenceDialog, sharedNumberOwners } from "@/components/cross-reference/cross-ref-reference-dialog";
import { RemoveDialog } from "@/components/cross-reference/cross-reference-hub";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import { KpiTile } from "@/components/dashboard/kpi-tile";
import { BANNER_BUTTON_CLASS, BANNER_GHOST_BUTTON_CLASS, ModuleBanner } from "@/components/dashboard/module-banner";
import { ItemCountryFlag } from "@/components/items/item-country-flag";
import { PageFrame, PageSurface } from "@/components/layout/page-frame";
import { PartThumb } from "@/components/spare-parts/spare-part-visuals";
import { DropdownPanel } from "@/components/ui/dropdown-panel";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { RecordTableRow, StretchedRecordLink } from "@/components/ui/record-row";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { tc, type CatalogKey } from "@/i18n/catalog";
import { txh, type CrossRefHubKey } from "@/i18n/cross-reference-hub";
import { activityActorDisplayName, activityActorDisplayRole } from "@/lib/activity-actor";
import { useClientActivity } from "@/lib/client-activity-store";
import { cn } from "@/lib/cn";
import { canViewCostClass } from "@/lib/cost-visibility";
import {
  CROSS_REF_ACTIVITY_ACTIONS,
  buildPartProfile,
  compareParts,
  degreeNeedsReview,
  isOneWay,
  isShort,
  partStock,
  rankAvailableAlternatives,
  reverseRowOf,
  type CrossRefPartProfile,
  type CrossRefPartStock,
  type OnHandOf,
} from "@/lib/cross-reference-overview";
import type { CrossRefRelationshipRow } from "@/lib/cross-reference-query";
import { formatCount, formatDateTime, formatEgp, formatShare } from "@/lib/format";
import { engineLabel } from "@/lib/marine-engines/engines-overview";
import { useMarineEngines } from "@/lib/marine-engines-store";
import { crossReferenceDetailsHref, itemDetailsHref, marineEngineDetailsHref, sparePartDetailsHref } from "@/lib/record-routes";
import { removeSpareAlternativeLink, removeSpareTypedReference } from "@/lib/spare-parts-store";
import { useClientMounted } from "@/lib/use-client-mounted";
import { getCountryLabel } from "@/lib/world-countries";
import { useLocale } from "@/providers/locale-provider";
import type { CatalogItem, CrossReferenceNumberTypeId, SparePartRecord, SparePartTypedReference } from "@/types/catalog";

/* ─────────────────────────── tabs ─────────────────────────── */

type DetailTab = "overview" | "numbers" | "alternatives" | "compare" | "activity";

const TABS: { id: DetailTab; label: CrossRefHubKey; icon: LucideIcon }[] = [
  { id: "overview", label: "xh.tab.overview", icon: LayoutDashboard },
  { id: "numbers", label: "xh.tab.numbers", icon: Hash },
  { id: "alternatives", label: "xh.tab.alternatives", icon: GitCompareArrows },
  { id: "compare", label: "xh.tab.compare", icon: ArrowLeftRight },
  { id: "activity", label: "xh.tab.activity", icon: Activity },
];

function parseTab(raw: string | null, hasAlt: boolean): DetailTab {
  if (raw && TABS.some((t) => t.id === raw)) return raw as DetailTab;
  return hasAlt ? "compare" : "overview";
}

/* ─────────────────────────── page ─────────────────────────── */

export function CrossRefRecordView({ partId }: { partId: string }) {
  return (
    <ToastProvider>
      <PartRecord partId={partId} />
    </ToastProvider>
  );
}

function PartRecord({ partId }: { partId: string }) {
  "use no memo";
  const { locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { ready, parts, itemsById, rows, onHandOf } = useCrossRefData();

  const altParam = searchParams.get("alt");
  const tab = parseTab(searchParams.get("tab"), Boolean(altParam));

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [editing, setEditing] = useState<CrossRefRelationshipRow | null>(null);
  const [reverseOf, setReverseOf] = useState<CrossRefRelationshipRow | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [refOpen, setRefOpen] = useState(false);
  const [refEditing, setRefEditing] = useState<SparePartTypedReference | null>(null);
  const [refKey, setRefKey] = useState(0);
  const [refRemove, setRefRemove] = useState<SparePartTypedReference | null>(null);
  const [removeTarget, setRemoveTarget] = useState<CrossRefRelationshipRow | null>(null);
  const [removing, setRemoving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const actionsId = useId();

  useEffect(() => {
    if (!actionsOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setActionsOpen(false);
    const onPointer = (e: MouseEvent) => {
      if (!actionsRef.current?.contains(e.target as Node)) setActionsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [actionsOpen]);

  const part = ready ? parts.find((p) => p.id === partId) : undefined;

  if (!ready) {
    return (
      <PageFrame>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <p className="text-[13px] text-[var(--am-text-secondary)]">{txh(locale, "xh.rec.loading")}</p>
        </PageSurface>
      </PageFrame>
    );
  }

  if (!part) {
    return (
      <PageFrame>
        <PageSurface className="items-center justify-center gap-3 p-8 text-center">
          <GitCompareArrows className="size-8 text-[var(--am-text-secondary)]" aria-hidden />
          <p className="text-[14px] font-semibold">{txh(locale, "xh.rec.notFound")}</p>
          <Link href="/cross-reference" className="am-btn am-btn--secondary am-focus-ring">
            <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
            {txh(locale, "xh.rec.back")}
          </Link>
        </PageSurface>
      </PageFrame>
    );
  }

  const current: SparePartRecord = part;
  const profile = buildPartProfile(current, rows, itemsById);
  const item = profile.item;
  const stock = partStock(current, itemsById, onHandOf);
  const ranked = rankAvailableAlternatives(profile.outgoing, itemsById, onHandOf);
  const mutual = profile.outgoing.filter((r) => !isOneWay(r, rows)).length;
  const reviewCount = [...profile.outgoing, ...profile.incoming].filter((r) => degreeNeedsReview(r.degree)).length;
  const originLabel = getCountryLabel(current.countryCode, locale) || current.countryOfOrigin;
  const name = partName(current, item, locale);

  function setTab(next: DetailTab, alt?: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "overview") params.delete("tab");
    else params.set("tab", next);
    if (alt !== undefined) params.set("alt", alt);
    if (next !== "compare" && alt === undefined) params.delete("alt");
    const qs = params.toString();
    router.replace(qs ? `?${qs}` : "?", { scroll: false });
  }

  function openCreate() {
    setFormMode("create");
    setEditing(null);
    setReverseOf(null);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openEdit(row: CrossRefRelationshipRow) {
    setFormMode("edit");
    setEditing(row);
    setReverseOf(null);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openReverse(row: CrossRefRelationshipRow) {
    setFormMode("create");
    setEditing(null);
    setReverseOf(row);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  }

  function openReference(ref: SparePartTypedReference | null) {
    setRefEditing(ref);
    setRefKey((k) => k + 1);
    setRefOpen(true);
  }

  function confirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      removeSpareAlternativeLink(removeTarget.originalId, removeTarget.alternativeId);
      toast.push(tc(locale, "xref.removeSuccess"));
      setRemoveTarget(null);
    } catch {
      toast.push(tc(locale, "xref.form.error.generic"), "error");
    } finally {
      setRemoving(false);
    }
  }

  function confirmRefRemove() {
    if (!refRemove) return;
    try {
      removeSpareTypedReference(current.id, refRemove.id);
      toast.push(txh(locale, "xh.num.removed"));
      setRefRemove(null);
    } catch {
      toast.push(tc(locale, "xref.form.error.generic"), "error");
    }
  }

  async function copyPartNumber() {
    try {
      await navigator.clipboard.writeText(current.partNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
      toast.push(tc(locale, "spare.copied"));
    } catch {
      /* clipboard may be denied */
    }
  }

  const totalNumbers = profile.uniqueNumbers;
  const short = isShort(stock);
  const kpis = [
    {
      id: "numbers",
      icon: Hash,
      tone: "blue" as const,
      label: txh(locale, "xh.rec.kpi.numbers"),
      value: formatCount(totalNumbers, locale),
      footer: (
        <span>
          <bdi dir="ltr">{profile.typesCovered}/5</bdi> {txh(locale, "xh.rec.kpi.numbersFoot")}
        </span>
      ),
    },
    {
      id: "alts",
      icon: GitCompareArrows,
      tone: "purple" as const,
      label: txh(locale, "xh.rec.kpi.alts"),
      value: formatCount(profile.outgoing.length, locale),
      footer: `${formatCount(mutual, locale)} ${txh(locale, "xh.rec.kpi.altsFoot")}`,
    },
    {
      id: "incoming",
      icon: ArrowRightLeft,
      tone: "blue" as const,
      label: txh(locale, "xh.rec.kpi.incoming"),
      value: formatCount(profile.incoming.length, locale),
      footer: txh(locale, "xh.rec.kpi.incomingFoot"),
    },
    {
      id: "best",
      icon: BadgeCheck,
      tone: profile.bestDegree == null ? ("orange" as const) : degreeNeedsReview(profile.bestDegree) ? ("orange" as const) : ("green" as const),
      label: txh(locale, "xh.rec.kpi.best"),
      value: profile.bestDegree ? tc(locale, `spare.compat.degree.${profile.bestDegree}`) : "—",
      footer: `${formatCount(reviewCount, locale)} ${txh(locale, "xh.rec.kpi.bestFoot")}`,
    },
    {
      id: "stock",
      icon: Package,
      tone: stock.health === "ok" ? ("green" as const) : stock.health === "no_ledger" ? ("blue" as const) : stock.health === "out" ? ("red" as const) : ("orange" as const),
      label: txh(locale, "xh.rec.kpi.stock"),
      value: stock.health === "no_ledger" ? "—" : formatCount(stock.qty, locale),
      footer: txh(locale, `xh.stock.${stock.health}` as CrossRefHubKey),
    },
    {
      id: "subs",
      icon: PackageCheck,
      tone: short && ranked.length === 0 ? ("red" as const) : ranked.length > 0 ? ("green" as const) : ("blue" as const),
      label: txh(locale, "xh.rec.kpi.subs"),
      value: formatCount(ranked.length, locale),
      footer: txh(locale, short ? (ranked.length > 0 ? "xh.rec.kpi.subsShort" : "xh.rec.kpi.subsNone") : "xh.rec.kpi.subsFoot"),
    },
  ];

  const menuItem =
    "flex w-full items-center gap-2 px-3 py-2 text-start text-[12.5px] font-medium hover:bg-[var(--am-surface-page)]";

  return (
    <PageFrame className="am-page--flow gap-3">
      <div className="am-xref-record flex w-full min-w-0 flex-col">
        <div className="am-dash-waves" aria-hidden />

        <div className="relative z-[1] shrink-0">
          <ModuleBanner
            eyebrow={
              <Link
                href="/cross-reference"
                className="am-focus-ring inline-flex items-center gap-1 rounded text-[11.5px] font-semibold text-white/80 hover:text-white"
              >
                <ArrowLeft className="size-3.5 rtl:rotate-180" aria-hidden />
                {txh(locale, "xh.rec.back")}
              </Link>
            }
            title={name}
            subtitle={
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <button
                  type="button"
                  onClick={() => void copyPartNumber()}
                  title={txh(locale, "xh.rec.copy")}
                  className="am-focus-ring inline-flex items-center gap-1.5 rounded-[6px] bg-white/12 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/20"
                >
                  <span className="text-white/70">P/N</span>
                  <span className="font-mono" dir="ltr">
                    {current.partNumber}
                  </span>
                  {copied ? <Check className="size-3" aria-hidden /> : <Copy className="size-3 opacity-80" aria-hidden />}
                </button>
                {current.oemNumber ? (
                  <span className="inline-flex items-center gap-1 rounded-[6px] bg-white/8 px-2 py-0.5 text-[11px] text-white/85">
                    <span className="text-white/65">OEM</span>
                    <span className="font-mono" dir="ltr">
                      {current.oemNumber}
                    </span>
                  </span>
                ) : null}
                <span className="text-white/85">{current.manufacturer}</span>
                <span className="inline-flex items-center gap-1.5 text-white/85">
                  <ItemCountryFlag code={current.countryCode} className="h-3 w-[18px] rounded-[2px]" />
                  {originLabel}
                </span>
                <span className="text-white/80">{tc(locale, `spare.category.${current.partCategory}` as CatalogKey)}</span>
              </span>
            }
            leading={
              <span className="block rounded-full ring-2 ring-white/30">
                <PartThumb item={item} category={current.partCategory} size="lg" />
              </span>
            }
            actions={
              <>
                <button
                  type="button"
                  className={BANNER_GHOST_BUTTON_CLASS}
                  onClick={() => openReference(null)}
                  aria-label={txh(locale, "xh.rec.addNumber")}
                  title={txh(locale, "xh.rec.addNumber")}
                >
                  <Tags className="size-3.5" aria-hidden />
                  <span className="hidden md:inline">{txh(locale, "xh.rec.addNumber")}</span>
                </button>
                <button
                  type="button"
                  className={BANNER_BUTTON_CLASS}
                  onClick={openCreate}
                  aria-label={txh(locale, "xh.rec.addAlt")}
                  title={txh(locale, "xh.rec.addAlt")}
                >
                  <Plus className="size-3.5" aria-hidden />
                  <span className="hidden sm:inline">{txh(locale, "xh.rec.addAlt")}</span>
                </button>
                <div ref={actionsRef} className="relative">
                  <button
                    type="button"
                    className={cn(BANNER_GHOST_BUTTON_CLASS, "px-2")}
                    aria-label={txh(locale, "xh.rec.more")}
                    aria-haspopup="menu"
                    aria-expanded={actionsOpen}
                    aria-controls={actionsId}
                    onClick={() => setActionsOpen((v) => !v)}
                  >
                    <MoreHorizontal className="size-4" aria-hidden />
                  </button>
                  {actionsOpen ? (
                    <DropdownPanel id={actionsId} role="menu" className="min-w-[13rem]">
                      <Link href={sparePartDetailsHref(current.id)} role="menuitem" className={menuItem} onClick={() => setActionsOpen(false)}>
                        <Cog className="size-3.5" aria-hidden />
                        {txh(locale, "xh.rec.openSpare")}
                      </Link>
                      {item ? (
                        <Link href={itemDetailsHref(item.itemCode)} role="menuitem" className={menuItem} onClick={() => setActionsOpen(false)}>
                          <Package className="size-3.5" aria-hidden />
                          {txh(locale, "xh.rec.openItem")}
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        role="menuitem"
                        className={cn(menuItem, "border-t border-[var(--am-border-default)]")}
                        onClick={() => {
                          setActionsOpen(false);
                          setTab("activity");
                        }}
                      >
                        <Activity className="size-3.5" aria-hidden />
                        {txh(locale, "xh.tab.activity")}
                      </button>
                    </DropdownPanel>
                  ) : null}
                </div>
              </>
            }
          />
          <div className="am-dash-kpi-overlap relative z-10">
            <div className="am-kpi-grid" data-count="6" data-compact="true" role="list" aria-label="KPIs">
              {kpis.map(({ id, ...k }) => (
                <div key={id} role="listitem" className="h-full min-h-0 min-w-0">
                  <KpiTile {...k} valueTone={k.tone === "purple" ? "neutral" : k.tone} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <nav
          role="tablist"
          aria-label={name}
          className="relative z-[1] flex gap-1 overflow-x-auto rounded-[12px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] p-1 shadow-[var(--am-shadow-card)] [scrollbar-width:thin]"
        >
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            const count =
              t.id === "numbers"
                ? profile.spineCount + profile.typedCount
                : t.id === "alternatives"
                  ? profile.outgoing.length + profile.incoming.length
                  : null;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  "am-focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-[9px] px-3 py-2 text-[12.5px] font-bold am-transition-colors",
                  active
                    ? "bg-[linear-gradient(90deg,var(--am-navy-900),var(--am-navy-800))] text-white shadow-[0_2px_6px_rgba(6,26,58,0.25)]"
                    : "text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]",
                )}
                onClick={() => setTab(t.id)}
              >
                <Icon className="size-3.5" aria-hidden />
                {txh(locale, t.label)}
                {count != null && count > 0 ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-px text-[10px] font-bold",
                      active ? "bg-white/20 text-white" : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)] ring-1 ring-[var(--am-border-default)]",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div role="tabpanel" className="relative z-[1] flex min-w-0 flex-col gap-3">
          {tab === "overview" ? (
            <>
              <div className="am-xref-rec-grid">
                <div>
                  <IdentityCard part={current} item={item} originLabel={originLabel} />
                </div>
                <div>
                  <RelationshipMapCard profile={profile} rows={rows} onCompare={(id) => setTab("compare", id)} onAdd={openCreate} />
                </div>
              </div>
              <SubstitutionGuideCard
                profile={profile}
                stock={stock}
                itemsById={itemsById}
                onHandOf={onHandOf}
                onCompare={(id) => setTab("compare", id)}
                onAdd={openCreate}
              />
            </>
          ) : null}
          {tab === "numbers" ? (
            <NumbersCard
              part={current}
              parts={parts}
              itemsById={itemsById}
              onAdd={() => openReference(null)}
              onEdit={(ref) => openReference(ref)}
              onRemove={setRefRemove}
            />
          ) : null}
          {tab === "alternatives" ? (
            <>
              <OutgoingCard
                profile={profile}
                rows={rows}
                itemsById={itemsById}
                onHandOf={onHandOf}
                onCompare={(id) => setTab("compare", id)}
                onEdit={openEdit}
                onReverse={openReverse}
                onRemove={setRemoveTarget}
                onAdd={openCreate}
              />
              <IncomingCard
                profile={profile}
                itemsById={itemsById}
                onHandOf={onHandOf}
                onCompare={(id) => setTab("compare", id)}
                onEdit={openEdit}
                onRemove={setRemoveTarget}
              />
            </>
          ) : null}
          {tab === "compare" ? (
            <CompareTab
              profile={profile}
              rows={rows}
              itemsById={itemsById}
              onHandOf={onHandOf}
              selectedId={altParam}
              onSelect={(id) => setTab("compare", id)}
              onEdit={openEdit}
              onReverse={openReverse}
              onRemove={setRemoveTarget}
              onAdd={openCreate}
            />
          ) : null}
          {tab === "activity" ? <ActivityCard part={current} /> : null}
        </div>
      </div>

      {formOpen ? (
        <CrossRefFormDrawer
          key={formKey}
          open={formOpen}
          locale={locale}
          mode={formMode}
          row={editing}
          preferredOriginalId={reverseOf ? reverseOf.alternativeId : (editing?.originalId ?? current.id)}
          preferredAlternative={
            reverseOf ? { id: reverseOf.originalId, degree: reverseOf.degree, kind: reverseOf.relationshipKind } : undefined
          }
          onClose={() => setFormOpen(false)}
          onSaved={() => toast.push(tc(locale, "xref.form.saved"))}
        />
      ) : null}

      {refOpen ? (
        <CrossRefReferenceDialog
          key={refKey}
          open={refOpen}
          part={current}
          parts={parts}
          reference={refEditing}
          onClose={() => setRefOpen(false)}
          onSaved={(mode) => {
            toast.push(txh(locale, mode === "create" ? "xh.num.added" : "xh.num.updated"));
            setRefOpen(false);
          }}
        />
      ) : null}

      <RemoveDialog
        row={removeTarget}
        removing={removing}
        onClose={() => (!removing ? setRemoveTarget(null) : undefined)}
        onConfirm={confirmRemove}
      />

      <RefRemoveDialog reference={refRemove} onClose={() => setRefRemove(null)} onConfirm={confirmRefRemove} />
    </PageFrame>
  );
}

/* ─────────────────────────── overview ─────────────────────────── */

function IdentityCard({ part, item, originLabel }: { part: SparePartRecord; item: CatalogItem | undefined; originLabel: string }) {
  const { locale } = useLocale();
  const rows: { label: string; value: ReactNode; mono?: boolean }[] = [
    { label: tc(locale, "xref.refType.part_number"), value: part.partNumber || "—", mono: true },
    { label: tc(locale, "xref.refType.oem"), value: part.oemNumber || "—", mono: true },
    { label: tc(locale, "xref.refType.mpn"), value: part.manufacturerPartNumber || "—", mono: true },
    { label: txh(locale, "xh.list.manufacturer"), value: part.manufacturer || "—" },
    {
      label: txh(locale, "xh.id.origin"),
      value: (
        <span className="inline-flex items-center gap-1.5">
          <ItemCountryFlag code={part.countryCode} className="h-3 w-[18px] rounded-[2px]" />
          {originLabel || "—"}
        </span>
      ),
    },
    { label: txh(locale, "xh.id.category"), value: tc(locale, `spare.category.${part.partCategory}` as CatalogKey) },
    {
      label: txh(locale, "xh.id.itemCode"),
      value: item ? (
        <Link href={itemDetailsHref(item.itemCode)} className="am-focus-ring rounded font-mono text-[var(--am-blue-700)] hover:underline" dir="ltr">
          {item.itemCode}
        </Link>
      ) : (
        "—"
      ),
    },
    { label: txh(locale, "xh.id.barcode"), value: item?.barcode || "—", mono: true },
    { label: txh(locale, "xh.id.sell"), value: item && item.sellEgp > 0 ? formatEgp(item.sellEgp, locale) : "—" },
  ];
  return (
    <DashboardCard
      title={txh(locale, "xh.id.title")}
      icon={<Package className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="h-full min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <Link
          href={sparePartDetailsHref(part.id)}
          className="am-focus-ring inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-[11.5px] font-bold text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)]"
        >
          {txh(locale, "xh.rec.openSpare")}
          <ExternalLink className="size-3" aria-hidden />
        </Link>
      }
    >
      <dl className="divide-y divide-[var(--am-border-default)]">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] items-center gap-3 px-3.5 py-2">
            <dt className="text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{r.label}</dt>
            <dd className={cn("min-w-0 truncate text-[12.5px] font-bold text-[var(--am-text-primary)]", r.mono && "font-mono")} dir={r.mono ? "ltr" : undefined}>
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
    </DashboardCard>
  );
}

/** Incoming originals → this part → outgoing alternatives. */
function RelationshipMapCard({
  profile,
  rows,
  onCompare,
  onAdd,
}: {
  profile: CrossRefPartProfile;
  rows: readonly CrossRefRelationshipRow[];
  onCompare: (counterpartId: string) => void;
  onAdd: () => void;
}) {
  const { locale } = useLocale();
  const empty = profile.outgoing.length === 0 && profile.incoming.length === 0;
  const Node = ({ row, side }: { row: CrossRefRelationshipRow; side: "in" | "out" }) => {
    const other = side === "out" ? row.alternative : row.original;
    const otherItem = side === "out" ? row.alternativeItem : row.originalItem;
    const mutual = !isOneWay(row, rows);
    return (
      <li>
        <button
          type="button"
          onClick={() => onCompare(other.id)}
          className="am-focus-ring group flex w-full min-w-0 items-center gap-2 rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] px-2.5 py-2 text-start shadow-[0_1px_4px_rgba(8,60,130,0.06)] am-transition-colors hover:border-[var(--am-blue-700)]"
          style={{ borderInlineStartWidth: 3, borderInlineStartColor: DEGREE_COLOR[row.degree] }}
        >
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12px] font-bold text-[var(--am-text-primary)] group-hover:text-[var(--am-blue-700)]">
              {partName(other, otherItem, locale)}
            </span>
            <span className="flex items-center gap-1.5 text-[10.5px] text-[var(--am-text-muted)]">
              <bdi dir="ltr" className="truncate font-mono">
                {other.partNumber}
              </bdi>
              <span aria-hidden>·</span>
              <span className="truncate">{other.manufacturer}</span>
            </span>
          </span>
          <span className="flex shrink-0 flex-col items-end gap-0.5">
            <DegreeMeter degree={row.degree} showLabel={false} />
            {mutual ? <ArrowLeftRight className="size-3 text-[var(--am-blue-700)]" aria-label={txh(locale, "xh.dir.mutual")} /> : null}
          </span>
        </button>
      </li>
    );
  };
  return (
    <DashboardCard
      title={txh(locale, "xh.map.title")}
      icon={<GitCompareArrows className="size-3.5" aria-hidden />}
      headerTone="tab"
      className="h-full min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-3"
    >
      {empty ? (
        <EmptyState
          icon={Link2}
          action={
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
              <Plus className="size-4" aria-hidden />
              {txh(locale, "xh.rec.addAlt")}
            </button>
          }
        >
          {txh(locale, "xh.map.empty")}
        </EmptyState>
      ) : (
        <div className="grid min-h-0 flex-1 items-center gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <section className="min-w-0">
            <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-secondary)]">
              {txh(locale, "xh.map.incoming")} · {profile.incoming.length}
            </h3>
            {profile.incoming.length === 0 ? (
              <p className="rounded-[10px] border border-dashed border-[var(--am-border-default)] px-3 py-3 text-center text-[11.5px] text-[var(--am-text-muted)]">
                {txh(locale, "xh.map.noIncoming")}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {profile.incoming.slice(0, 5).map((r) => (
                  <Node key={r.id} row={r} side="in" />
                ))}
              </ul>
            )}
          </section>

          <div className="flex items-center justify-center gap-1.5 py-1">
            <span className="hidden h-px w-5 bg-[var(--am-border-strong)] lg:block" aria-hidden />
            <span className="inline-flex flex-col items-center gap-1 rounded-[14px] bg-[linear-gradient(160deg,var(--am-navy-900),var(--am-navy-800))] px-4 py-3 text-center text-white shadow-[var(--am-shadow-md)]">
              <ArrowRightLeft className="size-5" aria-hidden />
              <bdi dir="ltr" className="max-w-[9rem] truncate font-mono text-[12px] font-bold">
                {profile.part.partNumber}
              </bdi>
              <span className="text-[10px] text-white/75">{profile.part.manufacturer}</span>
            </span>
            <span className="hidden h-px w-5 bg-[var(--am-border-strong)] lg:block" aria-hidden />
          </div>

          <section className="min-w-0">
            <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-secondary)]">
              {txh(locale, "xh.map.outgoing")} · {profile.outgoing.length}
            </h3>
            {profile.outgoing.length === 0 ? (
              <p className="rounded-[10px] border border-dashed border-[var(--am-border-default)] px-3 py-3 text-center text-[11.5px] text-[var(--am-text-muted)]">
                {txh(locale, "xh.map.noOutgoing")}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {profile.outgoing.slice(0, 5).map((r) => (
                  <Node key={r.id} row={r} side="out" />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </DashboardCard>
  );
}

function SubstitutionGuideCard({
  profile,
  stock,
  itemsById,
  onHandOf,
  onCompare,
  onAdd,
}: {
  profile: CrossRefPartProfile;
  stock: CrossRefPartStock;
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHandOf;
  onCompare: (id: string) => void;
  onAdd: () => void;
}) {
  const { locale } = useLocale();
  const short = isShort(stock);
  const all = [...profile.outgoing]
    .map((row) => ({ row, stock: partStock(row.alternative, itemsById, onHandOf) }))
    .sort((a, b) => {
      const av = a.stock.qty > 0 && a.stock.health !== "no_ledger" ? 0 : 1;
      const bv = b.stock.qty > 0 && b.stock.health !== "no_ledger" ? 0 : 1;
      return av - bv || DEGREE_RANK[a.row.degree] - DEGREE_RANK[b.row.degree] || b.stock.qty - a.stock.qty;
    });
  const baseSell = profile.item?.sellEgp ?? 0;
  return (
    <DashboardCard
      title={txh(locale, "xh.guide.title")}
      icon={<Boxes className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-col p-0"
      action={
        short ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--am-danger-600)_12%,var(--am-surface-raised))] px-2 py-0.5 text-[11px] font-bold text-[var(--am-danger-600)]">
            <TriangleAlert className="size-3" aria-hidden />
            {txh(locale, `xh.stock.${stock.health}` as CrossRefHubKey)}
          </span>
        ) : null
      }
    >
      {all.length === 0 ? (
        <EmptyState
          icon={GitCompareArrows}
          action={
            <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onAdd}>
              <Plus className="size-4" aria-hidden />
              {txh(locale, "xh.rec.addAlt")}
            </button>
          }
        >
          {txh(locale, "xh.guide.empty")}
        </EmptyState>
      ) : (
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-2 p-3">
          {all.map(({ row, stock: altStock }, i) => {
            const sell = row.alternativeItem?.sellEgp ?? 0;
            const delta = baseSell > 0 && sell > 0 ? Math.round(((sell - baseSell) / baseSell) * 1000) / 10 : null;
            const ready = altStock.qty > 0 && altStock.health !== "no_ledger";
            return (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => onCompare(row.alternativeId)}
                  className={cn(
                    "am-focus-ring group flex h-full w-full flex-col gap-2 rounded-[12px] border bg-[var(--am-surface-raised)] p-3 text-start am-transition-colors hover:border-[var(--am-blue-700)] hover:shadow-[var(--am-shadow-card)]",
                    ready && i === 0 ? "border-[color-mix(in_srgb,var(--am-success-600)_45%,var(--am-border-default))]" : "border-[var(--am-border-default)]",
                  )}
                >
                  <span className="flex items-start justify-between gap-2">
                    <PartIdentity part={row.alternative} item={row.alternativeItem} href={null} meta={row.alternative.manufacturer} />
                    {ready && i === 0 ? (
                      <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,var(--am-success-600)_14%,var(--am-surface-raised))] px-2 py-0.5 text-[10px] font-bold text-[var(--am-success-600)]">
                        {txh(locale, "xh.guide.best")}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <DegreeMeter degree={row.degree} />
                    <KindBadge kind={row.relationshipKind} />
                  </span>
                  <span className="mt-auto grid grid-cols-2 gap-2 border-t border-[var(--am-border-default)] pt-2 text-[11px]">
                    <span>
                      <span className="block text-[var(--am-text-muted)]">{txh(locale, "xh.list.stock")}</span>
                      <StockChip stock={altStock} />
                    </span>
                    <span>
                      <span className="block text-[var(--am-text-muted)]">{txh(locale, "xh.id.sell")}</span>
                      <span className="font-bold tabular-nums text-[var(--am-text-primary)]">{sell > 0 ? formatEgp(sell, locale) : "—"}</span>
                      {delta != null && delta !== 0 ? (
                        <span
                          className={cn("ms-1 text-[10.5px] font-bold tabular-nums", delta < 0 ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]")}
                          dir="ltr"
                        >
                          {delta > 0 ? "+" : ""}
                          {formatShare(delta, locale)}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  {degreeNeedsReview(row.degree) ? (
                    <span className="flex items-center gap-1 text-[10.5px] font-semibold text-[var(--am-warning-600)]">
                      <CircleAlert className="size-3" aria-hidden />
                      {txh(locale, "xh.guide.check")}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </DashboardCard>
  );
}

const DEGREE_RANK = { exact: 0, high: 1, partial: 2, functional: 3 } as const;

/* ─────────────────────────── reference numbers ─────────────────────────── */

const TYPE_TONE: Record<CrossReferenceNumberTypeId, string> = {
  oem: "bg-[color-mix(in_srgb,var(--am-chart-primary)_12%,var(--am-surface-raised))] text-[var(--am-blue-700)]",
  part_number: "bg-[color-mix(in_srgb,var(--am-navy-800)_12%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
  mpn: "bg-[color-mix(in_srgb,var(--am-chart-secondary)_14%,var(--am-surface-raised))] text-[var(--am-text-primary)]",
  alternative: "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]",
  compatible: "bg-[color-mix(in_srgb,var(--am-warning-600)_14%,var(--am-surface-raised))] text-[var(--am-warning-600)]",
};

function TypeBadge({ type }: { type: CrossReferenceNumberTypeId }) {
  const { locale } = useLocale();
  return (
    <span className={cn("inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold", TYPE_TONE[type])}>
      {tc(locale, `xref.refType.${type}`)}
    </span>
  );
}

function NumbersCard({
  part,
  parts,
  itemsById,
  onAdd,
  onEdit,
  onRemove,
}: {
  part: SparePartRecord;
  parts: readonly SparePartRecord[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onAdd: () => void;
  onEdit: (ref: SparePartTypedReference) => void;
  onRemove: (ref: SparePartTypedReference) => void;
}) {
  const { locale } = useLocale();
  const spine: { type: CrossReferenceNumberTypeId; value: string }[] = [
    { type: "part_number" as const, value: part.partNumber },
    { type: "oem" as const, value: part.oemNumber },
    { type: "mpn" as const, value: part.manufacturerPartNumber },
  ].filter((s) => s.value.trim());
  const typed = [...(part.typedReferences ?? [])].sort((a, b) => a.type.localeCompare(b.type) || a.value.localeCompare(b.value));
  const total = spine.length + typed.length;

  const SharedHint = ({ value }: { value: string }) => {
    const owners = sharedNumberOwners(value, part.id, parts);
    if (owners.length === 0) return null;
    return (
      <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[10.5px] text-[var(--am-text-muted)]">
        <Link2 className="size-3" aria-hidden />
        {txh(locale, "xh.num.sharedWith")}
        {owners.slice(0, 3).map((o) => (
          <Link key={o.id} href={crossReferenceDetailsHref(o.id)} className="am-focus-ring rounded font-mono font-bold text-[var(--am-blue-700)] hover:underline" dir="ltr">
            {o.partNumber}
          </Link>
        ))}
        <span className="sr-only">{partName(owners[0]!, itemsById.get(owners[0]!.itemId), locale)}</span>
      </span>
    );
  };

  return (
    <DashboardCard
      title={txh(locale, "xh.num.title")}
      icon={<Hash className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <span className="flex items-center gap-2">
          <CountPill value={total} />
          <button type="button" className="am-btn am-btn--primary am-focus-ring h-8 px-3 text-[12px]" onClick={onAdd}>
            <Plus className="size-3.5" aria-hidden />
            {txh(locale, "xh.rec.addNumber")}
          </button>
        </span>
      }
    >
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--am-border-default)] px-3.5 py-2.5">
        {(["oem", "part_number", "mpn", "alternative", "compatible"] as const).map((t) => {
          const n = typed.filter((r) => r.type === t).length + spine.filter((s) => s.type === t).length;
          return (
            <span
              key={t}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold",
                n > 0
                  ? "border-[color-mix(in_srgb,var(--am-blue-700)_30%,var(--am-border-default))] text-[var(--am-text-primary)]"
                  : "border-dashed border-[var(--am-border-default)] text-[var(--am-text-muted)]",
              )}
            >
              {n > 0 ? <Check className="size-3 text-[var(--am-success-600)]" aria-hidden /> : null}
              {tc(locale, `xref.refType.${t}`)}
              <span className="tabular-nums text-[var(--am-text-muted)]">{n}</span>
            </span>
          );
        })}
      </div>
      {total === 0 ? (
        <EmptyState icon={Hash}>{txh(locale, "xh.num.empty")}</EmptyState>
      ) : (
        <div className="min-h-0 overflow-x-auto">
          <table className="am-table w-full min-w-[720px] text-[12.5px]">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>{tc(locale, "xref.col.refType")}</th>
                <th className={TH}>{tc(locale, "xref.col.refValue")}</th>
                <th className={TH}>{txh(locale, "xh.list.manufacturer")}</th>
                <th className={TH}>{tc(locale, "xref.col.notes")}</th>
                <th className={TH}>{txh(locale, "xh.num.source")}</th>
                <th className={cn(TH, "w-[84px] text-center")}>
                  <span className="sr-only">{txh(locale, "xh.list.actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {spine.map((s) => (
                <tr key={`spine-${s.type}`} className="border-t border-[var(--am-border-default)]">
                  <td className="px-2.5 py-2">
                    <TypeBadge type={s.type} />
                  </td>
                  <td className="px-2.5 py-2">
                    <bdi dir="ltr" className="font-mono font-bold text-[var(--am-text-primary)]">
                      {s.value}
                    </bdi>
                    <SharedHint value={s.value} />
                  </td>
                  <td className="px-2.5 py-2 text-[var(--am-text-secondary)]">{part.manufacturer || "—"}</td>
                  <td className="px-2.5 py-2 text-[var(--am-text-muted)]">—</td>
                  <td className="px-2.5 py-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--am-text-secondary)]">
                      <Lock className="size-3" aria-hidden />
                      {txh(locale, "xh.num.master")}
                    </span>
                  </td>
                  <td className="px-1.5 py-2 text-center">
                    <Link href={sparePartDetailsHref(part.id)} className={ICON_BTN} title={txh(locale, "xh.num.editInSpare")} aria-label={txh(locale, "xh.num.editInSpare")}>
                      <ExternalLink className="size-4" aria-hidden />
                    </Link>
                  </td>
                </tr>
              ))}
              {typed.map((r) => (
                <tr key={r.id} className="border-t border-[var(--am-border-default)]">
                  <td className="px-2.5 py-2">
                    <TypeBadge type={r.type} />
                  </td>
                  <td className="px-2.5 py-2">
                    <bdi dir="ltr" className="font-mono font-bold text-[var(--am-text-primary)]">
                      {r.value}
                    </bdi>
                    <SharedHint value={r.value} />
                  </td>
                  <td className="px-2.5 py-2 text-[var(--am-text-secondary)]">{r.manufacturer || "—"}</td>
                  <td className="max-w-[16rem] px-2.5 py-2">
                    <span className="line-clamp-2 text-[11.5px] text-[var(--am-text-secondary)]">{r.notes || "—"}</span>
                  </td>
                  <td className="px-2.5 py-2">
                    <span className="text-[11px] font-semibold text-[var(--am-blue-700)]">{txh(locale, "xh.num.custom")}</span>
                  </td>
                  <td className="px-1.5 py-2">
                    <span className="flex items-center justify-center gap-0.5">
                      <button type="button" className={ICON_BTN} onClick={() => onEdit(r)} aria-label={`${txh(locale, "xh.num.edit")} ${r.value}`} title={txh(locale, "xh.num.edit")}>
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <button type="button" className={ICON_BTN_DANGER} onClick={() => onRemove(r)} aria-label={`${txh(locale, "xh.num.remove")} ${r.value}`} title={txh(locale, "xh.num.remove")}>
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}

function RefRemoveDialog({
  reference,
  onClose,
  onConfirm,
}: {
  reference: SparePartTypedReference | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { locale } = useLocale();
  return (
    <ModalConfirm
      open={Boolean(reference)}
      title={txh(locale, "xh.num.removeTitle")}
      body={txh(locale, "xh.num.removeBody")}
      detail={reference ? `${tc(locale, `xref.refType.${reference.type}`)} · ${reference.value}` : ""}
      confirmLabel={txh(locale, "xh.num.remove")}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

/* ─────────────────────────── alternatives ─────────────────────────── */

function OutgoingCard({
  profile,
  rows,
  itemsById,
  onHandOf,
  onCompare,
  onEdit,
  onReverse,
  onRemove,
  onAdd,
}: {
  profile: CrossRefPartProfile;
  rows: readonly CrossRefRelationshipRow[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHandOf;
  onCompare: (id: string) => void;
  onEdit: (row: CrossRefRelationshipRow) => void;
  onReverse: (row: CrossRefRelationshipRow) => void;
  onRemove: (row: CrossRefRelationshipRow) => void;
  onAdd: () => void;
}) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={txh(locale, "xh.out.title")}
      icon={<GitCompareArrows className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={
        <span className="flex items-center gap-2">
          <CountPill value={profile.outgoing.length} />
          <button type="button" className="am-btn am-btn--primary am-focus-ring h-8 px-3 text-[12px]" onClick={onAdd}>
            <Plus className="size-3.5" aria-hidden />
            {txh(locale, "xh.rec.addAlt")}
          </button>
        </span>
      }
    >
      {profile.outgoing.length === 0 ? (
        <EmptyState icon={GitCompareArrows}>{txh(locale, "xh.out.empty")}</EmptyState>
      ) : (
        <RelationTable
          rows={profile.outgoing}
          side="out"
          allRows={rows}
          itemsById={itemsById}
          onHandOf={onHandOf}
          baseSell={profile.item?.sellEgp ?? 0}
          onCompare={onCompare}
          onEdit={onEdit}
          onReverse={onReverse}
          onRemove={onRemove}
        />
      )}
    </DashboardCard>
  );
}

function IncomingCard({
  profile,
  itemsById,
  onHandOf,
  onCompare,
  onEdit,
  onRemove,
}: {
  profile: CrossRefPartProfile;
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHandOf;
  onCompare: (id: string) => void;
  onEdit: (row: CrossRefRelationshipRow) => void;
  onRemove: (row: CrossRefRelationshipRow) => void;
}) {
  const { locale } = useLocale();
  return (
    <DashboardCard
      title={txh(locale, "xh.in.title")}
      icon={<ArrowRightLeft className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={<CountPill value={profile.incoming.length} />}
    >
      {profile.incoming.length === 0 ? (
        <EmptyState icon={ArrowRightLeft}>{txh(locale, "xh.in.empty")}</EmptyState>
      ) : (
        <RelationTable
          rows={profile.incoming}
          side="in"
          allRows={[]}
          itemsById={itemsById}
          onHandOf={onHandOf}
          baseSell={profile.item?.sellEgp ?? 0}
          onCompare={onCompare}
          onEdit={onEdit}
          onRemove={onRemove}
        />
      )}
    </DashboardCard>
  );
}

function RelationTable({
  rows,
  side,
  allRows,
  itemsById,
  onHandOf,
  baseSell,
  onCompare,
  onEdit,
  onReverse,
  onRemove,
}: {
  rows: readonly CrossRefRelationshipRow[];
  side: "in" | "out";
  allRows: readonly CrossRefRelationshipRow[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHandOf;
  baseSell: number;
  onCompare: (id: string) => void;
  onEdit: (row: CrossRefRelationshipRow) => void;
  onReverse?: (row: CrossRefRelationshipRow) => void;
  onRemove: (row: CrossRefRelationshipRow) => void;
}) {
  const { locale } = useLocale();
  return (
    <div className="min-h-0 overflow-x-auto">
      <table className="am-table w-full min-w-[880px] text-[12.5px]">
        <thead className={THEAD}>
          <tr>
            <th className={TH}>{side === "out" ? tc(locale, "xref.col.alternative") : tc(locale, "xref.col.original")}</th>
            <th className={TH}>{tc(locale, "xref.form.relationshipType")}</th>
            <th className={TH}>{tc(locale, "xref.col.degree")}</th>
            {side === "out" ? <th className={TH}>{txh(locale, "xh.list.direction")}</th> : null}
            <th className={TH}>{txh(locale, "xh.list.stock")}</th>
            <th className={cn(TH, "text-end")}>{txh(locale, "xh.id.sell")}</th>
            <th className={TH}>{tc(locale, "xref.col.notes")}</th>
            <th className={cn(TH, "w-[120px] text-center")}>
              <span className="sr-only">{txh(locale, "xh.list.actions")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const other = side === "out" ? row.alternative : row.original;
            const otherItem = side === "out" ? row.alternativeItem : row.originalItem;
            const oneWay = side === "out" && isOneWay(row, allRows);
            const sell = otherItem?.sellEgp ?? 0;
            const delta = baseSell > 0 && sell > 0 ? Math.round(((sell - baseSell) / baseSell) * 1000) / 10 : null;
            return (
              <RecordTableRow key={row.id}>
                <td className="relative px-3 py-2">
                  <StretchedRecordLink href={crossReferenceDetailsHref(other.id)} label={`${other.partNumber}`}>
                    <PartIdentity part={other} item={otherItem} href={null} meta={other.manufacturer} />
                  </StretchedRecordLink>
                </td>
                <td className="px-2.5 py-2">
                  <KindBadge kind={row.relationshipKind} />
                </td>
                <td className="px-2.5 py-2">
                  <DegreeMeter degree={row.degree} />
                </td>
                {side === "out" ? (
                  <td className="px-2.5 py-2">
                    <span className={cn("inline-flex items-center gap-1 text-[11px] font-bold", oneWay ? "text-[var(--am-text-muted)]" : "text-[var(--am-blue-700)]")}>
                      {oneWay ? <GitCompareArrows className="size-3.5" aria-hidden /> : <ArrowLeftRight className="size-3.5" aria-hidden />}
                      {txh(locale, oneWay ? "xh.dir.oneWay" : "xh.dir.mutual")}
                    </span>
                  </td>
                ) : null}
                <td className="px-2.5 py-2">
                  <StockChip stock={partStock(other, itemsById, onHandOf)} />
                </td>
                <td className="px-2.5 py-2 text-end tabular-nums whitespace-nowrap">
                  <span className="block font-semibold text-[var(--am-text-primary)]">{sell > 0 ? formatEgp(sell, locale) : "—"}</span>
                  {delta != null && delta !== 0 ? (
                    <span className={cn("block text-[10.5px] font-bold", delta < 0 ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]")} dir="ltr">
                      {delta > 0 ? "+" : ""}
                      {formatShare(delta, locale)}
                    </span>
                  ) : null}
                </td>
                <td className="max-w-[14rem] px-2.5 py-2">
                  <span className="line-clamp-2 text-[11.5px] text-[var(--am-text-secondary)]">{row.notes || "—"}</span>
                </td>
                <td className="relative z-[2] px-1.5 py-2" data-row-ignore>
                  <span className="flex items-center justify-center gap-0.5">
                    <button type="button" className={ICON_BTN} onClick={() => onCompare(other.id)} aria-label={`${txh(locale, "xh.tab.compare")} ${other.partNumber}`} title={txh(locale, "xh.tab.compare")}>
                      <ArrowLeftRight className="size-4" aria-hidden />
                    </button>
                    {oneWay && onReverse ? (
                      <button type="button" className={ICON_BTN} onClick={() => onReverse(row)} aria-label={`${txh(locale, "xh.att.addReverse")} ${other.partNumber}`} title={txh(locale, "xh.att.addReverse")}>
                        <ArrowRightLeft className="size-4" aria-hidden />
                      </button>
                    ) : null}
                    <button type="button" className={ICON_BTN} onClick={() => onEdit(row)} aria-label={`${tc(locale, "xref.edit")} ${other.partNumber}`} title={tc(locale, "xref.edit")}>
                      <Pencil className="size-4" aria-hidden />
                    </button>
                    <button type="button" className={ICON_BTN_DANGER} onClick={() => onRemove(row)} aria-label={`${tc(locale, "xref.remove")} ${other.partNumber}`} title={tc(locale, "xref.remove")}>
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </span>
                </td>
              </RecordTableRow>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─────────────────────────── compare ─────────────────────────── */

function CompareTab({
  profile,
  rows,
  itemsById,
  onHandOf,
  selectedId,
  onSelect,
  onEdit,
  onReverse,
  onRemove,
  onAdd,
}: {
  profile: CrossRefPartProfile;
  rows: readonly CrossRefRelationshipRow[];
  itemsById: ReadonlyMap<string, CatalogItem>;
  onHandOf: OnHandOf;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEdit: (row: CrossRefRelationshipRow) => void;
  onReverse: (row: CrossRefRelationshipRow) => void;
  onRemove: (row: CrossRefRelationshipRow) => void;
  onAdd: () => void;
}) {
  const { locale } = useLocale();
  const mounted = useClientMounted();
  const canSeeCost = mounted ? canViewCostClass("item_cost") : false;
  const engines = useMarineEngines();

  const options = [
    ...profile.outgoing.map((r) => ({ id: r.alternativeId, row: r, side: "out" as const })),
    ...profile.incoming
      .filter((r) => !profile.outgoing.some((o) => o.alternativeId === r.originalId))
      .map((r) => ({ id: r.originalId, row: r, side: "in" as const })),
  ];

  if (options.length === 0) {
    return (
      <DashboardCard title={txh(locale, "xh.cmp.title")} icon={<ArrowLeftRight className="size-[18px]" aria-hidden />} headerTone="plain" className="h-auto" bodyClassName="p-0">
        <EmptyState
          icon={ArrowLeftRight}
          action={
            <button type="button" className="am-btn am-btn--primary am-focus-ring" onClick={onAdd}>
              <Plus className="size-4" aria-hidden />
              {txh(locale, "xh.rec.addAlt")}
            </button>
          }
        >
          {txh(locale, "xh.cmp.empty")}
        </EmptyState>
      </DashboardCard>
    );
  }

  const selected = options.find((o) => o.id === selectedId) ?? options[0]!;
  const row = selected.row;
  const self = profile.part;
  const selfItem = profile.item;
  const other = selected.side === "out" ? row.alternative : row.original;
  const otherItem = selected.side === "out" ? row.alternativeItem : row.originalItem;
  const reverse = reverseRowOf(row, rows);
  const cmp = compareParts(self, other, selfItem, otherItem);
  const selfStock = partStock(self, itemsById, onHandOf);
  const otherStock = partStock(other, itemsById, onHandOf);
  const engineName = (id: string) => {
    const e = engines.find((x) => x.id === id);
    return e ? engineLabel(e) : id;
  };
  const norm = (v: string) => v.trim().replace(/\s+/g, " ").toUpperCase();

  const lines: { label: string; a: ReactNode; b: ReactNode; same: boolean | null; mono?: boolean }[] = [
    { label: tc(locale, "xref.refType.part_number"), a: self.partNumber, b: other.partNumber, same: norm(self.partNumber) === norm(other.partNumber), mono: true },
    { label: tc(locale, "xref.refType.oem"), a: self.oemNumber || "—", b: other.oemNumber || "—", same: Boolean(self.oemNumber) && norm(self.oemNumber) === norm(other.oemNumber), mono: true },
    { label: tc(locale, "xref.refType.mpn"), a: self.manufacturerPartNumber || "—", b: other.manufacturerPartNumber || "—", same: Boolean(self.manufacturerPartNumber) && norm(self.manufacturerPartNumber) === norm(other.manufacturerPartNumber), mono: true },
    { label: txh(locale, "xh.list.manufacturer"), a: self.manufacturer, b: other.manufacturer, same: cmp.sameManufacturer },
    {
      label: txh(locale, "xh.id.origin"),
      a: getCountryLabel(self.countryCode, locale) || self.countryOfOrigin || "—",
      b: getCountryLabel(other.countryCode, locale) || other.countryOfOrigin || "—",
      same: self.countryCode === other.countryCode,
    },
    {
      label: txh(locale, "xh.id.category"),
      a: tc(locale, `spare.category.${self.partCategory}` as CatalogKey),
      b: tc(locale, `spare.category.${other.partCategory}` as CatalogKey),
      same: cmp.sameCategory,
    },
    {
      label: txh(locale, "xh.id.sell"),
      a: selfItem && selfItem.sellEgp > 0 ? formatEgp(selfItem.sellEgp, locale) : "—",
      b: (
        <span>
          {otherItem && otherItem.sellEgp > 0 ? formatEgp(otherItem.sellEgp, locale) : "—"}
          {cmp.priceDeltaPct != null && cmp.priceDeltaPct !== 0 ? (
            <span className={cn("ms-1.5 text-[10.5px] font-bold", cmp.priceDeltaPct < 0 ? "text-[var(--am-success-600)]" : "text-[var(--am-warning-600)]")} dir="ltr">
              {cmp.priceDeltaPct > 0 ? "+" : ""}
              {formatShare(cmp.priceDeltaPct, locale)}
            </span>
          ) : null}
        </span>
      ),
      same: null,
    },
    ...(canSeeCost
      ? [
          {
            label: txh(locale, "xh.cmp.cost"),
            a: selfItem && (selfItem.costEgp ?? 0) > 0 ? formatEgp(selfItem.costEgp ?? 0, locale) : "—",
            b: otherItem && (otherItem.costEgp ?? 0) > 0 ? formatEgp(otherItem.costEgp ?? 0, locale) : "—",
            same: null,
          },
        ]
      : []),
    { label: txh(locale, "xh.list.stock"), a: <StockChip stock={selfStock} unit={selfItem?.unitOfMeasure} />, b: <StockChip stock={otherStock} unit={otherItem?.unitOfMeasure} />, same: null },
    {
      label: txh(locale, "xh.cmp.minStock"),
      a: selfItem ? formatCount(selfItem.minStock, locale) : "—",
      b: otherItem ? formatCount(otherItem.minStock, locale) : "—",
      same: null,
    },
    {
      label: txh(locale, "xh.cmp.engines"),
      a: formatCount(self.compatibleEngineIds.length, locale),
      b: formatCount(other.compatibleEngineIds.length, locale),
      same: null,
    },
    {
      label: txh(locale, "xh.rec.kpi.numbers"),
      a: formatCount((self.typedReferences ?? []).length, locale),
      b: formatCount((other.typedReferences ?? []).length, locale),
      same: null,
    },
  ];

  return (
    <>
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:thin]" role="tablist" aria-label={txh(locale, "xh.cmp.pick")}>
        {options.map((o) => {
          const p = o.side === "out" ? o.row.alternative : o.row.original;
          const active = o.id === selected.id;
          return (
            <button
              key={o.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelect(o.id)}
              className={cn(
                "am-focus-ring inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-bold am-transition-colors",
                active
                  ? "border-[var(--am-blue-700)] bg-[var(--am-blue-700)] text-white"
                  : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-text-primary)] hover:border-[var(--am-blue-700)]",
              )}
            >
              <span className="size-2 rounded-full" style={{ background: DEGREE_COLOR[o.row.degree] }} aria-hidden />
              <bdi dir="ltr" className="font-mono">
                {p.partNumber}
              </bdi>
              <span className={cn("text-[10px]", active ? "text-white/75" : "text-[var(--am-text-muted)]")}>
                {txh(locale, o.side === "out" ? "xh.cmp.sideOut" : "xh.cmp.sideIn")}
              </span>
            </button>
          );
        })}
      </div>

      <DashboardCard
        title={txh(locale, "xh.cmp.relationship")}
        icon={<GitCompareArrows className="size-[18px]" aria-hidden />}
        headerTone="plain"
        className="h-auto min-h-0"
        bodyClassName="flex flex-col gap-3 p-3.5"
        action={
          <span className="flex items-center gap-1">
            {!reverse ? (
              <button type="button" className="am-btn am-btn--secondary am-focus-ring h-8 px-3 text-[12px]" onClick={() => onReverse(row)}>
                <ArrowRightLeft className="size-3.5" aria-hidden />
                {txh(locale, "xh.att.addReverse")}
              </button>
            ) : null}
            <button type="button" className={ICON_BTN} onClick={() => onEdit(row)} aria-label={tc(locale, "xref.edit")} title={tc(locale, "xref.edit")}>
              <Pencil className="size-4" aria-hidden />
            </button>
            <button type="button" className={ICON_BTN_DANGER} onClick={() => onRemove(row)} aria-label={tc(locale, "xref.remove")} title={tc(locale, "xref.remove")}>
              <Trash2 className="size-4" aria-hidden />
            </button>
          </span>
        }
      >
        <div className="grid items-center gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <PairCard
            label={tc(locale, "xref.form.original")}
            part={row.original}
            item={row.originalItem}
            current={row.originalId === self.id}
          />
          <div className="flex flex-col items-center gap-1.5">
            <KindBadge kind={row.relationshipKind} />
            <DegreeMeter degree={row.degree} />
            <span className={cn("inline-flex items-center gap-1 text-[10.5px] font-bold", reverse ? "text-[var(--am-blue-700)]" : "text-[var(--am-text-muted)]")}>
              {reverse ? <ArrowLeftRight className="size-3" aria-hidden /> : <GitCompareArrows className="size-3" aria-hidden />}
              {txh(locale, reverse ? "xh.dir.mutual" : "xh.dir.oneWay")}
            </span>
          </div>
          <PairCard
            label={tc(locale, "xref.form.alternative")}
            part={row.alternative}
            item={row.alternativeItem}
            current={row.alternativeId === self.id}
          />
        </div>
        <div className="rounded-[10px] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] px-3 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-secondary)]">{tc(locale, "xref.col.notes")}</p>
          <p className="mt-1 whitespace-pre-line text-[12.5px] text-[var(--am-text-primary)]">{row.notes || txh(locale, "xh.cmp.noNotes")}</p>
        </div>
        {degreeNeedsReview(row.degree) ? (
          <p className="flex items-start gap-2 rounded-[10px] border border-[color-mix(in_srgb,var(--am-warning-600)_35%,var(--am-border-default))] bg-[color-mix(in_srgb,var(--am-warning-600)_8%,var(--am-surface-raised))] px-3 py-2 text-[12px] font-medium text-[var(--am-text-primary)]">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-[var(--am-warning-600)]" aria-hidden />
            {txh(locale, "xh.guide.check")}
          </p>
        ) : null}
      </DashboardCard>

      <div className="am-xref-rec-grid">
        <div className="xl:col-span-1">
          <DashboardCard
            title={txh(locale, "xh.cmp.engineFit")}
            icon={<Ship className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-full min-h-0"
            bodyClassName="flex flex-col gap-3 p-3.5"
          >
            <EngineGroup title={txh(locale, "xh.cmp.shared")} ids={cmp.sharedEngineIds} tone="success" name={engineName} />
            <EngineGroup title={`${txh(locale, "xh.cmp.onlyIn")} ${self.partNumber}`} ids={cmp.originalOnlyEngineIds} tone="muted" name={engineName} />
            <EngineGroup title={`${txh(locale, "xh.cmp.onlyIn")} ${other.partNumber}`} ids={cmp.alternativeOnlyEngineIds} tone="muted" name={engineName} />
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-secondary)]">{txh(locale, "xh.cmp.sharedNumbers")}</p>
              {cmp.sharedNumbers.length === 0 ? (
                <p className="text-[11.5px] text-[var(--am-text-muted)]">—</p>
              ) : (
                <span className="flex flex-wrap gap-1.5">
                  {cmp.sharedNumbers.map((n) => (
                    <span key={n} className="rounded-[6px] bg-[var(--am-blue-100)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--am-blue-700)]" dir="ltr">
                      {n}
                    </span>
                  ))}
                </span>
              )}
            </div>
          </DashboardCard>
        </div>
        <div>
          <DashboardCard
            title={txh(locale, "xh.cmp.title")}
            icon={<ArrowLeftRight className="size-[18px]" aria-hidden />}
            headerTone="plain"
            className="h-full min-h-0"
            bodyClassName="flex min-h-0 flex-col p-0"
          >
            <div className="overflow-x-auto">
              <table className="am-table w-full min-w-[560px] text-[12.5px]">
                <thead className={THEAD}>
                  <tr>
                    <th className={cn(TH, "w-[30%]")}>{txh(locale, "xh.cmp.attribute")}</th>
                    <th className={TH}>
                      <bdi dir="ltr" className="font-mono normal-case">
                        {self.partNumber}
                      </bdi>
                    </th>
                    <th className={cn(TH, "w-8 px-0")} aria-hidden />
                    <th className={TH}>
                      <bdi dir="ltr" className="font-mono normal-case">
                        {other.partNumber}
                      </bdi>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.label} className="border-t border-[var(--am-border-default)]">
                      <td className="px-2.5 py-2 text-[11.5px] font-semibold text-[var(--am-text-secondary)]">{l.label}</td>
                      <td className={cn("px-2.5 py-2 font-bold text-[var(--am-text-primary)]", l.mono && "font-mono")} dir={l.mono ? "ltr" : undefined}>
                        {l.a}
                      </td>
                      <td className="px-0 py-2 text-center">
                        {l.same == null ? null : l.same ? (
                          <Equal className="mx-auto size-3.5 text-[var(--am-success-600)]" aria-label={txh(locale, "xh.cmp.same")} />
                        ) : (
                          <span className="mx-auto block size-1.5 rounded-full bg-[var(--am-text-muted)]" aria-label={txh(locale, "xh.cmp.diff")} />
                        )}
                      </td>
                      <td className={cn("px-2.5 py-2 font-bold text-[var(--am-text-primary)]", l.mono && "font-mono")} dir={l.mono ? "ltr" : undefined}>
                        {l.b}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DashboardCard>
        </div>
      </div>
    </>
  );
}

function PairCard({ label, part, item, current }: { label: string; part: SparePartRecord; item: CatalogItem | undefined; current: boolean }) {
  const { locale } = useLocale();
  return (
    <div
      className={cn(
        "min-w-0 rounded-[12px] border p-3",
        current ? "border-[var(--am-blue-700)] bg-[color-mix(in_srgb,var(--am-blue-700)_5%,var(--am-surface-raised))]" : "border-[var(--am-border-default)] bg-[var(--am-surface-raised)]",
      )}
    >
      <p className="mb-2 flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-secondary)]">
        {label}
        {current ? <span className="rounded-full bg-[var(--am-blue-700)] px-2 py-px text-[10px] normal-case text-white">{txh(locale, "xh.cmp.thisPart")}</span> : null}
      </p>
      <PartIdentity part={part} item={item} href={current ? null : crossReferenceDetailsHref(part.id)} meta={part.manufacturer} size="lg" />
    </div>
  );
}

function EngineGroup({ title, ids, tone, name }: { title: string; ids: readonly string[]; tone: "success" | "muted"; name: (id: string) => string }) {
  return (
    <div>
      <p className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--am-text-secondary)]">
        <span className="truncate normal-case">{title}</span>
        <span className="tabular-nums">{ids.length}</span>
      </p>
      {ids.length === 0 ? (
        <p className="text-[11.5px] text-[var(--am-text-muted)]">—</p>
      ) : (
        <span className="flex flex-wrap gap-1.5">
          {ids.map((id) => (
            <Link
              key={id}
              href={marineEngineDetailsHref(id)}
              className={cn(
                "am-focus-ring inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold hover:underline",
                tone === "success"
                  ? "bg-[color-mix(in_srgb,var(--am-success-600)_12%,var(--am-surface-raised))] text-[var(--am-success-600)]"
                  : "bg-[var(--am-surface-page)] text-[var(--am-text-secondary)] ring-1 ring-[var(--am-border-default)]",
              )}
              dir="ltr"
            >
              <Ship className="size-3" aria-hidden />
              {name(id)}
            </Link>
          ))}
        </span>
      )}
    </div>
  );
}

/* ─────────────────────────── activity ─────────────────────────── */

function ActivityCard({ part }: { part: SparePartRecord }) {
  const { locale } = useLocale();
  const events = useClientActivity();
  const rows = events
    .filter(
      (e) =>
        e.entityType === "spare_part" &&
        CROSS_REF_ACTIVITY_ACTIONS.includes(e.action) &&
        (e.entityId === part.id || e.summaryEn.includes(part.id)),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const icon = (action: string) => (action.endsWith("reference") ? Hash : action.startsWith("remove") ? Trash2 : action.startsWith("update") ? Pencil : Link2);
  return (
    <DashboardCard
      title={txh(locale, "xh.act.title")}
      icon={<Activity className="size-[18px]" aria-hidden />}
      headerTone="plain"
      className="h-auto min-h-0"
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      action={<CountPill value={rows.length} />}
    >
      {rows.length === 0 ? (
        <EmptyState icon={Activity}>{txh(locale, "xh.act.empty")}</EmptyState>
      ) : (
        <ol className="relative px-3.5 py-3">
          {rows.map((entry, i) => {
            const Icon = icon(entry.action);
            const actor = { nameEn: entry.actorNameEn, nameAr: entry.actorNameAr };
            const role = { roleEn: entry.actorRoleEn, roleAr: entry.actorRoleAr };
            return (
              <li key={entry.id} className="relative flex gap-3 pb-4 last:pb-0">
                {i < rows.length - 1 ? <span className="absolute start-[17px] top-9 bottom-0 w-px bg-[var(--am-border-default)]" aria-hidden /> : null}
                <span className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--am-blue-100)] text-[var(--am-blue-700)]">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5">
                    <p className="text-[12.5px] font-bold text-[var(--am-text-primary)]">{locale === "ar" ? entry.summaryAr : entry.summaryEn}</p>
                    <time className="shrink-0 text-[11px] tabular-nums text-[var(--am-text-muted)]" dateTime={entry.createdAt} dir="ltr">
                      {formatDateTime(entry.createdAt, locale)}
                    </time>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[var(--am-text-secondary)]">
                    {activityActorDisplayName(locale, actor)} · {activityActorDisplayRole(locale, role)}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <p className="mt-auto border-t border-[var(--am-border-default)] px-3.5 py-2 text-[11px] text-[var(--am-text-muted)]">{txh(locale, "xh.localNote")}</p>
    </DashboardCard>
  );
}

/* ─────────────────────────── small confirm ─────────────────────────── */

function ModalConfirm({
  open,
  title,
  body,
  detail,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  body: string;
  detail: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { locale } = useLocale();
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={title}
      size="md"
      footer={
        <>
          <button type="button" className="am-btn am-btn--secondary am-focus-ring" onClick={onClose}>
            {tc(locale, "items.form.cancel")}
          </button>
          <button
            type="button"
            className="am-focus-ring inline-flex h-9 items-center gap-1.5 rounded-[var(--am-radius-md)] bg-[var(--am-danger-600)] px-3.5 text-[12.5px] font-semibold text-white"
            onClick={onConfirm}
          >
            <Trash2 className="size-3.5" aria-hidden />
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-[13px] text-[var(--am-text-secondary)]">{body}</p>
      {detail ? (
        <p className="mt-2 font-mono text-[13px] font-semibold text-[var(--am-text-primary)]" dir="ltr">
          {detail}
        </p>
      ) : null}
    </ModalDialog>
  );
}
