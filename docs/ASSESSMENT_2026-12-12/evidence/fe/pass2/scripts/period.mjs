import {open,go,OUT,fs,mainText,shot} from "./lib.mjs";
for (const [st,lang] of [["state-s8.json","en"],["state-s8-ar.json","ar"]]) { const {b,ctx,p}=await open(OUT+"/"+st);
for (const route of ["/reports/inventory","/reports/purchasing-import"]) { await go(p,route); const bars=p.locator("main svg .recharts-bar-rectangle path, main svg .recharts-rectangle"); const n=await bars.count(); let landed=null, kb=null;
  if(n){ const bb=await bars.last().boundingBox(); await p.mouse.click(bb.x+bb.width/2, bb.y+Math.max(1,bb.height-2)); await p.waitForTimeout(1500); landed=new URL(p.url()).pathname; }
  // keyboard reachability: any focusable element leading to periods?
  await go(p,route); kb=await p.evaluate(()=>[...document.querySelectorAll("main svg [tabindex], main svg a, main [role=button][tabindex]")].length);
  console.log(lang,route,"clickable bars",n,"landed",landed,"keyboard-focusable svg targets",kb); if(landed) await shot(p,`period-${lang}-${route.replace(/\//g,"_")}`); }
await b.close(); }
