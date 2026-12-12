import { chromium } from "/private/tmp/claude-501/s/427329593722/scratchpad/live/node_modules/playwright/index.mjs";
const BASE="http://localhost:3499", OUT="/private/tmp/claude-501/s/427329593722/scratchpad/assess/fe";
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1440,height:900}, storageState: OUT+`/p2/state-s8.json`}); const p = await ctx.newPage();
const out={};
for (const r of ["/sales-invoices","/customers","/suppliers","/items","/import-shipments","/warehouses","/exchange-rates","/marine-engines","/stock-movements","/price-lists","/cross-reference","/spare-parts","/low-stock","/alerts","/supplier-purchase-prices","/automatic-repricing","/purchase-invoices","/goods-receipts","/import-costs","/approvals","/partners","/price-history","/containers","/bulk-price-updates","/audit-log","/settings/users"]) {
  await p.goto(BASE+r,{waitUntil:"load"}); await p.waitForTimeout(1400);
  await p.locator("main tbody tr").nth(2).scrollIntoViewIfNeeded().catch(()=>{}); await p.waitForTimeout(300);
  const info = await p.evaluate(()=>{ const rows=[...document.querySelectorAll("main tbody tr")].filter(x=>x.getBoundingClientRect().height>0); if(!rows.length) { const cards=[...document.querySelectorAll("main a.am-record-row, main .am-record-row")].length; return {rows:0,cards}; }
    const row=rows[Math.min(2,rows.length-1)]; const cs=getComputedStyle(row); const link=row.querySelector("a.am-stretched-link"); const tds=[...row.children]; 
    const hits=tds.map(td=>{const b=td.getBoundingClientRect(); const e=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2); return e? (e.closest("a")?.getAttribute("href")||e.tagName):"none"});
    const lc=link?link.closest("td,th"):null; return {linkCellPos: lc?getComputedStyle(lc).position:null, rows:rows.length, rowClass:row.className.slice(0,60), pos:cs.position, stretched:!!link, href:link?.getAttribute("href")||row.querySelector("a")?.getAttribute("href"), hits}; });
  out[r]=info;
  // try mouse click on a middle cell
  const row=p.locator("main tbody tr").nth(Math.min(2,info.rows-1)); if(info.rows>0){ const bb=await row.locator("td").nth(Math.floor((await row.locator("td").count())/2)).boundingBox(); if (bb) { await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2); await p.waitForTimeout(1500); out[r].clickLanded=new URL(p.url()).pathname; out[r].ok = info.href? decodeURIComponent(out[r].clickLanded)===decodeURIComponent(info.href.split("?")[0]) : null; } }
  console.log(r, JSON.stringify(out[r]));
}
await b.close();
