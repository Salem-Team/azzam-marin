"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";

import { ts } from "@/i18n/suppliers";
import { FIXED_DROPDOWN_Z } from "@/lib/fixed-dropdown";
import type { Locale } from "@/types/i18n";
import type { SupplierStatus } from "@/types/supplier";

interface SupplierActionsMenuProps {
  locale: Locale;
  status: SupplierStatus;
  onView: () => void;
  onEdit: () => void;
  onToggleStatus: () => void;
  onRemove: () => void;
}

const itemClass =
  "flex w-full items-center px-3 py-2 text-start text-[12.5px] font-medium text-[var(--am-text-primary)] hover:bg-[var(--am-surface-page)]";

const subscribeNoop = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

export function SupplierActionsMenu({
  locale,
  status,
  onView,
  onEdit,
  onToggleStatus,
  onRemove,
}: SupplierActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getClientMounted,
    getServerMounted,
  );

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;

    const update = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = 168;
      const gap = 8;
      const estimatedHeight = 48 * 4;
      const spaceBelow = window.innerHeight - rect.bottom - gap;
      const openUp = spaceBelow < estimatedHeight && rect.top > spaceBelow;
      const isRtl = document.documentElement.dir === "rtl";

      setPanelStyle({
        position: "fixed",
        top: openUp ? undefined : rect.bottom + gap,
        bottom: openUp ? window.innerHeight - rect.top + gap : undefined,
        left: isRtl ? rect.left : undefined,
        right: isRtl ? undefined : window.innerWidth - rect.right,
        width,
        zIndex: FIXED_DROPDOWN_Z,
      });
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (rootRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open]);

  const menuPanel =
    open && mounted
      ? createPortal(
          <div
            ref={panelRef}
            id={id}
            role="menu"
            aria-label={ts(locale, "suppliers.actions")}
            className="am-surface-panel am-dropdown-panel overflow-hidden py-1 shadow-[var(--am-shadow-md)]"
            style={panelStyle}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                onView();
              }}
            >
              {ts(locale, "suppliers.action.view")}
            </button>
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                onEdit();
              }}
            >
              {ts(locale, "suppliers.action.edit")}
            </button>
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                onToggleStatus();
              }}
            >
              {ts(
                locale,
                status === "active"
                  ? "suppliers.action.deactivate"
                  : "suppliers.action.activate",
              )}
            </button>
            <button
              type="button"
              role="menuitem"
              className={`${itemClass} text-[var(--am-danger-600)]`}
              onClick={() => {
                setOpen(false);
                onRemove();
              }}
            >
              {ts(locale, "suppliers.action.remove")}
            </button>
          </div>,
          document.body,
        )
      : null;

  return (
    <div
      ref={rootRef}
      className="relative z-[2]"
      data-row-ignore
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <button
        ref={buttonRef}
        type="button"
        className="am-focus-ring inline-flex size-8 items-center justify-center rounded-[var(--am-radius-md)] text-[var(--am-text-secondary)] hover:bg-[var(--am-surface-page)] hover:text-[var(--am-text-primary)]"
        aria-label={ts(locale, "suppliers.actions")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal className="size-4" aria-hidden />
      </button>
      {menuPanel}
    </div>
  );
}
