import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-en.json`}); const p = await ctx.newPage();
for (const r of process.argv.slice(2)) { await p.goto(BASE+r,{waitUntil:"load"}); await p.waitForTimeout(1500);
 console.log("##",r, JSON.stringify(await p.evaluate(()=>{const m=document.querySelector("main"); const a=[...m.querySelectorAll("a[href^='/']")].map(x=>x.getAttribute("href")); const rows=m.querySelectorAll("tbody tr").length; const empty=(m.innerText.match(/No [a-z ]+(yet|found|match)[^\n]*/gi)||[]).slice(0,3); return {rows, empty, anchors:[...new Set(a)].slice(0,15)}})));}
await b.close();
