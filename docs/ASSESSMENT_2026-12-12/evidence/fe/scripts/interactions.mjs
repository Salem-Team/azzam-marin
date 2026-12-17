// Interaction checks (headless Playwright Chromium, demo workspace unless noted).
import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const only = process.argv[2];
const b = await chromium.launch(); const res={};
async function mk(lang="en", w=1440, state){ const ctx=await b.newContext({viewport:{width:w,height:w<768?812:900}, storageState: state||OUT+`/state-demo-${lang}.json`, acceptDownloads:true}); const p=await ctx.newPage(); p.__errs=[]; p.on("pageerror",e=>p.__errs.push(String(e).slice(0,150))); return {ctx,p}; }
const go = async (p,route)=>{ await p.goto(BASE+route,{waitUntil:"load"}); await p.waitForTimeout(1300); };
async function T(k, fn){ if(only && !k.startsWith(only)) return; const r={}; try{ await fn(r); }catch(e){ r.error=String(e).slice(0,250); } res[k]=r; console.log(k, JSON.stringify(r).slice(0,900)); }
const vdlg = (p)=>p.locator("[role=dialog]:visible").last();

for (const lang of ["en","ar"]) {
await T(`mobile-drawer-${lang}`, async r=>{ const {ctx,p}=await mk(lang,375); await go(p,"/dashboard");
  const nav=p.locator("nav[aria-label='Primary'], nav[aria-label='التنقل الرئيسي']").filter({has:p.locator("ul.grid")}); r.bottomNav=await nav.count();
  r.bottomLabels=await nav.locator("li").evaluateAll(ls=>ls.map(l=>{const s=l.querySelector("span.truncate, span"); return s? (s.innerText+(s.scrollWidth>s.clientWidth+1?"[TRUNC]":"")):""}));
  await nav.locator("button[aria-expanded]").click(); await p.waitForTimeout(700);
  const d=vdlg(p); r.drawerOpen=await d.count()>0; r.drawerModal=r.drawerOpen? await d.getAttribute("aria-modal"):null; r.drawerLinks=r.drawerOpen? await d.locator("a[href^='/']").count():0;
  r.drawerSide = r.drawerOpen? await d.evaluate(x=>{const b=x.getBoundingClientRect(); return b.left<5?"left":(b.right>innerWidth-5?"right":"other")}):null;
  await p.screenshot({path:OUT+`/shots/int-${lang}-375-drawer.png`});
  // expand groups if collapsed: click a group button then a link
  const link=d.locator("a[href='/customers']"); if(!(await link.count())){ const g=d.locator("button[aria-expanded=false]"); const n=await g.count(); for(let i=0;i<n;i++) await g.nth(i).click().catch(()=>{}); await p.waitForTimeout(400);} r.drawerLinksExpanded=await d.locator("a[href^='/']").count();
  await d.locator("a[href='/customers']").first().click(); await p.waitForTimeout(1200); r.navigatedTo=new URL(p.url()).pathname; r.drawerClosedAfterNav=(await p.locator("[role=dialog]:visible").count())===0;
  await nav.locator("button[aria-expanded]").click(); await p.waitForTimeout(500); await p.keyboard.press("Escape"); await p.waitForTimeout(500); r.escapeCloses=(await p.locator("[role=dialog]:visible").count())===0;
  await ctx.close(); });
}

await T("global-search-en", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/dashboard");
  const trig=p.locator("header").getByText("Search item / part number / supplier…").first(); const inp=p.locator("header input").first();
  if(await inp.count()){ await inp.click(); } else await trig.click(); await p.waitForTimeout(500);
  const box = p.locator("[role=dialog]:visible input, header input, [role=combobox]").first(); await box.fill("Yanmar"); await p.waitForTimeout(1000);
  r.results=await p.evaluate(()=>[...document.querySelectorAll("[role=option], [role=dialog] a, [role=listbox] a")].filter(x=>x.getBoundingClientRect().width>0).map(x=>(x.innerText||"").trim().replace(/\s+/g," ").slice(0,60)).slice(0,8));
  await p.screenshot({path:OUT+"/shots/int-en-global-search.png"});
  const first=p.locator("[role=option]:visible, [role=dialog]:visible a").first(); if(await first.count()){ await first.click(); await p.waitForTimeout(1300); r.navigatedTo=new URL(p.url()).pathname; }
  await go(p,"/dashboard"); await p.keyboard.press("Control+k"); await p.waitForTimeout(500); r.ctrlK=await p.evaluate(()=>document.activeElement?.tagName+":"+(document.activeElement?.getAttribute("placeholder")||""));
  await ctx.close(); });
await T("global-search-ar", async r=>{ const {ctx,p}=await mk("ar"); await go(p,"/dashboard"); const inp=p.locator("header input").first(); if(await inp.count()) await inp.click(); else await p.locator("header button").first().click(); await p.waitForTimeout(400);
  const box = p.locator("[role=dialog]:visible input, header input").first(); await box.fill("يانمار"); await p.waitForTimeout(1000);
  r.results=await p.evaluate(()=>[...document.querySelectorAll("[role=option], [role=dialog] a, [role=listbox] a")].filter(x=>x.getBoundingClientRect().width>0).map(x=>(x.innerText||"").trim().replace(/\s+/g," ").slice(0,60)).slice(0,6));
  await p.screenshot({path:OUT+"/shots/int-ar-global-search.png"}); await ctx.close(); });

for (const lang of ["en","ar"]) await T(`items-list-${lang}`, async r=>{ const {ctx,p}=await mk(lang); await go(p,"/items");
  const count=async()=>p.locator("main tbody tr").count(); r.rows0=await count(); r.pager=await p.locator("main").getByText(/\d+\s*(results|نتيجة|نتائج)/).first().innerText().catch(()=>null);
  const s=p.locator("main input[type=search]").first(); await s.fill("Mercury"); await p.waitForTimeout(800); r.rowsSearch=await count(); r.searchRowText=(await p.locator("main tbody tr").first().innerText().catch(()=>"")).replace(/\s+/g," ").slice(0,80);
  await s.fill("zzzz-nothing"); await p.waitForTimeout(800); r.emptySearchText=(await p.locator("main").innerText()).match(/No [^\n]{0,60}|لا [^\n]{0,60}/)?.[0]; await s.fill(""); await p.waitForTimeout(600);
  // pagination
  const next=p.locator("main").getByRole("button",{name:/^(Next|التالي)$/}).first(); r.nextEnabled= await next.count()? !(await next.isDisabled()):null;
  const firstRowBefore=(await p.locator("main tbody tr").first().innerText()).slice(0,30); if(r.nextEnabled){ await next.click(); await p.waitForTimeout(600); r.page2FirstRow=(await p.locator("main tbody tr").first().innerText()).slice(0,30); r.paginationChanges = r.page2FirstRow!==firstRowBefore; }
  // sort: click a sortable column header
  await go(p,"/items"); const th=p.locator("main thead th button, main thead th[aria-sort]").first(); r.sortableHeaders=await p.locator("main thead th button, main thead th[aria-sort]").count();
  if(r.sortableHeaders){ const before=await p.locator("main tbody tr td:nth-child(3)").allInnerTexts(); await th.click(); await p.waitForTimeout(600); const after=await p.locator("main tbody tr td:nth-child(3)").allInnerTexts(); r.sortChanged=JSON.stringify(before)!==JSON.stringify(after); r.ariaSort=await p.locator("main thead th[aria-sort]").evaluateAll(x=>x.map(t=>t.getAttribute("aria-sort"))); }
  // Sort control (select/menu)
  const sortBtn=p.locator("main").getByRole("button",{name:/^(Sort|ترتيب)/}).first(); if(await sortBtn.count()){ await sortBtn.click(); await p.waitForTimeout(400); r.sortMenu=await p.evaluate(()=>[...document.querySelectorAll("[role=menuitem],[role=option],[role=menuitemradio]")].filter(x=>x.getBoundingClientRect().width>0).map(x=>x.innerText.trim()).slice(0,8)); await p.keyboard.press("Escape"); }
  // filter: status chip
  const chip=p.locator("main").getByRole("button",{name:/^(Below minimum|أقل من الحد)/}).first(); if(await chip.count()){ await chip.click(); await p.waitForTimeout(700); r.rowsBelowMin=await count(); }
  await p.screenshot({path:OUT+`/shots/int-${lang}-items-list.png`}); await ctx.close(); });

await T("export-items-filtered", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/items"); await p.locator("main input[type=search]").first().fill("Filter"); await p.waitForTimeout(800); r.visibleRows=await p.locator("main tbody tr").count(); r.visibleCount=await p.locator("main").getByText(/\d+ results?/).first().innerText().catch(()=>null);
  const exp=p.locator("main").getByRole("button",{name:"Export",exact:true}).first(); await exp.click(); await p.waitForTimeout(500);
  let dl; const menu=await p.evaluate(()=>[...document.querySelectorAll("[role=menuitem],[role=menu] button,[role=dialog] button")].filter(x=>x.getBoundingClientRect().width>0).map(x=>x.innerText.trim()).slice(0,10)); r.menu=menu;
  const item=p.locator("[role=menuitem]:visible, [role=dialog]:visible button").filter({hasText:/CSV|Excel|xlsx/i}).first();
  [dl]=await Promise.all([p.waitForEvent("download",{timeout:8000}).catch(()=>null), (await item.count())? item.click(): Promise.resolve()]);
  if(dl){ const path=OUT+"/dl-"+dl.suggestedFilename(); await dl.saveAs(path); r.file=dl.suggestedFilename(); const buf=fs.readFileSync(path); r.bytes=buf.length; if(/csv$/i.test(r.file)){ const t=buf.toString("utf8"); r.bom=t.charCodeAt(0)===0xFEFF; r.lines=t.trim().split(/\r?\n/).length; r.head=t.slice(0,200);} else { r.zip=buf.slice(0,2).toString()==="PK"; } }
  await ctx.close(); });
await T("export-sales-invoices-filtered", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/sales-invoices"); await p.locator("main input[type=search]").first().fill("Yanmar"); await p.waitForTimeout(800); r.shown=await p.locator("main").getByText(/\d+ of \d+/).first().innerText().catch(()=>null);
  await p.locator("main").getByRole("button",{name:"Export",exact:true}).first().click(); await p.waitForTimeout(500); r.menu=await p.evaluate(()=>[...document.querySelectorAll("[role=menuitem],[role=menu] button,[role=dialog] button")].filter(x=>x.getBoundingClientRect().width>0).map(x=>x.innerText.trim()).slice(0,10));
  const item=p.locator("[role=menuitem]:visible, [role=dialog]:visible button").filter({hasText:/CSV|Excel|xlsx/i}).first();
  const [dl]=await Promise.all([p.waitForEvent("download",{timeout:8000}).catch(()=>null), (await item.count())? item.click(): Promise.resolve()]);
  if(dl){ const path=OUT+"/dl-"+dl.suggestedFilename(); await dl.saveAs(path); r.file=dl.suggestedFilename(); const buf=fs.readFileSync(path); r.bytes=buf.length; if(/csv$/i.test(r.file)){ const t=buf.toString("utf8"); r.bom=t.charCodeAt(0)===0xFEFF; r.lines=t.trim().split(/\r?\n/).length; r.head=t.slice(0,160);} else r.zip=buf.slice(0,2).toString()==="PK"; }
  await ctx.close(); });

await T("import-honesty", async r=>{ const {ctx,p}=await mk("en"); r.pages={};
  for (const route of ["/items","/spare-parts","/suppliers","/customers","/sales-invoices","/purchase-invoices","/quotations","/stock-transfers","/exchange-rates","/import-shipments"]) { await go(p,route); const btn=p.locator("main").getByRole("button",{name:"Import",exact:true}).first(); if(!(await btn.count())){ r.pages[route]="no Import button"; continue;} await btn.click(); await p.waitForTimeout(700); const d=vdlg(p); r.pages[route]= (await d.count())? (await d.innerText()).replace(/\s+/g," ").slice(0,170) : "no dialog"; }
  await ctx.close(); });

await T("date-range-sales-invoices", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/sales-invoices"); r.before=await p.locator("main").getByText(/\d+ of \d+/).first().innerText().catch(()=>null); r.labelBefore=(await p.getByRole("button",{name:"Select Date Range"}).first().innerText()).trim();
  await p.getByRole("button",{name:"Select Date Range"}).first().click(); await p.waitForTimeout(500); await vdlg(p).getByRole("button",{name:"Last 7 days"}).click(); await p.waitForTimeout(400);
  const apply=vdlg(p).getByRole("button",{name:/Apply|Done|تطبيق/}).first(); if(await apply.count()) await apply.click(); await p.waitForTimeout(900);
  r.after=await p.locator("main").getByText(/\d+ of \d+/).first().innerText().catch(()=>null); r.labelAfter=(await p.locator("main button").first().innerText().catch(()=>"")).trim().slice(0,60);
  r.rowDates=await p.locator("main tbody tr td:nth-child(3)").allInnerTexts(); await p.screenshot({path:OUT+"/shots/int-en-daterange.png"}); await ctx.close(); });
await T("date-range-ar", async r=>{ const {ctx,p}=await mk("ar"); await go(p,"/sales-invoices"); const btn=p.locator("main button").first(); r.trig=(await btn.getAttribute("aria-label"))||(await btn.innerText()); await btn.click(); await p.waitForTimeout(500); r.presets=await vdlg(p).locator("button").evaluateAll(xs=>xs.map(x=>x.innerText.trim()).filter(Boolean).slice(0,16)); await p.screenshot({path:OUT+"/shots/int-ar-daterange.png"}); await ctx.close(); });

await T("row-navigation", async r=>{ const {ctx,p}=await mk("en"); r.checks=[];
  for (const [route,pfx] of [["/sales-invoices","/sales-invoices/"],["/customers","/customers/"],["/suppliers","/suppliers/"],["/items","/items/"],["/import-shipments","/import-shipments/"],["/warehouses","/warehouses/"]]) { await go(p,route);
    const rows=p.locator("main tbody tr"); const n=await rows.count(); if(!n){ r.checks.push({route,rows:0}); continue; } const row=rows.nth(Math.min(2,n-1)); const txt=(await row.innerText()).replace(/\s+/g," ").slice(0,60);
    const href=await row.locator(`a[href^='${pfx}']`).first().getAttribute("href").catch(()=>null);
    const cell=row.locator("td").nth(2); await cell.click({position:{x:5,y:5}}).catch(()=>{}); await p.waitForTimeout(1300); const url=new URL(p.url()).pathname;
    const body=(await p.locator("main").innerText()).slice(0,2000); const key=txt.split(" ")[0];
    r.checks.push({route,rowText:txt,href,landed:url,matchesHref: href? decodeURIComponent(url)===decodeURIComponent(href.split("?")[0]):null, recordShowsRowKey: body.includes(key)}); }
  await ctx.close(); });

await T("am55-toast-si-post-cancel", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/sales-invoices/si-ref-037");
  const toasts=async()=>p.evaluate(()=>[...document.querySelectorAll("[role=status]")].filter(x=>x.getBoundingClientRect().width>0).map(x=>x.innerText.trim().replace(/\s+/g," ").slice(0,90)).filter(t=>t&&!t.startsWith("Demo workspace")));
  const post=p.locator("main").getByRole("button",{name:/^Post/}).first(); r.postBtn=await post.count(); if(r.postBtn){ await post.click(); await p.waitForTimeout(600); const c=vdlg(p); r.postConfirm=(await c.innerText().catch(()=>"")).replace(/\s+/g," ").slice(0,140); await c.locator("button:visible").last().click(); await p.waitForTimeout(1200); r.afterPost=await toasts(); await p.waitForTimeout(4000); r.after4s=await toasts();
    const cancel=p.locator("main").getByRole("button",{name:/^Cancel invoice|^Cancel$/}).first(); if(await cancel.count()){ await cancel.click(); await p.waitForTimeout(600); const c2=vdlg(p); r.cancelConfirm=(await c2.innerText().catch(()=>"")).replace(/\s+/g," ").slice(0,140); const reason=c2.locator("textarea, input").first(); if(await reason.count()) await reason.fill("probe cancel"); await c2.locator("button:visible").last().click(); await p.waitForTimeout(1200); r.afterCancel=await toasts(); await p.waitForTimeout(5000); r.afterCancel5s=await toasts(); }
    r.timeline=(await p.locator("main").innerText()).match(/\d{1,2}:\d{2}\s?(AM|PM)/g)?.slice(0,4); }
  await p.screenshot({path:OUT+"/shots/int-en-am55-toasts.png"}); await ctx.close(); });

await T("am10-second-save", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/sales-invoices/si-ref-037"); const edit=p.locator("main").getByRole("button",{name:/^Edit/}).first(); r.edit=await edit.count(); if(r.edit){ await edit.click(); await p.waitForTimeout(800); const q=vdlg(p).locator("input[aria-label=Qty]").first(); await q.fill("2"); await vdlg(p).getByRole("button",{name:/Save/}).last().click(); await p.waitForTimeout(1200); r.first=await p.evaluate(()=>[...document.querySelectorAll("[role=status],[role=alert]")].map(x=>x.innerText.trim()).filter(t=>t&&!t.startsWith("Demo")).slice(0,3));
  await edit.click(); await p.waitForTimeout(800); await vdlg(p).locator("input[aria-label=Qty]").first().fill("3"); await vdlg(p).getByRole("button",{name:/Save/}).last().click(); await p.waitForTimeout(1200); r.second=await p.evaluate(()=>[...document.querySelectorAll("[role=status],[role=alert]")].map(x=>x.innerText.trim()).filter(t=>t&&!t.startsWith("Demo")).slice(0,3)); r.dialogOpen=await p.locator("[role=dialog]:visible").count(); r.qtyShown=(await p.locator("main").innerText()).match(/updated in another tab/i)?"CONFLICT":"no conflict text"; }
  await ctx.close(); });

await T("am40-bulk-apply-confirm", async r=>{ const {ctx,p}=await mk("en",1440,OUT+"/state-demo-seeded3-en.json"); await go(p,"/bulk-price-updates/bpu-0001"); const ap=p.locator("main").getByRole("button",{name:/^Apply/}).first(); r.apply=await ap.count(); if(r.apply){ await ap.click(); await p.waitForTimeout(700); const d=vdlg(p); r.confirm=(await d.count())? (await d.innerText()).replace(/\s+/g," ").slice(0,200):"NO CONFIRM"; r.role=await d.getAttribute("role").catch(()=>null);} await p.screenshot({path:OUT+"/shots/int-en-am40-bulk-confirm.png"}); await ctx.close(); });

await T("dashboard-am17-am54-am30", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/dashboard"); const t=await p.locator("main").innerText(); r.netProfitLabel=/Net Profit/i.test(t); r.grossLabel=/Gross profit/i.test(t); r.kpiLine=t.match(/(Net Profit|Gross[^\n]*)\n[^\n]+/i)?.[0]; r.inventory=t.match(/Inventory Value\n[^\n]+/i)?.[0]; r.fx=t.match(/(Last update|Updated)[^\n]*/i)?.[0]; r.stale=/stale|outdated|old rate|قديم/i.test(t); r.fxBlock=t.match(/Exchange rates?[\s\S]{0,220}/i)?.[0]?.replace(/\n/g," | "); await ctx.close(); });
await T("backup-am36", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/settings/backup"); const t=await p.locator("main").innerText(); r.browserOnly=t.match(/[^\n]*(browser|this device|local)[^\n]*/gi)?.slice(0,5); await ctx.close(); });
await T("not-found", async r=>{ const {ctx,p}=await mk("en"); let resp=await p.goto(BASE+"/sales-invoices/does-not-exist",{waitUntil:"load"}); await p.waitForTimeout(1300); r.recordStatus=resp.status(); r.recordText=(await p.locator("main").innerText().catch(()=>"")).slice(0,160).replace(/\n/g," | "); resp=await p.goto(BASE+"/no-such-route",{waitUntil:"load"}); await p.waitForTimeout(800); r.routeStatus=resp.status(); r.routeText=(await p.locator("body").innerText()).slice(0,160).replace(/\n/g," | "); await p.screenshot({path:OUT+"/shots/int-en-notfound.png"}); await ctx.close(); });
await T("page-focus-ring", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/items"); let vis=0,n=0; const samples=[]; for(let i=0;i<20;i++){ await p.keyboard.press("Tab"); const s=await p.evaluate(()=>{const a=document.activeElement; if(!a||a===document.body) return null; const cs=getComputedStyle(a); return {l:(a.getAttribute("aria-label")||a.innerText||a.tagName).trim().slice(0,25), ring:(cs.outlineStyle!=="none"&&parseFloat(cs.outlineWidth)>0)||cs.boxShadow!=="none"}}); if(s){n++; if(s.ring) vis++; else samples.push(s.l);} } r.ringVisible=`${vis}/${n}`; r.noRing=samples.slice(0,6); await ctx.close(); });
await T("am51-focus-shot", async r=>{ const {ctx,p}=await mk("en"); await go(p,"/exchange-rates"); const t=p.locator("main").getByRole("button",{name:"Update rate",exact:true}).first(); await t.click(); await p.waitForTimeout(700); for(let i=0;i<8;i++) await p.keyboard.press("Tab"); r.active=await p.evaluate(()=>{const a=document.activeElement; const d=[...document.querySelectorAll("[role=dialog]")].pop(); return {inside:d?.contains(a), label:(a.getAttribute("aria-label")||a.innerText||"").trim().slice(0,40), inert: !!document.querySelector("[inert]"), ariaHiddenSiblings: document.querySelectorAll("body > [aria-hidden=true]").length}}); await p.screenshot({path:OUT+"/shots/int-en-am51-focus-escaped.png"}); await ctx.close(); });

fs.writeFileSync(OUT+`/results-interactions${only?"-"+only:""}.json`, JSON.stringify(res,null,1)); await b.close();
