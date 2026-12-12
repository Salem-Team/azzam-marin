import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
import fs from "node:fs";
export const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe/p2";
export { fs, chromium };
export async function open(state, {w=1440, lang}={}) { const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:w,height:w<768?812:900}, storageState: state, acceptDownloads:true}); const p=await ctx.newPage(); p.__errs=[]; p.on("pageerror",e=>p.__errs.push(String(e).slice(0,160))); p.on("console",m=>{if(m.type()==="error")p.__errs.push(m.text().slice(0,160))}); return {b,ctx,p}; }
export const dlg=(p)=>p.locator("[role=dialog]:visible, [role=alertdialog]:visible").last();
export async function go(p,route){ await p.goto(BASE+route,{waitUntil:"load"}); await p.waitForTimeout(1300); }
export async function dump(p){ return p.evaluate(()=>{const d=[...document.querySelectorAll("[role=dialog],[role=alertdialog]")].filter(x=>{const r=x.getBoundingClientRect();return r.width>0&&r.right>4&&r.left<innerWidth-4}).pop(); if(!d) return "NO DIALOG"; return [...d.querySelectorAll("button,input,select,textarea")].filter(x=>x.getBoundingClientRect().width>0).map(x=>`${x.tagName}${x.disabled?"[dis]":""}|${x.getAttribute("aria-label")||""}|${x.getAttribute("aria-haspopup")||x.type||""}|${(x.innerText||x.placeholder||x.value||"").trim().slice(0,24).replace(/\n/g,"/")}`).join(" ;; ")}); }
export async function combo(p,label,pick=1){ const c=dlg(p).locator(`button[aria-haspopup=listbox][aria-label="${label}"]`).last(); await c.click(); await p.waitForTimeout(450); const o=p.locator("[role=option]:visible"); const n=await o.count(); if(!n){await p.keyboard.press("Escape"); return "NO-OPTIONS";} let t; if(typeof pick==="number"){ const i=Math.min(pick,n-1); t=(await o.nth(i).innerText()).trim().replace(/\n/g," / ").slice(0,50); await o.nth(i).click(); } else { const f=o.filter({hasText:pick}).first(); if(!(await f.count())){await p.keyboard.press("Escape"); return "NOMATCH";} t=(await f.innerText()).trim().replace(/\n/g," / ").slice(0,50); await f.click(); } await p.waitForTimeout(350); return t; }
export async function toasts(p){ return p.evaluate(()=>[...document.querySelectorAll("[role=status],[role=alert]")].filter(x=>x.getBoundingClientRect().width>0).map(x=>(x.textContent||"").trim().replace(/\s+/g," ").slice(0,110)).filter(t=>t&&!/^(Demo workspace|مساحة عرض)/.test(t))); }
export async function shot(p,name){ await p.screenshot({path:OUT+"/shots/"+name+".png"}); return "shots/"+name+".png"; }
export async function mainText(p){ return (await p.locator("main").innerText().catch(()=>"")); }
export async function links(p,prefix){ return p.evaluate((pf)=>[...new Set([...document.querySelectorAll(`main a[href^='${pf}']`)].map(a=>a.getAttribute("href")))].slice(0,6),prefix); }
export const TXT="input:not([type=file]):not([type=checkbox]):not([type=tel]):not([type=email]):not([type=url]):not([type=date]):not([type=search]):not([type=radio]):not([type=hidden])";
const TR = JSON.parse(fs.readFileSync(OUT+"/tr.json","utf8"));
const esc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
export function R(en, {prefix=false}={}) { const alts=[en,...(TR[en]||[])].map(esc).join("|"); return new RegExp(prefix?`^(${alts})`:`^\\s*(${alts})\\s*$`); }
export function trAll(en){ return [en,...(TR[en]||[])]; }
export async function comboL(p,labelEn,pick=1){ for (const l of trAll(labelEn)) { const c=dlg(p).locator(`button[aria-haspopup=listbox][aria-label="${l}"]`); if(await c.count()) return combo(p,l,pick); } return "NO-COMBO"; }
export async function confirmAny(p){ await p.waitForTimeout(600); const c=p.locator("[role=alertdialog]:visible"); if(await c.count()){ const t=(await c.last().innerText()).replace(/\s+/g," ").slice(0,200); await c.last().locator("button:visible").last().click(); await p.waitForTimeout(1000); return t; } return null; }
