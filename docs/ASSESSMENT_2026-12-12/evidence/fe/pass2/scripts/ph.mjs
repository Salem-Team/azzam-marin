import {open,go,OUT,mainText} from "./lib.mjs";
for (const st of ["state-s8.json","state-s8-ar.json"]) { const {b,p}=await open(OUT+"/"+st); await go(p,"/price-history/ph-0001"); console.log((await mainText(p)).replace(/\s+/g," ").slice(0,900)); await go(p,"/import-costs/ic-0001"); console.log("IC:",(await mainText(p)).replace(/\s+/g," ").slice(150,900)); await b.close(); }
