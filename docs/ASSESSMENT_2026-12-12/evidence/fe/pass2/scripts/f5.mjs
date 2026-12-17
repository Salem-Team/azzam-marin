import {open,go,dlg,dump,combo,toasts,shot,OUT,fs,mainText,TXT,links} from "./lib.mjs";
const {b,ctx,p}=await open(OUT+"/state-s4.json");
await go(p,"/import-costs"); await p.locator("main").getByRole("button",{name:"New worksheet",exact:true}).first().click(); await p.waitForTimeout(800);
const d=dlg(p);
console.log("D0",await dump(p)); await d.locator("button[aria-haspopup=listbox]").first().click(); await p.waitForTimeout(500);
const o=p.locator("[role=option]:visible"); console.log("ship opts",await o.count(), (await o.allInnerTexts()).slice(0,4).map(s=>s.replace(/\n/g," / ").slice(0,60)));
const f=o.filter({hasText:/ISH-0012|ABCU/}); if(await f.count()) await f.first().click(); else await o.first().click(); await p.waitForTimeout(600);
console.log(await dump(p));
const amt=d.locator("input[aria-label=Amount], input[placeholder=Amount]").first(); await amt.fill("150");
await p.waitForTimeout(300); const sv=d.getByRole("button",{name:"Save & submit"}); console.log("submit disabled",await sv.isDisabled(), (await d.innerText()).match(/[^\n]*(Enter|Choose|Select|must|required)[^\n]*/g));
if(!(await sv.isDisabled())){ await sv.click(); await p.waitForTimeout(1300); const c=p.locator("[role=alertdialog]:visible"); if(await c.count()){ console.log("confirm",(await c.innerText()).slice(0,200)); await c.locator("button:visible").last().click(); await p.waitForTimeout(1000);} }
console.log("toasts",await toasts(p),p.url()); await shot(p,"ic-after-save");
await go(p,"/import-costs"); console.log("ic links",await links(p,"/import-costs/"));
await ctx.storageState({path:OUT+"/state-s5.json"}); await b.close();
