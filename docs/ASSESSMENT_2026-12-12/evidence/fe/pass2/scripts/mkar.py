import json,urllib.parse,sys
src,dst=sys.argv[1],sys.argv[2]
s=json.load(open(src)); pref=json.dumps({"version":1,"locale":"ar","theme":"light","sidebarCollapsed":False,"expandedGroups":[]},separators=(',',':'))
for o in s['origins']:
  for kv in o['localStorage']:
    if kv['name']=='azzam-marine:preferences:v1': kv['value']=pref
    if kv['name']=='azzam-marine-erp.locale': kv['value']='ar'
s['cookies']=[c for c in s['cookies'] if c['name']!='azzam-marine-preferences']+[{"name":"azzam-marine-preferences","value":urllib.parse.quote(pref),"domain":"localhost","path":"/","expires":-1,"httpOnly":False,"secure":False,"sameSite":"Lax"}]
json.dump(s,open(dst,'w'))
