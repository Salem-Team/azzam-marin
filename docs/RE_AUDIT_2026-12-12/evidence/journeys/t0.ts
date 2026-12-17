import { setDay } from "./setup";
import { todayIsoDate } from "@/lib/browser-entity-store";
setDay("2026-11-03");
console.log(todayIsoDate(), new Date().toISOString());
