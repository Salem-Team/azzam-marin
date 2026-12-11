# CR-FX-MULTI-01 — Additional Currencies (EUR / GBP) in Exchange Rates

> **Status:** PENDING APPROVAL. **Do not implement without written sign-off from both parties.**
> **Date:** 2026-12-11
> **Origin:** The client's dashboard reference image (UI/UX phase, 2026-12-11). Its exchange-rate card lists USD, EUR and GBP against EGP.
> **Blocks Annex 100%:** No. Annex 01 §28 specifies only the USD rate.

---

## ملخص للعميل (Arabic summary)

تُظهر الصورة المرجعية للوحة التحكم بطاقة «أسعار الصرف» بثلاث عملات: الدولار الأمريكي واليورو والجنيه الإسترليني مقابل الجنيه المصري.

الملحق الفني (البند 28) يحدد شاشة إدارة سعر **الدولار** فقط (عرضه، تحديثه، سجله، والمستخدم الذي حدّثه). النظام الحالي ينفذ ذلك بالكامل للدولار. لا توجد أسعار معتمدة لليورو أو الإسترليني داخل النظام. عرضها بأرقام ثابتة سيكون بيانات غير حقيقية.

رسالتكم أوضحت أن الصورة «مرجع بصري… وليست طلبًا لإضافة وظائف جديدة». لذلك نُفذت البطاقة بتصميم الصورة نفسه مع الدولار فقط.

إذا رغبتم في إضافة اليورو والإسترليني، نقترح أحد خيارين (التفاصيل في البند 4):

- **الخيار (أ) — عرض فقط:** تسجيل وتحديث سعر اليورو والإسترليني يدويًا مع سجل كامل، وعرضها في لوحة التحكم وشاشة أسعار الصرف. **لا تُستخدم** في التسعير أو الفواتير.
- **الخيار (ب) — تعدد عملات كامل:** الشراء والفواتير والتسعير بالعملات الجديدة، مع التحويل للجنيه والتكلفة الواصلة والتقارير.

المطلوب: اختيار (أ) أو (ب) أو الإبقاء على الدولار فقط، مع الموافقة الكتابية على الجدول والتكلفة قبل البدء.

---

## 1. Business justification

The reference image shows three currency rows (USD, EUR, GBP vs EGP), each with a rate and a daily change. The client also wrote that the image is a visual reference, not a request for new functions or a change of scope. Adding EUR/GBP would add currencies the system does not manage today. That needs an explicit decision, not a silent addition during the UI phase.

## 2. Annex basis and the ambiguity

| Annex text | Reading |
|------------|---------|
| §27: "يدعم النظام إدارة وتسعير الأصناف باستخدام أكثر من عملة، وعلى رأسها USD وEGP" | Headline wording allows for more than two currencies ("chief among them"). |
| §27 item pricing fields | Every field is USD or EGP (cost USD, cost local, sell USD, sell EGP, FX used). |
| §27 formula | Sell EGP = Sell USD × approved rate. Only one FX pair is defined. |
| §28 FX management | "عرض سعر الدولار الحالي المعتمد / تحديث سعر الدولار". Only the USD rate is specified. |
| Acceptance / delivery list | "USD / EGP Pricing". |

**Conflict recorded, not resolved:** §27's opening sentence could be read as multi-currency intent, but every concrete requirement, formula and acceptance line is USD/EGP only. Per `PROJECT_COMPLIANCE_RULES.md` (§3 type A/D and §9), we treat any currency beyond USD/EGP as a Change Request until both parties confirm the reading in writing.

## 3. Annex requirement IDs affected

| ID | Current | Effect if approved |
|----|---------|--------------------|
| TA-28-01…05 | IMPLEMENTED (USD, FE store) | Option A or B: the screen and history gain a currency dimension; USD behaviour unchanged |
| TA-27-01, TA-27-07, TA-27-10 | PARTIALLY_IMPLEMENTED | Option B only: pricing, FX-used and the formula extend to more pairs |
| TA-12-00 (dashboard) | PARTIALLY_IMPLEMENTED | FX card lists the additional currencies |

## 4. Options

### Option A — Reference rates, display only

- `ExchangeRateRecord` gains `currency: "USD" | "EUR" | "GBP"`. Existing records migrate to `USD`.
- `/exchange-rates` gains a currency selector, per-currency history, and the same actor/time stamping (`logClientActivity`).
- The dashboard FX card lists the latest rate per currency, with its change against the previous rate.
- **Guardrail:** pricing, invoices, landed cost and reports keep using the USD rate only. EUR/GBP rates carry a visible "for reference, not used in pricing" status. `getLatestExchangeRate()` / `convertUsdToEgp()` stay USD-only.
- **Touch points:** about 6 files (types, store and migration, FX directory/form, dashboard card, i18n, tests).

### Option B — Full multi-currency operations

Everything in Option A, plus:

- Currency unions widen from `"USD" | "EGP"` (about 49 source files today, including `PurchaseOrderCurrency`, `ItemSupplierCurrency`, `PricingCurrency`, purchase and sales invoices).
- A generic `convertToEgp(amount, currency, asOf)` replaces the USD-specific conversion paths (about 20 files use `convertUsdToEgp` / `egpPerUsd`).
- Purchase orders, purchase invoices, supplier prices and landed cost accept EUR/GBP, with the FX pair and rate stamped on each document.
- Reports, supplier balances and receivables/payables group by currency.
- Decisions needed: does item selling price stay USD-anchored? Is automatic repricing (§29) triggered by EUR/GBP changes? Is there a reporting base currency?

## 5. Schedule impact (estimate, for agreement)

| Option | Frontend effort | Notes |
|--------|-----------------|-------|
| A | 2–3 working days | Includes migration, EN/AR, RTL, tests, rendered QA |
| B | 3–5 weeks | Cross-module; needs the decisions in §4B first; regression across purchasing, pricing, finance and reports |

Neither option is inside the 45-working-day delivery commitment unless the parties agree otherwise in writing.

## 6. Cost impact

To be agreed between the parties. The effort above is the input.

## 7. Data and migration

- Existing USD records get `currency: "USD"` on load (`normalize()` in `exchange-rates-store.ts`). There is no data loss.
- Option B: existing documents keep their stored currency and rate. Nothing is recalculated retroactively.

## 8. Risks

- **Option A:** users may assume reference rates affect prices. Mitigation: visible status label and the guardrail in §4A.
- **Option B:** a wide change to financial calculations, with a high regression risk. Server-side FX and authorization are still absent (see CR-SCALE-01 / CR-AUTH-01).

## 9. Acceptance criteria (per option)

- [ ] **A:** EUR/GBP rates can be added and updated, with history, actor and 12-hour timestamp. The dashboard shows the latest rate per currency. Every pricing path still uses USD only (unit-tested).
- [ ] **B:** All of A, plus end-to-end PO → GR → PI → landed cost in EUR and GBP converts correctly to EGP, with the rate stamped on each document. Reports reconcile per currency.

## 10. Until approved

- The dashboard FX card stays **USD only**, in the reference-image styling (`src/components/dashboard/exchange-rates-card.tsx`).
- No fabricated EUR/GBP figures anywhere in the UI.
- Status: **OUT_OF_ANNEX / PENDING CLIENT DECISION**.
