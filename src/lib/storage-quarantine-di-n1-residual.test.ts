import "@/lib/test-support/install-local-storage";

import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

import { listQuarantinedPayloads } from "@/lib/browser-entity-store";
import { listApprovalRequests } from "@/lib/approvals-store";
import { listItemDocuments } from "@/lib/item-documents-store";
import { listContributions, getOwnershipMethod } from "@/lib/partners-capital-store";
import { hydrateUsersSettings } from "@/lib/settings/users-settings-store";
import { listSupplierDocuments } from "@/lib/suppliers/supplier-documents";
import { listTransactionFeedbackHistory } from "@/lib/transaction-feedback-store";

/**
 * DI-N1 residual: the stores the assessment named (approval requests, partner
 * lists and meta, transaction feedback, item / supplier document metadata,
 * users sync-meta) used to treat an unreadable payload as empty, so the next
 * save destroyed it with no copy. Each must now keep the original verbatim.
 */
const NEWER = (n: string) => `{"version":2,"records":[{"id":"${n}"}],"schemaVersion":2,"items":[]}`;
const CASES: Array<[label: string, key: string, raw: string, load: () => unknown]> = [
  ["approval requests", "azzam-marine:approval-requests:v1", NEWER("arq-v2"), () => listApprovalRequests()],
  ["partner contributions", "azzam-marine:partner-contributions:v1", NEWER("pc-v2"), () => listContributions()],
  ["partner withdrawals", "azzam-marine:partner-withdrawals:v1", '{"version":1,"records":[{"id":"w"', () => listContributions()],
  ["partners meta", "azzam-marine:partners-meta:v1", '{"version":3,"ownershipMethod":"by_shares"}', () => getOwnershipMethod()],
  ["transaction feedback", "azzam-marine:tx-feedback-history:v1", '{"version":2,"entries":[]}', () => listTransactionFeedbackHistory()],
  ["item document meta", "azzam-marine:item-docs-meta:v1", NEWER("doc-v2"), () => listItemDocuments("it-1")],
  ["supplier document meta", "azzam-marine:supplier-docs-meta:v1", "not json at all", () => listSupplierDocuments("sup-1")],
  ["users sync meta", "azzam-marine:settings:users:sync-meta:v1", '{"schemaVersion":2,"pending":true}', () => hydrateUsersSettings()],
];

describe("DI-N1 residual: unreadable data is kept, not overwritten", () => {
  before(() => {
    // The feedback store only loads in a browser (it checks `window`).
    (globalThis as { window?: unknown }).window ??= globalThis;
    globalThis.localStorage.clear();
    for (const [, key, raw] of CASES) globalThis.localStorage.setItem(key, raw);
    for (const [, , , load] of CASES) load();
  });

  for (const [label, key, raw] of CASES) {
    it(`${label}: original payload is kept verbatim in quarantine`, () => {
      const kept = listQuarantinedPayloads().filter((p) => p.key === key);
      assert.equal(kept.length, 1, `${key} has one quarantine copy`);
      assert.equal(kept[0]!.raw, raw);
    });
  }
});
