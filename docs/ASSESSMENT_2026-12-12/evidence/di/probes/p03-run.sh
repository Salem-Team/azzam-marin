#!/bin/bash
cd /private/tmp/claude-501/s/427329593722/scratchpad/assess/di-clone
P=audit/p03-seed-one.ts
run(){ for m in fresh empty; do MOD="$1" FN="$2" KEY="$3" MODE=$m npx tsx $P 2>/dev/null | grep '^{'; done; }
run @/lib/items-store listItems azzam-marine:items:v1
run @/lib/spare-parts-store listSpareParts azzam-marine:spare-parts:v1
run @/lib/marine-engines-store listMarineEngines azzam-marine:marine-engines:v1
run @/lib/suppliers-store listSuppliers azzam-marine:suppliers:v1
run @/lib/customers-store listCustomers azzam-marine:customers:v1
run @/lib/warehouses-store listWarehouses azzam-marine:warehouses:v1
run @/lib/cashboxes-store listCashboxes azzam-marine:cashboxes:v1
run @/lib/bank-accounts-store listBankAccounts azzam-marine:bank-accounts:v1
run @/lib/exchange-rates-store listExchangeRates azzam-marine:exchange-rates:v1
run @/lib/price-lists-store listPriceLists azzam-marine:price-lists:v1
run @/lib/sales-invoices-store listSalesInvoices azzam-marine:sales-invoices:v1
run @/lib/import-shipments-store listImportShipments azzam-marine:import-shipments:v1
run @/lib/inventory-stock-store listStockBalances azzam-marine:warehouse-stock:v1
run @/lib/brands-store listBrands azzam-marine:brands:v1
run @/lib/item-suppliers-store listItemSupplierLinks azzam-marine:item-suppliers:v1
run @/lib/quotations-store listQuotations azzam-marine:quotations:v1
run @/lib/purchase-orders-store listPurchaseOrders azzam-marine:purchase-orders:v1
