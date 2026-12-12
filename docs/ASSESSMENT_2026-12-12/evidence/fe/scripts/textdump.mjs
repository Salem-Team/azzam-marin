import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const rr=JSON.parse(fs.readFileSync(OUT+"/route-results.json","utf8"));
const d1=JSON.parse(fs.readFileSync(OUT+"/dynamic-discovered.json","utf8")).discovered; const d2=JSON.parse(fs.readFileSync(OUT+"/dynamic-discovered2.json","utf8")).newly;
const conc={...d1,...d2};
const b = await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-seeded3-en.json`}); const p=await ctx.newPage(); const T={};
for (const r of rr) { if (r.result==="NOT TESTED") continue; const url = r.dynamic? conc[r.route] : r.route; if(!url) continue;
  await p.goto(BASE+url,{waitUntil:"load"}); await p.waitForTimeout(1200); let t=await p.locator("main").innerText().catch(()=>"");
  // click through tabs (role=tab) to expose tab content
  const tabs=p.locator("main [role=tab]"); const n=Math.min(await tabs.count(),10); for(let i=0;i<n;i++){ await tabs.nth(i).click().catch(()=>{}); await p.waitForTimeout(350); t+="\n"+await p.locator("main").innerText().catch(()=>""); }
  T[r.route]=t; }
const forms={"/items":"New item","/spare-parts":"New spare part","/suppliers":"New supplier","/customers":"New customer","/quotations":"New quotation","/sales-invoices":"New invoice","/sales-returns":"New return","/purchase-invoices":"New invoice","/goods-receipts":"Receive goods","/stock-transfers":"New transfer","/stock-adjustments":"New operation","/receipts-payments":"New receipt","/exchange-rates":"Update rate","/import-shipments":"New shipment","/import-costs":"New worksheet","/stocktaking":"New stocktaking","/bulk-price-updates":"New bulk update","/fiscal-years":"New fiscal year","/marine-engines":"New engine","/warehouses":"Add warehouse","/cross-reference":"New reference","/cashboxes":"New cashbox","/bank-accounts":"New account"};
for (const [r,btn] of Object.entries(forms)) { try { await p.goto(BASE+r,{waitUntil:"load"}); await p.waitForTimeout(1200); const bt=p.locator("main").getByRole("button",{name:btn,exact:true}).first(); if(!(await bt.count())) continue; await bt.click(); await p.waitForTimeout(800); const d=p.locator("[role=dialog]:visible").last(); let t=await d.innerText(); 
  // walk wizard steps
  for(let i=0;i<5;i++){ const st=d.locator("button[aria-label^='"+(i+2)+".']"); if(await st.count()){ await st.click().catch(()=>{}); await p.waitForTimeout(300); t+="\n"+await d.innerText(); } }
  T["FORM:"+r]=t; } catch(e){} }
fs.writeFileSync(OUT+"/route-texts.json",JSON.stringify(T)); console.log(Object.keys(T).length); await b.close();
