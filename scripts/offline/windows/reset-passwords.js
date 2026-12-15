// Clears every sign-in password (TA-SEC-01 recovery). ERP data is not touched.
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const db = new DatabaseSync(path.join(__dirname, "data", "azzam.db"));
db.exec(
  "CREATE TABLE IF NOT EXISTS auth_password (user_id TEXT PRIMARY KEY, hash TEXT NOT NULL, updated_at TEXT NOT NULL); DELETE FROM auth_password",
);
console.log("Passwords cleared. The next sign-in is the first-run setup (administrator chooses a new password).");
