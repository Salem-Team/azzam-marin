// Generic list/report primary-function probe: search, export, import, date range, drill-down.
import {open,go,dlg,toasts,shot,OUT,fs,mainText,R} from "./lib.mjs";
const lang=process.argv[2]||"en"; const state=OUT+"/"+(process.argv[3]||"state-s8.json");
const routes=fs.readFileSync("/private/tmp/claude-501/s/427329593722/scratchpad/assess/routes.txt","utf8").split("\n").filter(Boolean).map(r=>r==="page.tsx"?"/":"/"+r).filter(r=>!r.includes("["));
const {b,ctx,p}=await open(state); const res={};
fs.mkdirSync(OUT+"/downloads",{recursive:true});
for (const route of routes) { const r={}; p.__errs.length=0;
  try { await go(p,route);
    const firstLink = await p.evaluate(()=>{ const a=[...document.querySelectorAll("main a.am-stretched-link, main a.am-record-row, main tbody a[href^='/']")].find(x=>x.getBoundingClientRect().width>0); return a? a.getAttribute("href"):null; });
    r.firstRecordLink=firstLink;
    const rowsBefore=await p.locator("main tbody tr:visible, main a.am-record-row:visible").count(); r.rows=rowsBefore;
    // search
    const s=p.locator("main input[type=search]").first();
    if(await s.count()){ const term=await p.evaluate(()=>{ const c=[...document.querySelectorAll("main tbody tr:not([hidden]) td, main a.am-record-row")].map(x=>(x.innerText||"").trim()).find(t=>/[A-Za-z؀-ۿ]{3,}/.test(t)); return c? c.split(/\n|·/)[0].trim().slice(0,12):null; });
      if(term){ await s.fill(term); await p.waitForTimeout(800); const after=await p.locator("main tbody tr:visible, main a.am-record-row:visible").count(); const txt=await mainText(p); r.search={term, before:rowsBefore, after, termVisible: txt.includes(term)};
        await s.fill("zzqqxx-none"); await p.waitForTimeout(700); r.search.noMatchRows=await p.locator("main tbody tr:visible, main a.am-record-row:visible").count(); r.search.emptyMsg=((await mainText(p)).match(/(No [^\n]{3,60}|لا [^\n]{3,60})/)||[])[0]||null; await s.fill(""); await p.waitForTimeout(500); }
      else r.search={term:null}; }
    // export
    const ex=p.locator("main").getByRole("button",{name:R("Export")}).first();
    if(await ex.count()){ if(await ex.isDisabled()) r.export="disabled"; else { const [d]=await Promise.all([p.waitForEvent("download",{timeout:5000}).catch(()=>null), ex.click()]); let dl=d;
        if(!dl){ const mi=p.locator("[role=menuitem]:visible").first(); if(await mi.count()){ const items=await p.locator("[role=menuitem]:visible").allInnerTexts(); const pick=p.locator("[role=menuitem]:visible").filter({hasText:/CSV|Excel|إكسل|Excel/}).first(); [dl]=await Promise.all([p.waitForEvent("download",{timeout:5000}).catch(()=>null), (await pick.count()? pick: p.locator("[role=menuitem]:visible").first()).click()]); r.exportMenu=items.map(x=>x.split("\n")[0]).slice(0,5);} }
        if(dl){ const path=OUT+"/downloads/"+lang+route.replace(/\//g,"_")+"-"+dl.suggestedFilename(); await dl.saveAs(path); const buf=fs.readFileSync(path); r.export={file:dl.suggestedFilename(), bytes:buf.length, bom: buf[0]===0xEF&&buf[1]===0xBB}; } else r.export = r.export||"no-download"; await p.keyboard.press("Escape"); } }
    // import
    const im=p.locator("main").getByRole("button",{name:R("Import")}).first(); if(await im.count()){ await im.click(); await p.waitForTimeout(600); const d=p.locator("[role=dialog]:visible").last(); r.import=(await d.count())? (await d.innerText()).replace(/\s+/g," ").slice(0,140):"no dialog"; await p.keyboard.press("Escape"); await p.waitForTimeout(300); }
    // date range
    const dr=p.getByRole("button",{name:R("Select Date Range")}).first();
    if(await dr.count()){ const before=(await mainText(p)).length; await dr.click(); await p.waitForTimeout(500); const pr=dlg(p).getByRole("button",{name:R("Last 7 days")}).first(); if(await pr.count()){ await pr.click(); await p.waitForTimeout(400); const ap=dlg(p).getByRole("button",{name:R("Apply")}).first(); if(await ap.count()) await ap.click(); await p.waitForTimeout(800); r.dateRange={applied:true, rowsAfter: await p.locator("main tbody tr:visible, main a.am-record-row:visible").count()}; } else { r.dateRange={applied:false}; await p.keyboard.press("Escape"); } }
    // drill-down
    if(firstLink){ await go(p,route); const a=p.locator(`main a[href="${firstLink}"]`).first(); await a.scrollIntoViewIfNeeded().catch(()=>{}); await a.click({force:true}).catch(()=>{}); await p.waitForTimeout(1500); const landed=new URL(p.url()).pathname+new URL(p.url()).search; r.drill={href:firstLink, landed, ok: decodeURIComponent(landed).startsWith(decodeURIComponent(firstLink.split("?")[0])), h1:(await p.locator("main h1, main h2").first().innerText().catch(()=>"")).slice(0,50), notFound:/not found|غير موجود/i.test(await mainText(p))}; }
  } catch(e){ r.error=String(e).slice(0,200); }
  r.errors=[...p.__errs]; res[route]=r; console.log(route, JSON.stringify(r).slice(0,300));
}
fs.writeFileSync(OUT+`/results-listfn-${lang}.json`,JSON.stringify(res,null,1)); await b.close();
