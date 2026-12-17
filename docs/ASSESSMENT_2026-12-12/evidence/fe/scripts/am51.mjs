import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx=await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-en.json`}); const p=await ctx.newPage();
await p.goto(BASE+"/exchange-rates",{waitUntil:"load"}); await p.waitForTimeout(1300);
const t=p.locator("main").getByRole("button",{name:"Update rate",exact:true}).first(); await t.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(700);
const seq=[]; for(let i=0;i<16;i++){ await p.keyboard.press("Tab"); const s=await p.evaluate(()=>{const a=document.activeElement; const d=[...document.querySelectorAll("[role=dialog]")].filter(x=>x.getBoundingClientRect().width>0).pop(); return (d&&d.contains(a)?"IN ":"OUT ")+(a.getAttribute("aria-label")||a.innerText||a.tagName).trim().replace(/\s+/g," ").slice(0,30)}); seq.push(s); if(s.startsWith("OUT")){ await p.screenshot({path:OUT+"/shots/am51-focus-outside-dialog.png"}); break; } }
console.log(JSON.stringify(seq));
await p.keyboard.press("Escape"); await p.waitForTimeout(400); console.log("focus after close:", await p.evaluate(()=>document.activeElement.tagName+" "+(document.activeElement.innerText||"").slice(0,20)));
await b.close();
