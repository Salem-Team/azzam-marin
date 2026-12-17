import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-en.json`, acceptDownloads:true}); const p=await ctx.newPage(); const res={};
fs.mkdirSync(OUT+"/downloads",{recursive:true});
for (const [route,q] of [["/items","Filter"],["/spare-parts","Filter"],["/suppliers","Marine"],["/customers","Red"],["/sales-invoices","Yanmar"],["/import-shipments","Maersk"],["/exchange-rates",""],["/stock-movements","Battery"],["/purchase-invoices",""],["/quotations",""]]) { const r={q};
  try { await p.goto(BASE+route,{waitUntil:"load"}); await p.waitForTimeout(1300); if(q){ await p.locator("main input[type=search]").first().fill(q); await p.waitForTimeout(900);} 
  r.shown=await p.locator("main").innerText().then(t=>(t.match(/(\d+) of (\d+)|(\d+) results?|(\d+) نتيجة/)||[])[0]||null); r.rows=await p.locator("main tbody tr:visible").count();
  const btn=p.locator("main").getByRole("button",{name:"Export",exact:true}).first(); r.disabled=await btn.isDisabled();
  if(!r.disabled){ const [dl]=await Promise.all([p.waitForEvent("download",{timeout:5000}).catch(()=>null), btn.click()]); let d=dl;
    if(!d){ await p.waitForTimeout(400); r.menu=await p.evaluate(()=>[...document.querySelectorAll("[role=menuitem],[role=menu] button,[role=menuitemradio]")].filter(x=>x.getBoundingClientRect().width>0).map(x=>(x.textContent||"").trim().slice(0,30))); const mi=p.locator("[role=menuitem]:visible").filter({hasText:/CSV/i}).first(); if(await mi.count()){ [d]=await Promise.all([p.waitForEvent("download",{timeout:5000}).catch(()=>null), mi.click()]); } }
    if(d){ const path=OUT+"/downloads/"+route.replace(/\//g,"_")+"-"+d.suggestedFilename(); await d.saveAs(path); r.file=d.suggestedFilename(); const buf=fs.readFileSync(path); r.bom=buf[0]===0xEF&&buf[1]===0xBB; const t=buf.toString("utf8"); r.dataLines=t.trim().split(/\r?\n/).length-1; if(q) r.allMatchQuery=t.split(/\r?\n/).slice(1).filter(l=>l.trim()).every(l=>l.toLowerCase().includes(q.toLowerCase())); }
  }
  r.toast=await p.evaluate(()=>[...document.querySelectorAll("[role=status]")].filter(x=>x.getBoundingClientRect().width>0).map(x=>(x.textContent||"").trim().slice(0,80)).filter(t=>!t.startsWith("Demo")));
  } catch(e){ r.error=String(e).slice(0,200); }
  res[route]=r; console.log(route, JSON.stringify(r)); }
fs.writeFileSync(OUT+"/results-export.json",JSON.stringify(res,null,1)); await b.close();
