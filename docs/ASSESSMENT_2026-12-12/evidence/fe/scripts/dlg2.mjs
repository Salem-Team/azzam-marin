import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const res={};
for (const lang of ["en","ar"]) { const ctx=await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-${lang}.json`}); const p=await ctx.newPage();
 for (const [r,btn,idx] of [["/suppliers","New supplier"],["/customers","New customer"],["/receipts-payments","New receipt"]]) {
  await p.goto(BASE+r,{waitUntil:"load"}); await p.waitForTimeout(1300);
  const i = await p.evaluate((name)=>[...document.querySelectorAll("main button")].findIndex(x=>(x.textContent||"").trim()===name), btn);
  const en_i = lang==="en"? i : res[`en${r}`]?.idx; await p.locator("main button").nth(en_i).click(); await p.waitForTimeout(800);
  const d=p.locator("[role=dialog]:visible").last(); const last=d.locator("button:visible").last(); const dis=await last.isDisabled(); if(!dis) { await last.click(); await p.waitForTimeout(800); }
  const v=await p.evaluate(()=>{const d=[...document.querySelectorAll("[role=dialog]")].filter(x=>x.getBoundingClientRect().width>0).pop(); if(!d) return {open:false}; const m=[...d.querySelectorAll("[role=alert],[aria-live],[id$=-error],[class*=danger],[class*=error]")].map(x=>(x.textContent||"").trim()).filter(Boolean); return {open:true, invalid:d.querySelectorAll("[aria-invalid=true]").length, messages:[...new Set(m)].slice(0,6), hint:(d.textContent||"").match(/(Choose|Select|Enter|required|مطلوب|اختر|أدخل)[^.]{0,40}/g)?.slice(0,4)}; });
  res[`${lang}${r}`]={idx:en_i, submit:(await last.textContent()).trim(), disabled:dis, ...v}; await p.screenshot({path:OUT+`/shots/dlg-${lang}-${r.slice(1)}-empty.png`}); console.log(lang,r,JSON.stringify(res[`${lang}${r}`])); }
 await ctx.close(); }
fs.writeFileSync(OUT+"/results-dialogs2.json",JSON.stringify(res,null,1)); await b.close();
