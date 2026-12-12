// Create additional records through the UI (demo workspace) so more record routes become reachable via real links.
import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+(process.argv[2]||`/state-demo-en.json`)}); const p = await ctx.newPage();
const dlg = () => p.locator("[role=dialog]:visible").last();
const go = async (route)=>{ await p.goto(BASE+route,{waitUntil:"load"}); await p.waitForTimeout(1300); };
async function pickCombo(label, idx=1){ await dlg().locator(`button[aria-haspopup=listbox][aria-label="${label}"]`).last().click(); await p.waitForTimeout(500); const o=p.locator("[role=option]:visible"); const n=await o.count(); if(!n) return "none"; const t=(await o.nth(Math.min(idx,n-1)).innerText()).slice(0,40); await o.nth(Math.min(idx,n-1)).click(); await p.waitForTimeout(400); return t; }
const lbl = (l)=>dlg().locator(`[aria-label="${l}"]`).first();
const out={};
async function step(k,fn){ try{ out[k]=await fn()||"ok"; }catch(e){ out[k]="ERR "+String(e).slice(0,200); } await p.screenshot({path:OUT+`/shots/seed-${k}.png`}); console.log(k, JSON.stringify(out[k]).slice(0,400)); }
async function dumpDialog(){ return p.evaluate(()=>{const d=[...document.querySelectorAll("[role=dialog]")].filter(x=>x.getBoundingClientRect().width>0).pop(); if(!d) return null; return [...d.querySelectorAll("button,input,select,textarea")].filter(x=>x.getBoundingClientRect().width>0).map(x=>`${x.tagName}|${x.getAttribute("aria-label")||""}|${x.getAttribute("aria-haspopup")||""}|${(x.innerText||x.placeholder||"").trim().slice(0,20).replace(/\n/g,"/")}`).join(" ;; ")}); }
const mainBtn = (n)=>p.locator("main").getByRole("button",{name:n,exact:true}).first();
const lastBtn = async ()=>{ const x=dlg().locator("button:visible").last(); return x; };
async function confirmLoop(){ for(let i=0;i<2;i++){ await p.waitForTimeout(700); const c=p.locator("[role=alertdialog]:visible"); if(await c.count()){ await c.last().locator("button:visible").last().click(); } } }

async function pickText(label, re){ await dlg().locator(`button[aria-haspopup=listbox][aria-label="${label}"]`).last().click(); await p.waitForTimeout(500); const o=p.locator("[role=option]:visible").filter({hasText:re}); if(!(await o.count())) { await p.keyboard.press("Escape"); return "none"; } await o.first().click(); await p.waitForTimeout(400); return "ok"; }
await step("transfer", async()=>{ await go("/stock-transfers"); await mainBtn("New transfer").click(); await p.waitForTimeout(800); const f=await pickText("From warehouse *",/WH-MAIN/); const t=await pickText("To warehouse *",/WH-NEW/); const it=await pickCombo("Item",1); await lbl("Qty").fill("1"); await dlg().getByRole("button",{name:"Post transfer"}).click(); await confirmLoop(); await go("/stock-transfers"); return {f,t,it,links:await p.evaluate(()=>[...new Set([...document.querySelectorAll("main a[href^='/stock-transfers/']")].map(a=>a.getAttribute("href")))].slice(0,3))}; });
await step("pi", async()=>{ await go("/purchase-invoices"); await mainBtn("New invoice").click(); await p.waitForTimeout(800); const log=[];
  for(let i=0;i<6;i++){ if(!(await p.locator("[role=dialog]:visible").count())) break;
    const combos=dlg().locator("button[aria-haspopup=listbox]:visible"); const nc=await combos.count();
    for(let j=0;j<nc;j++){ const c=combos.nth(j); const txt=(await c.innerText()).trim(); if(txt==="—"||txt===""||/^Item$/.test(txt)){ await c.click(); await p.waitForTimeout(400); const o=p.locator("[role=option]:visible"); const n=await o.count(); if(n>1) await o.nth(1).click(); else if(n) await o.first().click(); else await p.keyboard.press("Escape"); await p.waitForTimeout(300);} }
    for (const l of ["Qty","Quantity","Unit cost","Unit price","Cost"]) { const x=dlg().locator(`input[aria-label="${l}"]:visible`); const n=await x.count(); for(let k=0;k<n;k++){ const v=await x.nth(k).inputValue(); if(!v||v==="0") await x.nth(k).fill(l.startsWith("Q")?"2":"10.25"); } }
    const lb=await lastBtn(); const t=(await lb.innerText()).trim(); log.push(t+(await lb.isDisabled()?"[dis]":"")); if(await lb.isDisabled()) { log.push((await dlg().innerText()).match(/[^\n]*(Choose|Select|Enter|must|required)[^\n]*/gi)?.slice(0,4)); break; }
    await lb.click(); await p.waitForTimeout(900); await confirmLoop(); }
  const url=p.url(); await go("/purchase-invoices"); return {log,url,links:await p.evaluate(()=>[...new Set([...document.querySelectorAll("main a[href^='/purchase-invoices/'],main a[href^='/purchase-orders/']")].map(a=>a.getAttribute("href")))].slice(0,4))}; });
await ctx.storageState({path:OUT+"/state-demo-seeded3-en.json"});
fs.writeFileSync(OUT+"/results-seedmore3.json", JSON.stringify(out,null,1));
await b.close();
