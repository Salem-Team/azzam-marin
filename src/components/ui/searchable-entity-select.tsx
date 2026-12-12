"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { Camera, Check, ChevronDown, Plus, Search } from "lucide-react";

import {
  BarcodeScannerDialog,
  isInsideBarcodeScanner,
} from "@/components/ui/barcode-scanner";
import { tbs } from "@/i18n/barcode-scan";
import { useLocale } from "@/providers/locale-provider";
import { cn } from "@/lib/cn";
import {
  computeFixedDropdownCoords,
  FIXED_DROPDOWN_Z,
  type FixedDropdownCoords,
} from "@/lib/fixed-dropdown";

export interface SearchableEntityOption {
  id: string;
  label: string;
  secondary?: string;
  keywords?: string;
}

interface SearchableEntitySelectProps {
  value: string;
  onChange: (id: string) => void;
  options: readonly SearchableEntityOption[];
  label: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  invalid?: boolean;
  required?: boolean;
  disabled?: boolean;
  /** When set, shows a + control that opens quick-create (receives current search text). */
  onAdd?: (query: string) => void;
  addAriaLabel?: string;
  /**
   * Free-value lists (manufacturer, unit…): typing a value that is not listed
   * offers "Add «value»" and selects it as-is.
   */
  creatable?: boolean;
  /**
   * Item pickers: camera button in the search row. A scanned value that
   * matches exactly one option (id / label / keyword token) is picked.
   */
  scannable?: boolean;
  className?: string;
}

const OPTION =
  "flex w-full items-center gap-2.5 px-3 py-2 text-start text-[13px] outline-none text-[var(--am-text-primary)] hover:bg-[var(--am-surface-page)] data-[active=true]:bg-[color-mix(in_srgb,var(--am-blue-700)_12%,transparent)] data-[active=true]:text-[var(--am-blue-700)]";

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

function filterOptions(
  options: readonly SearchableEntityOption[],
  query: string,
): SearchableEntityOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...options];
  return options.filter((opt) => {
    const hay = [opt.label, opt.secondary ?? "", opt.keywords ?? "", opt.id]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

/**
 * Searchable single-select with optional + quick-create trigger.
 * Menu portals to document.body so modal overflow cannot clip it.
 */
export function SearchableEntitySelect({
  value,
  onChange,
  options,
  label,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  invalid = false,
  required = false,
  disabled = false,
  onAdd,
  addAriaLabel,
  creatable = false,
  scannable = false,
  className,
}: SearchableEntitySelectProps) {
  const [open, setOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const { locale } = useLocale();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [coords, setCoords] = useState<FixedDropdownCoords | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const searchId = useId();
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );

  /** Keep a custom (creatable) value visible even when it is not a seeded option. */
  const allOptions = useMemo<readonly SearchableEntityOption[]>(() => {
    if (!creatable || !value || options.some((o) => o.id === value)) {
      return options;
    }
    return [{ id: value, label: value }, ...options];
  }, [creatable, options, value]);

  const filtered = useMemo(
    () => filterOptions(allOptions, query),
    [allOptions, query],
  );

  const createCandidate = useMemo(() => {
    if (!creatable) return "";
    const q = query.trim();
    if (!q) return "";
    const lower = q.toLowerCase();
    const exists = allOptions.some(
      (o) => o.id.toLowerCase() === lower || o.label.toLowerCase() === lower,
    );
    return exists ? "" : q;
  }, [allOptions, creatable, query]);

  const selected = useMemo(
    () => allOptions.find((o) => o.id === value),
    [allOptions, value],
  );

  const activeClamped =
    filtered.length === 0 ? -1 : Math.min(activeIndex, filtered.length - 1);

  const updateCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    setCoords(computeFixedDropdownCoords(trigger));
  }, []);

  useLayoutEffect(() => {
    if (!open || disabled) return;
    updateCoords();
  }, [open, disabled, updateCoords, filtered.length, onAdd]);

  useEffect(() => {
    if (!open || disabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      setQuery("");
      triggerRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (rootRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      if (isInsideBarcodeScanner(target)) return;
      setOpen(false);
      setQuery("");
    };
    const onReposition = () => updateCoords();
    // Capture on window so Escape closes the menu before the parent modal.
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, disabled, updateCoords]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      searchRef.current?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(id);
  }, [open]);

  function closeMenu() {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
  }

  function pick(id: string) {
    onChange(id);
    closeMenu();
    triggerRef.current?.focus({ preventScroll: true });
  }

  function onScanned(code: string) {
    const needle = code.trim().toLowerCase();
    const hits = allOptions.filter(
      (o) =>
        o.id &&
        [o.id, o.label, o.secondary ?? "", ...(o.keywords ?? "").split(/\s+/)].some(
          (token) => token.trim().toLowerCase() === needle,
        ),
    );
    if (hits.length === 1) {
      pick(hits[0].id);
      return;
    }
    setQuery(code.trim());
    setActiveIndex(0);
    setOpen(true);
  }

  function scrollActiveIntoView(index: number) {
    const el = panelRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${index}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }

  const panel =
    open && !disabled && mounted && coords
      ? createPortal(
          <div
            ref={panelRef}
            data-am-entity-select-panel=""
            className="overflow-hidden rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-md)]"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
              zIndex: FIXED_DROPDOWN_Z,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div className="shrink-0 border-b border-[var(--am-border-default)] p-2">
              <label htmlFor={searchId} className="sr-only">
                {searchPlaceholder ?? label}
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-secondary)]"
                  aria-hidden
                />
                <input
                  ref={searchRef}
                  id={searchId}
                  type="search"
                  className={cn(
                    "am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] py-2 ps-8 text-[12.5px] text-[var(--am-text-primary)]",
                    scannable ? "pe-9" : "pe-3",
                  )}
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      if (filtered.length === 0) return;
                      const delta = e.key === "ArrowDown" ? 1 : -1;
                      const next =
                        (Math.max(activeClamped, 0) + delta + filtered.length) %
                        filtered.length;
                      setActiveIndex(next);
                      scrollActiveIntoView(next);
                      return;
                    }
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const target = filtered[activeClamped];
                      if (target) pick(target.id);
                      else if (createCandidate) pick(createCandidate);
                      return;
                    }
                    if (e.key === "Tab") closeMenu();
                  }}
                />
                {scannable ? (
                  <button
                    type="button"
                    title={tbs(locale, "bs.open")}
                    aria-label={tbs(locale, "bs.open")}
                    className="absolute end-1 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-[var(--am-radius-sm)] text-[var(--am-blue-700)] hover:bg-[var(--am-blue-100)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--am-focus-ring)]"
                    onClick={() => {
                      closeMenu();
                      setScanOpen(true);
                    }}
                  >
                    <Camera className="size-4" aria-hidden />
                  </button>
                ) : null}
              </div>
            </div>

            {onAdd ? (
              <div className="shrink-0 border-b border-[var(--am-border-default)] p-1.5">
                <button
                  type="button"
                  className={cn(
                    OPTION,
                    "rounded-[var(--am-radius-sm)] font-semibold text-[var(--am-blue-700)]",
                  )}
                  onClick={() => {
                    const q = query.trim();
                    closeMenu();
                    onAdd(q);
                  }}
                >
                  <Plus className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">
                    {addAriaLabel || label}
                  </span>
                </button>
              </div>
            ) : null}

            {createCandidate ? (
              <div className="shrink-0 border-b border-[var(--am-border-default)] p-1.5">
                <button
                  type="button"
                  className={cn(
                    OPTION,
                    "rounded-[var(--am-radius-sm)] font-semibold text-[var(--am-blue-700)]",
                  )}
                  onClick={() => pick(createCandidate)}
                >
                  <Plus className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">
                    {addAriaLabel || label}: «{createCandidate}»
                  </span>
                </button>
              </div>
            ) : null}

            <ul
              id={listId}
              role="listbox"
              aria-label={label}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1 [scrollbar-gutter:stable]"
              onWheel={(e) => e.stopPropagation()}
            >
              {filtered.length === 0 ? (
                <li className="px-3 py-4 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                  {emptyLabel || "—"}
                </li>
              ) : (
                filtered.map((opt, index) => {
                  const active = opt.id === value;
                  const highlighted = index === activeClamped;
                  return (
                    <li key={opt.id} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        data-active={active ? "true" : undefined}
                        data-option-index={index}
                        className={cn(
                          OPTION,
                          highlighted &&
                            !active &&
                            "bg-[var(--am-surface-page)]",
                        )}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => pick(opt.id)}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          <span className="block truncate font-medium">
                            {opt.label}
                          </span>
                          {opt.secondary ? (
                            <span
                              className="block font-mono text-[11px] tabular-nums text-[var(--am-text-secondary)]"
                              dir="ltr"
                            >
                              {opt.secondary}
                            </span>
                          ) : null}
                        </span>
                        {active ? (
                          <Check className="size-3.5 shrink-0" aria-hidden />
                        ) : (
                          <span className="size-3.5 shrink-0" aria-hidden />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={cn("relative min-w-0", className)}>
      <div className="flex gap-2">
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          className={cn(
            "am-focus-ring flex min-h-[38px] min-w-0 flex-1 items-center gap-2 rounded-[var(--am-radius-md)] border bg-[var(--am-surface-raised)] px-3 py-1.5 text-start text-[13px] text-[var(--am-text-primary)] outline-none",
            disabled &&
              "cursor-not-allowed bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
            invalid
              ? "border-[var(--am-danger-600)]"
              : open
                ? "border-[var(--am-blue-700)] shadow-[var(--am-shadow-card)]"
                : "border-[var(--am-border-default)] hover:border-[color-mix(in_srgb,var(--am-blue-700)_35%,var(--am-border-default))]",
          )}
          aria-label={`${label}${required ? " *" : ""}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          data-invalid={invalid ? "true" : undefined}
          onClick={() => {
            if (disabled) return;
            if (open) closeMenu();
            else {
              const idx = filtered.findIndex((o) => o.id === value);
              setActiveIndex(idx >= 0 ? idx : 0);
              setOpen(true);
            }
          }}
          onKeyDown={(e) => {
            if (disabled || open) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setOpen(true);
            }
          }}
        >
          <span className="min-w-0 flex-1 truncate">
            {selected ? (
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium leading-tight">
                  {selected.label}
                </span>
                {selected.secondary ? (
                  <span
                    className="truncate font-mono text-[11px] leading-tight text-[var(--am-text-secondary)]"
                    dir="ltr"
                  >
                    {selected.secondary}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="text-[var(--am-text-secondary)]">
                {placeholder || "—"}
              </span>
            )}
          </span>
          {!disabled ? (
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-[var(--am-text-secondary)]",
                open && "rotate-180 text-[var(--am-blue-700)]",
              )}
              aria-hidden
            />
          ) : null}
        </button>

        {scannable && !disabled ? (
          <button
            type="button"
            className="am-focus-ring inline-flex size-[38px] shrink-0 items-center justify-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
            title={tbs(locale, "bs.open")}
            aria-label={tbs(locale, "bs.open")}
            onClick={() => {
              closeMenu();
              setScanOpen(true);
            }}
          >
            <Camera className="size-4" aria-hidden />
          </button>
        ) : null}
        {onAdd && !disabled ? (
          <button
            type="button"
            className="am-focus-ring inline-flex size-[38px] shrink-0 items-center justify-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
            aria-label={addAriaLabel || label}
            onClick={() => onAdd("")}
          >
            <Plus className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>

      {panel}
      {scannable ? (
        <BarcodeScannerDialog
          open={scanOpen}
          onClose={() => setScanOpen(false)}
          onDetected={onScanned}
        />
      ) : null}
    </div>
  );
}

interface SearchableMultiEntitySelectProps {
  values: readonly string[];
  onChange: (ids: string[]) => void;
  options: readonly SearchableEntityOption[];
  label: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  onAdd?: () => void;
  addAriaLabel?: string;
  className?: string;
}

/** Multi-select with search + optional + create (brands on purchase orders). */
export function SearchableMultiEntitySelect({
  values,
  onChange,
  options,
  label,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  disabled = false,
  onAdd,
  addAriaLabel,
  className,
}: SearchableMultiEntitySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState<FixedDropdownCoords | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const searchId = useId();
  const selectedSet = useMemo(() => new Set(values), [values]);
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );

  const filtered = useMemo(
    () => filterOptions(options, query),
    [options, query],
  );

  const summary = useMemo(() => {
    if (values.length === 0) return "";
    const labels = values
      .map((id) => options.find((o) => o.id === id)?.label)
      .filter(Boolean);
    return labels.join(", ");
  }, [values, options]);

  const updateCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    setCoords(computeFixedDropdownCoords(trigger));
  }, []);

  useLayoutEffect(() => {
    if (!open || disabled) return;
    updateCoords();
  }, [open, disabled, updateCoords, filtered.length, onAdd]);

  useEffect(() => {
    if (!open || disabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
      setQuery("");
      triggerRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (rootRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
      setQuery("");
    };
    const onReposition = () => updateCoords();
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, disabled, updateCoords]);

  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      searchRef.current?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(id);
  }, [open]);

  function toggle(id: string) {
    if (selectedSet.has(id)) {
      onChange(values.filter((v) => v !== id));
    } else {
      onChange([...values, id]);
    }
  }

  const panel =
    open && !disabled && mounted && coords
      ? createPortal(
          <div
            ref={panelRef}
            data-am-entity-select-panel=""
            className="overflow-hidden rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-md)]"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
              maxHeight: coords.maxHeight,
              zIndex: FIXED_DROPDOWN_Z,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div className="shrink-0 border-b border-[var(--am-border-default)] p-2">
              <label htmlFor={searchId} className="sr-only">
                {searchPlaceholder ?? label}
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--am-text-secondary)]"
                  aria-hidden
                />
                <input
                  ref={searchRef}
                  id={searchId}
                  type="search"
                  className="am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] py-2 pe-3 ps-8 text-[12.5px]"
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>
            {onAdd ? (
              <div className="shrink-0 border-b border-[var(--am-border-default)] p-1.5">
                <button
                  type="button"
                  className={cn(
                    OPTION,
                    "rounded-[var(--am-radius-sm)] font-semibold text-[var(--am-blue-700)]",
                  )}
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    onAdd();
                  }}
                >
                  <Plus className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">
                    {addAriaLabel || label}
                  </span>
                </button>
              </div>
            ) : null}
            <ul
              id={listId}
              role="listbox"
              aria-multiselectable="true"
              aria-label={label}
              className="min-h-0 flex-1 overflow-y-auto py-1"
              onWheel={(e) => e.stopPropagation()}
            >
              {filtered.length === 0 ? (
                <li className="px-3 py-4 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                  {emptyLabel || "—"}
                </li>
              ) : (
                filtered.map((opt) => {
                  const active = selectedSet.has(opt.id);
                  return (
                    <li key={opt.id} role="presentation">
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        data-active={active ? "true" : undefined}
                        className={OPTION}
                        onClick={() => toggle(opt.id)}
                      >
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {opt.label}
                        </span>
                        {active ? (
                          <Check className="size-3.5 shrink-0" aria-hidden />
                        ) : (
                          <span className="size-3.5 shrink-0" aria-hidden />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={cn("relative min-w-0", className)}>
      <div className="flex gap-2">
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled}
          className={cn(
            "am-focus-ring flex min-h-[38px] min-w-0 flex-1 items-center gap-2 rounded-[var(--am-radius-md)] border bg-[var(--am-surface-raised)] px-3 py-1.5 text-start text-[13px] text-[var(--am-text-primary)] outline-none",
            disabled &&
              "cursor-not-allowed bg-[var(--am-surface-page)] text-[var(--am-text-secondary)]",
            open
              ? "border-[var(--am-blue-700)] shadow-[var(--am-shadow-card)]"
              : "border-[var(--am-border-default)]",
          )}
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => {
            if (disabled) return;
            setOpen((v) => !v);
          }}
        >
          <span className="min-w-0 flex-1 truncate">
            {summary ? (
              <span className="font-medium">{summary}</span>
            ) : (
              <span className="text-[var(--am-text-secondary)]">
                {placeholder || "—"}
              </span>
            )}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-[var(--am-text-secondary)]",
              open && "rotate-180 text-[var(--am-blue-700)]",
            )}
            aria-hidden
          />
        </button>
        {onAdd && !disabled ? (
          <button
            type="button"
            className="am-focus-ring inline-flex size-[38px] shrink-0 items-center justify-center rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] text-[var(--am-blue-700)] hover:bg-[var(--am-surface-page)]"
            aria-label={addAriaLabel || label}
            onClick={onAdd}
          >
            <Plus className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>

      {panel}
    </div>
  );
}
