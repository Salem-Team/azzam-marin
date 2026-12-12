// Static audit-coverage scan: exported mutating store functions vs activity logging (AGENTS.md 17a).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
const root = "/private/tmp/claude-501/s/427329593722/scratchpad/assess/di-clone";
const files = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (n !== "test-support") walk(p); } else if (/(store|persist|audit)\.ts$/.test(n) && !n.endsWith(".test.ts")) files.push(p); } })(join(root, "src/lib"));
const MUT = /^(create|update|delete|remove|post|cancel|void|set|approve|reject|returnImport|returnRequest|resubmit|submit|append|add|record|execute|receive|issue|transfer|adjust|close|reopen|convertQuotation|mark|import[A-Z]\w*Csv|link|unlink|replace|reverse|complete|start|finalize|confirm|archive|restore|upsert|bulk|run|discard)/;
const LOG = /\blog[A-Z]\w*\(|logClientActivity|recordClientActivity|recordSupplierAudit|appendItemActivityEntry|appendSpareActivity|pushActivity/;
const rows = []; let tot = 0, logged = 0;
for (const f of files) {
  const src = readFileSync(f, "utf8");
  const parts = src.split(/\nexport (?:async )?function /).slice(1);
  for (const p of parts) {
    const name = p.match(/^(\w+)/)?.[1]; if (!name || name.startsWith("__") || !MUT.test(name) || /^use/.test(name)) continue;
    const body = p.split(/\n(?:export |function |const [A-Z_]+ =)/)[0];
    // follow one level of local helper calls named persistX/commitX that log
    const ok = LOG.test(body);
    tot++; if (ok) logged++; else rows.push(`${relative(root, f)}:${name}`);
  }
}
console.log(JSON.stringify({ mutatingExports: tot, withDirectActivityLog: logged, withoutDirectLog: tot - logged }, null, 1));
console.log(rows.join("\n"));
