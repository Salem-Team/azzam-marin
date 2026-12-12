import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-seeded3-en.json`}); const p = await ctx.newPage();
const res={}; const errs=[]; p.on("pageerror",e=>errs.push(String(e).slice(0,140)));
for (const u of ["/products/CAT-1R0750","/products/ITM-0004","/purchases/pi-0001","/supplier-payments/rp-0001","/reports/inventory/periods/2026-06","/reports/purchasing-import/periods/2026-06","/containers/MSCU1234567","/price-history/ph-0001","/purchase-invoices/pi-0001","/approvals/apq-0001"]) {
  errs.length=0; const r=await p.goto(BASE+u,{waitUntil:"load"}).catch(e=>null); await p.waitForTimeout(1800);
  res[u]={status:r?.status(), landed:new URL(p.url()).pathname+new URL(p.url()).search, h1:(await p.locator("h1").first().innerText().catch(()=>"")).slice(0,60), text:(await p.locator("main").innerText().catch(()=>"")).slice(0,140).replace(/\n/g," | "), errs:[...errs]};
  console.log(u, JSON.stringify(res[u]));
}
fs.writeFileSync(OUT+"/results-legacy.json",JSON.stringify(res,null,1)); await b.close();
