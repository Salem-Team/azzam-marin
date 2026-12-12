import {open,go,dlg,dump,combo,toasts,shot,OUT,fs,mainText,TXT,links} from "./lib.mjs";
const {b,ctx,p}=await open(OUT+"/state-s2.json");
await go(p,"/goods-receipts"); await p.locator("main").getByRole("button",{name:"Receive goods",exact:true}).first().click(); await p.waitForTimeout(800);
console.log("doc",await combo(p,"Purchase document *",1)); console.log("wh",await combo(p,"Receiving warehouse *","WH-MAIN")); await p.waitForTimeout(500);
console.log("GR2",await dump(p)); await shot(p,"gr-form");
await dlg(p).getByRole("button",{name:"Post receipt"}).click(); await p.waitForTimeout(1000);
let nd=await p.locator("[role=dialog]:visible, [role=alertdialog]:visible").count(); console.log("after post dialogs",nd,(nd? (await dlg(p).innerText()).replace(/\s+/g," ").slice(0,300):""), await toasts(p));
if(nd && /confirm|Post/i.test(await dlg(p).locator("button:visible").last().innerText())) { await dlg(p).locator("button:visible").last().click(); await p.waitForTimeout(1200); console.log("after confirm", await toasts(p)); }
await go(p,"/goods-receipts"); console.log("gr links",await links(p,"/goods-receipts/"));
await ctx.storageState({path:OUT+"/state-s3.json"}); await b.close();
