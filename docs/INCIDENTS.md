# Lead Desk: Incident Report

All six incidents are fixed. Each has a test that failed before the fix and passes after it (`npm test`: 15 passing).

I used an AI assistant (Claude) to investigate the code and suggest tests and fixes. I applied the changes, ran each test before and after, and checked the app in the browser. See TRANSCRIPT.md.

| # | Reported problem | Root cause | Test commit → Fix commit |
|---|---|---|---|
| 1 | Late-night leads missing | Start time had no time zone | `5b92950` → `c440447` |
| 2 | "Leads today" drops to zero | Count kept in server memory | `2f7b015` → `89333c8` |
| 3 | Slow leads list | Extra queries for every lead | `0a0b4fa` → `bf18830` |
| 4 | Other team's leads visible | Missing permission checks | `fd69f14` → `e65435c` |
| 5 | Notes empty after migration | Migration copied nothing | `7aa2529` → `f02c36e`, `78b9da3` |
| 6 | Duplicate leads and emails | Repeat submissions not checked | `eca7eb0` → `8188872` |

---

## 1. Late-night leads missing from the summary

**How I found it:** reviewed the date window, then ran it with the server set to UTC.

**Root cause:** the start of "yesterday" had no time zone, so it used the server's clock. AWS Lambda uses UTC by default, even in the Mumbai region.

**Fix:** added `+05:30` to the start time.

**Before → After:** summary started at 5:30 AM IST → starts at midnight IST.

**Test:** `test/incident1-digest.test.js`

## 2. "Leads today" drops to zero

**How I found it:** ran two copies of the app on one database and compared their counts.

**Root cause:** each copy kept its own count in memory, which was lost on restart.

**Fix:** count leads from the database, starting at midnight IST.

**Before → After:** copies could disagree → both give the same count.

**Test:** `test/incident2-counter.test.js`

## 3. Leads list takes several seconds

**How I found it:** counted the database queries made by one request.

**Root cause:** two extra queries for every lead, for its owner and note count.

**Fix:** one joined query, plus an index on `notes(lead_id)`.

**Before → After:** 42 queries for 20 leads → 2 queries.

**Test:** `test/incident3-speed.test.js`

## 4. Sales manager can see Accounts leads

**How I found it:** tested the list, detail and add-note routes as different roles.

**Root cause:** managers had no team filter. The detail and add-note routes had no permission check at all.

**Fix:** filter managers by team and apply the same rule to all three routes.

**Before → After:** another team's lead could be opened by its id → returns 404.

**Test:** `test/incident4-access.test.js`

## 5. Notes show up empty

**How I found it:** added a note to the old table layout, then ran the migrations.

**Root cause:** migration 003 copied only rows where the new, empty column already had a value. The seed script also filled only the old column.

**Fix:** new migration 004 copies the old text. The seed script fills both columns.

**Before → After:** notes appeared blank → original text shows.

**Test:** `test/incident5-notes.test.js`

## 6. Duplicate leads and thank-you emails

**How I found it:** sent the same submission twice at once.

**Root cause:** `submission_id` was saved but never checked.

**Fix:** unique index, save the lead first, and email only new leads.

**Before → After:** 2 leads and 2 emails → 1 lead and 1 email.

```mermaid
flowchart LR
  subgraph Before
    A[Form sent] --> B[Send email] --> C[Save lead]
  end
  subgraph After
    D[Form sent] --> E{Already saved?}
    E -->|Yes| F[Return same lead]
    E -->|No, save it| G[Send email]
  end
  classDef bad fill:#ffe3e3,stroke:#c92a2a,color:#000
  classDef good fill:#d3f9d8,stroke:#2b8a3e,color:#000
  class A,B,C bad
  class D,E,F,G good
```

**Test:** `test/incident6-duplicates.test.js`

---

## Decisions and limitations

- **Old duplicates are kept.** The migration only clears their repeated `submission_id`, so no data is deleted.
- **Email retry:** if the email fails after the lead is saved, a retry does not resend it.
- **Not fixed, outside the six incidents:** login trusts the `x-user-id` header, which can be faked. The digest route needs no login and returns lead names and emails.
- **Also fixed:** `npm test` did not run on Node 24, so I updated the test script.