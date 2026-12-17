import {open,go,OUT,mainText} from "./lib.mjs";
for (const w of [1440,375]) { const {b,p}=await open(OUT+"/state-s8.json",{w}); await go(p,"/items");
const info=await p.evaluate(()=>[...document.querySelectorAll("main a[href^='/items/']")].filter(a=>a.getBoundingClientRect().width>0).slice(0,3).map(a=>{const r=a.getBoundingClientRect(); const el=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); return {href:a.getAttribute("href"), w:r.width, h:r.height, top:el===a||a.contains(el), hit:el?.tagName+"."+String(el?.className).slice(0,40)}}));
console.log(w,JSON.stringify(info));
const a=p.locator("main a[href='/items/ITM-0002']").filter({visible:true}).first(); await a.scrollIntoViewIfNeeded(); await a.click(); await p.waitForTimeout(1500); console.log(" normal click ->",new URL(p.url()).pathname);
{}
await go(p,"/dashboard"); const d=p.locator("main a[href^='/']").filter({visible:true}).nth(3); console.log(' dash href',await d.getAttribute('href')); await d.scrollIntoViewIfNeeded(); await d.click(); await p.waitForTimeout(1500); console.log(" dashboard link ->",new URL(p.url()).pathname);
await b.close(); }
