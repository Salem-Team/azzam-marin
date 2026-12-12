import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-en.json`, acceptDownloads:true}); const p=await ctx.newPage(); const res={};
for (const [route,q] of [["/suppliers","Marine"],["/customers","Red"],["/spare-parts","Filter"]]) { const r={q};
  await p.goto(BASE+route,{waitUntil:"load"}); await p.waitForTimeout(1300); await p.locator("main input[type=search]").first().fill(q); await p.waitForTimeout(900);
  r.shown=await p.locator("main").innerText().then(t=>(t.match(/(\d+) of (\d+)/)||[])[0]||null); r.rows=await p.locator("main tbody tr:visible").count();
  await p.locator("main").getByRole("button",{name:"Export",exact:true}).first().click(); await p.waitForTimeout(400);
  const mi=p.locator("[role=menuitem]:visible").filter({hasText:/Excel/}).first(); const [d]=await Promise.all([p.waitForEvent("download",{timeout:6000}).catch(()=>null), mi.click()]);
  if(d){ const path=OUT+"/downloads/"+route.replace(/\//g,"_")+"-"+d.suggestedFilename(); await d.saveAs(path); r.file=d.suggestedFilename(); r.path=path; }
  res[route]=r; console.log(route, JSON.stringify(r)); }
fs.writeFileSync(OUT+"/results-export3.json",JSON.stringify(res,null,1)); await b.close();
