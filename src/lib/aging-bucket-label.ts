/** Shared AR/AP aging bucket labels (EN/AR). */

export type AgingBucketId =
  | "not_due"
  | "d1_30"
  | "d31_60"
  | "d61_90"
  | "d90_plus";

const LABELS: Record<AgingBucketId, { en: string; ar: string }> = {
  not_due: { en: "Current", ar: "جاري" },
  d1_30: { en: "1–30", ar: "١–٣٠" },
  d31_60: { en: "31–60", ar: "٣١–٦٠" },
  d61_90: { en: "61–90", ar: "٦١–٩٠" },
  d90_plus: { en: "90+", ar: "٩٠+" },
};

export function agingBucketLabel(
  bucket: string,
  locale: "en" | "ar",
): string {
  const row = LABELS[bucket as AgingBucketId];
  return row?.[locale] ?? bucket;
}
