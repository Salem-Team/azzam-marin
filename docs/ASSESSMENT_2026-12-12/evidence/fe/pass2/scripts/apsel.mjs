import {open,go,dlg,OUT,R} from "./lib.mjs";
const {b,p}=await open(OUT+"/state-demo-en.json"); await go(p,"/approvals"); await p.locator("main").getByRole("button",{name:"Raise request"}).first().click(); await p.waitForTimeout(700);
console.log(await dlg(p).locator("select").evaluate(s=>({value:s.value, selected:s.options[s.selectedIndex].text, opts:[...s.options].map(o=>o.text)})));
await b.close();
