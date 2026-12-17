import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-en.json`}); const p = await ctx.newPage();
for (const [r,btn] of [["/sales-invoices","New invoice"],["/stock-adjustments","New operation"],["/items","New item"],["/suppliers","New supplier"]]) {
await p.goto(BASE+r,{waitUntil:"load"}); await p.waitForTimeout(1300);
await p.locator("main").getByRole("button",{name:btn,exact:true}).first().click(); await p.waitForTimeout(900);
console.log("##",r, await p.evaluate(()=>{const d=[...document.querySelectorAll("[role=dialog]")].filter(x=>x.getBoundingClientRect().width>0).pop();
 return [...d.querySelectorAll("button,input,[role=combobox],[role=radio]")].filter(x=>x.getBoundingClientRect().width>0).map(x=>`${x.tagName}|role=${x.getAttribute("role")}|aria=${x.getAttribute("aria-label")}|haspopup=${x.getAttribute("aria-haspopup")}|id=${x.id}|ph=${x.placeholder||""}|t=${(x.innerText||"").trim().slice(0,25).replace(/\n/g,"/")}`).join("\n")}));
}
await b.close();
