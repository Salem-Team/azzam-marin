import json,os,collections,sys,re
D='/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe/'
files=[f for f in ['results-demo-en.json','results-demo-ar.json','results-real.json','results-dyn.json','results-dyn2.json'] if os.path.exists(D+f)]
R=[]
for f in files:
    for x in json.load(open(D+f)): x['_src']=f; R.append(x)
BRAND={'Spare','Parts','Global','Trade','Developed','Rootk','Systems'}  # brand tagline + vendor credit
def errs(x): return [e for e in x.get('errors',[]) if 'dev-build.json' not in e]
def hyd(x): return [e for e in errs(x) if '418' in e or 'ydrat' in e or '423' in e or '425' in e]
def leaks(x): return [w for w in x.get('latinSample',[]) if w not in BRAND]
def issues(x):
    o=[]
    if x.get('status')!=200: o.append('http%s'%x.get('status'))
    if x.get('notFound'): o.append('notfound')
    if x.get('errorBoundary'): o.append('errorBoundary')
    if hyd(x): o.append('hydration')
    elif errs(x): o.append('consoleErr')
    if x.get('docOverflow',0)>2: o.append('docOverflow')
    if x.get('offscreen',0)>0: o.append('offscreen')
    if x.get('truncNum',0)>0: o.append('truncNum')
    exp='rtl' if x['lang']=='ar' else 'ltr'
    if x.get('dir')!=exp or x.get('lang')!=x['lang']: o.append('dir/lang')
    mob=x['width']<1024
    if mob and (not x.get('bottomNavVisible') or x.get('sidebarVisible')): o.append('mobileShell')
    if not mob and (x.get('bottomNavVisible') or not x.get('sidebarVisible')): o.append('desktopShell')
    if x.get('time24'): o.append('time24')
    if x['lang']=='ar' and leaks(x): o.append('arLeak')
    if x['lang']=='en' and x.get('arabicInEn'): o.append('arInEn')
    if x.get('orphans'): o.append('orphanGrid')
    if x.get('evalError'): o.append('evalErr')
    return o
out={'files':files,'loads':len(R)}
out['counts']=dict(collections.Counter(i for x in R for i in issues(x)))
out['dirCorrect']=sum(1 for x in R if 'dir/lang' not in issues(x))
by=collections.defaultdict(list)
import re as _re
pats=[l.strip() for l in open('/private/tmp/claude-501/s/427329593722/scratchpad/assess/routes.txt') if l.strip()]
pats=['/' if p=='page.tsx' else '/'+p for p in pats]
dynp=[p for p in pats if '[' in p]
def pat(route):
    if route in pats: return route
    for p in dynp:
        if _re.fullmatch(_re.sub(r'\\\[[^\]]+\\\]','[^/]+',_re.escape(p)), route): return p
    return route
for x in R: x['pattern']=pat(x['route']); by[x['pattern']].append(x)
# route-level: key by route pattern for dyn
out['perRoute']={}
for r,v in sorted(by.items()):
    c=collections.Counter(i for x in v for i in issues(x))
    s={}
    for i in c:
        ex=[x for x in v if i in issues(x)]
        s[i]={'n':c[i],'widths':sorted(set(f"{x['ws']}-{x['lang']}-{x['width']}" for x in ex))[:20]}
        smp=ex[0]
        if i=='truncNum': s[i]['sample']=list({t for x in ex for t in x.get('truncSamples',[])})[:6]
        if i=='arLeak': s[i]['sample']=list(collections.Counter(w for x in ex for w in leaks(x)).most_common(12))
        if i=='arInEn': s[i]['sample']=list({t for x in ex for t in x.get('arabicInEn',[])})[:6]
        if i in('hydration','consoleErr'): s[i]['sample']=list({e[:160] for x in ex for e in errs(x)})[:3]
        if i=='orphanGrid': s[i]['sample']=ex[0]['orphans'][:2]
        if i=='time24': s[i]['sample']=list({t for x in ex for t in x['time24']})[:4]
        if i=='offscreen': s[i]['sample']=list({t for x in ex for t in x.get('offSamples',[])})[:4]
        s[i]['shot']=next((x.get('shot') for x in ex if x.get('shot')),None)
    out['perRoute'][r]={'loads':len(v),'issues':s}
json.dump(out,open(D+'analysis.json','w'),indent=1,ensure_ascii=False)
print('loads',len(R),files); print(out['counts']); print('dirCorrect',out['dirCorrect'])
for r,v in out['perRoute'].items():
    if v['issues']: print(r, {k:(w['n'],w.get('sample')) for k,w in v['issues'].items()})
