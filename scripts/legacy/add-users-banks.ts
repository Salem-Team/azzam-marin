/**
 * Adds the Quick Systems users and bank names to an installed, live on-premise
 * database (CR-LEGACY-ARCHIVE-01 §6) through the app's own store functions.
 * ADD-ONLY: loads the current data first, creates what is missing, writes back
 * only the keys that changed. Takes a backup first. Re-running adds nothing.
 *
 * Legacy passwords are never read: the users table stores them in plain text,
 * and the offline install has no login.
 *
 *   node add-users-banks.js <legacy-people.json> <azzam.db>      (server must be stopped)
 *
 * legacy-people.json = { users: [{ nid, name, role }], banks: [{ id, name }] }
 */
import "@/lib/test-support/install-local-storage";

import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { createBankAccount, listBankAccounts } from "@/lib/bank-accounts-store";
import { applyOps, readAll } from "@/lib/server/local-db";
import { createSettingsUser, listSettingsUsers } from "@/lib/settings/users-settings-store";
import type { AnnexUserRole } from "@/types/settings";

const [peopleFile, dbFile] = process.argv.slice(2);
if (!peopleFile || !dbFile) throw new Error("usage: add-users-banks <legacy-people.json> <azzam.db>");
if (!existsSync(dbFile)) throw new Error(`${dbFile} not found`);
process.env.AZZAM_DB_PATH = path.resolve(dbFile);

async function main() {
  const up = await fetch("http://127.0.0.1:3456/api/health").then(
    () => true,
    () => false,
  );
  if (up) throw new Error("The Azzam server is running — run stop-server.bat first");

  const people = JSON.parse(readFileSync(peopleFile, "utf8")) as {
    users: { nid: number; name: string; role: AnnexUserRole }[];
    banks: { id: number; name: string }[];
  };

  const backups = path.join(path.dirname(path.resolve(dbFile)), "backups");
  mkdirSync(backups, { recursive: true });
  const backup = path.join(backups, `before-legacy-users-${Date.now()}.db`);
  const src = new DatabaseSync(dbFile);
  src.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
  src.close();

  // Stores hydrate lazily from localStorage: load the live data before the first store call.
  const before = readAll();
  for (const [k, v] of Object.entries(before)) localStorage.setItem(k, v);

  const added = { users: [] as string[], banks: [] as string[] };
  for (const u of people.users) {
    if (listSettingsUsers().some((x) => x.nameAr === u.name)) continue;
    createSettingsUser({ email: `qs-${u.nid}@azzammarine.local`, nameEn: "", nameAr: u.name, role: u.role, status: "active", phone: "" });
    added.users.push(u.name);
  }
  for (const b of people.banks) {
    const code = `BNK-${String(b.id).padStart(2, "0")}`;
    if (listBankAccounts().some((x) => x.code === code || x.nameAr === b.name)) continue;
    // Quick Systems kept bank names only — no balances or movements.
    createBankAccount({ code, nameEn: "", nameAr: b.name, bankName: b.name, accountNumber: "", currency: "EGP", status: "active", openingBalance: "" });
    added.banks.push(b.name);
  }

  const ops: { k: string; v: string | null }[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i)!;
    const v = localStorage.getItem(k);
    if (before[k] !== v) ops.push({ k, v });
  }
  if (ops.length) applyOps(ops);
  console.log(JSON.stringify({ backup, added, keysWritten: ops.map((o) => o.k) }, null, 2));
}

main().catch((error) => {
  console.error(String(error));
  process.exit(1);
});
