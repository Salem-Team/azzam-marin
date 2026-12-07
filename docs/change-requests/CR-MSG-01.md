# CR-MSG-01 — WhatsApp & Email Gateways

> **Status:** PENDING APPROVAL — **do not implement without explicit sign-off**  
> **Date:** 2026-12-06  
> **Blocks Annex 100%:** Yes (BP BLOCKED ×2)

---

## 1. Business justification

Annex sales quotations require sending via WhatsApp and email. The FE currently shows honest unavailable dialogs (`qt.sendUnavailable` in `src/i18n/quotations.ts`). Fake “Sent” toasts are forbidden. Closing `TA-09-01-04` / `TA-09-01-05` needs outbound providers, server relay, secrets, templates, and delivery audit.

## 2. Annex Requirement IDs affected

| ID | Current | Target |
|----|---------|--------|
| TA-09-01-04 | BLOCKED | PASS |
| TA-09-01-05 | BLOCKED | PASS |
| Related quotation BP rows (create/edit/PDF) | PASS | remain PASS; delivery adds channel |

## 3. Current architecture

- Quotation SoT: `src/lib/quotations-store.ts` (localStorage).  
- PDF: client `downloadQuotationPdf` (`src/lib/quotation-pdf.ts`).  
- UI: WhatsApp/Email buttons open unavailable dialog — no network send.  
- No secrets store; no outbound HTTP from server.

## 4. Proposed architecture

```
FE Quotation detail
  → POST /api/quotations/:id/send { channel: whatsapp|email, to, locale }
       → Authz (CR-AUTH-01: sales.quotations.send)
       → MessageOrchestrator
            → TemplateRenderer (EN/AR + PDF attachment optional)
            → WhatsAppProvider | EmailProvider
            → DeliveryLog (status: queued|sent|delivered|failed)
```

**Provider recommendations (pick at approval):**

| Channel | Primary option | Alt |
|---------|----------------|-----|
| WhatsApp | Meta WhatsApp Cloud API (Business) | Twilio WhatsApp |
| Email | Transactional (Resend / SES / Postmark) | SMTP relay |

## 5. Components and services

1. **MessageOrchestrator** — validates quotation status, recipient, consent.  
2. **WhatsAppAdapter** — template message + optional media (PDF link).  
3. **EmailAdapter** — MIME email with HTML/text + PDF attachment.  
4. **TemplateStore** — bilingual templates; versioned.  
5. **DeliveryAudit** — immutable log linked to quotation id + actor.  
6. **SecretsManager** — env/KMS; never client-exposed.  
7. **RetryWorker** — exponential backoff; dead-letter after N fails.  
8. **FE status UI** — shows provider response only (`queued` / `sent` / `failed` + provider message id).

## 6. Data model changes

```
message_outbox(id, channel, quotation_id, recipient, template_id, payload_json, status, provider_message_id, error, created_at, updated_at)
message_events(id, outbox_id, event, at, raw_provider_json)
communication_consents(party_type, party_id, channel, granted_at, revoked_at)
```

## 7. Security implications

- PII (phone/email) leaves the system — DPA with provider.  
- Opt-in / consent for WhatsApp marketing vs transactional (quotations = transactional; confirm legal).  
- Rate limits; prevent mass-send without permission.  
- Webhook signature verification for delivery receipts.  
- No logging of full message bodies in plaintext beyond retention policy.

## 8. Integration dependencies

- **CR-AUTH-01** — send must be permission-gated.  
- **CR-SCALE-01** — outbox ideally on server DB (not localStorage).  
- Quotation PDF may need server-side PDF generation for attachments (upgrade from client Uint8Array builder).

## 9. Migration plan

1. Provider accounts + sandbox numbers/domains.  
2. Implement outbox + adapters behind feature flags.  
3. Wire FE buttons to API; keep unavailable dialog if flag off.  
4. Production cutover after sandbox E2E.  
5. Document operator runbook (template approval in Meta, SPF/DKIM).

## 10. Rollback plan

- Disable feature flags → FE unavailable dialog returns.  
- Drain outbox; no fake success.  
- Revoke provider API keys.

## 11. Testing strategy

| Test | Expectation |
|------|-------------|
| Unit | Template render EN/AR; payload validation |
| Integration | Mock provider → status transitions |
| E2E sandbox | Real provider sandbox send; assert message id stored |
| Negative | Provider 4xx/5xx → UI shows failed, never “Delivered” |
| Authz | User without `sales.quotations.send` → 403 |

## 12. Acceptance criteria

- [ ] WhatsApp send succeeds only with provider-accepted response.  
- [ ] Email send succeeds only with provider-accepted response.  
- [ ] Delivery/audit log stores actor, timestamp, channel, provider id.  
- [ ] Failure paths are honest.  
- [ ] `TA-09-01-04` / `05` → PASS with sandbox evidence.

## 13. Implementation phases

| Phase | Scope | Effort |
|-------|-------|--------|
| A | Email provider + outbox + FE wire | 1–2 weeks |
| B | WhatsApp Cloud API + templates + webhooks | 2–3 weeks |
| C | Retries, consent, audit UI, acceptance | 1 week |

## 14. Risks & unresolved decisions

| Decision | Notes |
|----------|-------|
| Meta Business verification | Can delay WhatsApp weeks |
| Who owns phone number / WhatsApp Business Account | Customer vs Rootk |
| PDF attachment size limits | May need link instead of attach |
| Must Auth land first? | **Yes** recommended |

**Approval required before provider accounts or gateway code.**
