# TripTrust (Sathi) — Complete Testing Guide

This guide walks through **automated verification** and **end-to-end manual testing** for all 6 phases of TripTrust (Sathi).

---

## 1. Prerequisites & Environment

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Confirm `.env` values:**
   - `DATABASE_URL` — reachable PostgreSQL database
   - `NEXTAUTH_SECRET` — session signing secret
   - `KYC_HASH_SECRET` — HMAC secret for NID/passport deduplication
   - `KYC_ENCRYPTION_KEY` — 32-byte key (hex or base64) for AES-256-GCM encryption
   - `CRON_SECRET` — bearer token for `/api/cron/*` endpoints
   - `GEMINI_API_KEY` — *(optional)* enables live Gemini AI itineraries; if unset, the app uses a deterministic Bangladesh-aware fallback automatically
3. **Push schema & seed sample data:**
   ```bash
   npx prisma db push
   npm run seed
   ```
   > **Note:** `npm run seed` resets the database to a clean test state.

### Seeded Test Accounts

| Role / State | Email | Password |
|---|---|---|
| Verified Host (`Tanvir Ahmed`, `free` tier) | `tanvir@sathi.travel` | `sathi123` |
| Verified Traveler (`Nusrat Jahan`, `plus` tier) | `nusrat@sathi.travel` | `sathi123` |
| Verified Traveler (`Farhana Islam`, `free` tier) | `farhana@sathi.travel` | `sathi123` |
| Verified Traveler (`Sadia Islam`, `plus` tier) | `sadia@sathi.travel` | `sathi123` |
| Verified Host (`Ayesha Khan`, `free` tier) | `ayesha@sathi.travel` | `sathi123` |
| Unverified Traveler (`Rakib Hasan`) | `rakib@sathi.travel` | `sathi123` |
| Pending KYC (`Karim Uddin`) | `karim@sathi.travel` | `sathi123` |
| Admin (`Sathi Admin`) | `admin@sathi.travel` | `admin123` |

---

## 2. Automated Verification Checks

Run these commands from the project root:

```bash
# 1. TypeScript typecheck
npx tsc --noEmit

# 2. Unit tests (crypto, state machine, costs, settlement, ratings, tiers)
npm test

# 3. ESLint on app code
npx eslint src/components/ReportModal.tsx src/components/LedgerAndSettlementTab.tsx src/components/RatingsTab.tsx src/app/admin/disputes/page.tsx src/app/admin/reports/page.tsx src/app/users/[id]/page.tsx src/app/trips/[id]/page.tsx src/app/trips/new/page.tsx src/app/admin/kyc/page.tsx src/lib/reputation/recompute.ts src/lib/tiers.ts src/lib/ai/planner.ts

# 4. Production build
npm run build
```

**Expected results:**
- `tsc --noEmit`: 0 errors
- `npm test`: 6 test files passed, 23 tests passed
- `npm run build`: succeeds cleanly (`27/27` static pages + dynamic API routes)

---

## 3. Start the App

```bash
npm run dev
```

Open [http://localhost:3100](http://localhost:3100) (this checkout's dev server; if port 3100 is busy, use the printed Next.js port and update `NEXTAUTH_URL`). Use separate browser windows/incognito profiles when testing host vs. member vs. admin flows simultaneously.

---

## 4. Phase-by-Phase Manual Test Checklist

### Phase 1: Auth, Manual KYC & Browse-Only Gate
1. **Unverified Browse-Only Mode:**
   - Sign in as `rakib@sathi.travel` (`sathi123`).
   - Go to `/trips`. Confirm the preview banner appears and trip cards are browsable.
   - Try navigating to `/trips/new` or requesting to join a trip. Confirm it prompts/redirects to `/verify`.
2. **KYC Submission:**
   - On `/verify`, upload front image, back image, selfie, and enter a unique NID number. Submit.
   - Confirm status shows `pending`.
3. **Duplicate Document Guard:**
   - Register a new account and attempt to submit the **exact same NID number** used in step 2 (or Karim's seeded NID `1995261234567`). Confirm the API rejects it as a duplicate.
4. **Admin KYC Review:**
   - Sign in as `admin@sathi.travel` (`admin123`) and visit `/admin/kyc`.
   - Confirm Karim's pending submission appears. Click **Approve** (or **Reject** with a reason).
   - Confirm approved users now have the **ID Reviewed** badge and can access `/trips/new`.

### Phase 2: Trip Lifecycle, Discovery, Join Requests & Manifest
1. **Create & Publish a Trip:**
   - Sign in as `tanvir@sathi.travel` (`sathi123`) and open `/trips/new`.
   - Fill title, destination (comma-separated stops), dates, max members, gender preference, and keep/add at least 1 line item.
   - Click **Publish** → confirm the trip appears on `/trips`.
2. **Discovery Filters:**
   - On `/trips`, test destination search, gender preference (`women_only` / `men_only` / `mixed`), budget range, and minimum host rating filters.
3. **Join Request & Accept (`published → forming`):**
   - Sign in as `farhana@sathi.travel` (`sathi123`) and open the seeded **Sajek Valley** trip. Confirm her request shows as pending.
   - Switch to host `tanvir@sathi.travel` (`sathi123`). On the trip page, click the requester's name to verify their `/users/[id]` reputation profile loads.
   - Click **Accept** → confirm the trip changes to `forming`, shows `2 / 8 members`, Farhana appears in Active Members, and the pending request list clears without a manual reload (the page refetches with a cache-busted request).
4. **Member Controls & Manifest:**
   - Test promoting/demoting a member as Moderator, locking the trip (after all members vote — see Phase 3), and opening `/trips/[id]/manifest`.
   - Verify cancelling a `published` trip updates status to `cancelled`.

### Phase 3: Collaborative Planning & Deterministic Cost Engine
1. **Line Item Versioning:**
   - In the **Plan & Costs** tab as host/mod, add a line item (e.g., `Chander Gari` = `10000`).
   - Edit its amount to `10001`. Open **Edit History** and verify v1 is preserved as `superseded`.
2. **Voting & Deterministic Rounding:**
   - With 3 members (2 voting `share`, 1 voting `individual` with budget `1500`) on a `৳9,001` item, verify the individual pays `৳1,500` and the sharers split `৳7,501` deterministically (`৳3,751` to earliest-joined, `৳3,750` to second). The item must sum to `৳9,001`; individual budgets must not be double-counted.
3. **Add Requests & Lock Guard:**
   - As a regular member, submit an **add request** proposing a new item; as host/mod, approve it.
   - Leave one approved item unvoted by a member and try to click **Lock Roster**. Confirm the transition is blocked until every active member votes.

### Phase 4: Payment Ledger, Disputes & Settlement
1. **Expense Notice & Acknowledgment:**
   - On a `locked`, `in_progress`, or `completed` trip, open the **Ledger & Settlement** tab.
   - Log an expense linked to an approved/locked line item with a BDT amount and optional TrxID/receipt URL.
   - Switch to another member and click **Acknowledge**. Confirm status updates and the immutable event trail records the action.
2. **Dispute & Conflict-of-Interest Escalation:**
   - As a non-host member, log an expense; have another member click **Dispute** and enter a required reason. Verify an uninvolved host/mod sees **Uphold Payment** / **Reject Payment**.
   - As the **host**, log an expense; have a member dispute it. Confirm it shows **Escalated to Admin** and the host **cannot** self-resolve.
   - Sign in as `admin@sathi.travel`, visit `/admin/disputes`, and resolve it (`Uphold` or `Reject`).
3. **Settlement & Outstanding Balance:**
   - Open the seeded **Kuakata** trip as `nusrat@sathi.travel` → `Ledger & Settlement`. Confirm total share = total paid = `৳8,100`, the card says **Balanced**, and the two transfers (`Tanvir → Nusrat ৳2,700`, `Farhana → Nusrat ৳600`) settle the nets.
   - Open the seeded **Srimangal** trip. Confirm total share `৳15,501`, total paid `৳9,000`, outstanding `৳6,501`, and only confirmed balances in **Minimum Transfers**; the escalated ৳3,500 dispute is intentionally not counted as paid.
   - As a debtor on a fully settled trip, click **I paid `<name>`**. Switch to the creditor and click **Acknowledge** → confirm the confirmed amount badge appears.

### Phase 5: Reputation, Blind Ratings, Safety Reports & Cron Jobs
1. **Blind 7-Day Ratings:**
   - On a `completed` trip, open the **Ratings** tab.
   - Submit a rating as one member. Confirm it stays **blind** (hidden) until every active member rates every other member or 7 days pass.
   - Submit the remaining peer ratings and confirm revealed ratings appear in both the trip tab and `/users/[id]`.
2. **Safety Reports Queue:**
   - Click **Report** on a trip, user profile (`/users/[id]`), or payment notice. Submit a reason (≥ 5 characters).
   - Sign in as `admin@sathi.travel`, open `/admin/reports`, and test **Mark Reviewed**, **Mark Actioned**, and **Dismiss**.
3. **Cron Endpoints:**
   Replace `<CRON_SECRET>` with your `.env` value:
   ```bash
   # Unauthorized check (expect 401)
   curl -i -X POST http://localhost:3100/api/cron/hourly-notices

   # Authorized hourly quorum / expiry check (expect 200 JSON)
   curl -s -X POST http://localhost:3100/api/cron/hourly-notices \
     -H "Authorization: Bearer <CRON_SECRET>"

   # Authorized daily maintenance & reconciliation (expect 200 JSON)
   curl -s -X POST http://localhost:3100/api/cron/daily-maintenance \
     -H "Authorization: Bearer <CRON_SECRET>"
   ```

### Phase 6: AI Itinerary Planner & Subscription Tiers
1. **Host-Only AI Draft Generation:**
   - Sign in as a verified user (`tanvir@sathi.travel`) and open `/trips/new`.
   - In **Step 2**, verify the credit badge shows `Free: 3/3 credits left` (assuming fresh seed).
   - Enter a prompt (e.g., `Budget 3-day Sajek trip from Dhaka with Chander Gari`) and click **Generate Draft**.
   - Confirm categorized BDT line items populate with confidence levels, min–max price ranges, notes, and a **Flag outdated price** toggle. Confirm credits decrement to `2/3`.
2. **Credit Cap Fallback:**
   - Generate 2 more drafts to reach `0/3` credits.
   - Click **Generate Draft** a 4th time → confirm HTTP `429` error message appears and manual line-item editing still works normally.
3. **Active Trip Tier Cap:**
   - As a `free` tier host, create 2 active trips (`draft`/`published`/`forming`/`locked`/`in_progress`).
   - Attempt to create a 3rd active trip → confirm `POST /api/trips` returns `403` (`ACTIVE_TRIP_LIMIT_REACHED`).

---

### Presentation Smoke Test (20 minutes)

1. Sign in as `farhana@sathi.travel` → open **Sajek** → confirm pending request.
2. Sign in as `tanvir@sathi.travel` → open **Sajek** → **Accept** → confirm `FORMING`, `2 / 8`, and the pending list clears without reload.
3. Sign in as `nusrat@sathi.travel` → open **Cox's Bazar** → `Plan & Costs` → show bus v1/v2 history, Farhana's comment, and the pending add-on request.
4. Sign in as `nusrat@sathi.travel` → open **Srimangal** → `Ledger & Settlement` → show `৳15,501` share / `৳9,000` paid / `৳6,501` outstanding, the three notices, and the escalated host dispute.
5. Sign in as `admin@sathi.travel` → `/admin/disputes` → resolve the Srimangal notice; return to the ledger and confirm balances update.
6. Sign in as `nusrat@sathi.travel` → open **Kuakata** → `Ledger & Settlement` → show `৳8,100` / `৳8,100`, **Balanced**, and two transfers summing to zero.
7. Sign in as `tanvir@sathi.travel` → open **Bandarban** → `Ratings` → show peer ratings; open `/profile` → reputation, history, and the unresolved-notice Audit View.
8. Sign in as `sadia@sathi.travel` → open **Saint Martin** → pending request; sign in as `ayesha@sathi.travel` → **Accept** → `FORMING`, `2 / 6`.
9. Sign in as `rakib@sathi.travel` → browse → try to post/join → confirm the KYC gate. Sign in as `karim@sathi.travel` → as admin approve `/admin/kyc` → Karim can post/join.
10. As admin, open `/admin/reports` → show the pending payment-notice report and the reviewed Sajek report.

---

## 5. Quick API Guard Smoke Test

With the server running on port `3100` (or your printed dev port), verify core guards return expected HTTP status codes:

```bash
curl -s -o /dev/null -w "GET /api/trips -> %{http_code}\n" http://localhost:3100/api/trips
curl -s -o /dev/null -w "GET /api/admin/disputes (unauth) -> %{http_code}\n" http://localhost:3100/api/admin/disputes
curl -s -o /dev/null -w "GET /api/admin/reports (unauth) -> %{http_code}\n" http://localhost:3100/api/admin/reports
curl -s -o /dev/null -w "POST /api/reports (unauth) -> %{http_code}\n" -X POST http://localhost:3100/api/reports -H 'Content-Type: application/json' -d '{}'
curl -s -o /dev/null -w "POST /api/ai/draft-plan (unauth) -> %{http_code}\n" -X POST http://localhost:3100/api/ai/draft-plan -H 'Content-Type: application/json' -d '{}'
curl -s -o /dev/null -w "POST /api/cron/hourly-notices (no secret) -> %{http_code}\n" -X POST http://localhost:3100/api/cron/hourly-notices
curl -s -o /dev/null -w "POST /api/cron/daily-maintenance (no secret) -> %{http_code}\n" -X POST http://localhost:3100/api/cron/daily-maintenance
```

Expected: `200` for `GET /api/trips`, and `401` for all other lines.

---

## 6. Planner, Design & Performance Pass (2026-12-17)

### Automated Gate
- `npx tsc --noEmit` — 0 errors.
- `npm test` — 6/6 files, 23/23 tests passing.
- `npm run lint` — 0 errors (three existing `<img>` warnings; these are acceptable for remote Unsplash/avatar imagery).
- `npm run build` — production build succeeds: 27/27 static pages plus all dynamic API routes.
- `/api/trips` feed cache: first cold request may take several seconds on the managed PostgreSQL; a repeat request within 15s should return from the in-process cache in milliseconds. Record the cold-start cost separately from the regression result.
- `/api/my-trips` and `/api/trips/[id]`: warm repeat requests use the 15-second per-user/per-viewer cache; after a trip transition, join accept/reject, cancellation, or edit, the next request must bypass the cache and reflect the change. Record cold-DB first-request cost separately.

### Manual Planner Pass
1. Sign in as a verified host (e.g., `sadia@sathi.travel` / `sathi123`) and open `/trips/new`.
2. Fill a title, comma-separated destinations, start/end dates, max travellers, and the default `Group Transport` item. Confirm the sticky live budget and the mobile bottom-bar estimate update as you edit.
3. Add a second item, change its category/day/price, and confirm the plan estimate, per-person amount, and item count update live.
4. Open **Review**, confirm the line-item list and publish summary match the live budget, then **Save as draft**. Confirm the trip appears under `/my-trips` as a draft and the host-only trip page shows `DRAFT` plus **Publish Trip**.
5. Reload `/trips/new` and confirm the autosaved draft restores before first paint (title, dates, items, and AI summary if present). Use **Start fresh** to clear it.
6. Add an item with a day beyond the selected date range (or seed a draft with a high day number) and confirm it clamps to the trip length in the live card and review; confirm the submitted item uses the clamped day.
7. Clear the title and click **Continue**; confirm the inline validation message and that the flow stays on Basics. Restore the title and continue.
8. Publish a test trip, confirm it appears on `/trips`, open it, and verify the trip page renders the title, host, status, dates, line items, and host controls. Delete the test trip afterwards.
9. On a valid trip page, let the first API request run slowly (cold DB/network throttling) and confirm the skeleton stays visible with no “Trip not found”; after it resolves, confirm the title, host, dates, line items, and totals. A genuinely missing UUID should show “Trip not found” only after the failed request resolves.
10. Check `/trips` destination search (e.g., `Sajek` → 1 result), a group filter, and **Clear filters** → 3 results. Confirm cards include imagery, status/group pills, host avatar, per-person price, and spots left.
11. Sign in as an unverified user and confirm `/trips` shows the preview banner and `/trips/new` blocks with the KYC gate.
12. Sign in as Tanvir (`tanvir@sathi.travel` / `sathi123`) and open `/my-trips`: confirm **Hosted 3** and **Joined 1**, with no “Unable to load your trips” error. Accept/reject or cancel a join request, return to `/my-trips`, and confirm the counts/list update immediately through cache invalidation — not after the 15-second TTL.
13. On desktop, hover a trip card and a primary button; the 180ms card tilt/160ms button press should feel immediate with no jank, and touch devices should not tilt. On `/trips/new`, confirm the form and live preview stay still while hovering, the preview sticks at 96px, and a 390px viewport has no horizontal overflow with 16px form inputs.
