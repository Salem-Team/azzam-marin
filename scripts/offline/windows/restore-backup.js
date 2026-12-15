// Restores data\azzam.db from a daily backup (TA-BK-03). The server must be stopped first
// (restore-backup.bat does it). The current database is kept as data\backups\before-restore-<time>.db.
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { DatabaseSync } = require("node:sqlite");

const data = path.join(__dirname, "data");
const dirs = [path.join(data, "backups")];
const mirror = path.join(data, "backup-mirror.txt");
if (fs.existsSync(mirror)) {
  dirs.push(...fs.readFileSync(mirror, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
} else if (!/^c:/i.test(__dirname)) dirs.push("C:\\AzzamMarine-backups");

const files = [];
for (const dir of dirs) {
  try {
    for (const f of fs.readdirSync(dir)) if (/^azzam-\d{4}-\d{2}-\d{2}\.db$/.test(f)) files.push(path.join(dir, f));
  } catch {}
}
files.sort((a, b) => path.basename(b).localeCompare(path.basename(a)));
if (!files.length) {
  console.log("No backups found.");
  process.exit(1);
}
files.slice(0, 40).forEach((f, i) => console.log(`${String(i + 1).padStart(2)}. ${f}`));
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question("Number of the backup to restore (empty = cancel): ", (answer) => {
  rl.close();
  const pick = files[Number(answer) - 1];
  if (!pick) return console.log("Cancelled.");
  const check = new DatabaseSync(pick, { readOnly: true });
  const ok = check.prepare("PRAGMA integrity_check").get();
  check.close();
  if (Object.values(ok)[0] !== "ok") return console.log("That backup is damaged; nothing changed.");
  const db = path.join(data, "azzam.db");
  const keep = path.join(data, "backups", `before-restore-${Date.now()}.db`);
  if (fs.existsSync(db)) {
    const cur = new DatabaseSync(db);
    cur.prepare("VACUUM INTO ?").run(keep);
    cur.close();
  }
  for (const ext of ["-wal", "-shm"]) fs.rmSync(db + ext, { force: true });
  fs.copyFileSync(pick, db);
  console.log(`Restored ${pick}\nPrevious data kept in ${keep}`);
});
