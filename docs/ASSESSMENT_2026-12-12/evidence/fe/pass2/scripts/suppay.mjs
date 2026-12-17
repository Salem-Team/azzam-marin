import {open,go,dlg,toasts,OUT,mainText,links,confirmAny,shot} from "./lib.mjs";
const {b,p}=await open(OUT+"/state-s8.json");
await go(p,"/purchase-invoices/pi-0001"); await p.locator("main").getByRole("button",{name:"Pay supplier"}).first().click(); await p.waitForTimeout(800); await dlg(p).locator("button:visible").last().click(); await p.waitForTimeout(1200); await confirmAny(p); console.log(await toasts(p));
await go(p,"/receipts-payments"); const L=await links(p,"/receipts-payments/"); console.log(L);
for (const l of L) { const id=l.split("/").pop(); await go(p,"/supplier-payments/"+id); console.log(id,"->",new URL(p.url()).pathname+new URL(p.url()).search, "| dialog open:", await p.locator("[role=dialog]:visible").count(), "| highlighted/text:", (await mainText(p)).includes("PAY-0001"), (await p.evaluate(()=>document.querySelector("[aria-current=true], [data-highlighted], .ring-2")?.textContent?.slice(0,60)||null))); await shot(p,"supplier-payments-redirect"); }
await go(p,"/receipts-payments"); const kp=async()=>(await p.locator("main").innerText()).replace(/\s+/g," ").match(/Payments posted [^ ]+ [^ ]+ \d+ vouchers/)?.[0]; console.log("EGP view:",await kp()); await p.locator("button,[role=radio],[role=tab]").filter({hasText:/^USD$/}).first().click(); await p.waitForTimeout(800); console.log("USD view:",await kp()); await shot(p,"rp-kpi-usd");
await go(p,"/receipts-payments/rp-0001"); console.log("record:", (await mainText(p)).replace(/\s+/g," ").match(/(USD|EGP) [\d,.]+/g)?.slice(0,5));
await b.close();
