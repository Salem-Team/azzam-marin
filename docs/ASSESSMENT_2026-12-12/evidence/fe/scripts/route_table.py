import json,collections
D='/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe/'
A=json.load(open(D+'analysis.json'))
pats=[l.strip() for l in open('/private/tmp/claude-501/s/427329593722/scratchpad/assess/routes.txt') if l.strip()]
pats=['/' if p=='page.tsx' else '/'+p for p in pats]
d1=json.load(open(D+'dynamic-discovered.json')); d2=json.load(open(D+'dynamic-discovered2.json'))
via={}
for k,v in d1['discovered'].items(): via[k]=('demo link',v)
for k,v in d2['newly'].items(): via.setdefault(k,('link after UI-created record',v))
RD={
 '/purchase-orders':[('UI-N02','P2','KPI labels/values ellipsis-truncated at 1024/1280 ("T o.", "U", "USD 0")')],
 '/reports/financial':[('UI-N02','P2','money truncated in report tiles at 1280/1440 ("USD 5…", "USD 4…")'),('UI-N08','P3','opening balances shown as +USD 100,000 net cash inflow')],
 '/sales-returns':[('UI-N03','P2','React #418 hydration error on every load (14/14)')],
 '/settings/company':[('UI-N03','P2','React #418 hydration error on every load (14/14)')],
 '/settings/hardware':[('UI-N03','P2','React #418 hydration error on every load (14/14)')],
 '/settings/users/[id]':[('UI-N03','P2','React #418 hydration error (1/6 loads, 768 EN)'),('FE-07','P3','orphaned half-width 5th KPI card at 375')],
 '/settings/backup':[('FE-07','P3','orphaned half-width 5th KPI card at 375'),('AM-63','P3','raw dataset keys (sales-invoices, items, suppliers…) shown in AR')],
 '/settings/cost-visibility':[('FE-07','P3','orphaned half-width 5th KPI card at 375')],
 '/reports/financial/ar-aging':[('FE-07','P3','orphaned half-width "90+" bucket card at 768/1024')],
 '/items':[('UI-N05','P3','item code/OEM line ellipsis-truncated in mobile cards at 375/430')],
 '/products':[('UI-N05','P3','item code/OEM line ellipsis-truncated in mobile cards at 375/430')],
 '/reports/inventory/items/[id]':[('AM-63','P3','raw reference "demo-opening:wh-main:item-eng-001" shown (and truncated at 375)')],
 '/stock-movements/[id]':[('AM-63','P3','raw reference "demo-opening:…" shown as document reference')],
 '/spare-parts/[id]':[('AM-63','P3','AR page shows English "Catalog spine for spare-part module." and "United States"')],
 '/receipts-payments':[('UI-N01','P2','list shows voucher amount rounded "USD 12" for 12.35 (record page shows USD 12.35)')],
 '/purchase-invoices':[('UI-N06','P3','grey placeholder bars under "No invoices in this period" look like data')],
 '/dashboard':[('AM-17','P2','KPI labelled "Net Profit"/"صافي الربح" for a gross figure'),('AM-54','P3','FX card lists USD history by date, "Last update 1 Jan 2026" without stale warning'),('UI-N07','P3','AR recent-operations doc numbers truncated ("…-037"); empty sales chart shows placeholder bars (real workspace)')],
}
for r in ['/sales-invoices','/customers','/suppliers','/import-shipments','/exchange-rates','/marine-engines','/cross-reference','/spare-parts','/alerts','/price-lists','/supplier-purchase-prices','/automatic-repricing']:
    RD.setdefault(r,[]).append(('FE-01','P2','row has cursor:pointer but clicking outside the first cell does nothing (stretched link confined to a position:relative cell)'))
direct={'/products/[partNumber]':'direct URL only: redirects to spare-part/item detail (works); no in-app link found',
 '/purchases/[id]':'legacy redirect to /purchase-invoices/[id]; no in-app link; demo has no purchase invoices',
 '/supplier-payments/[id]':'legacy redirect to /receipts-payments?rp=…; no in-app link',
 '/reports/inventory/periods/[key]':'renders by direct URL (2026-06); no in-app link found in demo; not swept',
 '/reports/purchasing-import/periods/[key]':'renders by direct URL (2026-06); no in-app link found in demo; not swept',
 '/purchase-invoices/[id]':'demo workspace has no purchase invoices; PI wizard not completed by automation',
 '/purchase-orders/[id]':'legacy PO archive empty in demo',
 '/goods-receipts/[id]':'needs a posted purchase document; none in demo',
 '/import-costs/[id]':'no worksheet in demo; not created',
 '/containers/[id]':'no costed container in demo',
 '/price-history/[id]':'price-history rows not rendered as links even after a repricing run',
 '/approvals/[id]':'no approval requests in demo',
 '/partners/[id]':'no partners in demo; add-partner dialog not completed by automation'}
rows=[]
for p in pats:
    pr=A['perRoute'].get(p)
    dyn='[' in p
    if pr: reach='yes (static)' if not dyn else f'yes ({via.get(p,("?",""))[0]}: {via.get(p,("",""))[1]})'
    else: reach='no — '+direct.get(p,'?')
    loads=pr['loads'] if pr else 0
    sweep_issues={k:v['n'] for k,v in pr['issues'].items()} if pr else {}
    defs=RD.get(p,[])
    if not pr: res='NOT TESTED'
    elif defs: res='FAIL'
    else: res='PASS'
    rows.append({'route':p,'dynamic':dyn,'reachable':reach,'loads':loads,'sweep_flags':sweep_issues,'defects':defs,'result':res})
json.dump(rows,open(D+'route-results.json','w'),indent=1,ensure_ascii=False)
c=collections.Counter(r['result'] for r in rows); print(c, len(rows))
print('benign flags on PASS routes:',[(r['route'],r['sweep_flags']) for r in rows if r['result']=='PASS' and r['sweep_flags']])
