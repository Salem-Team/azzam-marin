import type { ReactNode, SVGProps } from "react";

import { cn } from "@/lib/cn";

type IconProps = SVGProps<SVGSVGElement> & {
  className?: string;
};

function RefIcon({
  className,
  children,
  ...props
}: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      /* 1em default as attributes so any size-* class passed in wins (cn does not merge). */
      width="1em"
      height="1em"
      className={cn("shrink-0", className)}
      {...props}
    >
      {children}
    </svg>
  );
}

/** Stacked coins — Available Liquidity (reference green). */
export function RefCoinsIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <ellipse cx="12" cy="17.2" rx="6.2" ry="2.4" fill="currentColor" opacity="0.35" />
      <ellipse cx="12" cy="14.6" rx="6.2" ry="2.4" fill="currentColor" opacity="0.55" />
      <ellipse cx="12" cy="12" rx="6.2" ry="2.4" fill="currentColor" />
      <path
        d="M5.8 12v2.6c0 1.3 2.8 2.4 6.2 2.4s6.2-1.1 6.2-2.4V12"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M5.8 14.6v2.6c0 1.3 2.8 2.4 6.2 2.4s6.2-1.1 6.2-2.4v-2.6"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.55"
      />
    </RefIcon>
  );
}

/** Shopping cart — Total Sales (reference blue). */
export function RefCartIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <path
        d="M3.5 5h1.7l1.3 9.2a1.6 1.6 0 0 0 1.6 1.4h8.7a1.6 1.6 0 0 0 1.55-1.25L20 8.2H7.1"
        fill="currentColor"
        opacity="0.22"
      />
      <path
        d="M3.5 5h1.7l1.3 9.2a1.6 1.6 0 0 0 1.6 1.4h8.7a1.6 1.6 0 0 0 1.55-1.25L20 8.2H7.1"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9.2" cy="19.2" r="1.35" fill="currentColor" />
      <circle cx="16.3" cy="19.2" r="1.35" fill="currentColor" />
    </RefIcon>
  );
}

/** 3D package — Inventory value (reference purple). */
export function RefBoxIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <path d="M12 3.2 4.8 7.2v9.6L12 20.8l7.2-4V7.2L12 3.2Z" fill="currentColor" opacity="0.2" />
      <path
        d="M12 3.2 4.8 7.2v9.6L12 20.8l7.2-4V7.2L12 3.2Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M12 12 4.8 7.2M12 12l7.2-4.8M12 12v8.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8.2 5.2 15.8 9.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
    </RefIcon>
  );
}

/** Rising bars — Gross profit (reference green). */
export function RefChartUpIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <rect x="3.8" y="13.2" width="3.4" height="6.6" rx="0.9" fill="currentColor" opacity="0.45" />
      <rect x="10.3" y="9.2" width="3.4" height="10.6" rx="0.9" fill="currentColor" opacity="0.7" />
      <rect x="16.8" y="5" width="3.4" height="14.8" rx="0.9" fill="currentColor" />
      <path
        d="M4.4 11.2 9.6 7.4l4.2 2.6 5.8-5.2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.8 4.8h2.8v2.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </RefIcon>
  );
}

/** Delivery truck — Incoming shipments (reference orange). */
export function RefTruckIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <path
        d="M3.2 7.2h9.6a1.4 1.4 0 0 1 1.4 1.4v7.2H3.2V7.2Z"
        fill="currentColor"
        opacity="0.22"
      />
      <path
        d="M3.2 7.2h9.6a1.4 1.4 0 0 1 1.4 1.4v7.2H3.2V7.2Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M14.2 10.2h3.4l2.8 3v2.6h-6.2v-5.6Z"
        fill="currentColor"
        opacity="0.35"
      />
      <path
        d="M14.2 10.2h3.4l2.8 3v2.6h-6.2v-5.6Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="7.2" cy="17.6" r="1.55" fill="currentColor" />
      <circle cx="17.4" cy="17.6" r="1.55" fill="currentColor" />
    </RefIcon>
  );
}

/** Warning triangle — Stock shortages (reference red). */
export function RefAlertIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <path
        d="M12 3.6 21.2 19.4a1.1 1.1 0 0 1-1 1.6H3.8a1.1 1.1 0 0 1-1-1.6L12 3.6Z"
        fill="currentColor"
        opacity="0.22"
      />
      <path
        d="M12 3.6 21.2 19.4a1.1 1.1 0 0 1-1 1.6H3.8a1.1 1.1 0 0 1-1-1.6L12 3.6Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M12 9.4v5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="17.2" r="1.15" fill="currentColor" />
    </RefIcon>
  );
}

/** Quick-action filled glyphs (reference soft-blue wells). */
export function RefUserIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <circle cx="12" cy="8" r="3.4" fill="currentColor" />
      <path
        d="M4.6 19.2c.7-3.4 3.4-5.2 7.4-5.2s6.7 1.8 7.4 5.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="currentColor"
        fillOpacity="0.25"
      />
    </RefIcon>
  );
}

export function RefUsersIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <circle cx="9" cy="8.2" r="2.8" fill="currentColor" />
      <circle cx="16.2" cy="9" r="2.3" fill="currentColor" opacity="0.7" />
      <path
        d="M3.8 18.8c.6-2.8 2.8-4.3 6-4.3s5.4 1.5 6 4.3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        fill="currentColor"
        fillOpacity="0.22"
      />
      <path
        d="M13.4 18.8c.4-1.8 1.6-2.8 3.6-2.8 2.1 0 3.3 1 3.7 2.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.75"
      />
    </RefIcon>
  );
}

export function RefReceiptIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <path
        d="M6.2 3.6h11.6v16.8l-1.8-1.2-1.8 1.2-1.8-1.2-1.8 1.2-1.8-1.2-1.8 1.2-1.8-1.2V3.6Z"
        fill="currentColor"
        opacity="0.2"
      />
      <path
        d="M6.2 3.6h11.6v16.8l-1.8-1.2-1.8 1.2-1.8-1.2-1.8 1.2-1.8-1.2-1.8 1.2-1.8-1.2V3.6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M9 8.2h6M9 11.4h6M9 14.6h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </RefIcon>
  );
}

export function RefInvoiceIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <path
        d="M6 3.8h8.2L18.4 8v12.2H6V3.8Z"
        fill="currentColor"
        opacity="0.2"
      />
      <path
        d="M6 3.8h8.2L18.4 8v12.2H6V3.8Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M14.2 3.9V8H18" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 11.4h6M9 14.4h6M9 17.4h3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </RefIcon>
  );
}

export function RefTransferIcon(props: IconProps) {
  return (
    <RefIcon {...props}>
      <path
        d="M4 9h12.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M13.2 5.6 16.8 9l-3.6 3.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20 15H7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M10.8 11.6 7.2 15l3.6 3.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </RefIcon>
  );
}
