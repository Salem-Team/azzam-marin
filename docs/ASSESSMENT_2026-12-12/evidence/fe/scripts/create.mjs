// Valid-create flows (demo workspace, EN unless noted), headless Playwright Chromium.
import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const lang = process.argv[2]||"en"; const only = process.argv[3];
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-${lang}.json`}); const p = await ctx.newPage();
const res=[]; let errs=[]; p.on("pageerror",e=>errs.push(String(e).slice(0,150))); p.on("console",m=>{if(m.type()==="error")errs.push(m.text().slice(0,150))});
const dlg = () => p.locator("[role=dialog]:visible").last();
async function field(label){ // input by label text within dialog
  const d=dlg(); let l=d.getByLabel(label,{exact:false}).first(); if(await l.count()) return l;
  return d.locator(`xpath=.//*[normalize-space(text())='${label}' or starts-with(normalize-space(text()),'${label}')]/following::input[1]`).first();
}
async function pickCombo(trigText, optIdx=0){ const d=dlg(); await d.locator(`button[aria-haspopup=listbox][aria-label="${trigText}"]`).last().click(); await p.waitForTimeout(500);
  const opts=p.locator("[role=option]:visible"); const n=await opts.count(); if(!n) return "no-options"; const t=(await opts.nth(Math.min(optIdx,n-1)).innerText()).trim().slice(0,60); await opts.nth(Math.min(optIdx,n-1)).click(); await p.waitForTimeout(400); return t; }
async function toasts(){ return p.evaluate(()=>[...document.querySelectorAll("[role=status]")].filter(x=>x.getBoundingClientRect().width>0).map(x=>x.innerText.trim().replace(/\s+/g," ").slice(0,120))); }
async function confirmIfAny(){ await p.waitForTimeout(600); const c=p.locator("[role=alertdialog]:visible, [role=dialog]:visible"); const n=await c.count(); if(n>0){ const last=c.last(); const txt=(await last.innerText()).slice(0,200); const btn=last.locator("button:visible").last(); const bl=(await btn.innerText()).trim(); return {txt,bl,btn}; } return null; }
async function run(key, fn){ if(only && only!==key) return; errs=[]; const r={key,lang}; try { await fn(r); } catch(e){ r.error=String(e).slice(0,250);} r.errors=errs.filter(e=>!/dev-build/.test(e)); r.shot=`shots/create-${lang}-${key}.png`; await p.screenshot({path:OUT+"/"+r.shot}); res.push(r); console.log(JSON.stringify(r)); }
const go = async (route)=>{ await p.goto(BASE+route,{waitUntil:"load"}); await p.waitForTimeout(1300); };
const tag = "FEP"+Date.now().toString().slice(-5);

await run("supplier", async r=>{ await go("/suppliers"); await p.locator("main").getByRole("button",{name:"New supplier",exact:true}).first().click(); await p.waitForTimeout(700);
  await dlg().locator("input:not([type=file]):not([type=checkbox]):not([type=tel]):not([type=email]):not([type=url]):not([type=date]):not([type=search])").first().fill(tag+" Supplier"); await dlg().locator("input[type=tel]").first().fill("+20 100 555 0101"); await dlg().locator("input[type=email]").first().fill("probe@example.com");
  await dlg().getByRole("button",{name:"Save supplier"}).click(); await p.waitForTimeout(1200); r.toasts=await toasts(); r.dialogClosed=(await p.locator("[role=dialog]:visible").count())===0;
  await p.locator("main input[type=search]").first().fill(tag); await p.waitForTimeout(800); r.listed = (await p.locator("main").innerText()).includes(tag+" Supplier");
  const a = p.locator(`main a:has-text("${tag} Supplier")`).first(); if (await a.count()) { await a.click(); await p.waitForTimeout(1500); r.recordUrl=new URL(p.url()).pathname; r.recordShowsName=(await p.locator("main").innerText()).includes(tag); } });

await run("customer", async r=>{ await go("/customers"); await p.locator("main").getByRole("button",{name:"New customer",exact:true}).first().click(); await p.waitForTimeout(700);
  await (await field("Name (English)")).fill(tag+" Customer"); await (await field("Name (Arabic)")).fill("عميل اختبار "+tag);
  await dlg().getByRole("button",{name:"Save customer"}).click(); await p.waitForTimeout(1200); r.toasts=await toasts(); r.dialogClosed=(await p.locator("[role=dialog]:visible").count())===0;
  await p.locator("main input[type=search]").first().fill(tag); await p.waitForTimeout(800); r.listed=(await p.locator("main").innerText()).includes(tag+" Customer");
  const a = p.locator(`main a:has-text("${tag} Customer")`).first(); if (await a.count()) { await a.click(); await p.waitForTimeout(1500); r.recordUrl=new URL(p.url()).pathname; r.recordShowsName=(await p.locator("main").innerText()).includes(tag);} });

await run("exchange-rate", async r=>{ await go("/exchange-rates"); await p.locator("main").getByRole("button",{name:"Update rate",exact:true}).first().click(); await p.waitForTimeout(700);
  await (await field("EGP per 1 USD")).fill("51.37"); await (await field("Notes")).fill(tag);
  await dlg().getByRole("button",{name:"Save rate"}).click(); const c=await confirmIfAny(); if(c){ r.confirm=c.txt.replace(/\s+/g," ").slice(0,160); r.confirmBtn=c.bl; await c.btn.click(); await p.waitForTimeout(1000);} r.toasts=await toasts();
  r.listed=(await p.locator("main").innerText()).includes("51.37"); });

await run("receipt-voucher", async r=>{ await go("/receipts-payments"); await p.locator("main").getByRole("button",{name:"New receipt",exact:true}).first().click(); await p.waitForTimeout(800);
  await (await field("Amount")).fill("12.35"); const save = dlg().getByRole("button",{name:"Save"}).last(); r.saveDisabled=await save.isDisabled(); if(!r.saveDisabled){ await save.click(); const c=await confirmIfAny(); if(c && /Post|Save|Confirm|Create/i.test(c.bl)){ r.confirm=c.txt.replace(/\s+/g," ").slice(0,160); await c.btn.click(); await p.waitForTimeout(1000);} }
  r.toasts=await toasts(); r.dialogClosed=(await p.locator("[role=dialog]:visible").count())===0; await go("/receipts-payments"); const t=await p.locator("main").innerText(); r.listed=t.includes("12.35"); r.listedRounded=t.includes("USD 12")&&!t.includes("12.35"); });

await run("stock-adjustment", async r=>{ await go("/stock-adjustments"); await p.locator("main").getByRole("button",{name:"New operation",exact:true}).first().click(); await p.waitForTimeout(800);
  await dlg().locator("button[role=radio]").first().click(); r.wh=await pickCombo("Warehouse"); r.item=await pickCombo("Item",1);
  await (await field("Quantity")).fill("2"); await (await field("Reason / notes")).fill(tag); await dlg().getByRole("button",{name:"Post operation"}).click();
  const c=await confirmIfAny(); if(c && c.bl && !/Cancel/i.test(c.bl)){ r.confirm=c.txt.replace(/\s+/g," ").slice(0,160); r.confirmBtn=c.bl; await c.btn.click(); await p.waitForTimeout(1200);} r.toasts=await toasts(); await go("/stock-adjustments"); r.listed=(await p.locator("main").innerText()).includes(tag); });

await run("sales-invoice", async r=>{ await go("/sales-invoices"); await p.locator("main").getByRole("button",{name:"New invoice",exact:true}).first().click(); await p.waitForTimeout(900);
  r.item=await pickCombo("Item",1);
  await (await field("Qty")).fill("3"); const up=await field("Unit price"); await up.fill("17.55"); await p.waitForTimeout(400);
  r.dialogTotalText=(await dlg().innerText()).match(/(USD|EGP)\s?[\d,]+(\.\d+)?/g)?.slice(-4);
  const save=dlg().getByRole("button",{name:"Save draft"}); r.saveDisabled=await save.isDisabled(); if(!r.saveDisabled){ await save.click(); await p.waitForTimeout(2000);} r.toasts=await toasts(); r.url=new URL(p.url()).pathname;
  const t=await p.locator("main").innerText(); r.recordMoney=[...new Set(t.match(/(USD|EGP)\s?[\d,]+(\.\d+)?/g)||[])].slice(0,10); r.has5265 = t.includes("52.65"); r.has1755=t.includes("17.55"); });

await run("item", async r=>{ await go("/items"); await p.locator("main").getByRole("button",{name:"New item",exact:true}).first().click(); await p.waitForTimeout(800);
  const ti=dlg().locator("input:not([type=file]):not([type=checkbox]):not([type=tel]):not([type=email]):not([type=url]):not([type=date]):not([type=search])"); r.skuReadonly=await ti.nth(0).evaluate(x=>x.readOnly||x.disabled); r.sku=await ti.nth(0).inputValue(); await ti.nth(1).fill("صنف اختبار "+tag); await ti.nth(2).fill(tag+" Item");
  const steps=[]; for(let i=0;i<6;i++){ const btn=dlg().locator("button:visible").last(); const t=(await btn.innerText()).trim(); steps.push(t+(await btn.isDisabled()?"[dis]":"")); if(await btn.isDisabled()) { r.stuckMsgs=(await dlg().innerText()).match(/[^\n]*(required|Required|must|Enter|Choose)[^\n]*/g)?.slice(0,5); break;} await btn.click(); await p.waitForTimeout(700); if((await p.locator("[role=dialog]:visible").count())===0) break; }
  r.steps=steps; r.toasts=await toasts(); r.dialogClosed=(await p.locator("[role=dialog]:visible").count())===0;
  await go("/items"); await p.locator("main input[type=search]").first().fill(r.sku||tag); await p.waitForTimeout(800); r.listed=(await p.locator("main").innerText()).includes(tag); });

fs.writeFileSync(OUT+`/results-create-${lang}${only?"-"+only:""}.json`,JSON.stringify(res,null,1)); await b.close();
