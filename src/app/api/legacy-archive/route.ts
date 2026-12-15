import { NextResponse, connection } from "next/server";

import {
  getLegacyDoc,
  getLegacyStatement,
  legacySummary,
  listLegacyCash,
  listLegacyDocs,
  listLegacyExpenses,
  listLegacyMoves,
  listLegacyNetWorth,
  listLegacyParties,
  listLegacyTransfers,
  openLegacyArchive,
  type LegacyQuery,
} from "@/lib/server/legacy-archive";

/**
 * Read-only Quick Systems history archive (CR-LEGACY-ARCHIVE-01).
 * 404 unless the on-premise database is on and `legacy-archive.db` is installed.
 *
 *   ?view=summary | docs | doc | parties | statement | cash | expenses | moves | transfers | networth
 */
export async function GET(request: Request) {
  await connection();
  const db = openLegacyArchive();
  if (!db) return NextResponse.json({ error: "unavailable" }, { status: 404 });

  const p = new URL(request.url).searchParams;
  const query: LegacyQuery = {
    q: p.get("q") ?? undefined,
    from: p.get("from") ?? undefined,
    to: p.get("to") ?? undefined,
    kind: p.get("kind") ?? undefined,
    partyKind: p.get("partyKind") ?? undefined,
    offset: Number(p.get("offset") ?? 0) || 0,
    limit: Number(p.get("limit") ?? 100) || 100,
  };

  let body: unknown;
  switch (p.get("view")) {
    case "summary":
      body = legacySummary(db);
      break;
    case "docs":
      body = listLegacyDocs(db, query);
      break;
    case "doc":
      body = getLegacyDoc(db, p.get("kind") ?? "", Number(p.get("number")));
      break;
    case "parties":
      body = listLegacyParties(db, query);
      break;
    case "statement":
      body = getLegacyStatement(db, p.get("partyKind") ?? "", p.get("id") ?? "");
      break;
    case "cash":
      body = listLegacyCash(db, query);
      break;
    case "expenses":
      body = listLegacyExpenses(db, query);
      break;
    case "moves":
      body = listLegacyMoves(db, query);
      break;
    case "transfers":
      body = listLegacyTransfers(db, query);
      break;
    case "networth":
      body = listLegacyNetWorth(db, query);
      break;
    default:
      return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  if (body == null) return NextResponse.json({ error: "not-found" }, { status: 404 });
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
