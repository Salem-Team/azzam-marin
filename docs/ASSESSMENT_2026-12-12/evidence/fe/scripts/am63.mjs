import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-ar.json`}); const p = await ctx.newPage();
const res={};
for (const r of ["/import-shipments/ish-ref-008","/items/ITM-0004","/spare-parts/sp-006","/suppliers/sup-yanmar","/warehouses","/warehouses/wh-main","/exchange-rates","/exchange-rates/fx-001","/reports/inventory/items/item-eng-001","/stock-movements/stm-9-mxk8x6j0","/settings/backup","/settings/company","/settings/languages","/dashboard","/customers/cus-alexandria-marine"]) {
  await p.goto(BASE+r,{waitUntil:"load"}); await p.waitForTimeout(1500);
  // click through tabs to expose content
  const t = await p.evaluate(()=>{ const txt=document.querySelector("main").innerText; const words=[...new Set((txt.match(/[A-Za-z][A-Za-z:\-_.]{2,}/g)||[]))]; return {words:words.slice(0,60), checks:{catalogSpine:/Catalog spine/.test(txt), unitedStates:/United States/.test(txt), demoOpening:/demo-opening:/.test(txt), system:/\bsystem\b/.test(txt), itemUnitCost:/\b(Unit cost|Allocated|Weight)\b/.test(txt)}}; });
  res[r]=t; await p.screenshot({path:OUT+`/shots/am63-ar${r.replace(/\//g,"_")}.png`});
}
fs.writeFileSync(OUT+"/results-am63.json",JSON.stringify(res,null,1)); for (const [k,v] of Object.entries(res)) console.log(k, JSON.stringify(v.checks), v.words.join(" ").slice(0,500));
await b.close();
