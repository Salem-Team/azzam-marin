// FE assessment sweep (headless Playwright Chromium) against the running production build.
import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE = "http://localhost:3499";
const OUT = "/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe/p2";
const routesRaw = fs.readFileSync("/private/tmp/claude-501/s/427329593722/scratchpad/assess/routes.txt","utf8").split("\n").filter(Boolean);
const routes = routesRaw.map(r => r==="page.tsx" ? "/" : "/"+r);
const staticRoutes = routes.filter(r=>!r.includes("["));
const dynamicPatterns = routes.filter(r=>r.includes("["));
const WIDTHS = [375,430,768,1024,1280,1440,1600];
const SHOT_W = new Set([375,768,1440]);
const mode = process.argv[2]; const ONLY = process.argv[3];
const results = [];
fs.mkdirSync(OUT+"/shots",{recursive:true});

const MEASURE = (args) => {
  const { lang } = args;
  const de = document.documentElement; const vw = de.clientWidth;
  const docOverflow = de.scrollWidth - vw;
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width>0 && r.height>0 && s.visibility!=="hidden" && s.display!=="none"; };
  // data blob = all localStorage string content (to exclude user/demo data from leak checks)
  let blob = ""; try { for (let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if (k.includes("preferences")) continue; blob += "\n"+localStorage.getItem(k); } } catch {}
  const blobL = blob.toLowerCase();
  const main = document.querySelector("main");
  const scrollers = [];
  for (const p of document.querySelectorAll("main *")) { if (p.scrollWidth > p.clientWidth + 1) { const s = getComputedStyle(p); if (s.overflowX!=="visible") scrollers.push(p); } if (scrollers.length>400) break; }
  const inScroller = el => scrollers.some(p => p !== el && p.contains(el));
  let offscreen=0; const offSamples=[]; let truncNum=0; const truncSamples=[]; let clipNum=0; const clipSamples=[];
  const leaves = [...document.querySelectorAll("main *")].filter(el => el.childElementCount===0).slice(0, 4000);
  for (const el of leaves) {
    const r = el.getBoundingClientRect(); if (r.width===0 || r.height===0) continue;
    if ((r.right > vw + 2 || r.left < -2) && !inScroller(el)) { offscreen++; if (offSamples.length<4) offSamples.push(el.tagName+":"+(el.textContent||"").trim().slice(0,30)); }
    const t = (el.textContent||"").trim();
    if (el.scrollWidth > el.clientWidth + 1 && /\d/.test(t)) { const s = getComputedStyle(el);
      if (s.textOverflow==="ellipsis") { truncNum++; if (truncSamples.length<5) truncSamples.push(t.slice(0,50)); }
      else if (s.overflowX==="hidden" || s.overflow==="hidden") { clipNum++; if (clipSamples.length<4) clipSamples.push(t.slice(0,50)); } }
  }
  // text node scan
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const latin = new Map(); const arabicInEn = new Map(); const time24 = []; const timeAmb = []; let money=[];
  const ALLOW = new Set(["AZZAM","MARINE","Azzam","Marine","Lucide","Excel","CSV","XLSX","PDF","Yamaha","Mercury","Suzuki","Honda","Volvo","Penta","Tohatsu","Evinrude","Johnson","Caterpillar","Cummins","OEM","USD","EUR","EGP","GBP","AED","SAR","CNY","JPY","SKU","ERP"]);
  let n;
  while ((n = walker.nextNode())) {
    const el = n.parentElement; if (!el) continue;
    if (el.closest("script,style,noscript,svg,[aria-hidden=true],[hidden]")) continue;
    const raw = n.nodeValue; const t = raw.trim(); if (!t) continue;
    if (!vis(el)) continue;
    const inData = t.length>=3 && blobL.includes(t.toLowerCase());
    if (lang==="ar" && !inData) {
      const words = t.match(/(?<![\w\-\/.@])[A-Za-z][A-Za-z']{2,}(?![\w\-\/.@])/g) || [];
      for (const w of words) { if (ALLOW.has(w) || /^[A-Z]{2,5}$/.test(w)) continue; if (/^(ltr|rtl)$/i.test(w)) continue; latin.set(w, (latin.get(w)||0)+1); }
      if (words.length && latin.size && !el.__s) {}
    }
    if (lang==="en" && /[؀-ۿ]/.test(t) && !inData && !el.closest("[lang=ar]")) { arabicInEn.set(t.slice(0,40),(arabicInEn.get(t.slice(0,40))||0)+1); }
    const tm = t.match(/(?<![\d:.\-\/])(\d{1,2}):([0-5]\d)(?!\d|:\d)(?!\s*(?:AM|PM|am|pm|a\.m\.|p\.m\.|ص|م))/g);
    if (tm) for (const x of tm) { const h = +x.split(":")[0]; if (h>12 || h===0) time24.push(t.slice(0,60)); else timeAmb.push(t.slice(0,60)); }
    const mm = t.match(/(?:USD|EGP|EUR|GBP|AED|SAR|CNY|\$|ج\.م)\s?-?[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s?(?:USD|EGP|EUR|GBP)/g); if (mm) money.push(...mm);
  }
  // orphan grid heuristic
  const orphans = [];
  for (const g of document.querySelectorAll("main *")) {
    const s = getComputedStyle(g); if (s.display!=="grid") continue; if (!vis(g)) continue;
    const cols = s.gridTemplateColumns.split(" ").filter(Boolean).length; if (cols<2) continue;
    const kids = [...g.children].filter(vis); if (kids.length<1) continue;
    if (g.querySelector(":scope > label, :scope > div > input, :scope input, :scope select, :scope textarea")) continue; // skip forms
    if (g.closest("table,[role=dialog]")) continue;
    const cardish = kids.filter(k => { const ks=getComputedStyle(k); return (ks.borderTopWidth!=="0px" && ks.borderTopStyle!=="none") || ks.boxShadow!=="none" || /card|panel|kpi/i.test(k.className||""); }).length;
    if (cardish < kids.length*0.6) continue;
    const gr = g.getBoundingClientRect(); if (gr.width < 300) continue;
    const maxTop = Math.max(...kids.map(k=>Math.round(k.getBoundingClientRect().top)));
    const last = kids.filter(k=>Math.abs(Math.round(k.getBoundingClientRect().top)-maxTop)<4);
    const used = last.reduce((a,k)=>a+k.getBoundingClientRect().width,0) + (last.length-1)*(parseFloat(s.columnGap)||0);
    if (used < gr.width*0.7) orphans.push({cls:(g.className||"").toString().slice(0,80), cols, n:kids.length, lastRow:last.length, fill:+(used/gr.width).toFixed(2)});
  }
  // shell
  const navs = [...document.querySelectorAll("nav")];
  const bottomNav = navs.find(x => /^(Primary|التنقل الرئيسي)$/.test(x.getAttribute("aria-label")||"") && x.querySelector("ul.grid, ul[class*=grid-cols-6]"));
  const bottomNavVisible = !!bottomNav && vis(bottomNav);
  const aside = document.querySelector("aside"); const sidebarVisible = !!aside && vis(aside) && aside.getBoundingClientRect().width>40;
  const menuBtn = [...document.querySelectorAll("button")].find(b=>/^(Open navigation menu|فتح قائمة التنقل)$/.test(b.getAttribute("aria-label")||""));
  const menuBtnVisible = !!menuBtn && vis(menuBtn);
  const h1 = (document.querySelector("h1")||{}).textContent || "";
  const bodyText = document.body.innerText||"";
  const notFound = /\b404\b|could not be found|not found|غير موجود/i.test(document.title + " " + h1);
  const anchors = [...document.querySelectorAll("a[href^='/']")].map(a=>a.getAttribute("href"));
  return { dir: de.dir, lang: de.lang, vw, docOverflow, offscreen, offSamples, truncNum, truncSamples, clipNum, clipSamples,
    latinCount: [...latin.values()].reduce((a,b)=>a+b,0), latinSample: [...latin.entries()].sort((a,b)=>b[1]-a[1]).slice(0,15).map(x=>x[0]),
    arabicInEn: [...arabicInEn.keys()].slice(0,6), time24: [...new Set(time24)].slice(0,4), timeAmb: [...new Set(timeAmb)].slice(0,4),
    moneySample: [...new Set(money)].slice(0,12), orphans: orphans.slice(0,4),
    bottomNavVisible, sidebarVisible, menuBtnVisible, h1: h1.trim().slice(0,80), notFound, hasMain: !!main, textLen: bodyText.length,
    errorBoundary: /Something went wrong|Application error|حدث خطأ/.test(bodyText), anchors: [...new Set(anchors)] };
};

async function probe(page, route, width, lang, ws, shotAlways){
  const errors = []; const failedReq = [];
  const onC = m => { if (m.type()==="error") errors.push(m.text().slice(0,220)); };
  const onE = e => errors.push("pageerror: "+String(e).slice(0,220));
  const onR = r => { if (r.status()>=400) failedReq.push(r.status()+" "+r.url().replace(BASE,"")); };
  page.on("console", onC); page.on("pageerror", onE); page.on("response", onR);
  let status = 0; const t0 = Date.now();
  try { const resp = await page.goto(BASE+route, { waitUntil: "load", timeout: 45000 }); status = resp ? resp.status() : 0; await page.waitForTimeout(1300); }
  catch (e) { errors.push("nav: "+String(e).slice(0,150)); }
  const m = await page.evaluate(MEASURE, { lang }).catch(e=>({ evalError: String(e).slice(0,150) }));
  page.off("console", onC); page.off("pageerror", onE); page.off("response", onR);
  const r = { route, width, lang, ws, status, ms: Date.now()-t0, errors, failedReq, ...m };
  const anchors = r.anchors || []; delete r.anchors;
  const expDir = lang==="ar"?"rtl":"ltr";
  const mobile = width < 1024;
  const bad = status!==200 || r.notFound || r.errorBoundary || errors.some(e=>!/dev-build/.test(e)) || r.docOverflow>2 || r.offscreen>0 || r.truncNum>0 || r.dir!==expDir || r.lang!==lang
    || (mobile ? (!r.bottomNavVisible || r.sidebarVisible) : (r.bottomNavVisible || !r.sidebarVisible)) || (r.time24||[]).length>0;
  if (shotAlways || bad) { r.shot = `shots/${ws}-${lang}-${width}-${route.replace(/\//g,"_")||"_root"}.png`; await page.screenshot({ path: OUT+"/"+r.shot }).catch(()=>{}); }
  results.push(r);
  return anchors;
}

const browser = await chromium.launch();
const discovered = new Map(); const allLinks = new Map();
function stateFor(ws, lang) {
  if (ws==="demo") return (globalThis.__state && globalThis.__state[lang]) || OUT+`/state-demo-${lang}.json`;
  const prefs = JSON.stringify({version:1,locale:lang,theme:"light",sidebarCollapsed:false,expandedGroups:[]});
  return { cookies:[{name:"azzam-marine-preferences", value:encodeURIComponent(prefs), domain:"localhost", path:"/", expires:-1, httpOnly:false, secure:false, sameSite:"Lax"}],
    origins:[{origin:BASE, localStorage:[{name:"azzam-marine:preferences:v1", value:prefs}]}] };
}
async function runSet(ws, lang, widths, routeList, shotPred){
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: stateFor(ws, lang) });
  const page = await ctx.newPage();
  for (const route of routeList) for (const w of widths) {
    await page.setViewportSize({ width: w, height: w < 768 ? 812 : 900 });
    const anchors = await probe(page, route, w, lang, ws, shotPred(w));
    for (const a of anchors) { const clean = a.split("?")[0].split("#")[0];
      for (const pat of dynamicPatterns) { const re = new RegExp("^"+pat.replace(/\[[^\]]+\]/g,"[^/]+")+"$");
        if (re.test(clean)) { if (!discovered.has(pat)) discovered.set(pat, clean); if (!allLinks.has(pat)) allLinks.set(pat,new Set()); allLinks.get(pat).add(route+" -> "+clean); } } }
  }
  await ctx.close();
}
const save = () => fs.writeFileSync(OUT+`/results-${mode}${process.argv[3]?"-"+process.argv[3].replace(/\W/g,""):""}.json`, JSON.stringify(results, null, 1));
if (mode==="test") await runSet("demo","ar",[375,1440],["/dashboard","/items","/sales-invoices"],()=>true);
if (mode==="demo-en") await runSet("demo","en",WIDTHS,staticRoutes,w=>SHOT_W.has(w));
if (mode==="demo-ar") await runSet("demo","ar",WIDTHS,staticRoutes,w=>SHOT_W.has(w));
if (mode==="real") { await runSet("real","en",[1440,375],staticRoutes,w=>true); await runSet("real","ar",[1440,375],staticRoutes,w=>w===1440); }
if (mode==="list") {
  globalThis.__state = { en: OUT+"/"+process.argv[4], ar: OUT+"/"+process.argv[5] };
  const list = fs.readFileSync(OUT+"/"+process.argv[3],"utf8").split("\n").filter(Boolean);
  await runSet("demo","en",WIDTHS,list,()=>true); await runSet("demo","ar",WIDTHS,list,()=>true);
}
if (mode==="dyn2") {
  const prev = JSON.parse(fs.readFileSync(OUT+"/dynamic-discovered.json","utf8")).discovered;
  const st = { en: OUT+"/state-demo-seeded3-en.json", ar: OUT+"/state-demo-seeded3-ar.json" };
  globalThis.__state = st;
  await runSet("demo","en",[1440],staticRoutes,()=>false); results.length=0;
  let frontier=[...discovered.values()].filter(x=>!Object.values(prev).includes(x)); await runSet("demo","en",[1440],frontier,()=>false); results.length=0;
  const newPats=[...discovered.keys()].filter(k=>!prev[k]);
  const dyn=newPats.map(k=>discovered.get(k));
  fs.writeFileSync(OUT+"/dynamic-discovered2.json", JSON.stringify({ newly: Object.fromEntries(newPats.map(k=>[k,discovered.get(k)])), links: Object.fromEntries([...allLinks].filter(([k])=>newPats.includes(k)).map(([k,v])=>[k,[...v].slice(0,5)])), missing: dynamicPatterns.filter(p=>!discovered.has(p)&&!prev[p]) }, null, 2));
  await runSet("demo","en",[375,768,1440],dyn,()=>true);
  await runSet("demo","ar",[375,768,1440],dyn,()=>true);
}
if (mode==="dyn") {
  // discovery pass: all static list pages in demo EN at 1440, then one level deeper from discovered record pages
  await runSet("demo","en",[1440],staticRoutes,()=>false);
  results.length = 0;
  let frontier = [...discovered.values()]; const seen = new Set(frontier);
  for (let depth=0; depth<2; depth++) {
    const before = discovered.size; await runSet("demo","en",[1440],frontier,()=>false); results.length=0;
    frontier = [...discovered.values()].filter(x=>!seen.has(x)); frontier.forEach(x=>seen.add(x)); if (!frontier.length) break;
  }
  const dyn = [...discovered.values()];
  fs.writeFileSync(OUT+"/dynamic-discovered.json", JSON.stringify({ discovered: Object.fromEntries(discovered), links: Object.fromEntries([...allLinks].map(([k,v])=>[k,[...v].slice(0,5)])), missing: dynamicPatterns.filter(p=>!discovered.has(p)) }, null, 2));
  await runSet("demo","en",[375,768,1440],dyn,()=>true);
  await runSet("demo","ar",[375,768,1440],dyn,()=>true);
}
await browser.close(); save();
console.log("done", mode, results.length, "static", staticRoutes.length, "dyn patterns", dynamicPatterns.length, "discovered", discovered.size);
