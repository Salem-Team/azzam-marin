// AM-22 approvals segregation/state; AM-21 audit coverage + cap
import "@/lib/test-support/install-local-storage";
import * as A from "@/lib/approvals-store";
import { __resetClientActivityStoreForTests, listClientActivity } from "@/lib/client-activity-store";
import { logClientActivity } from "@/lib/log-client-activity";
import { __resetItemsStoreForTests, getItemById, itemToFormValues, updateItem } from "@/lib/items-store";
A.__resetApprovalsStoreForTests(); __resetClientActivityStoreForTests();
const r = A.createApprovalRequest({ operationType: "discount_above_threshold", entityType: "sales-invoice", entityId: "si-1", originalValue: "10", proposedValue: "30", reason: "big customer", proposedNumeric: 30 } as any);
console.log("request status", r.status, "requestedBy", (r as any).requestedByUserId ?? (r as any).requesterUserId ?? (r as any).createdByUserId);
let ap: any = r;
for (let i = 0; i < 5 && !A.isTerminalStatus(ap.status); i++) ap = A.approveRequest(r.id, "ok");
console.log("approved by same actor as requester:", ap.status, "approver", ap.approverUserId, "(segregation of duties expected)");
try { A.rejectRequest(r.id, "late"); console.log("approved -> rejected allowed"); } catch (e: any) { console.log("approved -> rejected refused:", e.code ?? e.message); }
__resetItemsStoreForTests();
const before = listClientActivity().length;
const it = getItemById("item-001")!;
updateItem(it.id, { ...itemToFormValues(it), sellEgp: "999", costUsd: "1" });
console.log("AM-21 item price/cost edit -> global activity rows added:", listClientActivity().length - before, "(expected >=1 with before/after)");
for (let i = 0; i < 600; i++) logClientActivity({ entityType: "x", entityId: String(i), action: "t", summaryEn: "t", summaryAr: "t" } as any);
console.log("AM-21 after 600 events, retained:", listClientActivity().length);
