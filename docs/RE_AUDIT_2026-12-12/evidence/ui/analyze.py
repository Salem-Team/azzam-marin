import json,glob,collections,os
D='/private/tmp/claude-501/s/427329593722/scratchpad/audit/ui/'
R=[]
for f in ['sweep-results-en.json','sweep-results-ar.json','sweep-results-real.json','sweep-results-dyn.json']:
    if os.path.exists(D+f): R+=json.load(open(D+f))
if not os.path.exists(D+'sweep-results-en.json') and os.path.exists(D+'sweep-results.json'): R+=json.load(open(D+'sweep-results.json'))
def errs(x): return [e for e in x.get('errors',[]) if 'dev-build.json' not in e and 'status of 404' not in e]
def issues(x):
    out=[]
    if x.get('status')!=200: out.append('http%s'%x.get('status'))
    if x.get('notFound'): out.append('notfound')
    if errs(x): out.append('consoleErr')
    if x.get('docOverflow',0)>2: out.append('docOverflow')
    if x.get('offscreen',0)>0: out.append('offscreen')
    if x.get('truncNum',0)>0: out.append('truncNum')
    exp='rtl' if x['lang']=='ar' else 'ltr'
    if x.get('dir')!=exp: out.append('dir')
    
    if x['lang']=='ar' and x.get('latinCount',0)>8: out.append('latinInAR')
    if x.get('evalError'): out.append('evalErr')
    return out
print('loads',len(R))
c=collections.Counter(i for x in R for i in issues(x)); print(c)
print('404 console (dev-build) count', sum(1 for x in R if any('404' in e for e in x.get('errors',[]))))
by=collections.defaultdict(list)
for x in R: by[(x['ws'],x['route'])].append(x)
clean=[];dirty={}
for k,v in sorted(by.items()):
    iss=collections.Counter(i for x in v for i in issues(x))
    if iss: dirty[k]=dict(iss)
    else: clean.append(k)
print('route-sets',len(by),'clean',len(clean))
for k,v in dirty.items(): print(k,v)
json.dump({'clean':clean,'dirty':{f'{a}|{b}':v for (a,b),v in dirty.items()}},open(D+'analysis.json','w'),indent=1)
