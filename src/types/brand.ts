/** Brand / manufacturer master — frontend catalog (used on POs + item filters). */

export interface BrandRecord {
  id: string;
  nameEn: string;
  nameAr: string;
  createdAt: string;
  updatedAt: string;
}

export interface BrandFormValues {
  nameEn: string;
  nameAr: string;
}
