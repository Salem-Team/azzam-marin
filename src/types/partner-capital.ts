/** TA2-PIC-* — Partners & investors capital (browser-local demo). */

export type PartnerStatus = "active" | "inactive";

export type ContributionStatus = "draft" | "posted" | "void";

export type OwnershipMethod = "manual_schedule" | "capital_pro_rata";

/** How the operator enters a partner's capital share after create. */
export type ContributionShareMode = "amount" | "percent";

export type WithdrawalClassification =
  | "current_account_draw"
  | "advance_against_profit"
  | "capital_reduction"
  | "approved_profit_distribution";

export type WithdrawalStatus = "draft" | "posted" | "void";

export interface PartnerRecord {
  id: string;
  code: string;
  nameEn: string;
  nameAr: string;
  phone: string;
  email: string;
  addressEn: string;
  addressAr: string;
  entryDate: string;
  status: PartnerStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerFormValues {
  code: string;
  nameEn: string;
  nameAr: string;
  phone: string;
  email: string;
  addressEn: string;
  addressAr: string;
  entryDate: string;
  status: PartnerStatus;
  notes: string;
}

export interface CapitalContributionRecord {
  id: string;
  partnerId: string;
  amount: number;
  currency: "USD" | "EGP";
  contributionDate: string;
  paymentMethod: string;
  cashboxId?: string | null;
  bankAccountId?: string | null;
  reference: string;
  notes: string;
  status: ContributionStatus;
  createdAt: string;
}

export interface OwnershipScheduleEntry {
  id: string;
  effectiveDate: string;
  /** partnerId → percent 0–100 */
  partnerPercentages: Record<string, number>;
  notes: string;
  createdAt: string;
}

export interface PartnerWithdrawalRecord {
  id: string;
  partnerId: string;
  amount: number;
  currency: "USD" | "EGP";
  withdrawalDate: string;
  paymentMethod: string;
  cashboxId?: string | null;
  bankAccountId?: string | null;
  classification: WithdrawalClassification;
  reference: string;
  notes: string;
  status: WithdrawalStatus;
  approvalRequestId?: string | null;
  createdAt: string;
}

export interface ProfitDistributionLine {
  partnerId: string;
  ownershipPercent: number;
  allocatedAmount: number;
}

export interface ProfitDistributionRecord {
  id: string;
  fiscalYearId: string;
  fiscalYearCode: string;
  distributableProfit: number;
  currency: "USD" | "EGP";
  distributionDate: string;
  lines: ProfitDistributionLine[];
  notes: string;
  approvalRequestId?: string | null;
  createdAt: string;
}

export interface PartnerStatementRow {
  partnerId: string;
  partnerCode: string;
  nameEn: string;
  nameAr: string;
  openingBalance: number;
  /** Contributions posted inside the range (EGP base). */
  capitalContributions: number;
  /** Withdrawals classified as capital reduction inside the range. */
  capitalReductions: number;
  ownershipPercent: number | null;
  /** Profit entitlement allocated inside the range (approved distributable × %). */
  allocatedProfit: number;
  /** Paid distributions = withdrawals classified approved_profit_distribution. */
  approvedDistributions: number;
  /** All posted withdrawals inside the range (every classification). */
  withdrawals: number;
  advances: number;
  currentDraws: number;
  adjustments: number;
  closingBalance: number;
  /** Cumulative as of range end — TA2-PIC-06 mandatory distinctions. */
  capitalBalance: number;
  entitlementToDate: number;
  distributedToDate: number;
  /** All posted withdrawals (every classification) up to range end. */
  withdrawalsToDate: number;
  outstandingDue: number;
}

/** Snapshot row for list KPIs / partner performance (TA2-PIC-07). */
export interface PartnerCapitalSummaryRow {
  partnerId: string;
  partnerCode: string;
  nameEn: string;
  nameAr: string;
  status: PartnerStatus;
  /** Net capital balance (EGP base) as of range end. */
  capital: number;
  ownershipPercent: number | null;
  /** Entitlement allocated in range. */
  allocatedProfit: number;
  /** Paid distributions in range. */
  distributed: number;
  /** All withdrawals in range. */
  withdrawals: number;
  /** Entitlement − paid − classified offsets (cumulative). */
  outstandingDue: number;
  closingBalance: number;
}

export interface PartnerCapitalTimelinePoint {
  date: string;
  /** Company net capital (EGP base) after movements on this date. */
  capital: number;
}

export interface PartnersCapitalDashboard {
  partnerCount: number;
  activeCount: number;
  totalCapital: number;
  ownershipMethod: OwnershipMethod;
  /** Sum of ownership % as of range end (should be 100). */
  ownershipTotal: number;
  totalAllocatedProfit: number;
  totalDistributed: number;
  totalWithdrawals: number;
  totalOutstanding: number;
  /** USD movements skipped because no FX rate existed on their date. */
  fxMissingCount: number;
  capitalTimeline: PartnerCapitalTimelinePoint[];
  rows: PartnerCapitalSummaryRow[];
}
