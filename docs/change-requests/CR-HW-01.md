# CR-HW-01 — Hardware Integrations

> **Status:** PARTIALLY APPROVED — client asked on 2026-12-13 for direct receipt-printer and scanner connection ("اكمل ده: الطباعة … مفيش ربط مباشر بطابعة الإيصالات أو قارئ الباركود"). Browser-direct scope (§4a) implemented FE; bridge agent / network printers / label-printer drivers still pending sign-off.  
> **Date:** 2026-12-06 · updated 2026-12-13  
> **Blocks Annex 100%:** Yes (UI BLOCKED hardware IDs + TA-01-15 PARTIAL + QA-14)

---

## 1. Business justification

Annex delivery items require barcode scanner, invoice printer, and barcode/label printer integrations. Current FE (`hardware-settings-workspace.tsx` + `hardware-settings-store.ts`) stores planning fields only and shows a **non-operational** banner. Saving settings must not claim device connectivity.

## 2. Annex Requirement IDs affected

| ID | Current | Target |
|----|---------|--------|
| TA-01-15 | PARTIAL | PASS |
| TA-HW-01 | BLOCKED | PASS |
| TA-HW-02 | BLOCKED | PASS |
| TA-HW-03 | BLOCKED | PASS |
| TA-AC-25 | BLOCKED | PASS |
| TA-DEL-BC | BLOCKED | PASS |
| TA-DEL-IPR | BLOCKED | PASS |
| TA-DEL-BPR | BLOCKED | PASS |
| TA-QA-14 (OUT_OF_THREE tracking) | BLOCKED | PASS after lab |

## 3. Current architecture

- Settings persisted in browser localStorage.  
- No WebUSB/WebSerial/WebHID usage.  
- No print service / agent.  
- No OS driver contracts.

## 4. Proposed architecture

Because browsers cannot reliably drive all POS printers/scanners:

```
ERP Web UI
  → HTTPS API (device jobs)
  → Local Device Bridge Agent (Electron / native service on warehouse PC)
       → Scanner (keyboard wedge HID and/or serial)
       → Invoice printer (ESC/POS network/USB)
       → Label printer (ZPL / EPL / manufacturer SDK)
```

**Supported modes (choose per device class at approval):**

| Device | Mode A (preferred) | Mode B |
|--------|--------------------|--------|
| Barcode scanner | HID keyboard wedge → focused input | Serial via bridge agent |
| Invoice printer | Network ESC/POS (Ethernet) | USB via bridge |
| Barcode/label printer | Network ZPL (Zebra-class) | USB SDK via bridge |

## 4a. Browser-direct mode (implemented 2026-12-13, no agent)

| Device | Path | Code |
|--------|------|------|
| Receipt printer (ESC/POS) | WebUSB or Web Serial; receipt drawn on a canvas (browser shapes Arabic / RTL) → 1-bit raster `GS v 0` + native CODE128 + cut | `src/lib/hardware/escpos.ts`, `receipt-raster.ts`, `device-transport.ts`, `direct-print.ts` |
| Cash drawer | `ESC p` pulse through the receipt printer on cash / paid-now receipts + manual "open drawer" | `direct-print.ts` |
| Barcode scanner | Keyboard wedge: fast burst + Enter outside text fields → scan bus; serial scanners via Web Serial | `scan-detector.ts`, `scan-bus.ts`, `providers/barcode-scanner-bridge.tsx` |
| Setup | Settings → Hardware: mode, pair device, paper 58/80, cut, baud, live connected status, direct test receipt | `components/settings/hardware-direct.tsx`, `hardware-hub.tsx` |

Limits (honest): Chrome / Edge desktop over HTTPS only; on Windows a USB printer must use the WinUSB driver for WebUSB (or use its virtual COM port with Web Serial); no network (Ethernet) printing, no print queue / health probe, no server device registry; barcode / label printer still prints through the browser dialog. Not tested against a physical printer or scanner in this repo — `hardware.test.ts` covers command bytes and scan detection only.

## 5. Components and services

1. **DeviceRegistry** — approved models, connection type, warehouse station id.  
2. **DeviceBridgeAgent** — local daemon with pairing token to ERP.  
3. **PrintJobQueue** — invoice/label jobs with status.  
4. **ScanIngress** — validated barcode → item lookup (server search; CR-SCALE-01).  
5. **HealthProbe** — online/offline, last error, paper-out if available.  
6. **FE Hardware UI** — operational only when bridge reports healthy; else keep non-operational honesty.

## 6. Data model changes

```
devices(id, type, model, connection, station_id, config_json, status)
device_jobs(id, device_id, kind, payload, status, error, created_at)
device_events(id, device_id, event, at, detail)
```

## 7. Security implications

- Bridge agent authentication (mTLS or rotating token).  
- Print jobs may contain customer/pricing data — encrypt in transit.  
- Station binding so warehouse A cannot print on warehouse B.  
- No arbitrary command execution from job payloads.

## 8. Integration dependencies

- CR-AUTH-01 — who may print/scan.  
- CR-SCALE-01 — item lookup at scale.  
- Physical hardware procurement list from customer.

## 9. Migration plan

1. **Discovery workshop** — inventory customer devices (models, OS, network).  
2. Lab prototype with 1 scanner + 1 receipt + 1 label printer.  
3. Pilot one warehouse station.  
4. Roll out agents + registry.  
5. Flip settings UI from planning → operational when health OK.

## 10. Rollback plan

- Disable bridge feature flag → FE returns to non-operational banner.  
- Stop agent service; queue remains in DB for audit.

## 11. Testing strategy

| Test | Notes |
|------|-------|
| Lab device matrix | Each approved model |
| Offline printer | Job fails with honest error |
| Scan unknown barcode | Clear UX, no silent invent |
| Permissions | Unauthorized print → 403 |
| TA-QA-14 | Formal device integration test report |

## 12. Acceptance criteria

- [ ] Scanner adds line / finds item in live ops flow.  
- [ ] Invoice print produces physical receipt for posted SI.  
- [ ] Label print produces barcode for item/spare.  
- [ ] Unavailable device never shows success.  
- [ ] Registry hardware IDs → PASS with lab evidence.  
- [ ] TA-01-15 → PASS.

## 13. Implementation phases

| Phase | Scope | Effort |
|-------|-------|--------|
| A | Device discovery + model shortlist + agent spike | 1–2 weeks |
| B | Scanner path + item bind | 2 weeks |
| C | Invoice ESC/POS + label ZPL | 2–3 weeks |
| D | Pilot + QA-14 + docs | 1–2 weeks |

## 14. Risks & unresolved decisions

| Decision | Why it blocks coding |
|----------|----------------------|
| Exact hardware SKUs | Drivers differ |
| Browser-only vs local agent | Agent almost certainly required |
| Who installs agents | IT process |
| Multi-OS (Win/macOS/Linux) | Effort multiplier |

**Do not code drivers until hardware list is signed.**
