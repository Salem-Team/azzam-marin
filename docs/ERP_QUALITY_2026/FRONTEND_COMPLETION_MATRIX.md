# Frontend Completion Matrix

Status per business process. Statuses from RTM/CM are quoted in `requirements/`; this matrix adds only evidence from this audit. A process is marked complete only after its workflow has passed through the UI.

| Process | Frontend present | Audit evidence | Missing (authorized) | Missing (blocked / backend) |
|---|---|---|---|---|
| P1 Items and pricing | Yes | EQ-01 (unit) | — | COST-01, XIE-FMT/DUP |
| P2 Purchasing | Yes | Approval gate (remediation batch 9) | W1 not yet run end to end | CR-PI-03 sign-off |
| P3 Import and landed cost | Yes | — | W4 not run | COST-01, CSM-* decisions |
| P4 Sales and receivables | Yes | — | W2 not run | CD-03, CD-04 |
| P5 Returns | Sales: yes. Purchase: yes (TA3-PRT, pending) | — | W3 not run | CDR-01 |
| P6 Warehouse ops | Yes | — | W6 not run | — |
| P7 Treasury and expenses | Yes | W7 passed (EQ-02, EQ-08 fixed) | TA3 GTM / CHQ / TFX not built (Annex 03 modules 03–10 not authorized) | CR-ANNEX-03 |
| P8 Reports and dashboard | Yes | Liquidity reconciled | W8 full run | COST-01 |
| P9 Fiscal year | Yes | EQ-03 found | — | DEC-TA2-FY-CLOSE |
| P10 Partners | Yes | — | — | PIC-OWN, PIC-WD |
| P11 Approvals and audit | Yes | F16 coverage, labels | — | CR-AUTH-01, APW-OPS |
| P12 Platform | Yes | EQ-04, EQ-05 | EQ-06 residual | Sign-in, multi-user, backup, hardware |
