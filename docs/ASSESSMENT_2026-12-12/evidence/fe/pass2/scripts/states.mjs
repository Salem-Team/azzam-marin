// States: loading (CDP throttling), error (corrupt key, missing id, quota), validation, disabled-with-reason.
import {open,go,dlg,dump,toasts,shot,OUT,fs,mainText,TXT,links,R,comboL,confirmAny,BASE,chromium} from "./lib.mjs";
const lang=process.argv[2]||"en"; const only=process.argv[3]; const state=OUT+"/"+(lang==="ar"?"state-s8-ar.json":"state-s8.json");
const res={}; const b=await chromium.launch();
async function ctxp(st=state){ const ctx=await b.newContext({viewport:{width:1440,height:900}, storageState: st}); const p=await ctx.newPage(); p.__errs=[]; p.on("pageerror",e=>p.__errs.push(String(e).slice(0,160))); p.on("console",m=>{if(m.type()==="error")p.__errs.push(m.text().slice(0,160))}); return {ctx,p}; }
async function T(k,fn){ if(only&&!k.startsWith(only)) return; const r={}; try{ await fn(r); }catch(e){ r.error=String(e).slice(0,200);} res[k]=r; console.log(k,JSON.stringify(r).slice(0,900)); }
const W=(ms)=>new Promise(r=>setTimeout(r,ms));

await T("loading", async r=>{ for (const route of ["/dashboard","/items","/sales-invoices","/suppliers","/purchase-invoices","/reports/financial"]) { const {ctx,p}=await ctxp(); const cdp=await ctx.newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate",{rate:20}); await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:400,downloadThroughput:50000,uploadThroughput:50000});
    await p.goto(BASE+route,{waitUntil:"commit"}); await p.waitForLoadState("domcontentloaded").catch(()=>{}); await W(300); const name=`load-${lang}${route.replace(/\//g,"_")}-early`; await p.screenshot({path:OUT+"/shots/"+name+".png"});
    const early=await p.evaluate(()=>({text:(document.querySelector("main")?.innerText||"").replace(/\s+/g," ").slice(0,160), skel:document.querySelectorAll("[class*=skeleton],[class*=animate-pulse],[aria-busy=true]").length, dir:document.documentElement.dir, lang:document.documentElement.lang}));
    await p.waitForLoadState("load",{timeout:90000}).catch(()=>{}); await W(2500); const late=await p.evaluate(()=>(document.querySelector("main")?.innerText||"").replace(/\s+/g," ").slice(0,100));
    r[route]={early, shot:"shots/"+name+".png", lateText:late}; await ctx.close(); } });

await T("missing-id", async r=>{ const {ctx,p}=await ctxp(); for (const u of ["/items/ITM-NOPE","/suppliers/sup-nope","/customers/cus-nope","/import-shipments/ish-nope","/quotations/qt-nope","/sales-returns/sr-nope","/purchase-invoices/pi-nope","/warehouses/wh-nope","/marine-engines/eng-nope","/stock-transfers/x-nope"]) { const resp=await p.goto(BASE+u,{waitUntil:"load"}); await W(1500); r[u]={status:resp.status(), text:(await mainText(p)).replace(/\s+/g," ").slice(0,90), back: await p.locator("main a[href^='/']").count()}; } await ctx.close(); });

await T("corrupt-key", async r=>{ for (const [key,route] of [["sales-invoices:v1","/sales-invoices"],["items:v1","/items"],["suppliers:v1","/suppliers"],["customers:v1","/customers"],["import-shipments:v1","/import-shipments"]]) { const {ctx,p}=await ctxp(); await p.goto(BASE+"/settings/backup",{waitUntil:"load"}); await W(800); await p.evaluate((k)=>localStorage.setItem("azzam-marine:demo-ws:"+k,"{corrupt json"),key); await p.goto(BASE+route,{waitUntil:"load"}); await W(1800);
    const t=(await mainText(p)).replace(/\s+/g," "); r[route]={rows:await p.locator("main tbody tr:visible, main a.am-record-row:visible").count(), banner:(t.match(/[^.]*(unreadable|quarantin|corrupt|could not be read|تعذر|تالف)[^.]*/i)||[])[0]?.slice(0,140)||null, errorBoundary:/Something went wrong|Application error/.test(t), errs:p.__errs.slice(0,2), head:t.slice(0,120)}; await p.screenshot({path:OUT+`/shots/corrupt-${lang}${route.replace(/\//g,"_")}.png`});
    // after: does backup page report quarantine?
    await p.goto(BASE+"/settings/backup",{waitUntil:"load"}); await W(1000); r[route].backupUnreadable=((await mainText(p)).match(/(Unreadable data|بيانات غير مقروءة)\s*\n?\s*(\d+)/)||[])[0]||null; await ctx.close(); } });

await T("quota", async r=>{ const {ctx,p}=await ctxp(); await p.goto(BASE+"/customers",{waitUntil:"load"}); await W(1200);
  r.filled=await p.evaluate(()=>{ let n=0; const chunk="x".repeat(1024*256); try{ for(let i=0;i<200;i++){ localStorage.setItem("zz-fill-"+i,chunk); n++; } }catch(e){ } try{ for(let i=0;i<400;i++){ localStorage.setItem("zz-fill-s"+i,"x".repeat(4096)); n++; } }catch(e){} return n; });
  await p.locator("main").getByRole("button",{name:R("New customer")}).first().click(); await W(700); const t=dlg(p).locator(TXT); await t.nth(0).fill("Quota Probe Customer With Long Name To Exceed"); await t.nth(1).fill("عميل حصة"); await dlg(p).locator("button:visible").last().click(); await W(1500);
  r.toasts=await toasts(p); r.dialogStill=await p.locator("[role=dialog]:visible").count(); r.pageErrors=p.__errs.slice(0,3); await p.screenshot({path:OUT+`/shots/quota-${lang}-customer-save.png`});
  await p.reload({waitUntil:"load"}); await W(1500); await p.locator("main input[type=search]").first().fill("Quota Probe"); await W(700); r.persistedAfterReload=(await mainText(p)).includes("Quota Probe"); await ctx.close(); });

await T("validation", async r=>{ const {ctx,p}=await ctxp();
  // SI negative qty and discount > line
  await go(p,"/sales-invoices"); await p.locator("main").getByRole("button",{name:R("New invoice")}).first().click(); await W(800); r.siItem=await comboL(p,"Item",1);
  const qn=async(l)=>{ for (const x of [l,...(JSON.parse(fs.readFileSync(OUT+"/tr.json","utf8"))[l]||[])]) { const e=dlg(p).locator(`input[aria-label="${x}"]`); if(await e.count()) return e.first(); } return null; };
  const qty=await qn("Qty"), price=await qn("Unit price"), disc=await qn("Discount");
  await qty.fill("-3"); await W(300); r.negQtyValue=await qty.inputValue(); r.negQty={saveDisabled: await dlg(p).getByRole("button",{name:R("Save draft")}).isDisabled(), msgs:(await dlg(p).innerText()).match(/[^\n]*(must|above|greater|positive|zero|يجب|أكبر)[^\n]*/gi)?.slice(0,3)};
  await qty.fill("1"); await price.fill("10"); await disc.fill("50"); await W(300); r.discGtLine={saveDisabled: await dlg(p).getByRole("button",{name:R("Save draft")}).isDisabled(), msgs:(await dlg(p).innerText()).match(/[^\n]*(discount|exceed|خصم|يتجاوز)[^\n]*/gi)?.slice(0,3)};
  const sv=dlg(p).getByRole("button",{name:R("Save draft")}); if(!(await sv.isDisabled())){ await sv.click(); await W(1200); r.discGtLine.afterSave={dialog:await p.locator("[role=dialog]:visible").count(), toasts:await toasts(p), url:new URL(p.url()).pathname}; }
  await p.screenshot({path:OUT+`/shots/val-${lang}-si-discount.png`});
  // FX zero / negative
  await go(p,"/exchange-rates"); await p.locator("main").getByRole("button",{name:R("Update rate")}).first().click(); await W(700); const fx=dlg(p).locator(TXT).first(); await fx.fill("-5"); await dlg(p).getByRole("button",{name:R("Save rate")}).click(); await W(800); r.fxNegative={dialogStill:await p.locator("[role=dialog]:visible").count(), msgs:(await dlg(p).innerText().catch(()=>"")).match(/[^\n]*(rate|valid|positive|السعر|صحيح)[^\n]*/gi)?.slice(0,3), value:await fx.inputValue().catch(()=>null)};
  const dt=dlg(p).locator("input[type=date]").first(); if(await dt.count()){ await fx.fill("49"); await dt.fill("2030-01-01"); await dlg(p).getByRole("button",{name:R("Save rate")}).click(); await W(900); r.fxFutureDate={dialogStill:await p.locator("[role=dialog]:visible").count(), text:(await p.locator("[role=dialog]:visible, [role=alertdialog]:visible").last().innerText().catch(()=>"")).replace(/\s+/g," ").slice(0,160), toasts:await toasts(p)}; await confirmAny(p); }
  await p.keyboard.press("Escape");
  // duplicate customer code
  await go(p,"/customers"); await p.locator("main").getByRole("button",{name:R("New customer")}).first().click(); await W(700); const t=dlg(p).locator(TXT); await t.nth(0).fill("Dup Code Probe"); await t.nth(1).fill("مكرر"); await t.nth(2).fill("CUS-ALEX"); await dlg(p).locator("button:visible").last().click(); await W(1200); r.dupCustomerCode={dialogStill:await p.locator("[role=dialog]:visible").count(), msgs:(await dlg(p).innerText().catch(()=>"")).match(/[^\n]*(already|exists|duplicate|unique|مستخدم|موجود)[^\n]*/gi)?.slice(0,3), toasts:await toasts(p)};
  await p.keyboard.press("Escape"); 
  // stock adjustment issue more than on-hand
  await go(p,"/stock-adjustments"); await p.locator("main").getByRole("button",{name:R("New operation")}).first().click(); await W(700); await dlg(p).locator("button[role=radio]").nth(1).click(); r.adjWh=await comboL(p,"Warehouse",1); r.adjItem=await comboL(p,"Item",1); const qq=await qn("Quantity"); await qq.fill("99999"); await dlg(p).locator("button:visible").last().click(); await W(1000); r.issueOverStock={dialogStill:await p.locator("[role=dialog]:visible").count(), msgs:(await dlg(p).innerText().catch(()=>"")).match(/[^\n]*(insufficient|available|exceed|on hand|غير كاف|المتاح)[^\n]*/gi)?.slice(0,3), toasts:await toasts(p)};
  await p.screenshot({path:OUT+`/shots/val-${lang}-issue-overstock.png`}); await ctx.close(); });

await T("disabled-reason", async r=>{ const {ctx,p}=await ctxp(); const out=[];
  for (const [route,btn] of [["/sales-invoices","New invoice"],["/receipts-payments","New receipt"],["/import-costs","New worksheet"],["/purchase-invoices",null],["/quotations",null],["/stock-transfers","New transfer"]]) { await go(p,route); if(btn){ await p.locator("main").getByRole("button",{name:R(btn)}).first().click(); await W(700); }
    const scope = btn? "[role=dialog]" : "main";
    const d=await p.evaluate((scope)=>{ const root=[...document.querySelectorAll(scope)].filter(x=>x.getBoundingClientRect().width>0).pop()||document.body; return [...root.querySelectorAll("button:disabled, button[aria-disabled=true]")].filter(x=>x.getBoundingClientRect().width>0).map(x=>{ const desc=x.getAttribute("aria-describedby"); return {label:(x.getAttribute("aria-label")||x.innerText||"").trim().slice(0,30), title:x.getAttribute("title")||x.parentElement?.getAttribute("title")||null, describedby: desc? (document.getElementById(desc)?.innerText||"").slice(0,60):null}; }); }, scope);
    out.push({route, disabled:d}); await p.keyboard.press("Escape"); }
  r.list=out; await ctx.close(); });

fs.writeFileSync(OUT+`/results-states-${lang}${only?"-"+only:""}.json`,JSON.stringify(res,null,1)); await b.close();
