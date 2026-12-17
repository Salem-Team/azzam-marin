import type { Locale } from "@/types/i18n";

export type OpsKey =
  | "ops.demoPersist"
  | "ops.loading"
  | "ops.save"
  | "ops.cancel"
  | "ops.add"
  | "ops.edit"
  | "ops.search"
  | "ops.empty"
  | "ops.required"
  | "ops.duplicateCode"
  | "ops.saveSuccess"
  | "ops.saveError"
  | "ops.status.active"
  | "ops.status.inactive"
  | "ops.actions"
  | "warehouses.title"
  | "warehouses.add"
  | "warehouses.code"
  | "warehouses.nameEn"
  | "warehouses.nameAr"
  | "warehouses.kind"
  | "warehouses.address"
  | "warehouses.addressEn"
  | "warehouses.addressAr"
  | "warehouses.notes"
  | "warehouses.form.createTitle"
  | "warehouses.form.editTitle"
  | "warehouses.form.create"
  | "warehouses.form.saveChanges"
  | "warehouses.form.sectionIdentity"
  | "warehouses.form.sectionStatus"
  | "warehouses.form.sectionLocation"
  | "warehouses.form.codeHint"
  | "warehouses.form.notesPlaceholder"
  | "warehouses.form.shortcutSave"
  | "warehouses.form.discardConfirm"
  | "warehouses.form.discardTitle"
  | "warehouses.form.discardConfirmAction"
  | "warehouses.form.keepEditing"
  | "warehouses.form.unsaved"
  | "warehouses.form.editStep"
  | "warehouses.form.useSuggested"
  | "warehouses.form.optional"
  | "warehouses.wizard.step1"
  | "warehouses.wizard.step2"
  | "warehouses.wizard.step3"
  | "warehouses.wizard.step4"
  | "warehouses.wizard.stepLabel"
  | "warehouses.wizard.next"
  | "warehouses.wizard.back"
  | "warehouses.wizard.saving"
  | "warehouses.wizard.done"
  | "warehouses.wizard.openRecord"
  | "warehouses.wizard.kindHint"
  | "warehouses.wizard.locationOptional"
  | "warehouses.wizard.notesOptional"
  | "warehouses.action.view"
  | "warehouses.toast.created"
  | "warehouses.toast.updated"
  | "warehouses.toast.activated"
  | "warehouses.toast.deactivated"
  | "warehouses.toast.deleted"
  | "warehouses.statusConfirm.titleActivate"
  | "warehouses.statusConfirm.titleDeactivate"
  | "warehouses.statusConfirm.bodyActivate"
  | "warehouses.statusConfirm.bodyDeactivate"
  | "warehouses.statusConfirm.confirmActivate"
  | "warehouses.statusConfirm.confirmDeactivate"
  | "warehouses.statusConfirm.stockWarning"
  | "warehouses.delete"
  | "warehouses.delete.title"
  | "warehouses.delete.body"
  | "warehouses.delete.confirm"
  | "warehouses.delete.blocked"
  | "warehouses.delete.blockedToast"
  | "warehouses.stock"
  | "warehouses.kind.main"
  | "warehouses.kind.new_parts"
  | "warehouses.kind.used_parts"
  | "warehouses.kind.engines"
  | "warehouses.kind.other"
  | "warehouses.overviewTitle"
  | "warehouses.overviewHint"
  | "warehouses.kpi.active"
  | "warehouses.kpi.items"
  | "warehouses.kpi.lowStock"
  | "warehouses.kpi.movements"
  | "warehouses.kpi.totalQty"
  | "warehouses.kpi.outOfStock"
  | "warehouses.kpi.negative"
  | "warehouses.kpi.value"
  | "warehouses.balances"
  | "warehouses.searchBalances"
  | "warehouses.filterWarehouse"
  | "warehouses.filterStatus"
  | "warehouses.allWarehouses"
  | "warehouses.allStatuses"
  | "warehouses.col.row"
  | "warehouses.col.itemCode"
  | "warehouses.col.itemName"
  | "warehouses.col.partNumber"
  | "warehouses.col.oem"
  | "warehouses.col.manufacturer"
  | "warehouses.col.warehouse"
  | "warehouses.col.qty"
  | "warehouses.col.min"
  | "warehouses.col.status"
  | "warehouses.status.available"
  | "warehouses.status.low"
  | "warehouses.status.out"
  | "warehouses.lowStockTitle"
  | "warehouses.recentMovements"
  | "warehouses.receive"
  | "warehouses.issue"
  | "warehouses.transfer"
  | "warehouses.qtyUnits"
  | "warehouses.itemUnits"
  | "warehouses.shortage"
  | "warehouses.import"
  | "warehouses.export"
  | "warehouses.importUnavailable"
  | "warehouses.toast.exported"
  | "warehouses.emptyBalances"
  | "warehouses.emptyMovements"
  | "warehouses.emptyLowStock"
  | "warehouses.columns"
  | "warehouses.activate"
  | "warehouses.deactivate"
  | "warehouses.openItem"
  | "warehouses.sortBy"
  | "warehouses.ref"
  | "warehouses.col.date"
  | "warehouses.col.type"
  | "stock.type.receipt"
  | "stock.type.issue"
  | "stock.type.transfer_out"
  | "stock.type.transfer_in"
  | "stock.type.adjustment"
  | "customers.title"
  | "customers.add"
  | "customers.code"
  | "customers.nameEn"
  | "customers.nameAr"
  | "customers.phone"
  | "customers.email"
  | "customers.balance"
  | "customers.country"
  | "customers.taxId"
  | "customers.notes"
  | "customers.demoBalance"
  | "customers.import"
  | "customers.export"
  | "customers.importUnavailable"
  | "customers.toast.exported"
  | "customers.detail.back"
  | "customers.detail.notFound"
  | "customers.tab.overview"
  | "customers.tab.invoices"
  | "customers.tab.returns"
  | "customers.tab.receipts"
  | "customers.tab.statement"
  | "customers.tab.activity"
  | "customers.kpi.invoiced"
  | "customers.kpi.returned"
  | "customers.kpi.receipts"
  | "customers.kpi.outstanding"
  | "customers.address"
  | "customers.whatsapp"
  | "customers.deactivate"
  | "customers.activate"
  | "customers.statement.note"
  | "customers.empty.invoices"
  | "customers.empty.returns"
  | "customers.empty.receipts"
  | "customers.empty.statement"
  | "customers.empty.activity"
  | "customers.statement.debit"
  | "customers.statement.credit"
  | "customers.col.status"
  | "po.title"
  | "po.subtitle"
  | "po.legacyBanner"
  | "po.legacyCta"
  | "po.crumb.purchasing"
  | "po.add"
  | "po.number"
  | "po.supplier"
  | "po.date"
  | "po.expected"
  | "po.currency"
  | "po.total"
  | "po.status"
  | "po.notes"
  | "po.lines"
  | "po.addLine"
  | "po.item"
  | "po.itemCode"
  | "po.itemName"
  | "po.manufacturer"
  | "po.brands"
  | "po.brandsPlaceholder"
  | "po.brandsSearch"
  | "po.brandsEmpty"
  | "po.brandsAdd"
  | "po.treasury"
  | "po.treasuryOptional"
  | "po.treasurySearch"
  | "po.treasuryEmpty"
  | "po.treasuryAdd"
  | "po.supplierSearch"
  | "po.supplierEmpty"
  | "po.supplierAdd"
  | "po.warehouseSearch"
  | "po.warehouseEmpty"
  | "po.warehouseAdd"
  | "po.quickAdd.supplier"
  | "po.quickAdd.warehouse"
  | "po.quickAdd.cashbox"
  | "po.quickAdd.brand"
  | "po.quickAdd.item"
  | "po.itemAdd"
  | "po.itemEmpty"
  | "po.itemSelectPlaceholder"
  | "po.quickAdd.code"
  | "po.quickAdd.nameEn"
  | "po.quickAdd.nameAr"
  | "po.quickAdd.required"
  | "po.quickAdd.duplicateCode"
  | "po.quickAdd.brandDuplicate"
  | "po.uom"
  | "po.qty"
  | "po.unitPrice"
  | "po.lineTotal"
  | "po.received"
  | "po.outstanding"
  | "po.itemCount"
  | "po.totalQty"
  | "po.receivedValue"
  | "po.remainingValue"
  | "po.submit"
  | "po.approve"
  | "po.cancelOrder"
  | "po.cancelBlocked.receipts"
  | "po.cancelBlocked.invoices"
  | "po.status.draft"
  | "po.status.submitted"
  | "po.status.approved"
  | "po.status.partially_received"
  | "po.status.received"
  | "po.status.cancelled"
  | "po.notExternal"
  | "po.empty"
  | "po.import"
  | "po.export"
  | "po.reports"
  | "po.importUnavailable"
  | "po.toast.exported"
  | "po.editDraft"
  | "po.receiveGoods"
  | "po.receipts"
  | "po.fxSnapshot"
  | "po.reference"
  | "po.warehouse"
  | "po.kpi.total"
  | "po.kpi.draft"
  | "po.kpi.submitted"
  | "po.kpi.approved"
  | "po.kpi.partial"
  | "po.kpi.received"
  | "po.kpi.cancelled"
  | "po.kpi.value"
  | "po.kpi.pending"
  | "po.kpi.confirmed"
  | "po.kpi.completed"
  | "po.kpi.inReceiving"
  | "po.kpi.purchaseValue"
  | "po.filterStatus"
  | "po.filterStatusAll"
  | "po.filterSupplier"
  | "po.filterSupplierAll"
  | "po.filterWarehouse"
  | "po.filterWarehouseAll"
  | "po.filterCurrency"
  | "po.filterCurrencyAll"
  | "po.filterPeriod"
  | "po.searchPlaceholder"
  | "po.applyFilters"
  | "po.resetFilters"
  | "po.selectRow"
  | "po.viewDetails"
  | "po.orderInfo"
  | "po.tab.overview"
  | "po.tab.items"
  | "po.tab.receipts"
  | "po.tab.import"
  | "po.tab.finance"
  | "po.tab.attachments"
  | "po.tab.notes"
  | "po.tab.activity"
  | "po.receivingProgress"
  | "po.lineStatus"
  | "po.lineStatus.open"
  | "po.lineStatus.partial"
  | "po.lineStatus.complete"
  | "po.updatedAt"
  | "po.purchaseInvoices"
  | "po.invoicesEmpty"
  | "po.shipmentsEmpty"
  | "po.related"
  | "po.exportOrder"
  | "po.oem"
  | "po.partNumber"
  | "po.allocationStatus"
  | "po.landedHint"
  | "po.lastLandedCost"
  | "po.allocatedUnitCost"
  | "po.purchasePrice"
  | "po.threeWayMatch"
  | "po.match.ordered"
  | "po.match.received"
  | "po.match.invoiced"
  | "po.match.invoiceable"
  | "po.match.poPrice"
  | "po.match.invoicePrice"
  | "po.match.variance"
  | "po.match.state"
  | "po.match.matched"
  | "po.match.partial"
  | "po.match.quantity_mismatch"
  | "po.match.price_mismatch"
  | "po.match.pending_review"
  | "po.invoicePaid"
  | "po.invoiceOutstanding"
  | "po.financeLinks"
  | "po.link.purchaseInvoices"
  | "po.link.supplierBalances"
  | "po.link.importCosts"
  | "po.importCharges"
  | "po.charge.freight"
  | "po.charge.customs"
  | "po.charge.insurance"
  | "po.charge.other"
  | "po.goodsValue"
  | "po.bol"
  | "po.vessel"
  | "po.seal"
  | "po.supplierWhatsapp"
  | "po.commitmentNote"
  | "po.viewReceipt"
  | "po.attachmentsUnavailable"
  | "po.attachmentsEmpty"
  | "po.activityEmpty"
  | "po.notesEmpty"
  | "po.receiptsEmpty"
  | "po.linkedShipments"
  | "po.shipmentStockPosted"
  | "po.shipmentInTransit"
  | "po.financialSummary"
  | "po.subtotal"
  | "po.grandTotal"
  | "po.pageSize"
  | "po.showingRange"
  | "po.pagination.first"
  | "po.pagination.prev"
  | "po.pagination.next"
  | "po.pagination.last"
  | "po.validation.supplier"
  | "po.validation.lines"
  | "po.validation.qty"
  | "po.validation.price"
  | "po.validation.currency"
  | "po.validation.warehouse"
  | "po.validation.item"
  | "po.createdBy"
  | "po.wizard.supplier"
  | "po.wizard.header"
  | "po.wizard.lines"
  | "po.wizard.review"
  | "po.wizard.progress"
  | "po.wizard.back"
  | "po.wizard.next"
  | "po.wizard.confirmSave"
  | "po.openSupplier"
  | "po.supplierCode"
  | "po.supplierCountry"
  | "po.supplierPhone"
  | "po.supplierEmail"
  | "po.supplierBalance"
  | "po.supplierBalanceNote"
  | "po.noSupplierHint"
  | "po.goSuppliers"
  | "po.itemSearch"
  | "po.itemSearchPlaceholder"
  | "po.createStockNote"
  | "po.overReceipt"
  | "gr.title"
  | "gr.add"
  | "gr.po"
  | "gr.warehouse"
  | "gr.date"
  | "gr.empty"
  | "gr.success"
  | "gr.import"
  | "gr.export"
  | "gr.importUnavailable"
  | "gr.toast.exported"
  | "gr.lines"
  | "gr.fillRemaining"
  | "gr.clearQty"
  | "gr.ordered"
  | "gr.alreadyReceived"
  | "gr.qtyToReceive"
  | "gr.successDetail"
  | "gr.successComplete"
  | "gr.nextCreateInvoice"
  | "gr.saveDisabled"
  | "gr.error.linesRequired"
  | "gr.error.duplicateLine"
  | "gr.error.poNotReceivable"
  | "gr.nothingOutstanding"
  | "po.createInvoice"
  | "po.convertToInvoice"
  | "po.convertTitle"
  | "po.convertHint"
  | "po.convertSuccess"
  | "po.convertError"
  | "stock.movements"
  | "stock.transfers"
  | "stock.adjustments"
  | "stock.from"
  | "stock.to"
  | "stock.qty"
  | "stock.qtyIn"
  | "stock.qtyOut"
  | "stock.balanceAfter"
  | "stock.movementId"
  | "stock.filterType"
  | "stock.filterTypeAll"
  | "stock.filterWarehouseAll"
  | "stock.available"
  | "stock.availableInSource"
  | "stock.itemTotal"
  | "stock.catalogSeedNote"
  | "stock.systemQty"
  | "stock.countedQty"
  | "stock.difference"
  | "stock.opening"
  | "stock.openingPosted"
  | "stock.openingDuplicate"
  | "stock.reconcileTitle"
  | "stock.reconcileHint"
  | "stock.reconcileReady"
  | "stock.reconcilePostSelected"
  | "stock.reconcilePosted"
  | "stock.reconcileNone"
  | "stock.reason"
  | "stock.insufficient"
  | "stock.sameWarehouse"
  | "stock.duplicateItem"
  | "stock.transferSuccess"
  | "stock.copyRef"
  | "stock.copyOk"
  | "stock.copyFail"
  | "ops.import"
  | "ops.export"
  | "ops.exportSuccess"
  | "ops.resultCount"
  | "stock.kpi.total"
  | "stock.kpi.in"
  | "stock.kpi.out"
  | "stock.kpi.transfer"
  | "stock.kpi.adjust"
  | "stock.kpi.transfers"
  | "stock.kpi.completed"
  | "stock.kpi.incomplete"
  | "stock.kpi.transferQty"
  | "stock.kpi.adjTotal"
  | "stock.kpi.adjUp"
  | "stock.kpi.adjDown"
  | "stock.balanceBefore"
  | "stock.details"
  | "stock.addLine"
  | "stock.removeLine"
  | "stock.batchTransfer"
  | "stock.viewStocktaking"
  | "stock.createReceive"
  | "stock.createIssue";

const en: Record<OpsKey, string> = {
  "ops.demoPersist":
    "Browser-local demo data. Not multi-user. Not a production database.",
  "ops.loading": "Loading…",
  "ops.save": "Save",
  "ops.cancel": "Cancel",
  "ops.add": "Add",
  "ops.edit": "Edit",
  "ops.search": "Search…",
  "ops.empty": "No records yet.",
  "ops.required": "Required",
  "ops.duplicateCode": "This code is already in use.",
  "ops.saveSuccess": "Saved.",
  "ops.saveError": "Could not save.",
  "ops.status.active": "Active",
  "ops.status.inactive": "Inactive",
  "ops.actions": "Actions",
  "warehouses.title": "Warehouses",
  "warehouses.add": "Add warehouse",
  "warehouses.code": "Code",
  "warehouses.nameEn": "Name (English)",
  "warehouses.nameAr": "Name (Arabic)",
  "warehouses.kind": "Type",
  "warehouses.address": "Address",
  "warehouses.addressEn": "Address (English)",
  "warehouses.addressAr": "Address (Arabic)",
  "warehouses.notes": "Notes",
  "warehouses.form.createTitle": "New warehouse",
  "warehouses.form.editTitle": "Edit warehouse",
  "warehouses.form.create": "Create warehouse",
  "warehouses.form.saveChanges": "Save changes",
  "warehouses.form.sectionIdentity": "Identity",
  "warehouses.form.sectionStatus": "Operating status",
  "warehouses.form.sectionLocation": "Location",
  "warehouses.form.codeHint":
    "Codes are stored uppercase. Leave as suggested or enter a unique code.",
  "warehouses.form.notesPlaceholder": "Internal notes for warehouse staff…",
  "warehouses.form.shortcutSave": "Ctrl/⌘ + Enter to save",
  "warehouses.form.discardConfirm":
    "Unsaved changes will be lost.",
  "warehouses.form.discardTitle": "Discard changes?",
  "warehouses.form.discardConfirmAction": "Discard",
  "warehouses.form.keepEditing": "Keep editing",
  "warehouses.form.unsaved": "You have unsaved changes.",
  "warehouses.form.editStep": "Edit",
  "warehouses.form.useSuggested": "Use suggested",
  "warehouses.form.optional": "Optional",
  "warehouses.wizard.step1": "Identity",
  "warehouses.wizard.step2": "Location",
  "warehouses.wizard.step3": "Status & notes",
  "warehouses.wizard.step4": "Review",
  "warehouses.wizard.stepLabel": "Step {current} of {total}",
  "warehouses.wizard.next": "Continue",
  "warehouses.wizard.back": "Back",
  "warehouses.wizard.saving": "Saving…",
  "warehouses.wizard.done": "Done",
  "warehouses.wizard.openRecord": "Open warehouse",
  "warehouses.wizard.kindHint":
    "Choose the warehouse role used across stock movements and filters.",
  "warehouses.wizard.locationOptional":
    "Location is optional and can be completed later from warehouse details.",
  "warehouses.wizard.notesOptional":
    "Operating status and internal notes for warehouse staff.",
  "warehouses.action.view": "View details",
  "warehouses.toast.created": "Warehouse created.",
  "warehouses.toast.updated": "Warehouse updated.",
  "warehouses.toast.activated": "Warehouse activated.",
  "warehouses.toast.deactivated": "Warehouse deactivated.",
  "warehouses.toast.deleted": "Warehouse deleted.",
  "warehouses.statusConfirm.titleActivate": "Activate warehouse",
  "warehouses.statusConfirm.titleDeactivate": "Deactivate warehouse",
  "warehouses.statusConfirm.bodyActivate":
    "This warehouse will appear as available for receipts, transfers, and adjustments.",
  "warehouses.statusConfirm.bodyDeactivate":
    "The warehouse stays in history and balances are kept. Prefer deactivate over delete when stock exists.",
  "warehouses.statusConfirm.confirmActivate": "Activate",
  "warehouses.statusConfirm.confirmDeactivate": "Deactivate",
  "warehouses.statusConfirm.stockWarning":
    "This warehouse still has ledger stock: {qty} qty across {items} item line(s). Balances are not removed.",
  "warehouses.delete": "Delete",
  "warehouses.delete.title": "Delete warehouse",
  "warehouses.delete.body":
    "This permanently removes the warehouse master record from browser storage. This cannot be undone.",
  "warehouses.delete.confirm": "Delete permanently",
  "warehouses.delete.blocked":
    "Cannot delete: ledger has {qty} qty on {items} line(s). Deactivate instead, or clear stock first.",
  "warehouses.delete.blockedToast":
    "Cannot delete a warehouse that still has ledger balance rows. Deactivate instead.",
  "warehouses.stock": "Stock on hand",
  "warehouses.kind.main": "Main",
  "warehouses.kind.new_parts": "New spare parts",
  "warehouses.kind.used_parts": "Used parts",
  "warehouses.kind.engines": "Complete engines",
  "warehouses.kind.other": "Other",
  "warehouses.overviewTitle": "Inventory & warehouse management",
  "warehouses.overviewHint":
    "Monitor item balances across warehouses and manage stock movements.",
  "warehouses.kpi.active": "Active warehouses",
  "warehouses.kpi.items": "Catalog items",
  "warehouses.kpi.lowStock": "Items below minimum",
  "warehouses.kpi.movements": "Inventory movements",
  "warehouses.kpi.totalQty": "Total on-hand qty",
  "warehouses.kpi.outOfStock": "Out of stock rows",
  "warehouses.kpi.negative": "Negative stock rows",
  "warehouses.kpi.value": "Inventory value (est.)",
  "warehouses.balances": "Inventory balances",
  "warehouses.searchBalances":
    "Search by item, code, OEM, Part No, or barcode",
  "warehouses.filterWarehouse": "Warehouse",
  "warehouses.filterStatus": "Stock status",
  "warehouses.allWarehouses": "All warehouses",
  "warehouses.allStatuses": "All statuses",
  "warehouses.col.row": "#",
  "warehouses.col.itemCode": "Item code",
  "warehouses.col.itemName": "Item name",
  "warehouses.col.partNumber": "Part number",
  "warehouses.col.oem": "OEM number",
  "warehouses.col.manufacturer": "Manufacturer",
  "warehouses.col.warehouse": "Warehouse",
  "warehouses.col.qty": "Balance",
  "warehouses.col.min": "Minimum",
  "warehouses.col.status": "Status",
  "warehouses.status.available": "Available",
  "warehouses.status.low": "Below min",
  "warehouses.status.out": "Out of stock",
  "warehouses.lowStockTitle": "Items below minimum",
  "warehouses.recentMovements": "Recent inventory movements",
  "warehouses.receive": "Receive goods",
  "warehouses.issue": "Issue stock",
  "warehouses.transfer": "Transfer stock",
  "warehouses.qtyUnits": "Total qty",
  "warehouses.itemUnits": "Items",
  "warehouses.shortage": "Shortage",
  "warehouses.import": "Import",
  "warehouses.export": "Export",
  "warehouses.importUnavailable":
    "Bulk warehouse/stock import is not available in this frontend build. Use goods receipts, transfers, and adjustments to post stock.",
  "warehouses.toast.exported": "Balances exported.",
  "warehouses.emptyBalances": "No warehouse ledger balances yet.",
  "warehouses.emptyMovements": "No inventory movements recorded yet.",
  "warehouses.emptyLowStock": "No ledger lines below minimum.",
  "warehouses.columns": "Columns",
  "warehouses.activate": "Activate",
  "warehouses.deactivate": "Deactivate",
  "warehouses.openItem": "Open item",
  "warehouses.sortBy": "Sort",
  "warehouses.ref": "Reference",
  "warehouses.col.date": "Date",
  "warehouses.col.type": "Type",
  "stock.type.receipt": "Receive",
  "stock.type.issue": "Issue",
  "stock.type.transfer_out": "Transfer out",
  "stock.type.transfer_in": "Transfer in",
  "stock.type.adjustment": "Adjustment",
  "customers.title": "Customers",
  "customers.add": "Add customer",
  "customers.code": "Code",
  "customers.nameEn": "Name (English)",
  "customers.nameAr": "Name (Arabic)",
  "customers.phone": "Phone",
  "customers.email": "Email",
  "customers.balance": "Balance",
  "customers.country": "Country",
  "customers.taxId": "Tax ID",
  "customers.notes": "Notes",
  "customers.demoBalance":
    "Outstanding = posted invoices − return credits − receipts (frontend-local, not a server AR ledger).",
  "customers.import": "Import",
  "customers.export": "Export",
  "customers.importUnavailable":
    "Bulk customer import is not available in this browser demo. Use Add customer or export the current list as CSV.",
  "customers.toast.exported": "Customers exported to CSV.",
  "customers.detail.back": "Back to customers",
  "customers.detail.notFound": "Customer not found.",
  "customers.tab.overview": "Overview",
  "customers.tab.invoices": "Sales invoices",
  "customers.tab.returns": "Returns",
  "customers.tab.receipts": "Receipts",
  "customers.tab.statement": "Statement",
  "customers.tab.activity": "Activity",
  "customers.kpi.invoiced": "Posted invoices",
  "customers.kpi.returned": "Return credits",
  "customers.kpi.receipts": "Receipts",
  "customers.kpi.outstanding": "Outstanding",
  "customers.address": "Address",
  "customers.whatsapp": "WhatsApp",
  "customers.deactivate": "Deactivate",
  "customers.activate": "Activate",
  "customers.statement.note":
    "Derived from posted invoices, returns, and receipt vouchers. Frontend-local — not a server AR ledger.",
  "customers.empty.invoices": "No posted sales invoices for this customer.",
  "customers.empty.returns": "No posted sales returns for this customer.",
  "customers.empty.receipts": "No posted receipt vouchers for this customer.",
  "customers.empty.statement": "No statement lines yet.",
  "customers.empty.activity": "No activity events for this customer yet.",
  "customers.statement.debit": "Debit",
  "customers.statement.credit": "Credit",
  "customers.col.status": "Status",
  "po.title": "Purchase orders (legacy)",
  "po.subtitle":
    "Read-only archive of historical purchase orders. New purchasing starts from Purchase Invoices.",
  "po.legacyBanner":
    "Purchase Orders are retired as an active workflow. Create and manage purchases from Purchase Invoices. Historical records stay here for reference and controlled conversion.",
  "po.legacyCta": "Go to Purchase Invoices",
  "po.crumb.purchasing": "Purchasing",
  "po.add": "New purchase order",
  "po.number": "PO number",
  "po.supplier": "Supplier",
  "po.date": "Order date",
  "po.expected": "Expected delivery",
  "po.currency": "Currency",
  "po.total": "Total",
  "po.status": "Status",
  "po.notes": "Notes",
  "po.lines": "Lines",
  "po.addLine": "Add line",
  "po.item": "Item",
  "po.itemCode": "Item code",
  "po.itemName": "Item name",
  "po.manufacturer": "Manufacturer",
  "po.brands": "Brands",
  "po.brandsPlaceholder": "Select brands…",
  "po.brandsSearch": "Search brands…",
  "po.brandsEmpty": "No brands found",
  "po.brandsAdd": "Add brand",
  "po.treasury": "Treasury",
  "po.treasuryOptional": "Treasury (optional)",
  "po.treasurySearch": "Search treasury…",
  "po.treasuryEmpty": "No cashboxes found",
  "po.treasuryAdd": "Add treasury",
  "po.supplierSearch": "Search suppliers…",
  "po.supplierEmpty": "No suppliers found",
  "po.supplierAdd": "Add supplier",
  "po.warehouseSearch": "Search warehouses…",
  "po.warehouseEmpty": "No warehouses found",
  "po.warehouseAdd": "Add warehouse",
  "po.quickAdd.supplier": "New supplier",
  "po.quickAdd.warehouse": "New warehouse",
  "po.quickAdd.cashbox": "New treasury",
  "po.quickAdd.brand": "New brand",
  "po.quickAdd.item": "New item",
  "po.itemAdd": "Add item",
  "po.itemEmpty": "No items found",
  "po.itemSelectPlaceholder": "Search and select item…",
  "po.quickAdd.code": "Code",
  "po.quickAdd.nameEn": "Name (English)",
  "po.quickAdd.nameAr": "Name (Arabic)",
  "po.quickAdd.required": "Fill all required fields.",
  "po.quickAdd.duplicateCode": "This code already exists.",
  "po.quickAdd.brandDuplicate": "This brand already exists.",
  "po.uom": "Unit",
  "po.qty": "Qty",
  "po.unitPrice": "Unit price",
  "po.lineTotal": "Line total",
  "po.received": "Received",
  "po.outstanding": "Remaining",
  "po.itemCount": "Items",
  "po.totalQty": "Total qty",
  "po.receivedValue": "Received",
  "po.remainingValue": "Remaining",
  "po.submit": "Submit",
  "po.approve": "Confirm",
  "po.cancelOrder": "Cancel order",
  "po.cancelBlocked.receipts": "This order has received goods. Reverse its goods receipts before cancelling.",
  "po.cancelBlocked.invoices": "A purchase invoice references this order. Void it before cancelling.",
  "po.status.draft": "Draft",
  "po.status.submitted": "Pending",
  "po.status.approved": "Confirmed",
  "po.status.partially_received": "Partial receipt",
  "po.status.received": "Completed",
  "po.status.cancelled": "Cancelled",
  "po.notExternal":
    "Statuses are local workflow only — not sent to or acknowledged by the supplier.",
  "po.empty":
    "No historical purchase orders in this archive. New purchasing starts from Purchase Invoices.",
  "po.import": "Import",
  "po.export": "Export",
  "po.reports": "Reports",
  "po.importUnavailable":
    "Bulk purchase order import is not available in this browser demo. Create orders manually or export the filtered list as CSV.",
  "po.toast.exported": "Purchase orders exported to CSV.",
  "po.editDraft": "Edit draft",
  "po.receiveGoods": "Receive goods",
  "po.receipts": "Linked receipts",
  "po.fxSnapshot": "FX snapshot (EGP/USD)",
  "po.reference": "Reference",
  "po.warehouse": "Receiving warehouse",
  "po.kpi.total": "Total orders",
  "po.kpi.draft": "Draft",
  "po.kpi.submitted": "Submitted",
  "po.kpi.approved": "Confirmed",
  "po.kpi.partial": "Partial",
  "po.kpi.received": "Received",
  "po.kpi.cancelled": "Cancelled",
  "po.kpi.value": "Open value",
  "po.kpi.pending": "Pending",
  "po.kpi.confirmed": "Confirmed",
  "po.kpi.completed": "Fully received",
  "po.kpi.inReceiving": "In receiving",
  "po.kpi.purchaseValue": "Total purchase value",
  "po.filterStatus": "Status",
  "po.filterStatusAll": "All statuses",
  "po.filterSupplier": "Filter by supplier",
  "po.filterSupplierAll": "All suppliers",
  "po.filterWarehouse": "Warehouse",
  "po.filterWarehouseAll": "All warehouses",
  "po.filterCurrency": "Currency",
  "po.filterCurrencyAll": "All currencies",
  "po.filterPeriod": "Date range",
  "po.searchPlaceholder": "Search by PO number, supplier, or item…",
  "po.applyFilters": "Apply",
  "po.resetFilters": "Reset",
  "po.selectRow": "Select order",
  "po.viewDetails": "View details",
  "po.orderInfo": "Order information",
  "po.tab.overview": "Overview",
  "po.tab.items": "Items",
  "po.tab.receipts": "Receipts",
  "po.tab.import": "Import",
  "po.tab.finance": "Finance",
  "po.tab.attachments": "Attachments",
  "po.tab.notes": "Notes",
  "po.tab.activity": "Activity log",
  "po.receivingProgress": "Receiving progress",
  "po.lineStatus": "Line status",
  "po.lineStatus.open": "Not received",
  "po.lineStatus.partial": "Partial",
  "po.lineStatus.complete": "Received",
  "po.updatedAt": "Last updated",
  "po.purchaseInvoices": "Purchase invoices",
  "po.invoicesEmpty": "No purchase invoices linked to this order.",
  "po.shipmentsEmpty": "No import shipment linked to this order.",
  "po.related": "Related records",
  "po.exportOrder": "Export order",
  "po.oem": "OEM",
  "po.partNumber": "Part number",
  "po.allocationStatus": "Cost allocation",
  "po.landedHint":
    "Allocated landed costs do not rewrite PO unit prices. See Import Costs / item pricing.",
  "po.lastLandedCost": "Last landed cost",
  "po.allocatedUnitCost": "Allocated unit cost",
  "po.purchasePrice": "Invoice unit price",
  "po.threeWayMatch": "Three-way match (Invoice · GR)",
  "po.match.ordered": "Ordered",
  "po.match.received": "Received",
  "po.match.invoiced": "Invoiced",
  "po.match.invoiceable": "Still invoiceable",
  "po.match.poPrice": "Invoice price",
  "po.match.invoicePrice": "Invoice price",
  "po.match.variance": "Price Δ",
  "po.match.state": "Match",
  "po.match.matched": "Matched",
  "po.match.partial": "Partial",
  "po.match.quantity_mismatch": "Qty mismatch",
  "po.match.price_mismatch": "Price mismatch",
  "po.match.pending_review": "Pending review",
  "po.invoicePaid": "Paid",
  "po.invoiceOutstanding": "Outstanding",
  "po.financeLinks": "Finance navigation",
  "po.link.purchaseInvoices": "Purchase invoices",
  "po.link.supplierBalances": "Supplier balances",
  "po.link.importCosts": "Import costs",
  "po.importCharges": "Import charges",
  "po.charge.freight": "Freight",
  "po.charge.customs": "Customs",
  "po.charge.insurance": "Insurance",
  "po.charge.other": "Other",
  "po.goodsValue": "Goods value",
  "po.bol": "Bill of lading",
  "po.vessel": "Vessel",
  "po.seal": "Seal",
  "po.supplierWhatsapp": "WhatsApp",
  "po.commitmentNote":
    "This purchase order is a commitment. Inventory changes only after a posted goods receipt. Payables require a posted purchase invoice.",
  "po.viewReceipt": "Open receipt",
  "po.attachmentsUnavailable":
    "Document attachments are not available in this frontend-only build.",
  "po.attachmentsEmpty": "No attachments.",
  "po.activityEmpty": "No activity recorded for this order yet.",
  "po.notesEmpty": "No notes on this order.",
  "po.receiptsEmpty": "No goods receipts linked yet.",
  "po.linkedShipments": "Linked import shipments",
  "po.shipmentStockPosted": "Stock posted / arrived",
  "po.shipmentInTransit": "In transit (not warehouse stock)",
  "po.financialSummary": "Financial summary",
  "po.subtotal": "Subtotal",
  "po.grandTotal": "Grand total",
  "po.pageSize": "Rows",
  "po.showingRange": "Showing {from}–{to} of {total} orders",
  "po.pagination.first": "First",
  "po.pagination.prev": "Previous",
  "po.pagination.next": "Next",
  "po.pagination.last": "Last",
  "po.validation.supplier": "Select an active supplier.",
  "po.validation.lines": "Add at least one line item.",
  "po.validation.qty": "Quantity must be greater than zero.",
  "po.validation.price": "Enter a valid unit price.",
  "po.validation.currency": "Select a currency.",
  "po.validation.warehouse": "Select a receiving warehouse.",
  "po.validation.item": "Select an item for every line.",
  "po.createdBy": "Created by",
  "po.wizard.supplier": "Supplier",
  "po.wizard.header": "Order details",
  "po.wizard.lines": "Items",
  "po.wizard.review": "Review",
  "po.wizard.progress": "Step {step} of 4",
  "po.wizard.back": "Back",
  "po.wizard.next": "Continue",
  "po.wizard.confirmSave": "Save draft",
  "po.openSupplier": "Open supplier",
  "po.supplierCode": "Supplier code",
  "po.supplierCountry": "Country",
  "po.supplierPhone": "Phone",
  "po.supplierEmail": "Email",
  "po.supplierBalance": "Supplier balance",
  "po.supplierBalanceNote":
    "Balance is from the existing supplier record — creating a PO does not post payables.",
  "po.noSupplierHint": "Need a supplier first?",
  "po.goSuppliers": "Go to Suppliers",
  "po.itemSearch": "Filter catalog",
  "po.itemSearchPlaceholder":
    "Search by code, name, OEM, part number, or barcode…",
  "po.createStockNote":
    "Saving creates a draft only. Stock increases only after a posted goods receipt.",
  "po.overReceipt": "Cannot receive more than the outstanding quantity.",
  "gr.title": "Goods receipts",
  "gr.add": "Receive goods",
  "gr.po": "Purchase invoice",
  "gr.warehouse": "Warehouse",
  "gr.date": "Receipt date",
  "gr.empty": "No goods receipts yet.",
  "gr.success": "Goods received and stock updated.",
  "gr.import": "Import",
  "gr.export": "Export",
  "gr.importUnavailable":
    "Bulk goods-receipt import is not available in this frontend-only build.",
  "gr.toast.exported": "Goods receipts exported to CSV.",
  "gr.lines": "Lines",
  "gr.fillRemaining": "Fill remaining",
  "gr.clearQty": "Clear",
  "gr.ordered": "Ordered",
  "gr.alreadyReceived": "Already received",
  "gr.qtyToReceive": "Qty to receive",
  "gr.successDetail":
    "Received {received} of {ordered}. Stock updated. {remaining} remaining.",
  "gr.successComplete":
    "Received {received} units. Order fully received and stock updated.",
  "gr.nextCreateInvoice": "Create purchase invoice",
  "gr.saveDisabled": "Enter at least one quantity to receive.",
  "gr.error.linesRequired": "Enter at least one positive quantity.",
  "gr.error.duplicateLine": "Duplicate item lines are not allowed.",
  "gr.error.poNotReceivable": "This purchase invoice cannot be received.",
  "gr.nothingOutstanding": "Nothing left to receive on this purchase invoice.",
  "po.createInvoice": "Create purchase invoice",
  "po.convertToInvoice": "Convert to purchase invoice",
  "po.convertTitle": "Convert to purchase invoice",
  "po.convertHint":
    "Creates a draft purchase invoice from the remaining ordered quantities. Stock still posts only after a goods receipt.",
  "po.convertSuccess": "Purchase invoice draft created.",
  "po.convertError": "Could not convert this purchase order.",
  "stock.movements": "Stock movements",
  "stock.transfers": "Stock transfers",
  "stock.adjustments": "Stock adjustments",
  "stock.from": "From warehouse",
  "stock.to": "To warehouse",
  "stock.qty": "Quantity",
  "stock.qtyIn": "Qty in",
  "stock.qtyOut": "Qty out",
  "stock.balanceAfter": "Balance after",
  "stock.movementId": "Movement #",
  "stock.filterType": "Movement type",
  "stock.filterTypeAll": "All types",
  "stock.filterWarehouseAll": "All warehouses",
  "stock.available": "Available",
  "stock.availableInSource": "Available in source warehouse",
  "stock.itemTotal": "Total in all warehouses",
  "stock.catalogSeedNote":
    "Catalog quantity is not stock in a warehouse.",
  "stock.systemQty": "System qty",
  "stock.countedQty": "Counted qty",
  "stock.difference": "Difference",
  "stock.opening": "Opening balance",
  "stock.openingPosted": "Opening balance posted.",
  "stock.openingDuplicate": "Opening balance already posted for this item and warehouse.",
  "stock.reconcileTitle": "Catalog seed reconciliation (preview)",
  "stock.reconcileHint":
    "Suggests catalog qty only when the item has no warehouse ledger and no opening yet. Nothing posts until you confirm selected rows.",
  "stock.reconcileReady": "Ready to post",
  "stock.reconcilePostSelected": "Post selected openings",
  "stock.reconcilePosted": "Opening balances posted for selected items.",
  "stock.reconcileNone": "No catalog-seed candidates ready for this warehouse.",
  "stock.reason": "Reason",
  "stock.insufficient": "Insufficient stock at source warehouse.",
  "stock.sameWarehouse": "Source and destination warehouses must differ.",
  "stock.duplicateItem": "Duplicate item in transfer lines.",
  "stock.transferSuccess": "Transfer recorded.",
  "stock.copyRef": "Copy reference",
  "stock.copyOk": "Reference copied",
  "stock.copyFail": "Copy unavailable",
  "ops.import": "Import",
  "ops.export": "Export",
  "ops.exportSuccess": "Exported.",
  "ops.resultCount": "{count} records",
  "stock.kpi.total": "Movements",
  "stock.kpi.in": "Qty in",
  "stock.kpi.out": "Qty out",
  "stock.kpi.transfer": "Transfer qty",
  "stock.kpi.adjust": "Adjustment qty",
  "stock.kpi.transfers": "Transfers",
  "stock.kpi.completed": "Completed",
  "stock.kpi.incomplete": "Incomplete",
  "stock.kpi.transferQty": "Transferred qty",
  "stock.kpi.adjTotal": "Adjustments",
  "stock.kpi.adjUp": "Increases",
  "stock.kpi.adjDown": "Decreases",
  "stock.balanceBefore": "Balance before",
  "stock.details": "Details",
  "stock.addLine": "Add item",
  "stock.removeLine": "Remove",
  "stock.batchTransfer": "Confirm transfer",
  "stock.viewStocktaking": "Stocktaking",
  "stock.createReceive": "New receipt",
  "stock.createIssue": "New issue",
};

const ar: Record<OpsKey, string> = {
  "ops.demoPersist":
    "بيانات تجريبية محلية في المتصفح. ليست متعددة المستخدمين وليست قاعدة إنتاج.",
  "ops.loading": "جاري التحميل…",
  "ops.save": "حفظ",
  "ops.cancel": "إلغاء",
  "ops.add": "إضافة",
  "ops.edit": "تعديل",
  "ops.search": "بحث…",
  "ops.empty": "لا توجد سجلات بعد.",
  "ops.required": "مطلوب",
  "ops.duplicateCode": "هذا الكود مستخدم بالفعل.",
  "ops.saveSuccess": "تم الحفظ.",
  "ops.saveError": "تعذر الحفظ.",
  "ops.status.active": "نشط",
  "ops.status.inactive": "غير نشط",
  "ops.actions": "إجراءات",
  "warehouses.title": "المخازن",
  "warehouses.add": "إضافة مخزن",
  "warehouses.code": "الكود",
  "warehouses.nameEn": "الاسم (إنجليزي)",
  "warehouses.nameAr": "الاسم (عربي)",
  "warehouses.kind": "النوع",
  "warehouses.address": "العنوان",
  "warehouses.addressEn": "العنوان (إنجليزي)",
  "warehouses.addressAr": "العنوان (عربي)",
  "warehouses.notes": "ملاحظات",
  "warehouses.form.createTitle": "مخزن جديد",
  "warehouses.form.editTitle": "تعديل المخزن",
  "warehouses.form.create": "إنشاء المخزن",
  "warehouses.form.saveChanges": "حفظ التغييرات",
  "warehouses.form.sectionIdentity": "الهوية",
  "warehouses.form.sectionStatus": "حالة التشغيل",
  "warehouses.form.sectionLocation": "الموقع",
  "warehouses.form.codeHint":
    "يُحفظ الكود بأحرف كبيرة. اترك المقترح أو أدخل كوداً فريداً.",
  "warehouses.form.notesPlaceholder": "ملاحظات داخلية لفريق المخزن…",
  "warehouses.form.shortcutSave": "Ctrl/⌘ + Enter للحفظ",
  "warehouses.form.discardConfirm":
    "سيتم فقدان التغييرات غير المحفوظة.",
  "warehouses.form.discardTitle": "تجاهل التغييرات؟",
  "warehouses.form.discardConfirmAction": "تجاهل",
  "warehouses.form.keepEditing": "متابعة التعديل",
  "warehouses.form.unsaved": "لديك تغييرات غير محفوظة.",
  "warehouses.form.editStep": "تعديل",
  "warehouses.form.useSuggested": "استخدم المقترح",
  "warehouses.form.optional": "اختياري",
  "warehouses.wizard.step1": "الهوية",
  "warehouses.wizard.step2": "الموقع",
  "warehouses.wizard.step3": "الحالة والملاحظات",
  "warehouses.wizard.step4": "المراجعة",
  "warehouses.wizard.stepLabel": "الخطوة {current} من {total}",
  "warehouses.wizard.next": "متابعة",
  "warehouses.wizard.back": "رجوع",
  "warehouses.wizard.saving": "جاري الحفظ…",
  "warehouses.wizard.done": "تم",
  "warehouses.wizard.openRecord": "فتح المخزن",
  "warehouses.wizard.kindHint":
    "اختر دور المخزن المستخدم في حركات المخزون والفلاتر.",
  "warehouses.wizard.locationOptional":
    "الموقع اختياري ويمكن استكماله لاحقًا من تفاصيل المخزن.",
  "warehouses.wizard.notesOptional":
    "حالة التشغيل وملاحظات داخلية لفريق المخزن.",
  "warehouses.action.view": "عرض التفاصيل",
  "warehouses.toast.created": "تم إنشاء المخزن.",
  "warehouses.toast.updated": "تم تحديث المخزن.",
  "warehouses.toast.activated": "تم تفعيل المخزن.",
  "warehouses.toast.deactivated": "تم إيقاف المخزن.",
  "warehouses.toast.deleted": "تم حذف المخزن.",
  "warehouses.statusConfirm.titleActivate": "تفعيل المخزن",
  "warehouses.statusConfirm.titleDeactivate": "إيقاف المخزن",
  "warehouses.statusConfirm.bodyActivate":
    "سيظهر هذا المخزن متاحاً لاستلام البضائع والتحويلات والتسويات.",
  "warehouses.statusConfirm.bodyDeactivate":
    "يبقى المخزن في السجل وتُحفظ الأرصدة. يُفضّل الإيقاف على الحذف عند وجود مخزون.",
  "warehouses.statusConfirm.confirmActivate": "تفعيل",
  "warehouses.statusConfirm.confirmDeactivate": "إيقاف",
  "warehouses.statusConfirm.stockWarning":
    "لا يزال لهذا المخزن رصيد دفتري: {qty} كمية عبر {items} بند/بنود. لن تُحذف الأرصدة.",
  "warehouses.delete": "حذف",
  "warehouses.delete.title": "حذف المخزن",
  "warehouses.delete.body":
    "سيُحذف سجل المخزن نهائياً من تخزين المتصفح. لا يمكن التراجع.",
  "warehouses.delete.confirm": "حذف نهائي",
  "warehouses.delete.blocked":
    "تعذر الحذف: الدفتر يحتوي {qty} كمية على {items} بند/بنود. أوقف المخزن بدلاً من ذلك، أو صفِّ الرصيد أولاً.",
  "warehouses.delete.blockedToast":
    "لا يمكن حذف مخزن ما زال له صفوف رصيد في الدفتر. أوقف المخزن بدلاً من ذلك.",
  "warehouses.stock": "الرصيد المتاح",
  "warehouses.kind.main": "رئيسي",
  "warehouses.kind.new_parts": "قطع غيار جديدة",
  "warehouses.kind.used_parts": "قطع مستعملة",
  "warehouses.kind.engines": "محركات كاملة",
  "warehouses.kind.other": "أخرى",
  "warehouses.overviewTitle": "إدارة المخزون والمستودعات",
  "warehouses.overviewHint":
    "متابعة أرصدة الأصناف عبر المخازن وإدارة حركات المخزون.",
  "warehouses.kpi.active": "المخازن النشطة",
  "warehouses.kpi.items": "أصناف الكتالوج",
  "warehouses.kpi.lowStock": "أصناف تحت الحد الأدنى",
  "warehouses.kpi.movements": "حركات المخزون",
  "warehouses.kpi.totalQty": "إجمالي الكمية",
  "warehouses.kpi.outOfStock": "صفوف نفاد المخزون",
  "warehouses.kpi.negative": "أرصدة سالبة",
  "warehouses.kpi.value": "قيمة المخزون (تقديري)",
  "warehouses.balances": "أرصدة المخزون",
  "warehouses.searchBalances":
    "بحث بالصنف أو الكود أو OEM أو رقم القطعة أو الباركود",
  "warehouses.filterWarehouse": "المخزن",
  "warehouses.filterStatus": "حالة الرصيد",
  "warehouses.allWarehouses": "كل المخازن",
  "warehouses.allStatuses": "كل الحالات",
  "warehouses.col.row": "#",
  "warehouses.col.itemCode": "كود الصنف",
  "warehouses.col.itemName": "اسم الصنف",
  "warehouses.col.partNumber": "رقم القطعة",
  "warehouses.col.oem": "رقم OEM",
  "warehouses.col.manufacturer": "الشركة المصنعة",
  "warehouses.col.warehouse": "المخزن",
  "warehouses.col.qty": "الرصيد الحالي",
  "warehouses.col.min": "الحد الأدنى",
  "warehouses.col.status": "الحالة",
  "warehouses.status.available": "متاح",
  "warehouses.status.low": "تحت الحد",
  "warehouses.status.out": "نفد المخزون",
  "warehouses.lowStockTitle": "أصناف تحت الحد الأدنى",
  "warehouses.recentMovements": "أحدث حركات المخزون",
  "warehouses.receive": "استلام بضاعة",
  "warehouses.issue": "صرف مخزون",
  "warehouses.transfer": "تحويل مخزون",
  "warehouses.qtyUnits": "إجمالي الكمية",
  "warehouses.itemUnits": "أصناف",
  "warehouses.shortage": "نقص",
  "warehouses.import": "استيراد",
  "warehouses.export": "تصدير",
  "warehouses.importUnavailable":
    "استيراد المخزون بالجملة غير متاح في هذا البناء الأمامي. استخدم استلام البضائع والتحويلات والتسويات لترحيل الرصيد.",
  "warehouses.toast.exported": "تم تصدير الأرصدة.",
  "warehouses.emptyBalances": "لا توجد أرصدة دفتر مخزني بعد.",
  "warehouses.emptyMovements": "لا توجد حركات مخزون مسجّلة بعد.",
  "warehouses.emptyLowStock": "لا توجد بنود دفتر تحت الحد الأدنى.",
  "warehouses.columns": "الأعمدة",
  "warehouses.activate": "تفعيل",
  "warehouses.deactivate": "إيقاف",
  "warehouses.openItem": "فتح الصنف",
  "warehouses.sortBy": "ترتيب",
  "warehouses.ref": "المرجع",
  "warehouses.col.date": "التاريخ",
  "warehouses.col.type": "النوع",
  "stock.type.receipt": "استلام",
  "stock.type.issue": "صرف",
  "stock.type.transfer_out": "تحويل خارج",
  "stock.type.transfer_in": "تحويل داخل",
  "stock.type.adjustment": "تسوية",
  "customers.title": "العملاء",
  "customers.add": "إضافة عميل",
  "customers.code": "الكود",
  "customers.nameEn": "الاسم (إنجليزي)",
  "customers.nameAr": "الاسم (عربي)",
  "customers.phone": "الهاتف",
  "customers.email": "البريد",
  "customers.balance": "الرصيد",
  "customers.country": "الدولة",
  "customers.taxId": "الرقم الضريبي",
  "customers.notes": "ملاحظات",
  "customers.demoBalance":
    "المستحق = فواتير مرحّلة − ائتمان المرتجعات − سندات القبض (محلي في المتصفح، ليس دفتر ذمم خادميًا).",
  "customers.import": "استيراد",
  "customers.export": "تصدير",
  "customers.importUnavailable":
    "استيراد العملاء بالجملة غير متاح في العرض التجريبي بالمتصفح. استخدم إضافة عميل أو صدّر القائمة الحالية كـ CSV.",
  "customers.toast.exported": "تم تصدير العملاء إلى CSV.",
  "customers.detail.back": "العودة إلى العملاء",
  "customers.detail.notFound": "العميل غير موجود.",
  "customers.tab.overview": "نظرة عامة",
  "customers.tab.invoices": "فواتير البيع",
  "customers.tab.returns": "المرتجعات",
  "customers.tab.receipts": "سندات القبض",
  "customers.tab.statement": "كشف الحساب",
  "customers.tab.activity": "النشاط",
  "customers.kpi.invoiced": "فواتير مرحّلة",
  "customers.kpi.returned": "ائتمان المرتجعات",
  "customers.kpi.receipts": "المقبوضات",
  "customers.kpi.outstanding": "المستحق",
  "customers.address": "العنوان",
  "customers.whatsapp": "واتساب",
  "customers.deactivate": "تعطيل",
  "customers.activate": "تفعيل",
  "customers.statement.note":
    "مستخرج من الفواتير والمرتجعات وسندات القبض المرحّلة. محلي في المتصفح — ليس دفتر ذمم خادميًا.",
  "customers.empty.invoices": "لا توجد فواتير بيع مرحّلة لهذا العميل.",
  "customers.empty.returns": "لا توجد مرتجعات مبيعات مرحّلة لهذا العميل.",
  "customers.empty.receipts": "لا توجد سندات قبض مرحّلة لهذا العميل.",
  "customers.empty.statement": "لا توجد بنود كشف حساب بعد.",
  "customers.empty.activity": "لا توجد أحداث نشاط لهذا العميل بعد.",
  "customers.statement.debit": "مدين",
  "customers.statement.credit": "دائن",
  "customers.col.status": "الحالة",
  "po.title": "أوامر الشراء (أرشيف)",
  "po.subtitle":
    "أرشيف للقراءة لأوامر الشراء التاريخية. المشتريات الجديدة تبدأ من فواتير الشراء.",
  "po.legacyBanner":
    "أوامر الشراء لم تعد مسار عمل نشطًا. أنشئ وأدر المشتريات من فواتير الشراء. السجلات التاريخية محفوظة هنا للمرجعية والتحويل المنضبط.",
  "po.legacyCta": "الانتقال إلى فواتير الشراء",
  "po.crumb.purchasing": "المشتريات",
  "po.add": "أمر شراء جديد",
  "po.number": "رقم أمر الشراء",
  "po.supplier": "المورد",
  "po.date": "تاريخ الأمر",
  "po.expected": "تاريخ التوريد المتوقع",
  "po.currency": "العملة",
  "po.total": "القيمة الإجمالية",
  "po.status": "الحالة",
  "po.notes": "ملاحظات",
  "po.lines": "البنود",
  "po.addLine": "إضافة بند",
  "po.item": "الصنف",
  "po.itemCode": "كود الصنف",
  "po.itemName": "اسم الصنف",
  "po.manufacturer": "الشركة المصنعة",
  "po.brands": "الماركات",
  "po.brandsPlaceholder": "اختر الماركات…",
  "po.brandsSearch": "بحث في الماركات…",
  "po.brandsEmpty": "لا توجد ماركات",
  "po.brandsAdd": "إضافة ماركة",
  "po.treasury": "الخزينة",
  "po.treasuryOptional": "الخزينة (اختياري)",
  "po.treasurySearch": "بحث في الخزائن…",
  "po.treasuryEmpty": "لا توجد خزائن",
  "po.treasuryAdd": "إضافة خزينة",
  "po.supplierSearch": "بحث في الموردين…",
  "po.supplierEmpty": "لا يوجد موردون",
  "po.supplierAdd": "إضافة مورد",
  "po.warehouseSearch": "بحث في المخازن…",
  "po.warehouseEmpty": "لا توجد مخازن",
  "po.warehouseAdd": "إضافة مخزن",
  "po.quickAdd.supplier": "مورد جديد",
  "po.quickAdd.warehouse": "مخزن جديد",
  "po.quickAdd.cashbox": "خزينة جديدة",
  "po.quickAdd.brand": "ماركة جديدة",
  "po.quickAdd.item": "صنف جديد",
  "po.itemAdd": "إضافة صنف",
  "po.itemEmpty": "لا توجد أصناف",
  "po.itemSelectPlaceholder": "ابحث واختر الصنف…",
  "po.quickAdd.code": "الكود",
  "po.quickAdd.nameEn": "الاسم (إنجليزي)",
  "po.quickAdd.nameAr": "الاسم (عربي)",
  "po.quickAdd.required": "أكمل الحقول المطلوبة.",
  "po.quickAdd.duplicateCode": "هذا الكود موجود مسبقاً.",
  "po.quickAdd.brandDuplicate": "هذه الماركة موجودة مسبقاً.",
  "po.uom": "الوحدة",
  "po.qty": "الكمية",
  "po.unitPrice": "سعر الشراء",
  "po.lineTotal": "الإجمالي",
  "po.received": "المستلم",
  "po.outstanding": "المتبقي",
  "po.itemCount": "عدد الأصناف",
  "po.totalQty": "إجمالي الكمية",
  "po.receivedValue": "المستلم",
  "po.remainingValue": "المتبقي",
  "po.submit": "إرسال",
  "po.approve": "تأكيد",
  "po.cancelOrder": "إلغاء الأمر",
  "po.cancelBlocked.receipts": "تم استلام بضاعة على هذا الأمر. اعكس أذون الاستلام قبل الإلغاء.",
  "po.cancelBlocked.invoices": "توجد فاتورة شراء مرتبطة بهذا الأمر. ألغِها (إبطال) قبل الإلغاء.",
  "po.status.draft": "مسودة",
  "po.status.submitted": "معلّق",
  "po.status.approved": "مؤكد",
  "po.status.partially_received": "استلام جزئي",
  "po.status.received": "مكتمل",
  "po.status.cancelled": "ملغي",
  "po.notExternal":
    "الحالات سير عمل محلي فقط — لا تُرسل إلى المورد ولا تعني قبوله.",
  "po.empty":
    "لا توجد أوامر شراء تاريخية في هذا الأرشيف. المشتريات الجديدة تبدأ من فواتير الشراء.",
  "po.import": "استيراد",
  "po.export": "تصدير",
  "po.reports": "تقارير",
  "po.importUnavailable":
    "استيراد أوامر الشراء بالجملة غير متاح في العرض التجريبي بالمتصفح. أنشئ الأوامر يدوياً أو صدّر القائمة المصفّاة كـ CSV.",
  "po.toast.exported": "تم تصدير أوامر الشراء إلى CSV.",
  "po.editDraft": "تعديل المسودة",
  "po.receiveGoods": "استلام بضاعة",
  "po.receipts": "إيصالات مرتبطة",
  "po.fxSnapshot": "لقطة سعر الصرف (ج.م/دولار)",
  "po.reference": "مرجع",
  "po.warehouse": "مخزن الاستلام",
  "po.kpi.total": "إجمالي الأوامر",
  "po.kpi.draft": "مسودة",
  "po.kpi.submitted": "مُرسل",
  "po.kpi.approved": "مؤكدة",
  "po.kpi.partial": "جزئي",
  "po.kpi.received": "مستلم",
  "po.kpi.cancelled": "ملغى",
  "po.kpi.value": "قيمة مفتوحة",
  "po.kpi.pending": "معلقة",
  "po.kpi.confirmed": "مؤكدة",
  "po.kpi.completed": "مكتملة الاستلام",
  "po.kpi.inReceiving": "قيد الاستلام",
  "po.kpi.purchaseValue": "إجمالي قيمة المشتريات",
  "po.filterStatus": "الحالة",
  "po.filterStatusAll": "كل الحالات",
  "po.filterSupplier": "تصفية حسب المورد",
  "po.filterSupplierAll": "كل الموردين",
  "po.filterWarehouse": "المخزن",
  "po.filterWarehouseAll": "كل المخازن",
  "po.filterCurrency": "العملة",
  "po.filterCurrencyAll": "كل العملات",
  "po.filterPeriod": "الفترة الزمنية",
  "po.searchPlaceholder": "البحث برقم الأمر أو اسم المورد أو الصنف…",
  "po.applyFilters": "تطبيق",
  "po.resetFilters": "إعادة تعيين",
  "po.selectRow": "تحديد الأمر",
  "po.viewDetails": "عرض التفاصيل",
  "po.orderInfo": "بيانات الأمر",
  "po.tab.overview": "نظرة عامة",
  "po.tab.items": "الأصناف",
  "po.tab.receipts": "الاستلامات",
  "po.tab.import": "الاستيراد",
  "po.tab.finance": "المالية",
  "po.tab.attachments": "المرفقات",
  "po.tab.notes": "الملاحظات",
  "po.tab.activity": "سجل العمليات",
  "po.receivingProgress": "تقدم الاستلام",
  "po.lineStatus": "حالة البند",
  "po.lineStatus.open": "لم يُستلم",
  "po.lineStatus.partial": "جزئي",
  "po.lineStatus.complete": "مستلم",
  "po.updatedAt": "آخر تحديث",
  "po.purchaseInvoices": "فواتير المشتريات",
  "po.invoicesEmpty": "لا توجد فواتير مشتريات مرتبطة بهذا الأمر.",
  "po.shipmentsEmpty": "لا توجد شحنة استيراد مرتبطة بهذا الأمر.",
  "po.related": "سجلات مرتبطة",
  "po.exportOrder": "تصدير الأمر",
  "po.oem": "OEM",
  "po.partNumber": "رقم القطعة",
  "po.allocationStatus": "توزيع التكاليف",
  "po.landedHint":
    "تكاليف الاستيراد الموزّعة لا تعيد كتابة أسعار أمر الشراء. راجع تكاليف الاستيراد / تسعير الصنف.",
  "po.lastLandedCost": "آخر تكلفة وصول",
  "po.allocatedUnitCost": "التكلفة الموزّعة للوحدة",
  "po.purchasePrice": "سعر فاتورة الشراء",
  "po.threeWayMatch": "المطابقة الثلاثية (أمر · استلام · فاتورة)",
  "po.match.ordered": "مطلوب",
  "po.match.received": "مستلم",
  "po.match.invoiced": "مفوتر",
  "po.match.invoiceable": "قابل للفوترة",
  "po.match.poPrice": "سعر الأمر",
  "po.match.invoicePrice": "سعر الفاتورة",
  "po.match.variance": "فرق السعر",
  "po.match.state": "المطابقة",
  "po.match.matched": "مطابق",
  "po.match.partial": "جزئي",
  "po.match.quantity_mismatch": "اختلاف كمية",
  "po.match.price_mismatch": "اختلاف سعر",
  "po.match.pending_review": "بانتظار المراجعة",
  "po.invoicePaid": "المدفوع",
  "po.invoiceOutstanding": "المتبقي",
  "po.financeLinks": "روابط مالية",
  "po.link.purchaseInvoices": "فواتير المشتريات",
  "po.link.supplierBalances": "أرصدة الموردين",
  "po.link.importCosts": "تكاليف الاستيراد",
  "po.importCharges": "رسوم الاستيراد",
  "po.charge.freight": "شحن",
  "po.charge.customs": "جمارك",
  "po.charge.insurance": "تأمين",
  "po.charge.other": "أخرى",
  "po.goodsValue": "قيمة البضاعة",
  "po.bol": "بوليصة الشحن",
  "po.vessel": "السفينة",
  "po.seal": "الختم",
  "po.supplierWhatsapp": "واتساب",
  "po.commitmentNote":
    "أمر الشراء التزام فقط. المخزون يتغير بعد إيصال استلام مرحّل. الذمم تتطلب فاتورة مشتريات مرحّلة.",
  "po.viewReceipt": "فتح الإيصال",
  "po.attachmentsUnavailable":
    "مرفقات المستندات غير متاحة في هذا البناء الواجهي فقط.",
  "po.attachmentsEmpty": "لا توجد مرفقات.",
  "po.activityEmpty": "لا يوجد سجل عمليات لهذا الأمر بعد.",
  "po.notesEmpty": "لا توجد ملاحظات على هذا الأمر.",
  "po.receiptsEmpty": "لا توجد إيصالات استلام مرتبطة بعد.",
  "po.linkedShipments": "شحنات استيراد مرتبطة",
  "po.shipmentStockPosted": "تم ترحيل المخزون / وصلت",
  "po.shipmentInTransit": "قيد الشحن (ليست مخزون مخزن)",
  "po.financialSummary": "الملخص المالي",
  "po.subtotal": "المجموع الفرعي",
  "po.grandTotal": "الإجمالي النهائي",
  "po.pageSize": "الصفوف",
  "po.showingRange": "عرض {from}–{to} من {total} أمر",
  "po.pagination.first": "الأولى",
  "po.pagination.prev": "السابق",
  "po.pagination.next": "التالي",
  "po.pagination.last": "الأخيرة",
  "po.validation.supplier": "اختر مورداً نشطاً.",
  "po.validation.lines": "أضف بنداً واحداً على الأقل.",
  "po.validation.qty": "يجب أن تكون الكمية أكبر من صفر.",
  "po.validation.price": "أدخل سعراً صالحاً.",
  "po.validation.currency": "اختر العملة.",
  "po.validation.warehouse": "اختر مخزن الاستلام.",
  "po.validation.item": "اختر صنفاً لكل بند.",
  "po.createdBy": "أنشئ بواسطة",
  "po.wizard.supplier": "المورد",
  "po.wizard.header": "بيانات الأمر",
  "po.wizard.lines": "الأصناف",
  "po.wizard.review": "المراجعة",
  "po.wizard.progress": "الخطوة {step} من 4",
  "po.wizard.back": "رجوع",
  "po.wizard.next": "متابعة",
  "po.wizard.confirmSave": "حفظ المسودة",
  "po.openSupplier": "فتح المورد",
  "po.supplierCode": "رمز المورد",
  "po.supplierCountry": "الدولة",
  "po.supplierPhone": "الهاتف",
  "po.supplierEmail": "البريد",
  "po.supplierBalance": "رصيد المورد",
  "po.supplierBalanceNote":
    "الرصيد من سجل المورد الحالي — إنشاء أمر الشراء لا يرحّل ذمماً دائنة.",
  "po.noSupplierHint": "تحتاج مورداً أولاً؟",
  "po.goSuppliers": "الانتقال إلى الموردين",
  "po.itemSearch": "تصفية الكتالوج",
  "po.itemSearchPlaceholder":
    "ابحث بالكود أو الاسم أو OEM أو رقم القطعة أو الباركود…",
  "po.createStockNote":
    "الحفظ ينشئ مسودة فقط. المخزون يزيد فقط بعد ترحيل استلام بضاعة.",
  "po.overReceipt": "لا يمكن استلام أكثر من الكمية المتبقية.",
  "gr.title": "استلام البضائع",
  "gr.add": "استلام بضاعة",
  "gr.po": "فاتورة الشراء",
  "gr.warehouse": "المخزن",
  "gr.date": "تاريخ الاستلام",
  "gr.empty": "لا توجد إيصالات استلام بعد.",
  "gr.success": "تم استلام البضاعة وتحديث المخزون.",
  "gr.import": "استيراد",
  "gr.export": "تصدير",
  "gr.importUnavailable":
    "استيراد استلامات البضاعة بالجملة غير متاح في هذا البناء الواجهي فقط.",
  "gr.toast.exported": "تم تصدير إيصالات الاستلام إلى CSV.",
  "gr.lines": "البنود",
  "gr.fillRemaining": "تعبئة المتبقي",
  "gr.clearQty": "مسح",
  "gr.ordered": "المطلوب",
  "gr.alreadyReceived": "المستلم سابقاً",
  "gr.qtyToReceive": "الكمية للاستلام",
  "gr.successDetail":
    "تم استلام {received} من أصل {ordered}. تم تحديث المخزون. يتبقى {remaining}.",
  "gr.successComplete":
    "تم استلام {received} وحدة. اكتمل استلام الأمر وتحديث المخزون.",
  "gr.nextCreateInvoice": "إنشاء فاتورة مشتريات",
  "gr.saveDisabled": "أدخل كمية واحدة على الأقل للاستلام.",
  "gr.error.linesRequired": "أدخل كمية موجبة واحدة على الأقل.",
  "gr.error.duplicateLine": "لا يُسمح بتكرار نفس الصنف في البنود.",
  "gr.error.poNotReceivable": "لا يمكن استلام فاتورة الشراء هذه.",
  "gr.nothingOutstanding": "لا تبقى كميات للاستلام على فاتورة الشراء هذه.",
  "po.createInvoice": "إنشاء فاتورة مشتريات",
  "po.convertToInvoice": "تحويل لفاتورة شراء",
  "po.convertTitle": "تحويل لفاتورة شراء",
  "po.convertHint":
    "يُنشئ مسودة فاتورة شراء من الكميات المتبقية في أمر الشراء. المخزون لا يزيد إلا بعد استلام بضاعة.",
  "po.convertSuccess": "تم إنشاء مسودة فاتورة الشراء.",
  "po.convertError": "تعذر تحويل أمر الشراء.",
  "stock.movements": "حركات المخزون",
  "stock.transfers": "تحويلات المخزون",
  "stock.adjustments": "تسويات المخزون",
  "stock.from": "من مخزن",
  "stock.to": "إلى مخزن",
  "stock.qty": "الكمية",
  "stock.qtyIn": "وارد",
  "stock.qtyOut": "صادر",
  "stock.balanceAfter": "الرصيد بعد",
  "stock.movementId": "رقم الحركة",
  "stock.filterType": "نوع الحركة",
  "stock.filterTypeAll": "كل الأنواع",
  "stock.filterWarehouseAll": "كل المخازن",
  "stock.available": "المتاح",
  "stock.availableInSource": "المتاح في مخزن المصدر",
  "stock.itemTotal": "الإجمالي في كل المخازن",
  "stock.catalogSeedNote": "كمية الكتالوج ليست رصيد مخزن.",
  "stock.systemQty": "رصيد النظام",
  "stock.countedQty": "الكمية المعدودة",
  "stock.difference": "الفرق",
  "stock.opening": "رصيد افتتاحي",
  "stock.openingPosted": "تم ترحيل الرصيد الافتتاحي.",
  "stock.openingDuplicate": "الرصيد الافتتاحي مُرحّل مسبقاً لهذا الصنف والمخزن.",
  "stock.reconcileTitle": "مطابقة كمية الكتالوج (معاينة)",
  "stock.reconcileHint":
    "تقترح كمية الكتالوج فقط إذا لم يوجد دفتر مخزن ولا رصيد افتتاحي. لا يُرحّل شيء قبل تأكيد الصفوف المحددة.",
  "stock.reconcileReady": "جاهز للترحيل",
  "stock.reconcilePostSelected": "ترحيل الأرصدة المحددة",
  "stock.reconcilePosted": "تم ترحيل الأرصدة الافتتاحية للأصناف المحددة.",
  "stock.reconcileNone": "لا مرشحين من كمية الكتالوج لهذا المخزن.",
  "stock.reason": "السبب",
  "stock.insufficient": "رصيد غير كافٍ في المخزن المصدر.",
  "stock.sameWarehouse": "المخزن المصدر والوجهة يجب أن يختلفا.",
  "stock.duplicateItem": "صنف مكرر في بنود التحويل.",
  "stock.transferSuccess": "تم تسجيل التحويل.",
  "stock.copyRef": "نسخ المرجع",
  "stock.copyOk": "تم نسخ المرجع",
  "stock.copyFail": "تعذر النسخ",
  "ops.import": "استيراد",
  "ops.export": "تصدير",
  "ops.exportSuccess": "تم التصدير.",
  "ops.resultCount": "{count} سجل",
  "stock.kpi.total": "الحركات",
  "stock.kpi.in": "كمية واردة",
  "stock.kpi.out": "كمية صادرة",
  "stock.kpi.transfer": "كمية التحويل",
  "stock.kpi.adjust": "كمية التسوية",
  "stock.kpi.transfers": "التحويلات",
  "stock.kpi.completed": "مكتملة",
  "stock.kpi.incomplete": "غير مكتملة",
  "stock.kpi.transferQty": "الكمية المحوّلة",
  "stock.kpi.adjTotal": "التسويات",
  "stock.kpi.adjUp": "زيادات",
  "stock.kpi.adjDown": "نقصان",
  "stock.balanceBefore": "الرصيد قبل",
  "stock.details": "التفاصيل",
  "stock.addLine": "إضافة صنف",
  "stock.removeLine": "إزالة",
  "stock.batchTransfer": "تأكيد التحويل",
  "stock.viewStocktaking": "الجرد",
  "stock.createReceive": "استلام جديد",
  "stock.createIssue": "صرف جديد",
};

export function to(locale: Locale, key: OpsKey): string {
  return (locale === "ar" ? ar : en)[key];
}

export function toCount(
  locale: Locale,
  key: OpsKey,
  vars: Record<string, string | number>,
): string {
  let out = to(locale, key);
  for (const [name, value] of Object.entries(vars)) {
    out = out.replaceAll(`{${name}}`, String(value));
  }
  return out;
}
