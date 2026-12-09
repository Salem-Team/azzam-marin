"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search } from "lucide-react";

import { cn } from "@/lib/cn";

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
  /** When set, shows a + control that opens quick-create. */
  onAdd?: () => void;
  addAriaLabel?: string;
  className?: string;
}

const OPTION =
  "flex w-full items-center gap-2.5 px-3 py-2 text-start text-[13px] outline-none text-[var(--am-text-primary)] hover:bg-[var(--am-surface-page)] data-[active=true]:bg-[color-mix(in_srgb,var(--am-blue-700)_12%,transparent)] data-[active=true]:text-[var(--am-blue-700)]";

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
 * Used in purchasing wizards for supplier / warehouse / treasury / brand.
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
  className,
}: SearchableEntitySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const searchId = useId();

  const filtered = useMemo(
    () => filterOptions(options, query),
    [options, query],
  );

  const selected = useMemo(
    () => options.find((o) => o.id === value),
    [options, value],
  );

  useEffect(() => {
    if (!open || disabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        setQuery("");
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || rootRef.current?.contains(target)) return;
      setOpen(false);
      setQuery("");
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, disabled]);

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
  }

  function pick(id: string) {
    onChange(id);
    closeMenu();
  }

  return (
    <div ref={rootRef} className={cn("relative min-w-0", className)}>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "am-focus-ring flex h-[38px] min-w-0 flex-1 items-center gap-2 rounded-[var(--am-radius-md)] border bg-[var(--am-surface-raised)] px-3 text-start text-[13px] text-[var(--am-text-primary)] outline-none",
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
            else setOpen(true);
          }}
        >
          <span className="min-w-0 flex-1 truncate">
            {selected ? (
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{selected.label}</span>
                {selected.secondary ? (
                  <span
                    className="truncate font-mono text-[11px] text-[var(--am-text-secondary)]"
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

      {open && !disabled ? (
        <div className="absolute inset-inline-0 bottom-[calc(100%+4px)] z-40 overflow-hidden rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-md)]">
          <div className="border-b border-[var(--am-border-default)] p-2">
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
                className="am-focus-ring w-full rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-page)] py-2 pe-3 ps-8 text-[12.5px] text-[var(--am-text-primary)]"
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filtered[0]) {
                    e.preventDefault();
                    pick(filtered[0].id);
                  }
                }}
              />
            </div>
          </div>

          {onAdd ? (
            <div className="border-b border-[var(--am-border-default)] p-1.5">
              <button
                type="button"
                className={cn(
                  OPTION,
                  "rounded-[var(--am-radius-sm)] font-semibold text-[var(--am-blue-700)]",
                )}
                onClick={() => {
                  closeMenu();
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
            aria-label={label}
            className="max-h-56 overflow-y-auto overscroll-contain py-1 [scrollbar-gutter:stable]"
            onWheel={(e) => e.stopPropagation()}
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-[12.5px] text-[var(--am-text-secondary)]">
                {emptyLabel || "—"}
              </li>
            ) : (
              filtered.map((opt) => {
                const active = opt.id === value;
                return (
                  <li key={opt.id} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      data-active={active ? "true" : undefined}
                      className={OPTION}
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
        </div>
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
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const searchId = useId();
  const selectedSet = useMemo(() => new Set(values), [values]);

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

  useEffect(() => {
    if (!open || disabled) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        setQuery("");
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target || rootRef.current?.contains(target)) return;
      setOpen(false);
      setQuery("");
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, disabled]);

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

  return (
    <div ref={rootRef} className={cn("relative min-w-0", className)}>
      <div className="flex gap-2">
        <button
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

      {open && !disabled ? (
        <div className="absolute inset-inline-0 bottom-[calc(100%+4px)] z-40 overflow-hidden rounded-[var(--am-radius-md)] border border-[var(--am-border-default)] bg-[var(--am-surface-raised)] shadow-[var(--am-shadow-md)]">
          <div className="border-b border-[var(--am-border-default)] p-2">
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
            <div className="border-b border-[var(--am-border-default)] p-1.5">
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
            className="max-h-56 overflow-y-auto py-1"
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
        </div>
      ) : null}
    </div>
  );
}
