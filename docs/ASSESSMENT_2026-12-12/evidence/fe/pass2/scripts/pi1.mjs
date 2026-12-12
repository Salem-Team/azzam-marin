import {open,go,dlg,dump,combo,toasts,shot,OUT,fs,mainText,TXT} from "./lib.mjs";
const {b,ctx,p}=await open(OUT+"/state-demo-en.json");
await go(p,"/purchase-invoices"); await p.locator("main").getByRole("button",{name:"New invoice",exact:true}).first().click(); await p.waitForTimeout(900);
await dlg(p).getByRole("button",{name:/^Direct invoice/}).click(); 
console.log("sup",await combo(p,"Supplier *","Yanmar")); console.log("wh",await combo(p,"Warehouse *","WH-MAIN"));
const cont=()=>dlg(p).getByRole("button",{name:/^(Continue|Next)$/}).last();
await cont().click(); await p.waitForTimeout(700); console.log("S2",await dump(p));
await dlg(p).getByRole("button",{name:/^On account/}).click(); await p.waitForTimeout(300); await dlg(p).locator(TXT).first().fill("SUP-INV-P2-001");
await cont().click(); await p.waitForTimeout(700); console.log("onacct state", await dlg(p).getByRole("button",{name:/^On account/}).evaluate(x=>[x.getAttribute("aria-checked"),x.getAttribute("aria-pressed"),x.getAttribute("role"),x.className.slice(0,80)])); console.log("treas",await combo(p,"Treasury account",1)); await cont().click(); await p.waitForTimeout(700); console.log("msgs2",(await dlg(p).innerText()).match(/[^\n]*(Choose|Select|Enter|must|required|Required)[^\n]*/g)); console.log("msgs",(await dlg(p).innerText()).match(/[^\n]*(Choose|Select|Enter|must|required|Required)[^\n]*/g)); console.log("S3",await dump(p)); await shot(p,"pi-s3");
console.log("item",await combo(p,"Item",1)); const ins=dlg(p).locator(TXT); await ins.nth(0).fill("4"); await ins.nth(1).fill("12.35"); await p.waitForTimeout(300);
await cont().click(); await p.waitForTimeout(800); console.log("S4",await dump(p)); console.log("review",(await dlg(p).innerText()).replace(/\s+/g," ").slice(0,700)); await shot(p,"pi-s4");
const fin=dlg(p).locator("button:visible").last(); console.log("final btn",(await fin.innerText()).trim()); await fin.click(); await p.waitForTimeout(1500);
const c=p.locator("[role=alertdialog]:visible"); if(await c.count()){ console.log("confirm",(await c.innerText()).slice(0,200)); await c.locator("button:visible").last().click(); await p.waitForTimeout(1200);} 
console.log("toasts",await toasts(p),"url",p.url()); await shot(p,"pi-after-save");
await ctx.storageState({path:OUT+"/state-s1.json"});
await b.close();
