import {open,go,dlg,toasts,shot,OUT,mainText,TXT,combo,links} from "./lib.mjs";
const {b,p}=await open(OUT+"/state-s8.json");
await go(p,"/containers"); await p.locator("main").getByRole("button",{name:"New shipment",exact:true}).first().click(); await p.waitForTimeout(800);
await combo(p,"Supplier","Yanmar"); const ins=dlg(p).locator(TXT); await ins.nth(0).fill("CSQU3054383"); await ins.nth(3).fill("MSC"); await ins.nth(5).fill("Busan"); await ins.nth(6).fill("Alexandria");
await combo(p,"Item",1); await dlg(p).locator("input[aria-label=Qty]").fill("4"); await dlg(p).locator("input[aria-label='Unit price (USD)']").fill("10");
await dlg(p).getByRole("button",{name:"Save shipment"}).click(); await p.waitForTimeout(1500); console.log("after create from /containers ->",new URL(p.url()).pathname, await toasts(p));
await go(p,"/containers"); const t=await mainText(p); console.log("list has CSQU",t.includes("CSQU"),"has ABCU",t.includes("ABCU"));
for (const tab of ["All","Received"]) { await p.locator("main button, main [role=tab]").filter({hasText:new RegExp("^"+tab)}).first().click().catch(()=>{}); await p.waitForTimeout(700); const tt=await mainText(p); console.log(tab,"CSQU",tt.includes("CSQU"),"ABCU",tt.includes("ABCU"), "containers links", await links(p,"/containers/")); }
const dr=p.getByRole("button",{name:"Select Date Range"}).first(); console.log("date filter label:", await dr.innerText().catch(()=>null));
await shot(p,"containers-after-create"); await b.close();
