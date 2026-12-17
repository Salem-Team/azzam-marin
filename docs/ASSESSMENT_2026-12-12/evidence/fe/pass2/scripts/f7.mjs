import {open,go,dlg,dump,combo,toasts,shot,OUT,fs,mainText,TXT,links} from "./lib.mjs";
const {b,ctx,p}=await open(OUT+"/state-s6.json");
await go(p,"/containers"); await p.locator("main button, main [role=tab]").filter({hasText:/^All$/}).first().click(); await p.waitForTimeout(800);
const t=await mainText(p); console.log("has ABCU", t.includes("ABCU"), "has SHP-0012", t.includes("0012"));
console.log("a", await p.evaluate(()=>[...new Set([...document.querySelectorAll("main a[href]")].map(a=>a.getAttribute("href")))].slice(0,30)));
await go(p,"/containers/ish-0012"); console.log("direct", (await mainText(p)).replace(/\s+/g," ").slice(0,300));
await go(p,"/containers/ish-ref-008"); console.log("direct ref", (await mainText(p)).replace(/\s+/g," ").slice(0,200));
await b.close();
