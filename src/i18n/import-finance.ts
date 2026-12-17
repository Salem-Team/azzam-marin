import type { Locale } from "@/types/i18n";

export type ImportFinanceKey =
  | "ish.title"
  | "ish.add"
  | "ish.number"
  | "ish.supplier"
  | "ish.po"
  | "ish.status"
  | "ish.shipDate"
  | "ish.expected"
  | "ish.actual"
  | "ish.container"
  | "ish.seal"
  | "ish.vessel"
  | "ish.bl"
  | "ish.shippingCompany"
  | "ish.loadingPort"
  | "ish.arrivalPort"
  | "ish.detail.back"
  | "ish.detail.notFound"
  | "ish.notes"
  | "ish.lines"
  | "ish.item"
  | "ish.qty"
  | "ish.unitCost"
  | "ish.weight"
  | "ish.addLine"
  | "ish.empty"
  | "ish.import"
  | "ish.export"
  | "ish.importUnavailable"
  | "ish.toast.exported"
  | "ish.status.draft"
  | "ish.status.in_transit"
  | "ish.status.arrived"
  | "ish.status.cleared"
  | "ish.status.closed"
  | "ish.status.cancelled"
  | "ic.title"
  | "ic.shipment"
  | "ic.charges"
  | "ic.allocate"
  | "ic.method"
  | "ic.method.value"
  | "ic.method.quantity"
  | "ic.method.weight"
  | "ic.method.manual"
  | "ic.chargeMethod"
  | "ic.chargeMethod.default"
  | "ic.preview"
  | "ic.previewRun"
  | "ic.approveCatalog"
  | "ic.charge.freight"
  | "ic.charge.customs"
  | "ic.charge.insurance"
  | "ic.charge.other"
  | "ic.manualShare"
  | "ic.catalogApplied"
  | "ic.allocated"
  | "ic.empty"
  | "ic.import"
  | "ic.export"
  | "ic.importUnavailable"
  | "ic.toast.exported"
  | "ic.toast.allocated"
  | "ic.err.charges-required"
  | "ic.err.unknown-shipment"
  | "ic.err.already-allocated"
  | "ic.err.missing-weight"
  | "ic.err.cost-not-found"
  | "ic.err.no-lines"
  | "ic.err.no-charges"
  | "ic.err.unbalanced-manual"
  | "ic.err.manual-needs-manual-worksheet"
  | "ic.err.zero-basis"
  | "ic.err.not-allocated"
  | "ic.err.generic"
  | "ic.grDraft"
  | "ic.postStock"
  | "ic.toast.stockPosted"
  | "ic.toast.stockAlready"
  | "ic.toast.useGoodsReceipt"
  | "ic.kpi.worksheets"
  | "ic.kpi.allocated"
  | "ic.kpi.catalog"
  | "ic.kpi.charges"
  | "ic.section.worksheet"
  | "ic.section.charges"
  | "ic.section.preview"
  | "ic.section.list"
  | "ic.section.receive"
  | "ic.col.item"
  | "ic.col.qty"
  | "ic.col.share"
  | "ic.col.unit"
  | "ic.col.status"
  | "ic.warehouse"
  | "ic.status.draft"
  | "ic.status.allocated"
  | "ic.status.catalog"
  | "ic.selectShipment"
  | "ic.noShipments"
  | "ic.noWarehouse"
  | "ic.locked"
  | "ic.lines"
  | "ic.amount"
  | "fin.title"
  | "fin.cashUsd"
  | "fin.cashEgp"
  | "fin.bankUsd"
  | "fin.bankEgp"
  | "fin.ar"
  | "fin.ap"
  | "fin.demoNote"
  | "cb.title"
  | "cb.add"
  | "cb.code"
  | "cb.balance"
  | "cb.empty"
  | "cb.import"
  | "cb.export"
  | "cb.importUnavailable"
  | "cb.toast.exported"
  | "cb.movements"
  | "cb.movementsEmpty"
  | "cb.col.when"
  | "cb.col.ref"
  | "cb.col.amount"
  | "cb.col.balanceAfter"
  | "cb.currency"
  | "cb.opening"
  | "bank.title"
  | "bank.add"
  | "bank.code"
  | "bank.name"
  | "bank.balance"
  | "bank.empty"
  | "bank.import"
  | "bank.export"
  | "bank.importUnavailable"
  | "bank.toast.exported"
  | "rp.title"
  | "rp.add"
  | "rp.number"
  | "rp.type"
  | "rp.type.receipt"
  | "rp.type.payment"
  | "rp.date"
  | "rp.receipt"
  | "rp.payment"
  | "rp.party"
  | "rp.amount"
  | "rp.post"
  | "rp.void"
  | "rp.empty"
  | "bal.empty"
  | "ar.agingEmpty"
  | "ap.agingEmpty"
  | "rp.import"
  | "rp.export"
  | "rp.importUnavailable"
  | "rp.toast.exported"
  | "rp.status"
  | "rp.status.draft"
  | "rp.status.posted"
  | "rp.status.void"
  | "bal.code"
  | "bal.name"
  | "bal.cust.title"
  | "bal.supp.title"
  | "bal.methodNote"
  | "bal.invoiced"
  | "bal.receipts"
  | "bal.balance"
  | "bal.balance.hint"
  | "bal.apAgingCol"
  | "bal.purchases"
  | "bal.poCommit"
  | "bal.payments"
  | "pi.title"
  | "pi.add"
  | "pi.empty"
  | "pi.post"
  | "pi.pay"
  | "pi.pay.title"
  | "pi.pay.submit"
  | "pi.pay.success"
  | "pi.pay.lastVoucher"
  | "pi.receive"
  | "pi.viewSupplier"
  | "pi.viewPo"
  | "pi.viewGr"
  | "pi.viewMovements"
  | "pi.mode.direct"
  | "pi.mode.matched"
  | "pi.mode.hint"
  | "pi.col.date"
  | "pi.col.status"
  | "pi.col.receive"
  | "pi.col.actions"
  | "pi.filter.supplier"
  | "pi.filter.status"
  | "pi.filter.currency"
  | "pi.filter.all"
  | "pi.receive.done"
  | "pi.receive.partial"
  | "pi.receive.pending"
  | "pi.warehouse"
  | "pi.origin.direct"
  | "pi.origin.matched"
  | "pi.supplierInv"
  | "pi.due"
  | "pi.date"
  | "pi.match"
  | "pi.agingTitle"
  | "pi.supplier"
  | "pi.po"
  | "pi.gr"
  | "pi.total"
  | "pi.outstanding"
  | "pi.linkedOutstanding"
  | "pi.linkedOutstanding.hint"
  | "pi.linkedPayments"
  | "pi.fifoAbsorbed"
  | "pi.fifoAbsorbed.hint"
  | "pi.apAgingRemaining"
  | "pi.apAgingRemaining.hint"
  | "pi.apBreakdownTitle"
  | "pi.lines"
  | "pi.col.item"
  | "pi.col.qty"
  | "pi.col.price"
  | "pi.col.line"
  | "pi.payment"
  | "pi.payment.credit"
  | "pi.payment.cash"
  | "pi.payment.bank"
  | "pi.treasury"
  | "pi.treasury.hint"
  | "pi.treasury.empty"
  | "pi.err.treasury-required"
  | "pi.err.invalid-settlement-amount"
  | "pi.err.settlement-exceeds-total"
  | "pi.payment.amount"
  | "pi.err.treasury-inactive"
  | "pi.err.treasury-currency"
  | "pi.err.treasury-ambiguous"
  | "pi.err.unknown-treasury"
  | "pi.err.insufficient-funds"
  | "pi.err.po-not-convertible"
  | "pi.err.nothing-to-invoice"
  | "pi.err.qty-exceeds-ordered"
  | "pi.err.generic"
  | "pi.err.approval-required"
  | "pi.err.not-posted"
  | "pi.err.revise-direct-only"
  | "pi.err.qty-below-received"
  | "pi.err.qty-exceeds-received"
  | "pi.err.received-line-removed"
  | "pi.err.supplier-locked"
  | "pi.err.currency-locked"
  | "pi.err.not-direct"
  | "pi.err.goods-received"
  | "pi.err.has-returns"
  | "pi.err.has-discounts"
  | "pi.err.po-currency-mismatch"
  | "pi.err.not-commitment"
  | "ar.agingTitle"
  | "bal.returned"
  | "bal.creditSurplus"
  | "bal.creditSurplus.note"
  | "ar.col.invoice"
  | "ar.col.customer"
  | "ar.col.date"
  | "ar.col.outstanding"
  | "ar.col.bucket"
  | "rpt.pi.title"
  | "rpt.profit.title"
  | "rpt.profit.estimate"
  | "rpt.profit.sales"
  | "rpt.profit.cogs"
  | "rpt.profit.gross"
  | "rpt.profit.margin"
  | "rpt.profit.markup"
  | "rpt.profit.netBlocked"
  | "rpt.profit.col.doc"
  | "rpt.profit.col.date"
  | "rpt.profit.col.sales"
  | "rpt.profit.col.cogs"
  | "rpt.profit.col.gross"
  | "rpt.profit.col.margin"
  | "rpt.profit.col.markup"
  | "rpt.profit.empty"
  | "rpt.profit.kind.invoice"
  | "rpt.profit.kind.return"
  | "rpt.profit.incomplete"
  | "rpt.profit.view.documents"
  | "rpt.profit.view.items"
  | "rpt.profit.view.customers"
  | "rpt.profit.view.suppliers"
  | "rpt.profit.col.supplier"
  | "rpt.profit.col.attribution"
  | "rpt.profit.col.mixed"
  | "rpt.profit.attr.shipment"
  | "rpt.profit.attr.primary"
  | "rpt.pfd.title"
  | "rpt.pfd.estimate"
  | "rpt.pfd.granularity"
  | "rpt.pfd.daily"
  | "rpt.pfd.monthly"
  | "rpt.pfd.annual"
  | "rpt.pfd.dim.items"
  | "rpt.pfd.dim.customers"
  | "rpt.pfd.dim.suppliers"
  | "rpt.pfd.dim.containers"
  | "rpt.pfd.link.profit"
  | "rpt.pfd.link.containers"
  | "rpt.pfd.col.period"
  | "rpt.pfd.col.docs"
  | "rpt.csm.title"
  | "rpt.csm.summary"
  | "rpt.csm.col.container"
  | "rpt.csm.col.status"
  | "rpt.csm.col.expected"
  | "rpt.csm.col.actual"
  | "rpt.csm.col.goods"
  | "rpt.csm.col.profit"
  | "rpt.csm.profit.unavailable"
  | "rpt.csm.delayed"
  | "rpt.csm.expected"
  | "rpt.fin.cf.granularity"
  | "rpt.fin.cf.periodIn"
  | "rpt.fin.cf.periodOut"
  | "rpt.fin.cf.periodNet"
  | "rpt.profit.col.item"
  | "rpt.profit.col.qty"
  | "rpt.profit.col.customer"
  | "rpt.profit.col.ar"
  | "rpt.profit.noSupplierExact"
  | "rpt.fin.tab.cashFlow"
  | "rpt.fin.cf.opening"
  | "rpt.fin.cf.inflows"
  | "rpt.fin.cf.outflows"
  | "rpt.fin.cf.closing"
  | "rpt.fin.cf.transfers"
  | "rpt.fin.cf.note"
  | "rpt.fin.cf.empty"
  | "rpt.fin.title"
  | "rpt.export"
  | "rpt.fin.tab.snapshot"
  | "rpt.fin.tab.cash"
  | "rpt.fin.tab.bank"
  | "rpt.fin.tab.arAging"
  | "rpt.fin.tab.apAging"
  | "rpt.fin.tab.custStmt"
  | "rpt.fin.tab.suppStmt"
  | "rpt.fin.selectParty"
  | "rpt.fin.noLines"
  | "rpt.fin.col.account"
  | "rpt.fin.col.debit"
  | "rpt.fin.col.credit"
  | "rpt.fin.col.label"
  | "bank.transfer"
  | "bank.transferFrom"
  | "bank.transferTo"
  | "bank.transferAmount"
  | "bank.transferNotes"
  | "bank.toast.transferred"
  | "fin.overdueAr"
  | "fin.overdueAp"
  | "fin.quickLinks"
  | "fin.link.cashboxes"
  | "fin.link.banks"
  | "fin.link.vouchers"
  | "fin.link.reports"
  | "fin.link.ar"
  | "fin.link.ap"
  | "rp.salesInvoice"
  | "rp.purchaseInvoice"
  | "rp.none"
  | "fin.kpi.treasury"
  | "fin.kpi.sales"
  | "fin.kpi.purchases"
  | "fin.kpi.spread"
  | "fin.kpi.basis.treasury"
  | "fin.kpi.basis.ar"
  | "fin.kpi.basis.ap"
  | "fin.kpi.basis.sales"
  | "fin.kpi.basis.purchases"
  | "fin.kpi.basis.spread"
  | "fin.chart.salesPurchases"
  | "fin.chart.sales"
  | "fin.chart.purchases"
  | "fin.chart.spread"
  | "fin.chart.empty"
  | "fin.dist.title"
  | "fin.dist.empty"
  | "fin.dist.missingFx"
  | "fin.actions.title"
  | "fin.action.receipt"
  | "fin.action.payment"
  | "fin.action.transfer"
  | "fin.action.cashboxes"
  | "fin.action.ar"
  | "fin.action.ap"
  | "fin.action.reports"
  | "fin.action.fx"
  | "fin.recent.title"
  | "fin.recent.empty"
  | "fin.accounts.title"
  | "fin.accounts.empty"
  | "fin.accounts.kind.cashbox"
  | "fin.accounts.kind.bank"
  | "fin.ind.title"
  | "fin.ind.overdueArRatio"
  | "fin.ind.overdueApRatio"
  | "fin.ind.arAgingCount"
  | "fin.ind.apAgingCount"
  | "fin.unavailable"
  | "fin.period.hint"
  | "fin.aging.creditOnly"
  | "fin.aging.filterHint"
  | "rp.unallocated"
  | "rp.allocation"
  | "rp.allocation.invoiceLinked"
  | "rp.allocation.noInvoiceLink"
  | "rp.allocation.fifoHint"
  | "rp.allocation.draft"
  | "rp.err.insufficient-funds"
  | "rp.err.insufficient-funds.detail"
  | "rp.err.currency-mismatch"
  | "rp.err.cashbox-required"
  | "rp.err.bank-required"
  | "rp.err.no-funding"
  | "rp.err.overpayment"
  | "rp.err.invoice-not-posted"
  | "rp.err.invoice-currency-mismatch"
  | "rp.err.invoice-already-settled"
  | "rp.err.invoice-customer-mismatch"
  | "rp.err.invoice-supplier-mismatch"
  | "rp.err.unknown-invoice"
  | "rp.err.invoice-link-invalid"
  | "rp.err.unsupported-party"
  | "rp.err.generic"
  | "rp.why.party"
  | "rp.why.amount"
  | "rp.why.saving"
  | "rp.why.fix-above"
  | "rp.funding"
  | "rp.funding.balance"
  | "rp.funding.shortfall"
  | "rp.funding.fundHint"
  | "rp.post.blockedFunds"
  | "rp.outstanding"
  | "rp.partyBalance"
  | "rp.balanceAfter"
  | "rp.balance.debit"
  | "rp.balance.credit"
  | "rp.balance.settled"
  | "rp.savedPosted"
  | "rp.amend"
  | "rp.amend.title"
  | "rp.amended"
  | "rp.amendsLabel"
  | "rp.amendedByLabel"
  | "rp.save.blockedOverpay"
  | "rp.save.blockedSettled";

const en: Record<ImportFinanceKey, string> = {
  "ish.title": "Import shipments",
  "ish.add": "New shipment",
  "ish.number": "Shipment #",
  "ish.supplier": "Supplier",
  "ish.po": "Purchase invoice",
  "ish.status": "Status",
  "ish.shipDate": "Ship date",
  "ish.expected": "Expected arrival",
  "ish.actual": "Actual arrival",
  "ish.container": "Container",
  "ish.seal": "Seal number",
  "ish.vessel": "Vessel",
  "ish.bl": "Bill of lading",
  "ish.shippingCompany": "Shipping company",
  "ish.loadingPort": "Loading port",
  "ish.arrivalPort": "Arrival port",
  "ish.detail.back": "Back to shipments",
  "ish.detail.notFound": "Shipment not found.",
  "ish.notes": "Documents / notes",
  "ish.lines": "Shipment lines",
  "ish.item": "Item",
  "ish.qty": "Qty",
  "ish.unitCost": "Unit cost",
  "ish.weight": "Weight (kg)",
  "ish.addLine": "Add line",
  "ish.empty": "No import shipments yet.",
  "ish.import": "Import",
  "ish.export": "Export",
  "ish.importUnavailable": "Import is not available in this demo build.",
  "ish.toast.exported": "Shipments exported.",
  "ish.status.draft": "Draft",
  "ish.status.in_transit": "In transit",
  "ish.status.arrived": "Arrived",
  "ish.status.cleared": "Cleared",
  "ish.status.closed": "Closed",
  "ish.status.cancelled": "Cancelled",
  "ic.title": "Import costs",
  "ic.shipment": "Shipment",
  "ic.charges": "Charges",
  "ic.allocate": "Allocate to lines",
  "ic.method": "Allocation method",
  "ic.method.value": "By value",
  "ic.method.quantity": "By quantity",
  "ic.method.weight": "By weight",
  "ic.method.manual": "Manual shares",
  "ic.chargeMethod": "Charge allocation",
  "ic.chargeMethod.default": "Use shipment default",
  "ic.preview": "Allocation preview",
  "ic.previewRun": "Preview allocation",
  "ic.approveCatalog": "Approve to catalog landed cost",
  "ic.charge.freight": "Freight",
  "ic.charge.customs": "Customs",
  "ic.charge.insurance": "Insurance",
  "ic.charge.other": "Other",
  "ic.manualShare": "Manual share (USD)",
  "ic.catalogApplied": "Catalog landed applied",
  "ic.allocated": "Allocated",
  "ic.empty": "No import cost worksheets yet.",
  "ic.import": "Import",
  "ic.export": "Export",
  "ic.importUnavailable": "Import is not available in this demo build.",
  "ic.toast.exported": "Import costs exported.",
  "ic.toast.allocated": "Costs allocated to shipment lines.",
  "ic.err.charges-required": "Add at least one charge amount.",
  "ic.err.unknown-shipment": "Shipment not found.",
  "ic.err.already-allocated": "Costs already allocated for this shipment.",
  "ic.err.missing-weight": "Shipment lines need weight for this method.",
  "ic.err.cost-not-found": "Import cost record not found.",
  "ic.err.no-lines": "Shipment has no lines to allocate.",
  "ic.err.no-charges": "No charges to allocate.",
  "ic.err.unbalanced-manual": "Manual shares must equal total charges.",
  "ic.err.manual-needs-manual-worksheet": "Manual shares apply to the whole worksheet. Set its method to Manual.",
  "ic.err.zero-basis": "Allocation basis is zero.",
  "ic.err.not-allocated": "Allocate costs before posting.",
  "ic.err.generic": "Could not complete import-cost action.",
  "ic.grDraft": "Prepare GR draft reference",
  "ic.postStock": "Post to warehouse stock",
  "ic.toast.stockPosted": "Import lines posted to warehouse stock.",
  "ic.toast.stockAlready": "Stock already posted for this shipment.",
  "ic.toast.useGoodsReceipt":
    "This shipment is linked to a purchase order — receive via Goods Receipts so PO quantities stay consistent.",
  "ic.kpi.worksheets": "Worksheets",
  "ic.kpi.allocated": "Allocated",
  "ic.kpi.catalog": "Catalog applied",
  "ic.kpi.charges": "Period charges",
  "ic.section.worksheet": "Worksheet",
  "ic.section.charges": "Import charges",
  "ic.section.preview": "Allocation preview",
  "ic.section.list": "Saved worksheets",
  "ic.section.receive": "Receive & stock",
  "ic.col.item": "Item",
  "ic.col.qty": "Qty",
  "ic.col.share": "Share",
  "ic.col.unit": "Allocated unit",
  "ic.col.status": "Status",
  "ic.warehouse": "Warehouse",
  "ic.status.draft": "Draft",
  "ic.status.allocated": "Allocated",
  "ic.status.catalog": "In catalog",
  "ic.selectShipment": "Select a shipment",
  "ic.noShipments": "No import shipments available.",
  "ic.noWarehouse": "No active warehouse.",
  "ic.locked": "This worksheet is allocated and locked for edits.",
  "ic.lines": "Lines",
  "ic.amount": "Amount",
  "fin.title": "Financial overview",
  "fin.cashUsd": "Cash (USD)",
  "fin.cashEgp": "Cash (EGP)",
  "fin.bankUsd": "Bank (USD)",
  "fin.bankEgp": "Bank (EGP)",
  "fin.ar": "Accounts receivable",
  "fin.ap": "Accounts payable",
  "fin.demoNote": "Browser-local aggregates — not server ACID.",
  "cb.title": "Cashboxes",
  "cb.add": "Add cashbox",
  "cb.code": "Code",
  "cb.balance": "Balance",
  "cb.empty": "No cashboxes.",
  "cb.import": "Import",
  "cb.export": "Export",
  "cb.importUnavailable": "Import is not available in this demo build.",
  "cb.toast.exported": "Cashboxes exported.",
  "cb.movements": "Statement / movements",
  "cb.movementsEmpty": "No movements in this period.",
  "cb.col.when": "When",
  "cb.col.ref": "Reference",
  "cb.col.amount": "Amount",
  "cb.col.balanceAfter": "Balance after",
  "cb.currency": "Currency",
  "cb.opening": "Opening balance",
  "bank.title": "Bank accounts",
  "bank.add": "Add account",
  "bank.code": "Code",
  "bank.name": "Name",
  "bank.balance": "Balance",
  "bank.empty": "No bank accounts.",
  "bank.import": "Import",
  "bank.export": "Export",
  "bank.importUnavailable": "Import is not available in this demo build.",
  "bank.toast.exported": "Bank accounts exported.",
  "rp.title": "Receipts & payments",
  "rp.add": "New voucher",
  "rp.number": "Number",
  "rp.type": "Type",
  "rp.type.receipt": "Receipt",
  "rp.type.payment": "Payment",
  "rp.date": "Date",
  "rp.receipt": "Receipt",
  "rp.payment": "Payment",
  "rp.party": "Party",
  "rp.amount": "Amount",
  "rp.post": "Post",
  "rp.void": "Void",
  "rp.empty": "No vouchers yet.",
  "bal.empty": "No balance rows.",
  "ar.agingEmpty": "No outstanding invoices.",
  "ap.agingEmpty": "No outstanding payables.",
  "rp.import": "Import",
  "rp.export": "Export",
  "rp.importUnavailable": "Import is not available in this demo build.",
  "rp.toast.exported": "Vouchers exported.",
  "rp.status": "Status",
  "rp.status.draft": "Draft",
  "rp.status.posted": "Posted",
  "rp.status.void": "Void",
  "bal.code": "Code",
  "bal.name": "Name",
  "bal.cust.title": "Customer balances",
  "bal.supp.title": "Supplier balances",
  "bal.methodNote": "Calculation method",
  "bal.invoiced": "Invoiced (posted)",
  "bal.receipts": "Receipts (posted)",
  "bal.balance": "AP aging balance",
  "bal.balance.hint":
    "After linked invoice payments and FIFO unallocated payments (same currency). Not the invoice linked-outstanding field alone.",
  "bal.apAgingCol": "AP after FIFO",
  "bal.purchases": "Purchases on record",
  "bal.poCommit": "PO commitments",
  "bal.payments": "Payments (posted)",
  "pi.title": "Purchase Invoices",
  "pi.add": "Create Purchase Invoice",
  "pi.empty": "No purchase invoices yet.",
  "pi.post": "Post invoice",
  "pi.pay": "Pay Supplier",
  "pi.pay.title": "Supplier payment",
  "pi.pay.submit": "Post payment",
  "pi.pay.success": "Payment voucher {number} posted.",
  "pi.pay.lastVoucher": "Last payment voucher",
  "pi.receive": "Receive Goods",
  "pi.viewSupplier": "View Supplier",
  "pi.viewPo": "View commitment / legacy PO",
  "pi.viewGr": "View Goods Receipts",
  "pi.viewMovements": "View Inventory Movement",
  "pi.mode.direct": "Direct invoice (primary)",
  "pi.mode.matched": "Convert legacy purchase order",
  "pi.mode.hint":
    "Direct invoice is the primary path. A linked commitment is created automatically for receiving — stock increases only after goods receipt. Use legacy conversion only for historical purchase orders.",
  "pi.col.date": "Invoice date",
  "pi.col.status": "Status",
  "pi.col.receive": "Receiving",
  "pi.col.actions": "Actions",
  "pi.filter.supplier": "Supplier",
  "pi.filter.status": "Status",
  "pi.filter.currency": "Currency",
  "pi.filter.all": "All",
  "pi.receive.done": "Fully received",
  "pi.receive.partial": "Partially received",
  "pi.receive.pending": "Not received",
  "pi.warehouse": "Warehouse",
  "pi.origin.direct": "Direct",
  "pi.origin.matched": "Matched",
  "pi.supplierInv": "Supplier invoice #",
  "pi.due": "Due date",
  "pi.date": "Invoice date",
  "pi.match": "Three-way match",
  "pi.agingTitle": "AP aging",
  "pi.supplier": "Supplier",
  "pi.po": "Purchase order",
  "pi.gr": "Goods receipts",
  "pi.total": "Total",
  "pi.outstanding": "Linked outstanding",
  "pi.linkedOutstanding": "Linked outstanding",
  "pi.linkedOutstanding.hint":
    "Invoice total minus payments posted with this invoice linked. Does not subtract unallocated FIFO payments.",
  "pi.linkedPayments": "Linked payments",
  "pi.fifoAbsorbed": "FIFO absorbed (unallocated)",
  "pi.fifoAbsorbed.hint":
    "Portion of linked outstanding covered by unallocated supplier payments in AP aging (FIFO).",
  "pi.apAgingRemaining": "AP aging remaining",
  "pi.apAgingRemaining.hint":
    "Authoritative supplier AP for this invoice after linked + FIFO unallocated payments.",
  "pi.apBreakdownTitle": "Payable breakdown",
  "pi.lines": "Lines",
  "pi.col.item": "Item",
  "pi.col.qty": "Qty",
  "pi.col.price": "Unit price",
  "pi.col.line": "Line total",
  "pi.payment": "Supplier payment",
  "pi.payment.credit": "On account (pay later)",
  "pi.payment.cash": "Pay supplier — cash",
  "pi.payment.bank": "Pay supplier — bank",
  "pi.treasury": "Treasury account",
  "pi.treasury.hint":
    "Linked to cashboxes and bank accounts. Cash and bank settlement deduct this account when the invoice is posted.",
  "pi.treasury.empty": "No active account in this currency.",
  "pi.err.treasury-required": "Select the treasury account this invoice settles from.",
  "pi.err.invalid-settlement-amount": "Enter a valid payment amount greater than zero.",
  "pi.err.settlement-exceeds-total": "Payment amount cannot exceed the invoice total.",
  "pi.payment.amount": "Payment amount",
  "pi.err.treasury-inactive": "That treasury account is inactive.",
  "pi.err.treasury-currency": "Treasury currency must match the invoice.",
  "pi.err.treasury-ambiguous": "Choose either a cashbox or a bank account.",
  "pi.err.unknown-treasury": "Treasury account was not found.",
  "pi.err.insufficient-funds": "That treasury account does not have enough balance.",
  "pi.err.po-not-convertible":
    "Only approved or received purchase orders can be converted.",
  "pi.err.nothing-to-invoice":
    "Nothing left to invoice on this purchase order.",
  "pi.err.qty-exceeds-ordered":
    "Invoice quantity cannot exceed the ordered quantity.",
  "pi.err.generic": "Could not save the purchase invoice.",
  "pi.err.approval-required": "This invoice needs approval for its current amount before it can be posted.",
  "pi.err.not-posted": "Only posted invoices can be edited this way.",
  "pi.err.revise-direct-only": "Only direct purchase invoices can be edited after posting.",
  "pi.err.qty-below-received": "Quantity cannot be lower than what was already received.",
  "pi.err.qty-exceeds-received": "Quantity exceeds what was received and not yet invoiced.",
  "pi.err.received-line-removed": "An item that was already received cannot be removed.",
  "pi.err.supplier-locked": "Supplier cannot change after goods were received.",
  "pi.err.currency-locked": "Currency cannot change after goods were received.",
  "pi.err.not-direct": "Only direct invoices can be edited this way.",
  "pi.err.goods-received": "Goods were already received against this invoice. Reverse its goods receipts first, then void the invoice.",
  "pi.err.has-returns": "This invoice has posted purchase returns. Void them first.",
  "pi.err.has-discounts": "A settlement discount is applied to this invoice. Void it first.",
  "pi.err.po-currency-mismatch": "The invoice currency must match the purchase order currency.",
  "pi.err.not-commitment": "The linked order is not a direct-invoice order.",
  "ar.agingTitle": "AR aging",
  "bal.returned": "Return credits",
  "bal.creditSurplus": "Credit surplus",
  "bal.creditSurplus.note":
    "Credits above invoiced AR — cash refund not in scope.",
  "ar.col.invoice": "Invoice",
  "ar.col.customer": "Customer",
  "ar.col.date": "Invoice date",
  "ar.col.outstanding": "Outstanding",
  "ar.col.bucket": "Bucket",
  "rpt.pi.title": "Purchasing & import",
  "rpt.profit.title": "Profit estimate",
  "rpt.profit.estimate":
    "Gross estimate: posted revenue − (last landed cost when present, else catalog cost) × qty. Not FIFO/WAC. Markup ≠ margin. Net profit unavailable without full expenses.",
  "rpt.profit.sales": "Sales total",
  "rpt.profit.cogs": "Estimated COGS",
  "rpt.profit.gross": "Estimated gross profit",
  "rpt.profit.margin": "Gross margin %",
  "rpt.profit.markup": "Markup %",
  "rpt.profit.netBlocked": "Net profit: not available (expenses incomplete)",
  "rpt.profit.col.doc": "Document",
  "rpt.profit.col.date": "Date",
  "rpt.profit.col.sales": "Sales",
  "rpt.profit.col.cogs": "Est. COGS",
  "rpt.profit.col.gross": "Est. gross",
  "rpt.profit.col.margin": "Margin %",
  "rpt.profit.col.markup": "Markup %",
  "rpt.profit.empty": "Posted sales / returns in range: 0",
  "rpt.profit.kind.invoice": "Invoice",
  "rpt.profit.kind.return": "Return",
  "rpt.profit.incomplete": "Some lines missing cost",
  "rpt.profit.view.documents": "By document",
  "rpt.profit.view.items": "By item",
  "rpt.profit.view.customers": "By customer",
  "rpt.profit.view.suppliers": "By supplier (estimate)",
  "rpt.profit.col.supplier": "Supplier",
  "rpt.profit.col.attribution": "Attribution",
  "rpt.profit.col.mixed": "Mixed stock",
  "rpt.profit.attr.shipment": "Shipment / invoice link",
  "rpt.profit.attr.primary": "Primary item supplier (estimate)",
  "rpt.pfd.title": "Profitability dashboard",
  "rpt.pfd.estimate":
    "Gross estimate buckets by period. Cash collections are not profit. Net profit blocked until full expenses.",
  "rpt.pfd.granularity": "Period view",
  "rpt.pfd.daily": "Daily",
  "rpt.pfd.monthly": "Monthly",
  "rpt.pfd.annual": "Annual",
  "rpt.pfd.dim.items": "Items",
  "rpt.pfd.dim.customers": "Customers",
  "rpt.pfd.dim.suppliers": "Suppliers",
  "rpt.pfd.dim.containers": "Containers",
  "rpt.pfd.link.profit": "Profit reports",
  "rpt.pfd.link.containers": "Container summary",
  "rpt.pfd.col.period": "Period",
  "rpt.pfd.col.docs": "Documents",
  "rpt.csm.title": "Containers & shipments",
  "rpt.csm.summary":
    "Operational container summary from import shipments. Sell-through profit unavailable without inventory lot trace (DEC-TA2-CSM-TRACE).",
  "rpt.csm.col.container": "Container / shipment",
  "rpt.csm.col.status": "Status",
  "rpt.csm.col.expected": "Expected arrival",
  "rpt.csm.col.actual": "Actual arrival",
  "rpt.csm.col.goods": "Goods value",
  "rpt.csm.col.profit": "Container profit",
  "rpt.csm.profit.unavailable": "Unavailable (no sales trace)",
  "rpt.csm.delayed": "Delayed",
  "rpt.csm.expected": "Expected arrivals",
  "rpt.fin.cf.granularity": "Cash flow by period",
  "rpt.fin.cf.periodIn": "In",
  "rpt.fin.cf.periodOut": "Out",
  "rpt.fin.cf.periodNet": "Net",
  "rpt.profit.col.item": "Item",
  "rpt.profit.col.qty": "Qty sold (−ret)",
  "rpt.profit.col.customer": "Customer",
  "rpt.profit.col.ar": "AR outstanding (separate)",
  "rpt.profit.noSupplierExact":
    "Exact supplier profitability requires inventory lot traceability (pending DEC-TA2-PFI-SUP / CR-ANNEX-02).",
  "rpt.fin.tab.cashFlow": "Cash flow",
  "rpt.fin.cf.opening": "Opening",
  "rpt.fin.cf.inflows": "External inflows",
  "rpt.fin.cf.outflows": "External outflows",
  "rpt.fin.cf.closing": "Closing",
  "rpt.fin.cf.transfers": "Internal transfers (excluded from P&L cash)",
  "rpt.fin.cf.note":
    "Closing = Opening + Inflows − Outflows. Credit sales / unpaid AP excluded until cash posts. Transfers are not external income/expense.",
  "rpt.fin.cf.empty": "No treasury movements in range.",
  "rpt.fin.title": "Financial reports",
  "rpt.export": "Export",
  "rpt.fin.tab.snapshot": "Snapshot",
  "rpt.fin.tab.cash": "Cash movement",
  "rpt.fin.tab.bank": "Bank movement",
  "rpt.fin.tab.arAging": "AR aging",
  "rpt.fin.tab.apAging": "AP aging",
  "rpt.fin.tab.custStmt": "Customer statement",
  "rpt.fin.tab.suppStmt": "Supplier statement",
  "rpt.fin.selectParty": "Select party",
  "rpt.fin.noLines": "No lines for the current criteria.",
  "rpt.fin.col.account": "Account",
  "rpt.fin.col.debit": "Debit",
  "rpt.fin.col.credit": "Credit",
  "rpt.fin.col.label": "Description",
  "bank.transfer": "Transfer",
  "bank.transferFrom": "From account",
  "bank.transferTo": "To account",
  "bank.transferAmount": "Amount",
  "bank.transferNotes": "Notes",
  "bank.toast.transferred": "Bank transfer posted.",
  "fin.overdueAr": "Overdue receivables",
  "fin.overdueAp": "Overdue payables",
  "fin.quickLinks": "Finance links",
  "fin.link.cashboxes": "Cashboxes",
  "fin.link.banks": "Bank accounts",
  "fin.link.vouchers": "Receipts & payments",
  "fin.link.reports": "Financial reports",
  "fin.link.ar": "Customer balances",
  "fin.link.ap": "Supplier balances",
  "rp.salesInvoice": "Sales invoice (optional)",
  "rp.purchaseInvoice": "Purchase invoice (optional)",
  "rp.none": "None",
  "fin.kpi.treasury": "Cash & banks",
  "fin.kpi.sales": "Posted sales",
  "fin.kpi.purchases": "Posted purchases",
  "fin.kpi.spread": "Sales − purchases",
  "fin.kpi.basis.treasury": "Active cashbox + bank balances",
  "fin.kpi.basis.ar": "Posted invoices − returns − receipts",
  "fin.kpi.basis.ap": "Posted purchase invoice outstanding",
  "fin.kpi.basis.sales": "Posted sales invoices in period",
  "fin.kpi.basis.purchases": "Posted purchase invoices in period",
  "fin.kpi.basis.spread": "Operational spread — not formal net profit",
  "fin.chart.salesPurchases": "Sales vs purchases",
  "fin.chart.sales": "Sales",
  "fin.chart.purchases": "Purchases",
  "fin.chart.spread": "Spread",
  "fin.chart.empty": "No posted sales or purchases in this window.",
  "fin.dist.title": "Treasury distribution",
  "fin.dist.empty": "No active cash or bank balances.",
  "fin.dist.missingFx": "USD→EGP rate missing — amounts shown by currency.",
  "fin.actions.title": "Quick actions",
  "fin.action.receipt": "Record receipt",
  "fin.action.payment": "Record payment",
  "fin.action.transfer": "Bank transfer",
  "fin.action.cashboxes": "Cashboxes",
  "fin.action.ar": "Customer balances",
  "fin.action.ap": "Supplier balances",
  "fin.action.reports": "Financial reports",
  "fin.action.fx": "Exchange rates",
  "fin.recent.title": "Recent finance activity",
  "fin.recent.empty": "No posted vouchers or finance activity yet.",
  "fin.accounts.title": "Cash & bank accounts",
  "fin.accounts.empty": "No active accounts.",
  "fin.accounts.kind.cashbox": "Cashbox",
  "fin.accounts.kind.bank": "Bank",
  "fin.ind.title": "Indicators",
  "fin.ind.overdueArRatio": "Overdue AR share",
  "fin.ind.overdueApRatio": "Overdue AP share",
  "fin.ind.arAgingCount": "AR aging rows",
  "fin.ind.apAgingCount": "AP aging rows",
  "fin.unavailable": "Unavailable",
  "fin.period.hint":
    "Date range applies to sales, purchases, and spread. Treasury and AR/AP are current.",
  "fin.aging.creditOnly":
    "Credit invoices after returns and receipts.",
  "fin.aging.filterHint": "Filtered by invoice / due date",
  "rp.unallocated": "No invoice link",
  "rp.allocation": "Allocation",
  "rp.allocation.invoiceLinked": "Invoice-linked",
  "rp.allocation.noInvoiceLink": "No invoice link",
  "rp.allocation.fifoHint": "FIFO aging may apply",
  "rp.allocation.draft": "Draft — not posted",
  "rp.err.insufficient-funds": "Insufficient cash/bank balance",
  "rp.err.insufficient-funds.detail":
    "Available {available}; payment needs {needed}. Fund the cashbox/bank first.",
  "rp.err.currency-mismatch": "Treasury currency must match the voucher.",
  "rp.err.cashbox-required": "Select a cashbox.",
  "rp.err.bank-required": "Select a bank account.",
  "rp.err.no-funding": "Select cashbox or bank funding.",
  "rp.err.overpayment": "Amount exceeds invoice outstanding.",
  "rp.err.invoice-not-posted": "Linked invoice is not posted.",
  "rp.err.invoice-currency-mismatch": "Invoice currency must match the voucher.",
  "rp.err.invoice-already-settled": "This invoice has no remaining balance to collect.",
  "rp.err.invoice-customer-mismatch": "Invoice customer does not match the selected party.",
  "rp.err.invoice-supplier-mismatch": "Invoice supplier does not match the selected party.",
  "rp.err.unknown-invoice": "Linked invoice was not found.",
  "rp.err.invoice-link-invalid": "Invoice link is not valid for this voucher type.",
  "rp.err.unsupported-party": "Receipts are from customers and payments are to suppliers. Refunds are not supported yet.",
  "rp.err.generic": "Could not save the voucher.",
  "rp.why.party": "Choose the party first.",
  "rp.why.amount": "Enter an amount above 0.",
  "rp.why.saving": "Saving…",
  "rp.why.fix-above": "Fix the amount shown above.",
  "rp.funding": "Funding source",
  "rp.funding.balance": "Available",
  "rp.funding.shortfall": "Shortfall",
  "rp.funding.fundHint": "Open Cashboxes to add an opening balance, then retry Post.",
  "rp.post.blockedFunds": "Cannot post — insufficient funds",
  "rp.outstanding": "Outstanding",
  "rp.partyBalance": "Customer balance",
  "rp.balanceAfter": "After this receipt",
  "rp.balance.debit": "owes",
  "rp.balance.credit": "credit",
  "rp.balance.settled": "settled",
  "rp.savedPosted": "Receipt saved and posted",
  "rp.amend": "Edit",
  "rp.amend.title": "Edit receipt",
  "rp.amended": "Receipt corrected — the old one is kept as void",
  "rp.amendsLabel": "Corrects",
  "rp.amendedByLabel": "Corrected by",
  "rp.save.blockedOverpay": "Reduce the amount to the invoice outstanding.",
  "rp.save.blockedSettled": "Invoice is fully settled — nothing left to collect.",
};

const ar: Record<ImportFinanceKey, string> = {
  "ish.title": "شحنات الاستيراد",
  "ish.add": "شحنة جديدة",
  "ish.number": "رقم الشحنة",
  "ish.supplier": "المورد",
  "ish.po": "فاتورة شراء",
  "ish.status": "الحالة",
  "ish.shipDate": "تاريخ الشحن",
  "ish.expected": "الوصول المتوقع",
  "ish.actual": "الوصول الفعلي",
  "ish.container": "الحاوية",
  "ish.seal": "رقم الختم",
  "ish.vessel": "السفينة",
  "ish.bl": "بوليصة الشحن",
  "ish.shippingCompany": "شركة الشحن",
  "ish.loadingPort": "ميناء التحميل",
  "ish.arrivalPort": "ميناء الوصول",
  "ish.detail.back": "العودة إلى الشحنات",
  "ish.detail.notFound": "الشحنة غير موجودة.",
  "ish.notes": "المستندات / ملاحظات",
  "ish.lines": "بنود الشحنة",
  "ish.item": "الصنف",
  "ish.qty": "الكمية",
  "ish.unitCost": "تكلفة الوحدة",
  "ish.weight": "الوزن (كجم)",
  "ish.addLine": "إضافة بند",
  "ish.empty": "لا توجد شحنات استيراد بعد.",
  "ish.import": "استيراد",
  "ish.export": "تصدير",
  "ish.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "ish.toast.exported": "تم تصدير الشحنات.",
  "ish.status.draft": "مسودة",
  "ish.status.in_transit": "في الطريق",
  "ish.status.arrived": "وصلت",
  "ish.status.cleared": "تم التخليص",
  "ish.status.closed": "مغلقة",
  "ish.status.cancelled": "ملغاة",
  "ic.title": "تكاليف الاستيراد",
  "ic.shipment": "الشحنة",
  "ic.charges": "المصاريف",
  "ic.allocate": "توزيع على البنود",
  "ic.method": "أسلوب التوزيع",
  "ic.method.value": "حسب القيمة",
  "ic.method.quantity": "حسب الكمية",
  "ic.method.weight": "حسب الوزن",
  "ic.method.manual": "حصص يدوية",
  "ic.chargeMethod": "توزيع المصروف",
  "ic.chargeMethod.default": "افتراضي الشحنة",
  "ic.preview": "معاينة التوزيع",
  "ic.previewRun": "معاينة التوزيع",
  "ic.approveCatalog": "اعتماد تكلفة الوصول في الكتالوج",
  "ic.charge.freight": "شحن",
  "ic.charge.customs": "جمارك",
  "ic.charge.insurance": "تأمين",
  "ic.charge.other": "أخرى",
  "ic.manualShare": "الحصة اليدوية (دولار)",
  "ic.catalogApplied": "تطبيق تكلفة الوصول على الكتالوج",
  "ic.allocated": "تم التوزيع",
  "ic.empty": "لا توجد أوراق تكاليف بعد.",
  "ic.import": "استيراد",
  "ic.export": "تصدير",
  "ic.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "ic.toast.exported": "تم تصدير التكاليف.",
  "ic.toast.allocated": "تم توزيع التكاليف على بنود الشحنة.",
  "ic.err.charges-required": "أضف مبلغ مصروف واحدًا على الأقل.",
  "ic.err.unknown-shipment": "الشحنة غير موجودة.",
  "ic.err.already-allocated": "تم توزيع التكاليف مسبقًا لهذه الشحنة.",
  "ic.err.missing-weight": "بنود الشحنة تحتاج وزنًا لهذه الطريقة.",
  "ic.err.cost-not-found": "سجل تكاليف الاستيراد غير موجود.",
  "ic.err.no-lines": "الشحنة بلا بنود للتوزيع.",
  "ic.err.no-charges": "لا توجد مصاريف للتوزيع.",
  "ic.err.unbalanced-manual": "الحصص اليدوية يجب أن تساوي إجمالي المصاريف.",
  "ic.err.manual-needs-manual-worksheet": "الحصص اليدوية تنطبق على الورقة بالكامل. اجعل طريقتها يدوية.",
  "ic.err.zero-basis": "أساس التوزيع يساوي صفر.",
  "ic.err.not-allocated": "وزّع التكاليف قبل الترحيل.",
  "ic.err.generic": "تعذّر إتمام إجراء تكاليف الاستيراد.",
  "ic.grDraft": "إعداد مرجع مسودة استلام",
  "ic.postStock": "ترحيل إلى مخزون المخزن",
  "ic.toast.stockPosted": "تم ترحيل بنود الشحنة إلى مخزون المخزن.",
  "ic.toast.stockAlready": "المخزون مُرحّل مسبقاً لهذه الشحنة.",
  "ic.toast.useGoodsReceipt":
    "هذه الشحنة مرتبطة بأمر شراء — استلم عبر استلام البضائع للحفاظ على كميات الأمر.",
  "ic.kpi.worksheets": "أوراق التكاليف",
  "ic.kpi.allocated": "موزّعة",
  "ic.kpi.catalog": "في الكتالوج",
  "ic.kpi.charges": "مصاريف الفترة",
  "ic.section.worksheet": "ورقة التكاليف",
  "ic.section.charges": "مصاريف الاستيراد",
  "ic.section.preview": "معاينة التوزيع",
  "ic.section.list": "الأوراق المحفوظة",
  "ic.section.receive": "الاستلام والمخزون",
  "ic.col.item": "الصنف",
  "ic.col.qty": "الكمية",
  "ic.col.share": "الحصة",
  "ic.col.unit": "تكلفة الوحدة بعد التوزيع",
  "ic.col.status": "الحالة",
  "ic.warehouse": "المخزن",
  "ic.status.draft": "مسودة",
  "ic.status.allocated": "موزّعة",
  "ic.status.catalog": "في الكتالوج",
  "ic.selectShipment": "اختر شحنة",
  "ic.noShipments": "لا توجد شحنات استيراد متاحة.",
  "ic.noWarehouse": "لا يوجد مخزن نشط.",
  "ic.locked": "هذه الورقة موزّعة ومقفلة للتعديل.",
  "ic.lines": "البنود",
  "ic.amount": "المبلغ",
  "fin.title": "نظرة مالية",
  "fin.cashUsd": "نقد (دولار)",
  "fin.cashEgp": "نقد (جنيه)",
  "fin.bankUsd": "بنك (دولار)",
  "fin.bankEgp": "بنك (جنيه)",
  "fin.ar": "ذمم مدينة",
  "fin.ap": "ذمم دائنة",
  "fin.demoNote": "مجاميع محلية في المتصفح — ليست ACID على الخادم.",
  "cb.title": "الصناديق",
  "cb.add": "إضافة صندوق",
  "cb.code": "الرمز",
  "cb.balance": "الرصيد",
  "cb.empty": "لا توجد صناديق.",
  "cb.import": "استيراد",
  "cb.export": "تصدير",
  "cb.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "cb.toast.exported": "تم تصدير الصناديق.",
  "cb.movements": "كشف الحركة",
  "cb.movementsEmpty": "لا توجد حركات في هذه الفترة.",
  "cb.col.when": "الوقت",
  "cb.col.ref": "المرجع",
  "cb.col.amount": "المبلغ",
  "cb.col.balanceAfter": "الرصيد بعد",
  "cb.currency": "العملة",
  "cb.opening": "رصيد افتتاحي",
  "bank.title": "الحسابات البنكية",
  "bank.add": "إضافة حساب",
  "bank.code": "الرمز",
  "bank.name": "الاسم",
  "bank.balance": "الرصيد",
  "bank.empty": "لا توجد حسابات بنكية.",
  "bank.import": "استيراد",
  "bank.export": "تصدير",
  "bank.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "bank.toast.exported": "تم تصدير الحسابات.",
  "rp.title": "المقبوضات والمدفوعات",
  "rp.add": "سند جديد",
  "rp.number": "الرقم",
  "rp.type": "النوع",
  "rp.type.receipt": "قبض",
  "rp.type.payment": "صرف",
  "rp.date": "التاريخ",
  "rp.receipt": "مقبوض",
  "rp.payment": "مدفوع",
  "rp.party": "الطرف",
  "rp.amount": "المبلغ",
  "rp.post": "ترحيل",
  "rp.void": "إبطال",
  "rp.empty": "لا توجد سندات بعد.",
  "bal.empty": "لا توجد أرصدة.",
  "ar.agingEmpty": "لا فواتير مستحقة.",
  "ap.agingEmpty": "لا مستحقات موردين.",
  "rp.import": "استيراد",
  "rp.export": "تصدير",
  "rp.importUnavailable": "الاستيراد غير متاح في هذا الإصدار التجريبي.",
  "rp.toast.exported": "تم تصدير السندات.",
  "rp.status": "الحالة",
  "rp.status.draft": "مسودة",
  "rp.status.posted": "مرحّل",
  "rp.status.void": "ملغى",
  "bal.code": "الرمز",
  "bal.name": "الاسم",
  "bal.cust.title": "أرصدة العملاء",
  "bal.supp.title": "أرصدة الموردين",
  "bal.methodNote": "طريقة الحساب",
  "bal.invoiced": "المفوتر (مرحّل)",
  "bal.receipts": "المقبوض (مرحّل)",
  "bal.balance": "رصيد أعمار الذمم",
  "bal.balance.hint":
    "بعد مدفوعات الفاتورة المرتبطة ومدفوعات FIFO غير المخصصة (نفس العملة). ليس حقل المتبقي المرتبط على الفاتورة وحده.",
  "bal.apAgingCol": "الذمة بعد FIFO",
  "bal.purchases": "المشتريات على السجل",
  "bal.poCommit": "التزامات أوامر الشراء",
  "bal.payments": "المدفوعات (مرحّلة)",
  "pi.title": "فواتير الشراء",
  "pi.add": "إنشاء فاتورة شراء",
  "pi.empty": "لا توجد فواتير شراء بعد.",
  "pi.post": "ترحيل الفاتورة",
  "pi.pay": "سداد المورد",
  "pi.pay.title": "سداد المورد",
  "pi.pay.submit": "ترحيل السداد",
  "pi.pay.success": "تم ترحيل سند الصرف {number}.",
  "pi.pay.lastVoucher": "آخر سند صرف",
  "pi.receive": "استلام البضائع",
  "pi.viewSupplier": "عرض المورد",
  "pi.viewPo": "عرض الالتزام / أمر شراء قديم",
  "pi.viewGr": "عرض إيصالات الاستلام",
  "pi.viewMovements": "عرض حركة المخزون",
  "pi.mode.direct": "فاتورة مباشرة (الأساسية)",
  "pi.mode.matched": "تحويل أمر شراء قديم",
  "pi.mode.hint":
    "الفاتورة المباشرة هي المسار الأساسي. يُنشأ التزام مرتبط تلقائيًا للاستلام — المخزون يزيد فقط بعد إيصال الاستلام. استخدم التحويل فقط لأوامر الشراء التاريخية.",
  "pi.col.date": "تاريخ الفاتورة",
  "pi.col.status": "الحالة",
  "pi.col.receive": "الاستلام",
  "pi.col.actions": "إجراءات",
  "pi.filter.supplier": "المورد",
  "pi.filter.status": "الحالة",
  "pi.filter.currency": "العملة",
  "pi.filter.all": "الكل",
  "pi.receive.done": "مستلم بالكامل",
  "pi.receive.partial": "استلام جزئي",
  "pi.receive.pending": "لم يُستلم",
  "pi.warehouse": "المخزن",
  "pi.origin.direct": "مباشرة",
  "pi.origin.matched": "مطابقة",
  "pi.supplierInv": "رقم فاتورة المورد",
  "pi.due": "تاريخ الاستحقاق",
  "pi.date": "تاريخ الفاتورة",
  "pi.match": "مطابقة ثلاثية",
  "pi.agingTitle": "أعمار ذمم الموردين",
  "pi.supplier": "المورد",
  "pi.po": "أمر الشراء",
  "pi.gr": "إذون الاستلام",
  "pi.total": "الإجمالي",
  "pi.outstanding": "المتبقي المرتبط",
  "pi.linkedOutstanding": "المتبقي المرتبط",
  "pi.linkedOutstanding.hint":
    "إجمالي الفاتورة ناقص المدفوعات المرحّلة المرتبطة بهذه الفاتورة. لا يخصم مدفوعات FIFO غير المخصصة.",
  "pi.linkedPayments": "مدفوعات مرتبطة",
  "pi.fifoAbsorbed": "مغطى بـ FIFO (غير مخصص)",
  "pi.fifoAbsorbed.hint":
    "جزء المتبقي المرتبط الذي تغطيه مدفوعات المورد غير المخصصة في أعمار الذمم (FIFO).",
  "pi.apAgingRemaining": "متبقي أعمار الذمم",
  "pi.apAgingRemaining.hint":
    "ذمة المورد المعتمدة لهذه الفاتورة بعد المدفوعات المرتبطة وFIFO غير المخصص.",
  "pi.apBreakdownTitle": "تفصيل الذمة",
  "pi.lines": "البنود",
  "pi.col.item": "الصنف",
  "pi.col.qty": "الكمية",
  "pi.col.price": "سعر الوحدة",
  "pi.col.line": "إجمالي البند",
  "pi.payment": "سداد المورد",
  "pi.payment.credit": "آجل (يُسدد لاحقاً)",
  "pi.payment.cash": "سداد المورد — نقداً",
  "pi.payment.bank": "سداد المورد — تحويل بنكي",
  "pi.treasury": "الخزينة / الحساب",
  "pi.treasury.hint":
    "مرتبطة بالصناديق والحسابات البنكية. السداد النقدي أو البنكي يخصم هذا الحساب عند ترحيل الفاتورة.",
  "pi.treasury.empty": "لا يوجد حساب نشط بهذه العملة.",
  "pi.err.treasury-required": "اختر الخزينة أو الحساب الذي ستُسدد منه الفاتورة.",
  "pi.err.invalid-settlement-amount": "أدخل مبلغ سداد صحيح أكبر من صفر.",
  "pi.err.settlement-exceeds-total": "مبلغ السداد لا يمكن أن يتجاوز إجمالي الفاتورة.",
  "pi.payment.amount": "مبلغ السداد",
  "pi.err.treasury-inactive": "حساب الخزينة غير نشط.",
  "pi.err.treasury-currency": "عملة الخزينة يجب أن تطابق عملة الفاتورة.",
  "pi.err.treasury-ambiguous": "اختر صندوقاً أو حساباً بنكياً، وليس الاثنين.",
  "pi.err.unknown-treasury": "حساب الخزينة غير موجود.",
  "pi.err.insufficient-funds": "رصيد الخزينة لا يكفي لسداد الفاتورة.",
  "pi.err.po-not-convertible":
    "يمكن تحويل أوامر الشراء المعتمدة أو المستلمة فقط.",
  "pi.err.nothing-to-invoice": "لا تبقى كميات للفوترة على أمر الشراء هذا.",
  "pi.err.qty-exceeds-ordered":
    "كمية الفاتورة لا يمكن أن تتجاوز الكمية المطلوبة في أمر الشراء.",
  "pi.err.generic": "تعذر حفظ فاتورة المشتريات.",
  "pi.err.approval-required": "تحتاج هذه الفاتورة إلى موافقة على قيمتها الحالية قبل الترحيل.",
  "pi.err.not-posted": "التعديل بهذه الطريقة للفواتير المرحّلة فقط.",
  "pi.err.revise-direct-only": "يمكن تعديل فواتير الشراء المباشرة فقط بعد الترحيل.",
  "pi.err.qty-below-received": "لا يمكن أن تقل الكمية عن المستلم بالفعل.",
  "pi.err.qty-exceeds-received": "الكمية أكبر من المستلم غير المفوتر.",
  "pi.err.received-line-removed": "لا يمكن حذف صنف تم استلامه بالفعل.",
  "pi.err.supplier-locked": "لا يمكن تغيير المورد بعد استلام البضاعة.",
  "pi.err.currency-locked": "لا يمكن تغيير العملة بعد استلام البضاعة.",
  "pi.err.not-direct": "هذا التعديل متاح للفواتير المباشرة فقط.",
  "pi.err.goods-received": "تم استلام بضاعة على هذه الفاتورة. اعكس أذونات الاستلام أولاً ثم ألغِ الفاتورة.",
  "pi.err.has-returns": "على هذه الفاتورة مرتجعات مشتريات مرحّلة. ألغِها أولاً.",
  "pi.err.has-discounts": "على هذه الفاتورة خصم سداد مرحّل. ألغِه أولاً.",
  "pi.err.po-currency-mismatch": "يجب أن تطابق عملة الفاتورة عملة أمر الشراء.",
  "pi.err.not-commitment": "الأمر المرتبط ليس أمر فاتورة مباشرة.",
  "ar.agingTitle": "أعمار ذمم العملاء",
  "bal.returned": "ائتمان المرتجعات",
  "bal.creditSurplus": "فائض الائتمان",
  "bal.creditSurplus.note":
    "ائتمان أعلى من المفوتر — الرد النقدي خارج النطاق.",
  "ar.col.invoice": "الفاتورة",
  "ar.col.customer": "العميل",
  "ar.col.date": "تاريخ الفاتورة",
  "ar.col.outstanding": "المستحق",
  "ar.col.bucket": "الفئة",
  "rpt.pi.title": "المشتريات والاستيراد",
  "rpt.profit.title": "تقدير الربح",
  "rpt.profit.estimate":
    "تقدير إجمالي: إيراد مرحّل − (آخر تكلفة وصول إن وُجدت وإلا تكلفة الكتالوج) × الكمية. ليست FIFO/متوسط. الهامش ≠ المارك أب. صافي الربح غير متاح بدون مصروفات كاملة.",
  "rpt.profit.sales": "إجمالي المبيعات",
  "rpt.profit.cogs": "تكلفة تقديرية (COGS)",
  "rpt.profit.gross": "ربح إجمالي مقدّر",
  "rpt.profit.margin": "هامش الربح الإجمالي %",
  "rpt.profit.markup": "المارك أب %",
  "rpt.profit.netBlocked": "صافي الربح: غير متاح (المصروفات غير مكتملة)",
  "rpt.profit.col.doc": "المستند",
  "rpt.profit.col.date": "التاريخ",
  "rpt.profit.col.sales": "المبيعات",
  "rpt.profit.col.cogs": "تكلفة مقدّرة",
  "rpt.profit.col.gross": "إجمالي مقدّر",
  "rpt.profit.col.margin": "الهامش %",
  "rpt.profit.col.markup": "مارك أب %",
  "rpt.profit.empty": "فواتير/مرتجعات مرحّلة في النطاق: 0",
  "rpt.profit.kind.invoice": "فاتورة",
  "rpt.profit.kind.return": "مرتجع",
  "rpt.profit.incomplete": "بعض الأسطر بلا تكلفة",
  "rpt.profit.view.documents": "حسب المستند",
  "rpt.profit.view.items": "حسب الصنف",
  "rpt.profit.view.customers": "حسب العميل",
  "rpt.profit.view.suppliers": "حسب المورد (تقديري)",
  "rpt.profit.col.supplier": "المورد",
  "rpt.profit.col.attribution": "الإسناد",
  "rpt.profit.col.mixed": "مخزون مختلط",
  "rpt.profit.attr.shipment": "رابط شحنة / فاتورة شراء",
  "rpt.profit.attr.primary": "المورد الأساسي للصنف (تقديري)",
  "rpt.pfd.title": "لوحة الربحية",
  "rpt.pfd.estimate":
    "مجاميع ربح إجمالي تقديرية حسب الفترة. التحصيلات النقدية ليست ربحًا. صافي الربح معطل حتى اكتمال المصروفات.",
  "rpt.pfd.granularity": "عرض الفترة",
  "rpt.pfd.daily": "يومي",
  "rpt.pfd.monthly": "شهري",
  "rpt.pfd.annual": "سنوي",
  "rpt.pfd.dim.items": "الأصناف",
  "rpt.pfd.dim.customers": "العملاء",
  "rpt.pfd.dim.suppliers": "الموردون",
  "rpt.pfd.dim.containers": "الحاويات",
  "rpt.pfd.link.profit": "تقارير الأرباح",
  "rpt.pfd.link.containers": "ملخص الحاويات",
  "rpt.pfd.col.period": "الفترة",
  "rpt.pfd.col.docs": "المستندات",
  "rpt.csm.title": "الحاويات والشحنات",
  "rpt.csm.summary":
    "ملخص تشغيلي من شحنات الاستيراد. ربح البيع من الحاوية غير متاح بدون تتبع دفعة مخزون (DEC-TA2-CSM-TRACE).",
  "rpt.csm.col.container": "حاوية / شحنة",
  "rpt.csm.col.status": "الحالة",
  "rpt.csm.col.expected": "الوصول المتوقع",
  "rpt.csm.col.actual": "الوصول الفعلي",
  "rpt.csm.col.goods": "قيمة البضاعة",
  "rpt.csm.col.profit": "ربح الحاوية",
  "rpt.csm.profit.unavailable": "غير متاح (لا تتبع مبيعات)",
  "rpt.csm.delayed": "متأخرة",
  "rpt.csm.expected": "وصولات متوقعة",
  "rpt.fin.cf.granularity": "التدفق النقدي حسب الفترة",
  "rpt.fin.cf.periodIn": "داخل",
  "rpt.fin.cf.periodOut": "خارج",
  "rpt.fin.cf.periodNet": "صافي",
  "rpt.profit.col.item": "الصنف",
  "rpt.profit.col.qty": "كمية مباعة (−مرتجع)",
  "rpt.profit.col.customer": "العميل",
  "rpt.profit.col.ar": "ذمم مدينة (منفصلة)",
  "rpt.profit.noSupplierExact":
    "ربحية المورد الدقيقة تتطلب تتبّع دفعات المخزون (معلق DEC-TA2-PFI-SUP / CR-ANNEX-02).",
  "rpt.fin.tab.cashFlow": "التدفق النقدي",
  "rpt.fin.cf.opening": "افتتاحي",
  "rpt.fin.cf.inflows": "تدفقات داخلة",
  "rpt.fin.cf.outflows": "تدفقات خارجة",
  "rpt.fin.cf.closing": "ختامي",
  "rpt.fin.cf.transfers": "تحويلات داخلية (مستبعدة من الدخل/المصروف)",
  "rpt.fin.cf.note":
    "الختامي = الافتتاحي + الداخل − الخارج. المبيعات الآجلة / فواتير الموردين غير المدفوعة لا تُحتسب حتى الترحيل النقدي. التحويلات ليست دخلًا/مصروفًا خارجيًا.",
  "rpt.fin.cf.empty": "لا حركات خزينة في النطاق.",
  "rpt.fin.title": "التقارير المالية",
  "rpt.export": "تصدير",
  "rpt.fin.tab.snapshot": "لمحة",
  "rpt.fin.tab.cash": "حركة الصندوق",
  "rpt.fin.tab.bank": "حركة البنوك",
  "rpt.fin.tab.arAging": "أعمار ذمم العملاء",
  "rpt.fin.tab.apAging": "أعمار ذمم الموردين",
  "rpt.fin.tab.custStmt": "كشف حساب عميل",
  "rpt.fin.tab.suppStmt": "كشف حساب مورد",
  "rpt.fin.selectParty": "اختر الطرف",
  "rpt.fin.noLines": "لا توجد بنود وفق المعايير الحالية.",
  "rpt.fin.col.account": "الحساب",
  "rpt.fin.col.debit": "مدين",
  "rpt.fin.col.credit": "دائن",
  "rpt.fin.col.label": "البيان",
  "bank.transfer": "تحويل",
  "bank.transferFrom": "من حساب",
  "bank.transferTo": "إلى حساب",
  "bank.transferAmount": "المبلغ",
  "bank.transferNotes": "ملاحظات",
  "bank.toast.transferred": "تم ترحيل التحويل البنكي.",
  "fin.overdueAr": "ذمم مدينة متأخرة",
  "fin.overdueAp": "ذمم دائنة متأخرة",
  "fin.quickLinks": "روابط المالية",
  "fin.link.cashboxes": "الصناديق",
  "fin.link.banks": "الحسابات البنكية",
  "fin.link.vouchers": "المقبوضات والمدفوعات",
  "fin.link.reports": "التقارير المالية",
  "fin.link.ar": "أرصدة العملاء",
  "fin.link.ap": "أرصدة الموردين",
  "rp.salesInvoice": "فاتورة مبيعات (اختياري)",
  "rp.purchaseInvoice": "فاتورة مشتريات (اختياري)",
  "rp.none": "بدون",
  "fin.kpi.treasury": "نقد وبنوك",
  "fin.kpi.sales": "مبيعات مرحّلة",
  "fin.kpi.purchases": "مشتريات مرحّلة",
  "fin.kpi.spread": "مبيعات − مشتريات",
  "fin.kpi.basis.treasury": "أرصدة الصناديق والبنوك النشطة",
  "fin.kpi.basis.ar": "فواتير مرحّلة − مرتجعات − مقبوضات",
  "fin.kpi.basis.ap": "مستحقات فواتير المشتريات المرحّلة",
  "fin.kpi.basis.sales": "فواتير البيع المرحّلة في الفترة",
  "fin.kpi.basis.purchases": "فواتير المشتريات المرحّلة في الفترة",
  "fin.kpi.basis.spread": "فرق تشغيلي — ليس صافي ربح محاسبي",
  "fin.chart.salesPurchases": "المبيعات مقابل المشتريات",
  "fin.chart.sales": "المبيعات",
  "fin.chart.purchases": "المشتريات",
  "fin.chart.spread": "الفرق",
  "fin.chart.empty": "لا توجد مبيعات أو مشتريات مرحّلة في هذه النافذة.",
  "fin.dist.title": "توزيع الخزينة",
  "fin.dist.empty": "لا توجد أرصدة نقد أو بنوك نشطة.",
  "fin.dist.missingFx": "سعر تحويل الدولار غير متاح — العرض حسب العملة.",
  "fin.actions.title": "إجراءات سريعة",
  "fin.action.receipt": "تسجيل مقبوض",
  "fin.action.payment": "تسجيل مدفوع",
  "fin.action.transfer": "تحويل بنكي",
  "fin.action.cashboxes": "الصناديق",
  "fin.action.ar": "أرصدة العملاء",
  "fin.action.ap": "أرصدة الموردين",
  "fin.action.reports": "التقارير المالية",
  "fin.action.fx": "أسعار الصرف",
  "fin.recent.title": "آخر النشاط المالي",
  "fin.recent.empty": "لا توجد سندات مرحّلة أو نشاط مالي بعد.",
  "fin.accounts.title": "حسابات النقد والبنوك",
  "fin.accounts.empty": "لا توجد حسابات نشطة.",
  "fin.accounts.kind.cashbox": "صندوق",
  "fin.accounts.kind.bank": "بنك",
  "fin.ind.title": "مؤشرات",
  "fin.ind.overdueArRatio": "نسبة الذمم المتأخرة",
  "fin.ind.overdueApRatio": "نسبة المستحقات المتأخرة",
  "fin.ind.arAgingCount": "صفوف أعمار العملاء",
  "fin.ind.apAgingCount": "صفوف أعمار الموردين",
  "fin.unavailable": "غير متاح",
  "fin.period.hint":
    "نطاق التاريخ للمبيعات والمشتريات والفرق. الخزينة والذمم أرصدة حالية.",
  "fin.aging.creditOnly":
    "فواتير آجلة بعد المرتجعات والمقبوضات.",
  "fin.aging.filterHint": "تصفية حسب تاريخ الفاتورة / الاستحقاق",
  "rp.unallocated": "بدون ربط فاتورة",
  "rp.allocation": "التوزيع",
  "rp.allocation.invoiceLinked": "مربوط بفاتورة",
  "rp.allocation.noInvoiceLink": "بدون ربط فاتورة",
  "rp.allocation.fifoHint": "قد يُطبَّق عبر FIFO",
  "rp.allocation.draft": "مسودة — غير مرحّل",
  "rp.err.insufficient-funds": "رصيد الصندوق/البنك غير كافٍ",
  "rp.err.insufficient-funds.detail":
    "المتاح {available}؛ المطلوب {needed}. موّل الصندوق/البنك أولاً.",
  "rp.err.currency-mismatch": "عملة الخزينة يجب أن تطابق عملة السند.",
  "rp.err.cashbox-required": "اختر صندوقاً.",
  "rp.err.bank-required": "اختر حساباً بنكياً.",
  "rp.err.no-funding": "اختر تمويل صندوق أو بنك.",
  "rp.err.overpayment": "المبلغ يتجاوز المتبقي على الفاتورة.",
  "rp.err.invoice-not-posted": "الفاتورة المرتبطة غير مرحّلة.",
  "rp.err.invoice-currency-mismatch": "عملة الفاتورة يجب أن تطابق السند.",
  "rp.err.invoice-already-settled": "لا يتبقى مبلغ للتحصيل على هذه الفاتورة.",
  "rp.err.invoice-customer-mismatch": "عميل الفاتورة لا يطابق الطرف المحدد.",
  "rp.err.invoice-supplier-mismatch": "مورد الفاتورة لا يطابق الطرف المحدد.",
  "rp.err.unknown-invoice": "الفاتورة المرتبطة غير موجودة.",
  "rp.err.invoice-link-invalid": "ربط الفاتورة غير صالح لهذا النوع من السند.",
  "rp.err.unsupported-party": "السندات: القبض من العملاء والصرف للموردين. المرتجعات النقدية غير مدعومة حاليًا.",
  "rp.err.generic": "تعذر حفظ السند.",
  "rp.why.party": "اختر الطرف أولاً.",
  "rp.why.amount": "أدخل مبلغاً أكبر من 0.",
  "rp.why.saving": "جارٍ الحفظ…",
  "rp.why.fix-above": "صحّح المبلغ الموضح أعلاه.",
  "rp.funding": "مصدر التمويل",
  "rp.funding.balance": "المتاح",
  "rp.funding.shortfall": "العجز",
  "rp.funding.fundHint": "افتح الصناديق لإضافة رصيد افتتاحي ثم أعد الترحيل.",
  "rp.post.blockedFunds": "تعذر الترحيل — الرصيد غير كافٍ",
  "rp.outstanding": "المتبقي",
  "rp.partyBalance": "رصيد العميل",
  "rp.balanceAfter": "بعد السداد",
  "rp.balance.debit": "مدين",
  "rp.balance.credit": "دائن",
  "rp.balance.settled": "خالص",
  "rp.savedPosted": "تم حفظ وترحيل السداد",
  "rp.amend": "تعديل",
  "rp.amend.title": "تعديل سداد",
  "rp.amended": "تم تعديل السداد — والقديم محفوظ كملغي",
  "rp.amendsLabel": "تعديل لـ",
  "rp.amendedByLabel": "عُدّل بـ",
  "rp.save.blockedOverpay": "خفّض المبلغ إلى المتبقي على الفاتورة.",
  "rp.save.blockedSettled": "الفاتورة مسددة بالكامل — لا يوجد مبلغ للتحصيل.",
};

const packs: Record<Locale, Record<ImportFinanceKey, string>> = { en, ar };

export function tif(locale: Locale, key: ImportFinanceKey): string {
  return packs[locale][key] ?? packs.en[key] ?? key;
}

export function importCostErrorMessage(locale: Locale, code: string): string {
  const key = `ic.err.${code}` as ImportFinanceKey;
  if (key in packs.en) return tif(locale, key);
  return tif(locale, "ic.err.generic");
}

export function purchaseInvoiceErrorMessage(locale: Locale, code: string): string {
  const key = `pi.err.${code}` as ImportFinanceKey;
  if (key in packs.en) return tif(locale, key);
  return tif(locale, "pi.err.generic");
}

export function receiptPaymentErrorMessage(locale: Locale, code: string): string {
  const key = `rp.err.${code}` as ImportFinanceKey;
  if (key in packs.en) return tif(locale, key);
  return tif(locale, "rp.err.generic");
}