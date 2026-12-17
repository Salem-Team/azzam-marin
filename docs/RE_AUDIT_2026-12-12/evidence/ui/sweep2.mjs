// Route × width × language × workspace sweep against a production build.
import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/head/node_modules/playwright/index.mjs";
import fs from "node:fs";
const BASE = process.env.BASE || "http://127.0.0.1:3499";
const OUT = "/private/tmp/claude-501/s/427329593722/scratchpad/audit/ui";
const routes = fs.readFileSync("/private/tmp/claude-501/s/427329593722/scratchpad/audit/head-routes.txt","utf8").split("\n").filter(Boolean).map(r=>r==="page.tsx"||r===""?"/":"/"+r);
const staticRoutes = [...new Set(routes.map(r=>r.replace(/\/page\.tsx$/,"")||"/"))].filter(r=>!r.includes("["));
if (!staticRoutes.includes("/")) staticRoutes.unshift("/");
const dynamicPatterns = routes.filter(r=>r.includes("["));
const WIDTHS = [375,430,768,1024,1280,1440,1600];
const SHOT_W = new Set([375,768,1440]);
const results = [];
fs.mkdirSync(OUT+"/shots",{recursive:true});

function init(lang, ws){
  return ({lang, ws}) => {
    try {
      if (!sessionStorage.getItem("__init")) {
        sessionStorage.setItem("__init","1");
        const p = { locale: lang, theme: "light", sidebarCollapsed: false };
        localStorage.setItem("azzam-marine:preferences:v1", JSON.stringify(p));
        localStorage.setItem("azzam-marine-erp.locale", lang);
        if (ws==="demo") localStorage.setItem("azzam-marine:workspace:v1","demo"); else localStorage.removeItem("azzam-marine:workspace:v1");
      }
    } catch {}
  };
}

async function probe(page, route, width, lang, ws, shot){
  const errors = [];
  const onC = m => { if (m.type()==="error") errors.push(m.text().slice(0,200)); };
  const onE = e => errors.push("pageerror: "+String(e).slice(0,200));
  page.on("console", onC); page.on("pageerror", onE);
  let status = 0;
  try {
    const resp = await page.goto(BASE+route, { waitUntil: "load", timeout: 45000 });
    status = resp ? resp.status() : 0;
    await page.waitForTimeout(1200);
  } catch (e) { errors.push("nav: "+String(e).slice(0,150)); }
  const m = await page.evaluate(() => {
    const de = document.documentElement;
    const vw = de.clientWidth;
    const docOverflow = de.scrollWidth - vw;
    const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width>0 && r.height>0 && s.visibility!=="hidden" && s.display!=="none"; };
    const scrollers = [];
    for (const p of document.querySelectorAll("main *")) { if (p.scrollWidth > p.clientWidth + 1) { const s = getComputedStyle(p); if (s.overflowX!=="visible") scrollers.push(p); } if (scrollers.length>300) break; }
    const inScroller = el => scrollers.some(p => p.contains(el));
    let offscreen = 0; const offSamples = []; let truncNum = 0; const truncSamples = [];
    const leaves = [...document.querySelectorAll("main *")].filter(el => el.childElementCount===0).slice(0, 3000);
    for (const el of leaves) {
      const r = el.getBoundingClientRect(); if (r.width===0 || r.height===0) continue;
      if ((r.right > vw + 2 || r.left < -2) && !inScroller(el)) { offscreen++; if (offSamples.length<4) offSamples.push(el.tagName+":"+(el.textContent||"").trim().slice(0,30)); }
      if (el.scrollWidth > el.clientWidth + 1 && /\d/.test(el.textContent||"")) { const s = getComputedStyle(el); if (s.textOverflow==="ellipsis") { truncNum++; if (truncSamples.length<4) truncSamples.push((el.textContent||"").trim().slice(0,40)); } }
    }
    // small touch targets
    let small = 0;
    for (const el of document.querySelectorAll("button, a[href], input, select, [role=button]")) {
      if (!vis(el)) continue; const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 24) small++;
    }
    // English words in visible UI text when AR
    const txt = (document.querySelector("main")||document.body).innerText || "";
    const latinWords = (txt.match(/\b[A-Za-z][a-z]{3,}\b/g)||[]);
    const h1 = (document.querySelector("h1")||{}).textContent || "";
    const bottomNav = !!document.querySelector("nav[aria-label*='ottom'], .am-bottom-nav, [data-bottom-nav]") ;
    const hasMain = !!document.querySelector("main");
    const notFound = /404|not found|could not be found/i.test(document.title + " " + h1);
    const anchors = [...document.querySelectorAll("a[href^='/']")].map(a=>a.getAttribute("href"));
    const rowsClickable = document.querySelectorAll("tr[data-href], tr[role=link], tr[tabindex]").length;
    const tables = document.querySelectorAll("main table").length;
    return { dir: de.dir, lang: de.lang, docOverflow, offscreen, offSamples, truncNum, truncSamples, small, latinCount: latinWords.length, latinSample: [...new Set(latinWords)].slice(0,12), h1: h1.trim().slice(0,80), bottomNav, hasMain, notFound, anchors: [...new Set(anchors)], textLen: txt.length, tables, rowsClickable };
  }).catch(e=>({ evalError: String(e).slice(0,150) }));
  let shotFile = null;
  if (shot) { shotFile = `shots/${ws}-${lang}-${width}-${route.replace(/\//g,"_")||"_root"}.png`; await page.screenshot({ path: OUT+"/"+shotFile, fullPage: false }).catch(()=>{}); }
  page.off("console", onC); page.off("pageerror", onE);
  const r = { route, width, lang, ws, status, errors, ...m, shot: shotFile };
  const anchors = r.anchors; delete r.anchors;
  results.push(r); if (results.length % 25 === 0) fs.writeFileSync(OUT+"/sweep-results-"+(process.argv[2]||"full")+".json", JSON.stringify(results));
  return anchors || [];
}

const browser = await chromium.launch();
const discovered = new Map();
async function runSet(ws, lang, widths, routeList, shotPred){
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(init(lang, ws), { lang, ws });
  const page = await ctx.newPage();
  // warm: first load seeds stores
  await page.goto(BASE+"/", { waitUntil: "networkidle" }).catch(()=>{});
  for (const route of routeList) for (const w of widths) {
    await page.setViewportSize({ width: w, height: w < 768 ? 812 : 900 });
    const anchors = await probe(page, route, w, lang, ws, shotPred(w));
    for (const a of anchors) { const clean = a.split("?")[0].split("#")[0];
      for (const pat of dynamicPatterns) { const re = new RegExp("^"+pat.replace(/\[\.\.\.[^\]]+\]/g,".+").replace(/\[[^\]]+\]/g,"[^/]+")+"$"); if (re.test(clean) && !discovered.has(pat)) discovered.set(pat, clean); } }
  }
  await ctx.close();
}
const mode = process.argv[2];
if (mode==="ar") { await runSet("demo","ar",WIDTHS,staticRoutes,w=>SHOT_W.has(w)); }
if (mode==="real") { await runSet("real","en",[1440,375],staticRoutes,w=>w===1440); await runSet("real","ar",[1440],staticRoutes,()=>false); }
if (mode==="dyn") {
  const lists = staticRoutes;
  await runSet("demo","en",[1440],lists,()=>false);
  results.length = 0;
  const dyn = [...discovered.values()];
  fs.writeFileSync(OUT+"/dynamic-discovered.json", JSON.stringify({ discovered: Object.fromEntries(discovered), missing: dynamicPatterns.filter(p=>!discovered.has(p)) }, null, 2));
  await runSet("demo","en",[1440,375],dyn,()=>true);
  await runSet("demo","ar",[1440,375],dyn,()=>true);
}
await browser.close();
fs.writeFileSync(OUT+"/sweep-results-"+(process.argv[2]||"full")+".json", JSON.stringify(results, null, 1));
console.log("done", results.length, "static", staticRoutes.length, "dynamic patterns", dynamicPatterns.length, "discovered", discovered.size);
