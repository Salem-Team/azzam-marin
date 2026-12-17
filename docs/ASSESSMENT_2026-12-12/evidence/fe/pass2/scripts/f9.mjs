import {open,go,dlg,dump,combo,toasts,shot,OUT,fs,mainText,TXT,links} from "./lib.mjs";
const {b,ctx,p}=await open(OUT+"/state-s7.json");
await go(p,"/partners"); await p.locator("main").getByRole("button",{name:"Add partner",exact:true}).first().click(); await p.waitForTimeout(800);
let ins=dlg(p).locator(TXT+":not([disabled])"); await ins.nth(0).fill("FE Probe Partner"); await ins.nth(1).fill("شريك اختبار"); await dlg(p).locator("input[type=tel]").fill("+20 100 222 3333");
await dlg(p).getByRole("button",{name:"Save",exact:true}).click(); await p.waitForTimeout(1200); console.log("partner", await p.locator("[role=dialog]:visible").count(), await toasts(p));
await go(p,"/partners"); console.log("partner links",await links(p,"/partners/"));
// bulk update create + apply
await go(p,"/bulk-price-updates"); await p.locator("main").getByRole("button",{name:"New bulk update",exact:true}).first().click(); await p.waitForTimeout(800);
for(let i=0;i<6;i++){ if(!(await p.locator("[role=dialog]:visible").count())) break; const lb=dlg(p).locator("button:visible").last(); const t=(await lb.innerText()).trim(); if(await lb.isDisabled()){ const x=dlg(p).locator(TXT+":visible"); if(await x.count()) await x.first().fill("5"); } await lb.click(); await p.waitForTimeout(700); }
await go(p,"/bulk-price-updates"); const B=await links(p,"/bulk-price-updates/"); console.log("bulk",B);
if(B[0]){ await go(p,B[0]); const ap=p.locator("main button").filter({hasText:/Confirm & apply/}).first(); if(await ap.count()){ await ap.click(); await p.waitForTimeout(700); await dlg(p).locator("button:visible").last().click(); await p.waitForTimeout(1200); console.log("applied",await toasts(p)); } }
await go(p,"/price-history"); console.log("ph rows",await p.locator("main tbody tr:visible").count(),"links",await links(p,"/price-history/")); console.log((await mainText(p)).replace(/\s+/g," ").slice(0,400)); await shot(p,"price-history-after-apply");
await ctx.storageState({path:OUT+"/state-s8.json"}); await b.close();
