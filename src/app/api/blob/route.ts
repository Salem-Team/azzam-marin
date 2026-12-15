import { NextResponse, connection, type NextRequest } from "next/server";

import { deleteBlob, getBlob, isLocalDbEnabled, putBlob } from "@/lib/server/local-db";

/** Item images and documents for the offline install (CR-LOCAL-DB-01). 404 unless AZZAM_LOCAL_DB=1. */
const MAX_BYTES = 25 * 1024 * 1024;

function target(request: NextRequest): { bucket: string; id: string } | null {
  const bucket = request.nextUrl.searchParams.get("bucket");
  const id = request.nextUrl.searchParams.get("id");
  if (!bucket || !id || bucket.length > 200 || id.length > 200) return null;
  return { bucket, id };
}

export async function GET(request: NextRequest) {
  await connection();
  if (!isLocalDbEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const t = target(request);
  if (!t) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const blob = getBlob(t.bucket, t.id);
  if (!blob) return new NextResponse(null, { status: 404 });
  return new NextResponse(Buffer.from(blob.data), {
    headers: { "Content-Type": blob.type, "Cache-Control": "no-store" },
  });
}

export async function PUT(request: NextRequest) {
  if (!isLocalDbEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const t = target(request);
  if (!t) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  const data = new Uint8Array(await request.arrayBuffer());
  if (data.byteLength === 0 || data.byteLength > MAX_BYTES) {
    return NextResponse.json({ error: "bad-size" }, { status: 413 });
  }
  putBlob(t.bucket, t.id, request.headers.get("content-type") || "application/octet-stream", data);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!isLocalDbEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const t = target(request);
  if (!t) return NextResponse.json({ error: "bad-request" }, { status: 400 });
  deleteBlob(t.bucket, t.id);
  return NextResponse.json({ ok: true });
}
