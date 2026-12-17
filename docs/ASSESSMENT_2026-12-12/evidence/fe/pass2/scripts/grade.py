import csv,re,json,collections
EV='/Users/salem/Desktop/projects/azzam-marin/docs/ASSESSMENT_2026-12-12/evidence/fe'
rows=list(csv.DictReader(open(EV+'/fe-rows.csv')))
# Functions exercised end-to-end in the UI in BOTH EN and AR during pass 2 (or pass1 EN + pass2 AR), with the visible result checked.
# (regex over id+module+requirement, evidence, extra open-defect id or None)
EX=[
 (r'Suppliers.*(Manage suppliers|\| Name$|\| Phone$|Email)', 'supplier create/edit/deactivate/delete EN+AR (results-life-*.json, results-life3-*.json)', 'FE-01'),
 (r'TA-02-05-02', 'supplier CRUD EN+AR', 'FE-01'),
 (r'Customers.*(manage customers|Integrated profile|\| Name$)', 'customer create/edit/delete EN+AR (results-life*-*.json)', 'FE-01'),
 (r'TA-02-03-01', 'customer CRUD EN+AR', 'FE-01'),
 (r'Warehouses.*Manage several', 'warehouse create EN+AR (results-life-*.json warehouse-create)', None),
 (r'(TA-05-03|TA-02-02-04)', 'stock receipt adjustment EN (pass1) + AR (results-ar6.json adjustment); movement appears', None),
 (r'(TA-05-05|TA-02-02-05)', 'stock issue via SI post EN+AR (results-life2-*.json si-post); over-stock issue rejected EN+AR', None),
 (r'(TA-05-06|TA-02-02-06)', 'transfer EN (pass1) + AR (results-ar6.json transfer)', None),
 (r'(TA-05-08|TA-02-02-07)', 'stocktake create→count→complete→submit→approve→post EN+AR (results-life3-*.json)', None),
 (r'(TA-05-10|TA-02-02-10)', 'stock-movements search/export/drill EN+AR; new movement from AR adjustment visible', None),
 (r'(TA-05-04|TA-02-02-03)', 'GR posted EN+AR, record reached (/goods-receipts/gr-0001)', None),
 (r'Quotations.*(create quotation|Create quotation|Add items|Calculate totals)|TA-02-03-02', 'quotation create→send→accept→convert EN+AR; total 2x17.55=35.10 checked', None),
 (r'(TA-09-00|TA-09-02-01|TA-02-03-03|TA-09-02-04)', 'SI create→post (cash) / cancel EN+AR (results-life*-*.json)', 'FE-01'),
 (r'(TA-02-03-04|TA-09-03-0[1-5])', 'sales return create→post EN+AR (results-en6-return.json, results-ar6-return.json)', 'UI-N03'),
 (r'(TA-02-05-06|AUD-IMP-02|TA-33-01|TA-33-02|TA-33-07|AUD-IMP-07|AUD-IMP-08|AUD-IMP-09|TA-06-03-02|TA-02-05-07|AUD-IMP-11)', 'import-cost worksheet create→submit→approve&apply→post to stock EN+AR; landed 205+150=355, 35.50/unit checked', None),
 (r'TA-06-02-0[1-4]|TA-06-02-07|TA-02-05-05', 'shipment create (container no., carrier, ports) + stage update EN+AR; container stage move EN+AR', 'FE-01'),
 (r'(TA-28-03|TA-28-02)', 'FX update EN (pass1) + AR save (results-ar6.json fx-save); validation EN+AR', 'FE-01'),
 (r'(TA-30-01|TA-30-02|AUD-PRC-04|AUD-PRC-05|AUD-PRC-06)', 'bulk +5% create→preview→confirm&apply EN+AR; 17.50→18.38 checked in price history', None),
 (r'TA-31-01|TA-31-02[abc]|TA-31-03[abd]|TA-31-04[ab]', 'price-history detail reached; old 17.50/new 18.38/+5.0%/user/time/source bulk checked EN+AR', 'FE-01'),
]
NEWDEF={ # new pass-2 defects by route (applies to rows whose evidence mentions the route)
 '/receipts-payments':'FE-11', '/approvals':'FE-14', '/purchase-invoices':'FE-01', '/partners':'FE-01', '/price-history':'FE-01'}
out=[]; changes=collections.Counter()
for r in rows:
    key=f"{r['id']} | {r['module']} | {r['requirement']}"
    v1=r['ui_result']; ev=r['evidence']
    hit=None
    for rx,e,d in EX:
        if re.search(rx,key): hit=(e,d); break
    routes=re.findall(r'(/[\w\-\[\]/]+):',ev)
    nd=[NEWDEF[x] for x in routes if x in NEWDEF]
    if v1 in('OUT_OF_SCOPE','BLOCKED'):
        res,exd,note=v1,'no',r['note']
    elif v1=='UI_FAIL':
        res,exd=('UI_FAIL','yes' if hit else 'no'); note='open UI defect(s) from pass 1 remain on this frozen snapshot: '+r['note'][:160]+((' | exercised: '+hit[0]) if hit else '')
    elif hit:
        dd=[x for x in ([hit[1]] if hit[1] else [])+nd if x]
        # FE-01 only applies when the row's list route is affected
        if False and not any(x in ev for x in ['/suppliers:','/customers:','/sales-invoices:','/import-shipments:','/exchange-rates:','/price-history:','/purchase-invoices:']): dd=[x for x in dd if x!='FE-01']
        if 'FE-01' in dd and not re.search(r'manage|profile|Full sales|issue|historical log|Integrated',r['requirement'],re.I): dd=[x for x in dd if x!='FE-01']
        if re.search(r'TA-31-01',r['id']): dd.append('FE-17')
        if False: dd=[x for x in dd if x!='UI-N03']
        dd=sorted(set(dd))
        if dd: res='UI_FAIL'; note='exercised EN+AR: '+hit[0]+'; open UI defect: '+','.join(dd)
        else: res='UI_PASS'; note='exercised EN+AR: '+hit[0]
        exd='yes'
    else:
        exd='no'
        if v1=='UI_PASS': res='UI_PARTIAL'; note='NOT_EXERCISED: renders and keyword located, but this specific function/value was not exercised or value-checked in EN+AR'
        elif v1=='NOT TESTED' and any(x in ev for x in ['NOT TESTED']) : res='UI_PARTIAL'; note='NOT_EXERCISED: route now reached and swept (pass 2) but function not exercised'
        else: res=v1; note=(r['note'][:200] or 'NOT_EXERCISED')
    changes[(v1,res)]+=1
    out.append({'id':r['id'],'ui_result':res,'exercised':exd,'evidence':ev+(' | pass2: '+hit[0] if hit else ''),'note':note})
with open(EV+'/pass2/fe-rows-v2.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=['id','ui_result','exercised','evidence','note']); w.writeheader(); w.writerows(out)
c=collections.Counter(o['ui_result'] for o in out); print('v2',dict(c)); print('exercised yes',sum(o['exercised']=='yes' for o in out))
for k,v in sorted(changes.items()): print(k,v)
json.dump({'v2':dict(c),'transitions':{f'{a}->{b}':v for (a,b),v in changes.items()}},open(EV+'/pass2/results/fe-rows-v2-summary.json','w'),indent=1)
