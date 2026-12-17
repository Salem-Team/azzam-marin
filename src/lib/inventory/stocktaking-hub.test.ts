import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildStocktakingHub, pipelineStage, registerTab } from "@/lib/inventory/stocktaking-hub";
import type { StocktakingLine, StocktakingSession, StocktakingStatus } from "@/types/stocktaking";
import type { WarehouseRecord } from "@/types/warehouse";

function line(systemQty: number, physicalQty: number | null): StocktakingLine {
  return {
    id: `l-${Math.random()}`,
    systemQty,
    physicalQty,
    recountQty: null,
    baselineSource: "ledger",
    countStatus: physicalQty == null ? "not_counted" : "counted",
    applyStatus: "pending",
    variance: physicalQty == null ? null : physicalQty - systemQty,
  } as unknown as StocktakingLine;
}

function session(
  id: string,
  status: StocktakingStatus,
  opts: { kind?: "periodic" | "surprise"; wh?: string; at?: string; lines?: StocktakingLine[] } = {},
): StocktakingSession {
  return {
    id,
    number: id.toUpperCase(),
    kind: opts.kind ?? "periodic",
    warehouseId: opts.wh ?? "wh-a",
    status,
    createdAt: opts.at ?? "2026-06-10T08:00:00.000Z",
    lines: opts.lines ?? [],
  } as unknown as StocktakingSession;
}

const WH = [{ id: "wh-a", code: "A" }, { id: "wh-b", code: "B" }] as unknown as WarehouseRecord[];

describe("stocktaking-hub", () => {
  it("maps statuses to pipeline stages and register tabs", () => {
    assert.equal(pipelineStage("failed"), "approved");
    assert.equal(pipelineStage("applying"), "approved");
    assert.equal(pipelineStage("cancelled"), null);
    assert.equal(registerTab("counting_completed"), "open");
    assert.equal(registerTab("submitted"), "review");
    assert.equal(registerTab("applied"), "applied");
  });

  it("totals sessions, variance and excludes cancelled from variance", () => {
    const hub = buildStocktakingHub({
      warehouses: WH,
      sessions: [
        session("s1", "in_progress", { lines: [line(10, 8), line(5, null)] }),
        session("s2", "submitted", { kind: "surprise", wh: "wh-b", lines: [line(3, 6)] }),
        session("s3", "applied", { lines: [line(4, 4), line(2, 1)] }),
        session("s4", "cancelled", { lines: [line(10, 0)] }),
      ],
    });
    assert.equal(hub.totals.sessions, 4);
    assert.equal(hub.totals.inProgress, 1);
    assert.equal(hub.totals.awaitingApproval, 1);
    assert.equal(hub.totals.applied, 1);
    assert.equal(hub.totals.cancelled, 1);
    assert.equal(hub.totals.varianceLines, 3);
    assert.equal(hub.totals.unresolvedVarianceLines, 2);
    assert.equal(hub.totals.shortageQty, 3);
    assert.equal(hub.totals.surplusQty, 3);
    assert.equal(hub.pipeline.in_progress, 1);
    assert.equal(hub.pipeline.submitted, 1);
    assert.equal(hub.pipeline.applied, 1);
    assert.equal(hub.kinds.periodic.sessions, 2);
    assert.equal(hub.kinds.surprise.sessions, 1);
    const a = hub.byWarehouse.find((w) => w.warehouseId === "wh-a")!;
    assert.equal(a.shortageQty, 3);
    assert.equal(a.sessions, 2);
  });

  it("filters by period on createdAt and sorts newest first", () => {
    const hub = buildStocktakingHub({
      warehouses: WH,
      period: { from: "2026-06-01", to: "2026-06-30" },
      sessions: [
        session("old", "draft", { at: "2026-05-31T23:00:00.000Z" }),
        session("a", "draft", { at: "2026-06-02T08:00:00.000Z" }),
        session("b", "draft", { at: "2026-06-20T08:00:00.000Z" }),
      ],
    });
    assert.deepEqual(hub.rows.map((r) => r.session.id), ["b", "a"]);
  });
});
