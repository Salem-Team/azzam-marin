#!/bin/bash
cd /private/tmp/claude-501/s/427329593722/scratchpad/assess/di-clone
P=audit/p01-corrupt-one.ts
run(){ for k in garbage v2; do MOD="$1" FN="$2" KEY="$3" KIND=$k npx tsx $P 2>/dev/null | grep '^{'; done; }
run @/lib/items-store listItems azzam-marine:items:v1
run @/lib/spare-parts-store listSpareParts azzam-marine:spare-parts:v1
run @/lib/suppliers-store listSuppliers azzam-marine:suppliers:v1
run @/lib/item-suppliers-store listItemSupplierLinks azzam-marine:item-suppliers:v1
run @/lib/marine-engines-store listMarineEngines azzam-marine:marine-engines:v1
run @/lib/customers-store listCustomers azzam-marine:customers:v1
run @/lib/warehouses-store listWarehouses azzam-marine:warehouses:v1
run @/lib/sales-invoices-store listSalesInvoices azzam-marine:sales-invoices:v1
run @/lib/purchase-orders-store listPurchaseOrders azzam-marine:purchase-orders:v1
run @/lib/inventory-stock-store listStockBalances azzam-marine:warehouse-stock:v1
run @/lib/fiscal-close-store listFiscalCloses azzam-marine:fiscal-closes:v1
run @/lib/approvals-store listApprovalRequests azzam-marine:approval-requests:v1
run @/lib/partners-capital-store listPartners azzam-marine:partners:v1
run @/lib/item-documents-store listItemDocuments azzam-marine:item-docs-meta:v1
run @/lib/suppliers/supplier-audit listSupplierAudit azzam-marine:supplier-audit:v1
run @/lib/quotations-store listQuotations azzam-marine:quotations:v1
run @/lib/cashboxes-store listCashboxes azzam-marine:cashboxes:v1
run @/lib/settings/users-settings-store listSettingsUsers azzam-marine:settings:users:v1
run @/lib/fiscal-years-store listFiscalYears azzam-marine:fiscal-years:v1
run @/lib/goods-receipts-store listGoodsReceipts azzam-marine:goods-receipts:v1
run @/lib/purchase-invoices-store listPurchaseInvoices azzam-marine:purchase-invoices:v1
run @/lib/sales-returns-store listSalesReturns azzam-marine:sales-returns:v1
run @/lib/client-activity-store listClientActivity azzam-marine:client-activity:v1
