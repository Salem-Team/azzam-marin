// AM-62 (shipments KPI vs import-shipments card) + AM-49 (container create status / date order)
import "@/lib/test-support/install-local-storage";
import { countInTransitImportShipments } from "@/lib/dashboard-metrics";
import { createImportShipment, listImportShipments, __resetImportShipmentsStoreForTests } from "@/lib/import-shipments-store";
import { buildImportShipmentsHub } from "@/lib/import-shipments-overview";
import { __resetSuppliersStoreForTests } from "@/lib/suppliers-store";
import { __resetItemsStoreForTests } from "@/lib/items-store";
const sup: any = { id: "sup-i", code: "SUP-I", origin: "user", nameEn: "S", nameAr: "S", countryCode: "EG", category: "spareParts", taxId: "", phone: "", email: "", whatsapp: "", bank: { bankName: "", accountName: "", iban: "", swift: "", currency: "USD" }, status: "active", totalPurchases: 0, totalPayments: 0, balance: 0, lastTransactionDate: "2026-01-01", purchaseOrderIds: [], purchaseIds: [], paymentIds: [] };
__resetSuppliersStoreForTests([sup]); __resetItemsStoreForTests(); __resetImportShipmentsStoreForTests([] as any);
const mk = (status: string, eta: string, act = "", c = "MSCU1234567") => { try { const s = createImportShipment({ supplierId: "sup-i", purchaseOrderId: "", status, expectedArrivalDate: eta, actualArrivalDate: act, containerNumber: c, sealNumber: "", vesselName: "", billOfLading: "", documentNotes: "", lines: [{ itemId: "item-001", quantity: "5", unitCost: "10", weightKg: "1" }] } as any); return `created ${s.number} status=${s.status}`; } catch (e: any) { return `refused ${e.code ?? e.message}`; } };
console.log("draft:", mk("draft", "2026-12-20"));
console.log("in_transit:", mk("in_transit", "2026-12-25"));
console.log("AM-49 create directly as closed:", mk("closed", "2026-12-01"));
console.log("AM-49 actual arrival before ETA by a year / no arrival but 'cleared':", mk("cleared", "2027-06-01", "2026-01-01"));
const today = new Date().toISOString().slice(0, 10);
const hub = buildImportShipmentsHub(listImportShipments(), [], [], { from: "2026-01-01", to: "2027-12-31" }, today);
console.log("AM-62 dashboard 'upcoming shipments' KPI:", countInTransitImportShipments(), "| /import-shipments inTransit card:", hub.inTransit, "| upcoming list:", hub.upcoming.length);
