import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
const BASE="http://localhost:3499";
const b = await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}}); const p=await ctx.newPage();
for (const r of ["/dashboard","/items","/low-stock","/alerts","/exchange-rates","/warehouses","/customers"]) { await p.goto(BASE+r,{waitUntil:"load"}); await p.waitForTimeout(1500);
 console.log(r, await p.locator("main tbody tr:visible").count(), (await p.locator("main").innerText()).replace(/\s+/g," ").slice(0,300)); }
console.log(await p.evaluate(()=>Object.keys(localStorage).join(" ")));
await b.close();
