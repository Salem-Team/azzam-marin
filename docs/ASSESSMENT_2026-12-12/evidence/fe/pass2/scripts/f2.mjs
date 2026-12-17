import {open,go,dlg,dump,combo,toasts,shot,OUT,fs,mainText,TXT,links} from "./lib.mjs";
const {b,ctx,p}=await open(OUT+"/state-s1.json");
await go(p,"/purchase-invoices"); const L=await links(p,"/purchase-invoices/"); console.log("pi links",L);
await go(p,L[0]); console.log("record", (await mainText(p)).replace(/\s+/g," ").slice(0,500)); console.log("btns", await p.evaluate(()=>[...document.querySelectorAll("main button")].filter(x=>x.offsetParent).map(x=>(x.innerText||x.getAttribute("aria-label")||"").trim().slice(0,25)).filter(Boolean).slice(0,25)));
console.log("po links", await links(p,"/purchase-orders/")); await shot(p,"pi-record-draft");
const post=p.locator("main").getByRole("button",{name:/^Post/}).first(); if(await post.count()){ await post.click(); await p.waitForTimeout(900); const nd=await p.locator("[role=dialog]:visible, [role=alertdialog]:visible").count(); console.log("dialogs after post",nd, await toasts(p)); await shot(p,"pi-post-click"); if(nd){ console.log("postdlg",(await dlg(p).innerText()).replace(/\s+/g," ").slice(0,300)); await dlg(p).locator("button:visible").last().click(); } await p.waitForTimeout(1500); console.log("after post",await toasts(p)); }
console.log("status", (await mainText(p)).replace(/\s+/g," ").slice(0,300)); await shot(p,"pi-record-posted");
await go(p,"/goods-receipts"); await p.locator("main").getByRole("button",{name:"Receive goods",exact:true}).first().click(); await p.waitForTimeout(800); console.log("GR",await dump(p));
await ctx.storageState({path:OUT+"/state-s2.json"}); await b.close();
