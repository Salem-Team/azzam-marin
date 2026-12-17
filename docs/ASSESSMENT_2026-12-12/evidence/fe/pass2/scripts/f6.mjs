import {open,go,dlg,dump,combo,toasts,shot,OUT,fs,mainText,TXT,links} from "./lib.mjs";
const {b,ctx,p}=await open(OUT+"/state-s5.json");
const btns=async()=>p.evaluate(()=>[...document.querySelectorAll("main button")].filter(x=>x.offsetParent&&!x.disabled).map(x=>(x.innerText||x.getAttribute("aria-label")||"").trim().replace(/\s+/g," ").slice(0,30)).filter(Boolean).slice(0,20));
await go(p,"/import-costs/ic-0001"); console.log("status",(await mainText(p)).replace(/\s+/g," ").slice(0,250)); console.log("btns",await btns());
for (const name of [/^Submit/,/^Approve$|^Approve worksheet|^Approve/,/Apply to catalog|Approve to catalog|Post to catalog|catalog/i]) {
  const bt=p.locator("main button").filter({hasText:name}).first(); if(!(await bt.count())){ console.log("no btn",String(name)); continue; }
  console.log("click",(await bt.innerText()).trim()); await bt.click(); await p.waitForTimeout(900);
  const nd=await p.locator("[role=dialog]:visible, [role=alertdialog]:visible").count(); if(nd){ console.log(" dlg",(await dlg(p).innerText()).replace(/\s+/g," ").slice(0,250)); await dlg(p).locator("button:visible").last().click(); await p.waitForTimeout(1200);} console.log(" toasts",await toasts(p)); console.log(" btns",await btns());
}
await shot(p,"ic-record-final"); console.log("status",(await mainText(p)).replace(/\s+/g," ").slice(0,250));
await go(p,"/containers"); console.log("container links",await links(p,"/containers/")); console.log((await mainText(p)).replace(/\s+/g," ").slice(0,300));
await ctx.storageState({path:OUT+"/state-s6.json"}); await b.close();
