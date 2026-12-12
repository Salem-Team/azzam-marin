/** Salespeople & job titles (Annex 03 Module 07 · TA3-SLP). */

export type SalespersonStatus = "active" | "inactive";

export interface JobTitleRecord {
  id: string;
  nameEn: string;
  nameAr: string;
  status: SalespersonStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SalespersonRecord {
  id: string;
  /** SLP-0001 */
  code: string;
  nameEn: string;
  nameAr: string;
  jobTitleId: string | null;
  phone: string;
  status: SalespersonStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SalespersonFormValues {
  nameEn: string;
  nameAr: string;
  jobTitleId: string;
  phone: string;
  status: SalespersonStatus;
  notes: string;
}

export interface JobTitleFormValues {
  nameEn: string;
  nameAr: string;
  status: SalespersonStatus;
}
