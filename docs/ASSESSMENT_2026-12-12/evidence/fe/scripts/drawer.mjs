import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const res={};
const onScreen = async (p)=>p.evaluate(()=>[...document.querySelectorAll("[role=dialog]")].some(d=>{const r=d.getBoundingClientRect(); const cs=getComputedStyle(d); return r.width>0&&r.right>4&&r.left<innerWidth-4&&cs.visibility!=="hidden"&&!d.closest("[inert],[aria-hidden=true]");}));
for (const lang of ["en","ar"]) for (const w of [375,768]) { const ctx=await b.newContext({viewport:{width:w,height:812}, storageState: OUT+`/state-demo-${lang}.json`}); const p=await ctx.newPage(); const r={};
  try { await p.goto(BASE+"/dashboard",{waitUntil:"load"}); await p.waitForTimeout(1300);
  const more=p.locator("nav ul.grid-cols-6 button[aria-expanded]"); r.moreLabel=await more.getAttribute("aria-label");
  await more.click(); await p.waitForTimeout(600); const d=p.locator("[role=dialog]:visible").last(); r.open=await d.count()>0; r.modal=await d.getAttribute("aria-modal"); r.focusInside=await d.evaluate(x=>x.contains(document.activeElement)); r.onScreenOpen=await onScreen(p); let ins=0; for(let i=0;i<12;i++){ await p.keyboard.press("Tab"); if(await d.evaluate(x=>x.contains(document.activeElement))) ins++; } r.tabInside=ins+"/12";
  await p.keyboard.press("Escape"); await p.waitForTimeout(600); r.escCloses=!(await onScreen(p));
  // top-bar menu button also opens drawer
  const menu=p.locator("header button[aria-label='Open navigation menu'], header button[aria-label='فتح قائمة التنقل']").first(); r.menuBtn=await menu.count(); if(r.menuBtn){ await menu.click(); await p.waitForTimeout(600); r.menuOpens=await onScreen(p); await p.keyboard.press("Escape"); await p.waitForTimeout(500);} 
  await more.click(); await p.waitForTimeout(600); const d2=p.locator("[role=dialog]:visible").last(); const g=d2.locator("button[aria-expanded=false]").first(); r.group=(await g.innerText()).trim(); await g.click(); await p.waitForTimeout(500);
  const link=d2.locator("a[href='/items']:visible").first(); r.itemsLinkVisible=await link.count(); await link.click(); await p.waitForTimeout(1500); r.landed=new URL(p.url()).pathname; r.closedAfterNav=!(await onScreen(p));
  r.bottomNavStill=await p.locator("nav ul.grid-cols-6").isVisible(); r.activeTab=await p.locator("nav ul.grid-cols-6 a[aria-current=page]").innerText().catch(()=>null);
  await p.screenshot({path:OUT+`/shots/int-${lang}-${w}-drawer-after-nav.png`}); } catch(e){ r.error=String(e).slice(0,200); }
  res[`${lang}-${w}`]=r; console.log(lang,w,JSON.stringify(r)); await ctx.close(); }
fs.writeFileSync(OUT+"/results-drawer.json",JSON.stringify(res,null,1)); await b.close();
