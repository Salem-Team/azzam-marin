// Create-dialog accessibility + empty-submit validation, EN and AR (demo workspace), headless Playwright Chromium.
import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const SPECS=[["item","/items","New item"],["spare-part","/spare-parts","New spare part"],["supplier","/suppliers","New supplier"],["customer","/customers","New customer"],["quotation","/quotations","New quotation"],["sales-invoice","/sales-invoices","New invoice"],["sales-return","/sales-returns","New return"],["purchase-invoice","/purchase-invoices","New invoice"],["goods-receipt","/goods-receipts","Receive goods"],["stock-transfer","/stock-transfers","New transfer"],["stock-adjustment","/stock-adjustments","New operation"],["receipt-voucher","/receipts-payments","New receipt"],["payment-voucher","/receipts-payments","New payment"],["exchange-rate","/exchange-rates","Update rate"],["import-shipment","/import-shipments","New shipment"],["import-cost","/import-costs","New worksheet"]];
const b = await chromium.launch(); const res=[];
const idxMap={};
for (const lang of ["en","ar"]) {
  const ctx = await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/state-demo-${lang}.json`}); const p = await ctx.newPage();
  for (const [key,route,btn] of SPECS) {
    const r={key,route,lang}; const errs=[]; p.removeAllListeners("pageerror"); p.on("pageerror",e=>errs.push(String(e).slice(0,150)));
    try {
      await p.goto(BASE+route,{waitUntil:"load"}); await p.waitForTimeout(1300);
      const mainBtns = p.locator("main button");
      let idx;
      if (lang==="en") { idx = await p.evaluate((name)=>[...document.querySelectorAll("main button")].findIndex(x=>(x.innerText||"").trim()===name && x.offsetParent), btn); idxMap[key]=idx; } else idx = idxMap[key];
      const trig = mainBtns.nth(idx); r.trigger = (await trig.innerText()).trim();
      await trig.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(900);
      const dlg = p.locator("[role=dialog]:visible, [role=alertdialog]:visible").last();
      r.dialog = await dlg.count()>0;
      if (r.dialog) {
        r.ariaModal = await dlg.getAttribute("aria-modal");
        r.hasName = await dlg.evaluate(d=>!!(d.getAttribute("aria-label")|| (d.getAttribute("aria-labelledby") && document.getElementById(d.getAttribute("aria-labelledby"))?.innerText)));
        r.focusInsideOnOpen = await dlg.evaluate(d=>d.contains(document.activeElement));
        let escaped=0, outside=[]; let visibleRing=0, checked=0;
        for (let i=0;i<25;i++){ await p.keyboard.press("Tab"); const st=await dlg.evaluate(d=>{const a=document.activeElement; const cs=getComputedStyle(a); return {inside:d.contains(a), lbl:(a.getAttribute("aria-label")||a.innerText||a.tagName).trim().slice(0,30), ring: cs.outlineStyle!=="none"&&parseFloat(cs.outlineWidth)>0 || cs.boxShadow!=="none"}}); if(!st.inside){escaped++; outside.push(st.lbl);} else {checked++; if(st.ring) visibleRing++;} }
        for (let i=0;i<6;i++){ await p.keyboard.press("Shift+Tab"); const ins=await dlg.evaluate(d=>d.contains(document.activeElement)); if(!ins){escaped++;} }
        r.tabEscapes=escaped; r.tabOutsideSample=[...new Set(outside)].slice(0,3); r.focusRingVisible=`${visibleRing}/${checked}`;
        await p.keyboard.press("Escape"); await p.waitForTimeout(500);
        r.escapeCloses = (await p.locator("[role=dialog]:visible, [role=alertdialog]:visible").count())===0;
        if (!r.escapeCloses) { // maybe a discard-confirm appeared
          r.escapeDialogText = (await p.locator("[role=dialog]:visible, [role=alertdialog]:visible").last().innerText()).slice(0,120);
        }
        r.focusReturned = await trig.evaluate(t=>document.activeElement===t);
        // reopen and submit empty
        if (!r.escapeCloses) { await p.goto(BASE+route,{waitUntil:"load"}); await p.waitForTimeout(1200); }
        await mainBtns.nth(idx).click(); await p.waitForTimeout(800);
        const d2 = p.locator("[role=dialog]:visible").last();
        const last = d2.locator("button:visible").last();
        r.submitLabel=(await last.innerText()).trim(); r.submitDisabled = await last.isDisabled();
        if (!r.submitDisabled) { await last.click(); await p.waitForTimeout(800); }
        const v = await p.evaluate(()=>{const d=[...document.querySelectorAll("[role=dialog]")].filter(x=>x.getBoundingClientRect().width>0).pop(); if(!d) return {open:false};
          const alerts=[...d.querySelectorAll("[role=alert],[aria-live],.text-destructive,[class*=danger],[class*=error],[id$=-error]")].map(x=>x.innerText.trim()).filter(Boolean);
          return {open:true, invalid:d.querySelectorAll("[aria-invalid=true]").length, messages:[...new Set(alerts)].slice(0,6).map(s=>s.slice(0,90))}; });
        Object.assign(r, {afterEmptySubmit:v});
        // latin leak in AR dialog
        if (lang==="ar") r.dialogLatin = await d2.evaluate(d=>{const t=d.innerText; return [...new Set((t.match(/\b[A-Za-z][a-z]{3,}\b/g)||[]))].slice(0,15)}).catch(()=>null);
        r.shot=`shots/dlg-${lang}-${key}.png`; await p.screenshot({path:OUT+"/"+r.shot});
      }
    } catch(e){ r.error=String(e).slice(0,200); }
    r.pageErrors=errs; res.push(r); console.log(JSON.stringify(r));
  }
  await ctx.close();
}
fs.writeFileSync(OUT+"/results-dialogs.json",JSON.stringify(res,null,1)); await b.close();
