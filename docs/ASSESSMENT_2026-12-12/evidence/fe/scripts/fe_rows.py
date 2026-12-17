import csv,json,re,collections
D='/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe/'
M='/Users/salem/Desktop/projects/azzam-marin/docs/COMPREHENSIVE_ERP_AUDIT/MASTER_TRACEABILITY_MATRIX.csv'
routes={r['route']:r for r in json.load(open(D+'route-results.json'))}
R=list(csv.DictReader(open(M,encoding='utf-8-sig')))
A=[r for r in R if r['Annex']=='Annex 01' and r['Frontend Status'].strip()]
MAP={
 'Items':['/items','/items/[itemCode]'],'Items/Spares':['/items','/spare-parts','/spare-parts/[id]'],'Import Costs':['/import-costs','/import-costs/[id]'],
 'Customers':['/customers','/customers/[id]'],'Suppliers':['/suppliers','/suppliers/[id]'],'Price history':['/price-history','/price-history/[id]'],
 'Import':['/import-shipments','/import-shipments/[id]','/containers'],'Dashboard':['/dashboard'],'Dashboard KPI':['/dashboard'],'Dashboard KPI + trend line':['/dashboard'],'Dashboard KPI (count)':['/dashboard'],'Dashboard card':['/dashboard'],
 'Purchasing':['/purchase-orders','/purchase-invoices','/purchase-invoices/[id]'],'Bulk':['/bulk-price-updates','/bulk-price-updates/[id]'],'XREF':['/cross-reference','/cross-reference/[id]'],
 'AR':['/customer-balances','/reports/financial/ar-aging','/receipts-payments'],'Engines':['/marine-engines','/marine-engines/[id]'],'Reports':['/reports/inventory','/reports/financial'],
 'Quotations':['/quotations','/quotations/[id]'],'Inventory':['/warehouses','/warehouses/[id]','/stock-movements'],'Sales':['/sales-invoices','/sales-invoices/[id]'],
 'Cashboxes':['/cashboxes','/cashboxes/[id]'],'Banks':['/bank-accounts','/bank-accounts/[id]'],'Auto reprice':['/automatic-repricing','/automatic-repricing/[id]'],'Auto reprice page':['/automatic-repricing','/automatic-repricing/[id]'],
 'Sales reports':['/reports/sales'],'Inventory reports':['/reports/inventory'],'AP':['/supplier-balances','/reports/financial/ap-aging'],'Sales invoices':['/sales-invoices','/sales-invoices/[id]'],
 'Exchange rates':['/exchange-rates','/exchange-rates/[id]'],'FX':['/exchange-rates'],'FX → Auto reprice':['/exchange-rates','/automatic-repricing'],'Finance reports':['/reports/financial'],'Stocktaking':['/stocktaking','/stocktaking/[id]'],
 'Sales returns':['/sales-returns','/sales-returns/[id]'],'Profit report':['/reports/profit'],'Settings/Users':['/settings/users','/settings/users/[id]'],'Settings':['/settings/company'],
 'GR':['/goods-receipts','/goods-receipts/[id]'],'Goods receipts':['/goods-receipts','/goods-receipts/[id]'],'Engines/Spares':['/marine-engines','/spare-parts'],'Warehouses':['/warehouses','/warehouses/[id]'],'Stock':['/stock-movements','/stock-adjustments'],
 'Customers/AR':['/customers/[id]','/customer-balances'],'Returns/Inventory':['/sales-returns','/sales-returns/[id]'],'Returns/AR':['/sales-returns/[id]','/customer-balances'],'Returns/Finance':['/sales-returns/[id]'],
 'Audit/Activity':['/audit-log','/audit-log/[id]'],'Items/Sales':['/items','/sales-invoices'],'Finance':['/finance'],'Purchasing/Import':['/import-shipments','/purchase-invoices'],'Containers':['/containers','/containers/[id]'],
 'Engines/XREF':['/marine-engines/[id]','/cross-reference'],'Engines/Sales':['/marine-engines/[id]','/sales-invoices'],'Stock adjustments (Receive / Opening tabs)':['/stock-adjustments'],'Stock adjustments (Issue) + sales posting':['/stock-adjustments','/sales-invoices'],
 'Stock adjustments (Adjust tab)':['/stock-adjustments'],'Stock transfers':['/stock-transfers','/stock-transfers/[id]'],'Transfers':['/stock-transfers','/stock-transfers/[id]'],'Stock movements + item inventory panel':['/stock-movements','/items/[itemCode]'],
 'Inventory / warehouse details / item on-hand':['/warehouses/[id]','/items/[itemCode]'],'Inventory / warehouses / item details':['/warehouses','/items/[itemCode]'],'Reports/Inventory "qty-per-item"':['/reports/inventory'],'Reports/Inventory "inventory-value"':['/reports/inventory'],
 '`/low-stock`, reports, dashboard':['/low-stock','/reports/inventory','/dashboard'],'`/low-stock`, reports':['/low-stock','/reports/inventory'],'Reports "slow-moving"':['/reports/inventory'],'Reports "best-selling"':['/reports/sales'],'Reports "fast-moving"':['/reports/inventory'],
 'Reports "stock-movements" + `/stock-movements`':['/reports/inventory','/stock-movements'],'Reports "transfers" + `/stock-transfers` list':['/reports/inventory','/stock-transfers'],'`/stock-movements`':['/stock-movements'],'Reports qty-per-item (warehouse filter) + `/warehouses`':['/reports/inventory','/warehouses'],
 'Import Costs / Items':['/import-costs','/items/[itemCode]'],'AP / Treasury':['/supplier-balances','/receipts-payments'],'Catalog':['/dashboard'],'Receipts':['/receipts-payments','/receipts-payments/[id]'],'Payments':['/receipts-payments','/receipts-payments/[id]'],
 'Statements':['/reports/financial/customer-statements','/reports/financial/supplier-statements'],'Aging':['/reports/financial/ar-aging','/reports/financial/ap-aging'],'Items / Price lists':['/price-lists','/price-lists/[id]'],'Items / Auto reprice':['/automatic-repricing'],
 'Items / Price history':['/price-history'],'Items / Bulk':['/bulk-price-updates'],'Items / Auto':['/automatic-repricing'],'Sales/Profit reports':['/reports/sales','/reports/profit'],'Users/RBAC':['/settings/users'],'Roles':['/settings/users'],'Permissions':['/settings/users'],'Authz':['/settings/users'],
}
BLANK={'TA-34':['/audit-log','/audit-log/[id]'],'TA-HW':['/settings/hardware'],'TA-BK':['/settings/backup'],'TA-LANG':['/settings/languages','/dashboard']}
# forms exercised in this run (open + empty-submit EN/AR; valid create where noted)
FORMS={'/items':'create ok','/spare-parts':'validation only','/suppliers':'create ok','/customers':'create ok','/quotations':'create ok','/sales-invoices':'create ok','/sales-returns':'create ok',
 '/purchase-invoices':'validation only (wizard not completed)','/goods-receipts':'validation only','/stock-transfers':'create ok','/stock-adjustments':'create ok','/receipts-payments':'create ok','/exchange-rates':'create ok',
 '/import-shipments':'validation only','/import-costs':'validation only','/stocktaking':'create ok','/fiscal-years':'create ok','/bulk-price-updates':'create ok'}
NEG=re.compile(r'^(N\b|N \(|No\b|None|Absent|\*\*Absent|\*\*No widget|No item|No filtering|No yearly|Only an invoices)')
FORMREQ=re.compile(r'\b(create|record|add|enter|register|form|field|input|select|choose|edit|update|post|approve|apply)\b',re.I)
SPECIAL=re.compile(r'print|pdf|barcode|scanner|whatsapp|e-?mail|send|upload|image|attach|camera|backup|restore|ip\b|https|concurren|100,000|permission|role',re.I)
NAV=re.compile(r'list|directory|search|filter|view|detail|record|track|follow',re.I)
import os
TX=json.load(open(D+'route-texts.json')) if os.path.exists(D+'route-texts.json') else {}
GEN=set('with from that this they them their have item items support system management manage track record records show shows display each based able ability following data information possibility define view follow using within between other into such also when where which what will shall must should allow allows enable list lists screen page module function feature details detail field fields value values number numbers type types status total main full current according entry entries new'.split())
def located(req, rts):
    words=[w.lower() for w in re.findall(r'[A-Za-z]{4,}',req) if w.lower() not in GEN]
    if not words: return True, []
    txt=' '.join(TX.get(x,'')+' '+TX.get('FORM:'+x,'') for x in rts).lower()
    if not txt.strip(): return False, words
    hit=[w for w in words if w[:5] in txt]
    return len(hit)>0, hit
out=[]; seen=collections.Counter()
for r in A:
    rid=r['Requirement ID']; seen[rid]+=1; key=rid if seen[rid]==1 else f'{rid}#{seen[rid]}'
    fe=r['Frontend Status'].strip(); fin=r['Final Compliance Status']; req=r['Requirement']
    mod=r['Module'].strip(); rts=MAP.get(mod) or next((v for k,v in BLANK.items() if rid.startswith(k)),[])
    ev=[]; note=''
    if fe in ('—','n/a') or fe.startswith('N/A'):
        res,sev,note='OUT_OF_SCOPE','', f'no frontend aspect (matrix FE="{fe[:30]}"); excluded from FE denominator as in prior audit'
    elif fin=='BLOCKED BY CHANGE REQUEST': res,sev,note='OUT_OF_SCOPE','','CR-dependent ('+(r['Related CR / DEC'] or 'CR')[:40]+')'
    elif fin=='BLOCKED BY CLIENT DECISION': res,sev,note='BLOCKED','','client decision pending ('+(r['Related CR / DEC'] or 'CD')[:40]+')'
    elif fe.startswith('other WS') or fe.startswith('function: other'):
        res,sev,note='NOT TESTED','','matrix marks the FE aspect as owned by another workstream; no element-level UI check made'
    elif NEG.match(fe):
        res,sev,note='NOT TESTED','',f'matrix FE status "{fe[:40]}" (element absent/not implemented); not re-observed here; cannot pass'
    elif not rts:
        res,sev,note='NOT TESTED','','no route mapping for module "'+mod+'"'
    else:
        rr=[routes.get(x) for x in rts]
        missing=[x for x,y in zip(rts,rr) if not y or y['result']=='NOT TESTED']
        defs=[]
        for x,y in zip(rts,rr):
            if not y: continue
            for (did,dsev,dtxt) in y['defects']:
                if did=='FE-01' and not NAV.search(req): continue
                defs.append((did,dsev,x))
        ev=[f"{x}:{routes[x]['result'] if x in routes else 'n/a'}" for x in rts]
        if defs:
            sevs=sorted({d[1] for d in defs}); res='UI_FAIL'; sev=sevs[0]; note='open UI defect(s): '+', '.join(sorted({f'{d[0]}@{d[2]}' for d in defs}))
        elif missing and all(x in missing for x in rts):
            res,sev,note='NOT TESTED','','route(s) not reachable: '+', '.join(missing)
        elif SPECIAL.search(req):
            res,sev,note='UI_PARTIAL','','route(s) render clean; this specific capability (print/barcode/messaging/upload/permission) was not exercised element-level'
        elif fe.startswith(('P','Partial')) :
            res,sev,note='UI_PARTIAL','',f'route(s) render clean but matrix FE status is partial ("{fe[:40]}")'
        elif missing:
            res,sev,note='UI_PARTIAL','','part of the screens not reachable: '+', '.join(missing)
        elif FORMREQ.search(req) and not any(x in FORMS for x in rts):
            res,sev,note='UI_PARTIAL','','route(s) render clean; the related form/action was not exercised in this run'
        else:
            res,sev='UI_PASS',''
            ok,hit=located(req,rts)
            f=[f'{x}={FORMS[x]}' for x in rts if x in FORMS]
            if not ok:
                res='UI_PARTIAL'
            note=('rendered clean EN/AR at all swept widths (demo+real); no open route defect; element terms located: '+','.join(hit[:4]) if ok else 'route(s) clean but the requirement element was not located in rendered text/forms automatically')+('; form: '+'; '.join(f) if f else '')
    out.append({'id':key,'ui_result':res,'severity':sev,'evidence':' '.join(ev) if ev else 'route-results.json','note':note,'module':mod,'requirement':req[:90],'fe_status':fe[:50],'final_status':fin})
with open('/Users/salem/Desktop/projects/azzam-marin/docs/ASSESSMENT_2026-12-12/evidence/fe/fe-rows.csv','w',newline='',encoding='utf-8') as f:
    w=csv.writer(f); w.writerow(['id','ui_result','severity','evidence','note','module','requirement','matrix_fe_status','matrix_final_status'])
    for o in out: w.writerow([o['id'],o['ui_result'],o['severity'],o['evidence'],o['note'],o['module'],o['requirement'],o['fe_status'],o['final_status']])
c=collections.Counter(o['ui_result'] for o in out); print(len(out), c)
inscope=[o for o in out if o['ui_result'] not in ('OUT_OF_SCOPE','BLOCKED')]; print('in-scope',len(inscope),'UI_PASS',c['UI_PASS'])
print(collections.Counter(o['module'] for o in out if o['ui_result']=='UI_PASS'))
json.dump(out,open(D+'fe-rows.json','w'),indent=1,ensure_ascii=False)
