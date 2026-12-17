# Coordinator checks in the built-in Claude browser (not connected Chrome)

These checks were run against the production build of the frozen snapshot at `localhost:3499`, in the real (empty) workspace of the built-in browser profile. That profile is separate from the user's own browsers. Each check was run independently of the frontend worker.

| # | Check | Steps | Result | Verdict |
|---|---|---|---|---|
| C1 | Row navigation, FE-01 | `/customers` at 1024 px: clicked the centre of the 3rd cell (phone "+20-3-480-1200") of the first row. That row shows `cursor:pointer`, and its first cell links to `/customers/cus-alexandria-marine` | The URL stayed `/customers`. `elementFromPoint` hits a `TD` with no enclosing link | **FE-01 confirmed** |
| C2 | Error state: unreadable stored data | Set `azzam-marine:customers:v1` to a truncated JSON string, then loaded `/customers` | The original value was preserved under `azzam-marine:quarantine:v1:customers:v1:…`. The page shows **"Customers 2 / 2"**, which is the seed data, and the seed was written back to the key. No `role=alert` or `status` element appears and nothing on the page warns the user | **FAIL (P2)**: the error state silently shows seed data instead of a warning or a blocked view. Matches DI N5 |
| C3 | Error state: write failure (storage full) | Filled localStorage until 1-byte writes failed, then submitted a valid "New customer" form (EN name, AR name, phone) | Not stored. The dialog stays open with the input kept. Live region: **"Could not save. Try again."** | **PASS** for surfacing the failure. P3: the message is generic and does not tell the user that browser storage is full or what to do |
| C3a | Same, with about 1 KB still free | Filled with 1 KB chunks only, then saved | Stored; "Customer created" is correct because space remained | Not a defect; it explains why the first attempt saved |

Clean-up: the filler keys were removed and the customers key restored to its original value. The activity log for this test server's real workspace may still hold a "created Quota Test Co" row.
