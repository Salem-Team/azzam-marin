/** Goods issue / receipt permits — إذن صرف / إذن استلام بضاعة (DEC-TA3-D04). */

export type StockPermitType = "issue" | "receive";
export type StockPermitStatus = "posted" | "void";

export interface StockPermitLine {
  itemId: string;
  itemCode: string;
  nameEn: string;
  nameAr: string;
  qty: number;
}

export interface StockPermitRecord {
  id: string;
  /** ISS-0001 (issue) / RCV-0001 (receive) — numbered per type. */
  number: string;
  type: StockPermitType;
  warehouseId: string;
  documentDate: string;
  /** Free text: who receives the goods (issue) or who delivered them (receive). */
  party: string;
  reference: string;
  notes: string;
  lines: StockPermitLine[];
  status: StockPermitStatus;
  userId: string;
  userNameEn: string;
  userNameAr: string;
  postedAt: string;
  voidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StockPermitFormValues {
  type: StockPermitType;
  warehouseId: string;
  documentDate: string;
  party: string;
  reference: string;
  notes: string;
  lines: Array<{ itemId: string; qty: string }>;
}
