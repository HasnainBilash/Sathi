# Phased Implementation Plan — TripTrust (Sathi)

> **Last Updated:** 2026-12-17
> **Status:** All 6 phases implemented & verified, plus presentation hardening (2026-12-17): `tsc` clean, `vitest` 23/23 passing, production build, and browser smoke tests. See [TESTING_GUIDE.md](TESTING_GUIDE.md) and [DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md).
> **Workflow Rule:** After each phase is completed, update all relevant docs (`IMPLEMENTATION_PLAN.md`, `API_CONTRACTS.md`, etc.) to match the implemented code and routes before moving on.

---

## Phase Overview

| Phase | Focus | Status | Key Deliverables |
|---|---|---|---|
| **Phase 1** | Schema, Auth, Manual KYC & Admin Queue | Done | New Prisma schema, seed data, keyed HMAC + encryption helpers, `/verify`, `/admin/kyc`, browse-only gate |
| **Phase 2** | Trip Lifecycle, Discovery & Join Flow | Done | 3-step trip creation, discovery filters, `DRAFT→PUBLISHED→FORMING→LOCKED` state machine, join requests, kick/leave, manifest |
| **Phase 3** | Collaborative Planning & Cost Engine | Done | Versioned `line_items`, `add_requests`, `line_item_comments`, `share`/`individual` voting, deterministic Taka rounding, savings card |
| **Phase 4** | Payment Ledger, Disputes & Settlement | Done | `payment_notices`, immutable `notice_events`, 2/3 quorum + 48h timer, dispute resolution + admin escalation (`/admin/disputes`), greedy settlement |
| **Phase 5** | Reputation, Ratings, Safety & Cron Jobs | Done | 7-day blind post-trip ratings, `user_reputation`, `/users/[id]`, `reports` queue (`/admin/reports`), hourly/daily cron endpoints, KYC retention purge |
| **Phase 6** | AI Itinerary Planner & Monetization | Done | Host-only AI planner with confidence indicators (`/api/ai/draft-plan`, `/api/trips/[id]/ai-plan`), outdated-price flagging, `ai_usage_logs`, subscription tier gates |
| **Hardening** | Presentation, demo data & UX fixes | Done | Logo/home/login redesign, `/my-trips`, `/profile`, costs-engine fix, ledger outstanding summary, 8 demo accounts / 6 trips |

---

## Phase 1: Database Foundation, Auth, Manual KYC & Browse-Only Gate

### Scope
- Replace prototype `prisma/schema.prisma` with the full TripTrust schema (`docs/DATABASE_SCHEMA.md`) and update `prisma/seed.ts` with verified, unverified, and admin accounts.
- Implement `src/lib/crypto/kyc.ts` (HMAC-SHA256 keyed hash + AES-256-GCM encryption) and private file upload adapter.
- Build `/verify` submission flow (NID/passport + selfie + phone OTP).
- Build `/admin/kyc` review queue (approve/reject with reason, duplicate hash check).
- Enforce browse-only mode for unverified users across `/trips` and API routes.

### User Verification Gate (After Phase 1 Build)
1. **Unverified Browse Check:** Log in as an unverified user → go to `/trips` → verify you see the preview banner and trip cards, and clicking "Post Trip" or "Request to Join" redirects/prompts you to `/verify`.
2. **KYC Submission:** Go to `/verify` → upload ID front/back + selfie + NID number → submit → confirm status shows `pending`.
3. **Admin Review:** Log in as admin → go to `/admin/kyc` → review the pending submission → click **Approve** → verify the user now shows the **"ID Reviewed"** badge and can access `/trips/new`.
4. **Duplicate Check:** Try submitting the same NID number on a second account → verify it is blocked.
5. **Green Light:** Confirm → commit & push Phase 1 to GitHub.

---

## Phase 2: Trip Lifecycle, Discovery & Join Requests

### Scope
- Build `/trips` discovery board with filters (destination, dates, budget range, gender preference, host rating).
- Build `/trips/new` (Step 1 Basic Info → `DRAFT`, Step 3 Deadlines → `PUBLISHED`).
- Implement trip state machine (`src/lib/trips/stateMachine.ts`) with `$transaction` guards for `publish`, `lock` (including `join_deadline` deadlock guard), `start`, `complete`, `cancel`.
- Build Join Request flow (requester intro + host view of requester reputation + accept/reject) and member management (promote/demote moderator, kick, leave, `departed_mid_trip`).
- Build shareable **Trip Manifest** (`/trips/[id]/manifest`) generated at `LOCKED`.

### User Verification Gate (After Phase 2 Build)
1. **Create & Publish:** As a verified host, go to `/trips/new` → fill basic info → add 1 placeholder item → click **Publish** → verify trip appears on `/trips`.
2. **Filter Discovery:** On `/trips`, test gender filter (`women_only` / `mixed`) and destination search.
3. **Join Request:** As a second verified user, open the trip → click **Request to Join** with an intro message → switch to host → accept the request → verify trip transitions from `PUBLISHED` to `FORMING`.
4. **Manifest & Cancel:** Test locking the trip and viewing `/trips/[id]/manifest`, and test cancelling a `PUBLISHED` trip.
5. **Green Light:** Confirm → commit & push Phase 2 to GitHub.

---

## Phase 3: Collaborative Planning & Deterministic Cost Engine

### Scope
- Build pure, unit-tested cost & rounding engine (`src/lib/ledger/costs.ts`) with Vitest tests.
- Build **Plan & Costs** tab on `/trips/[id]`:
  - Host/Mod CRUD for `line_items` with `version` history (*who changed what, when*).
  - Member `add_requests` (propose new/edited item → host/mod approve or reject) and `line_item_comments`.
  - `share` vs. `individual` (+ `individual_budget`) voting per member.
  - Lock guard: block `FORMING → LOCKED` if any active member has unvoted approved items.
  - Live **Savings Card** (2 numbers + 1 dynamic sentence) and deterministic Taka rounding display.

### User Verification Gate (After Phase 3 Build)
1. **Versioning:** As host, add a line item (e.g., Chander Gari ৳10,000) → edit it to ৳10,001 → open Edit History and verify v1 is preserved as `superseded`.
2. **Voting & Rounding:** With 3 members (2 `share`, 1 `individual` with ৳1,500) on a ৳9,001 item, verify the individual pays ৳1,500 and the sharers split the remaining ৳7,501 deterministically (earliest-joined gets `৳3,751`, second gets `৳3,750`). The item must sum to ৳9,001; individual budgets must not be double-counted.
3. **Add-Request & Lock Guard:** Leave 1 item unvoted by a member → try to click **Lock Roster** → verify it blocks and shows who hasn't voted. Submit an `add_request` as a member → approve as host.
4. **Green Light:** Confirm → commit & push Phase 3 to GitHub.

---

## Phase 4: Payment Ledger, Disputes & Settlement

### Scope
- Build pure, unit-tested settlement engine (`src/lib/ledger/settlement.ts`) with greedy minimum-transaction matching and zero-sum assertion.
- Build **Ledger & Settlement** tab on `/trips/[id]`:
  - Create `expense` notices linked to `line_items` (`line_item_payments`) with TrxID/receipt upload.
  - Concurrency-safe (`SELECT ... FOR UPDATE`) event endpoint for `acknowledged`, `disputed` (note required), `withdrawn`, `resolution_upheld`, `resolution_rejected`.
  - 2/3 quorum logic + mid-trip offline deadline extension (`trip.end_date + 48h`).
  - Conflict-of-interest escalation to `/admin/disputes` when host is payer or disputer.
  - Settlement instructions UI + `settlement` notice flow ("I paid Ahmed" → Ahmed acknowledges).

### User Verification Gate (After Phase 4 Build)
1. **Expense & Quorum:** In a 3-member `LOCKED` trip, Member A logs a ৳6,000 hotel payment → Member B acknowledges → verify it reaches `acknowledged` (2/3 met or all acked).
2. **Dispute & Escalation:** Member B logs a payment → Member C disputes with a note → Host resolves (`resolution_upheld`). Then Host logs a payment → Member B disputes → verify it auto-escalates to `/admin/disputes` (Host cannot self-resolve).
3. **Settlement Loop:** Complete the trip → verify "Who owes whom" shows exact `৳` transfers. When every expense is acknowledged, transfers sum to zero (Kuakata is the seeded clean example). If a notice is disputed or pending, the ledger shows an outstanding balance and transfers only settle confirmed balances (Srimangal is the seeded example) → debtor logs a `settlement` notice → creditor acknowledges.
4. **Green Light:** Confirm → commit & push Phase 4 to GitHub.

---

## Phase 5: Reputation, Ratings, Safety Reports & Cron Jobs

### Scope
- Build 7-day post-trip rating form (`reliability`, `communication`, `punctuality`, `overall`) hidden until window closes or all members submit.
- Build `user_reputation` recomputation and public/host-only profile views (`/profile`, `/users/[id]`) including the `unresolved_recorded` Audit View.
- Build **Report** button on users/trips/notices + `/admin/reports` queue.
- Implement `/api/cron/hourly-notices` (2/3 quorum auto-ack & expiry) and `/api/cron/daily-maintenance` (trip auto-transitions, reputation recompute, 90-day archive, 30-day KYC retention purge, nightly ledger reconciliation).

### User Verification Gate (After Phase 5 Build)
1. **Ratings:** On a `COMPLETED` trip, submit ratings from all members → verify averages appear on `/users/[id]` only after all submit (or window closes).
2. **Reputation & Audit View:** Verify `disputes_lost_as_payer` / `disputes_lost_as_disputer` and `unresolved_recorded` audit timelines render accurately on profile.
3. **Cron Simulation:** Trigger `/api/cron/hourly-notices` with `CRON_SECRET` on a past-deadline notice → verify `auto_acknowledged` (if ≥2/3 acked) or `auto_expired` (`unresolved_recorded`).
4. **Green Light:** Confirm → commit & push Phase 5 to GitHub.

---

## Phase 6: AI Itinerary Planner & Subscription Tiers

### Scope
- Build host-only AI planning assistant on `/trips/new` (Step 2) and `DRAFT` trips:
  - Generates categorized `line_items` with BDT estimates and confidence ranges.
  - Conversational plan adjustment + "Flag outdated price" button.
  - Enforces monthly/trip credit limits via `ai_usage_logs`.
- Add subscription tier gates (`free`: 2 active trips / 3 AI credits; `plus` / `pro` perks) without ever paywalling KYC, joining, or trust signals.

### User Verification Gate (After Phase 6 Build)
1. **AI Generation:** As a `free` host on `/trips/new`, prompt the AI for a 3-day Sajek trip → verify editable draft line items appear with confidence ranges.
2. **Credit Cap:** Exhaust the 3 free AI credits → verify the 4th request gracefully falls back to manual editing with an upgrade prompt.
3. **Final Regression & Green Light:** Run full `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` → push Phase 6 to GitHub.

---

## Presentation Hardening (2026-12-17)

### Scope
- New logo, navbar/footer, home page, and login demo grid; `/my-trips` dashboard and `/profile` reputation/audit page.
- Fix the cost engine double-counting individual budgets; add regression tests.
- Add total share / total paid / outstanding summary to the ledger; clarify that only acknowledged/resolved expenses count.
- Enrich the idempotent seed with 8 accounts and 6 trips across all statuses, plus women-only, pending requests, versioning, add-ons, disputes, ratings, and a zero-sum completed trip.
- Redesign the global shell with the warm cream/moss/lime system, Instrument Serif + Geist type, new logo/favicon, glass navbar/footer, and dark footer.
- Rebuild `/trips` as an image-led discovery board with a dark hero and working filters.
- Replace the simple posting form with a 3-step dynamic planner: live budget, add/remove items, AI drafts, autosave/restore, clamped days, validation, and draft/publish actions.
- Clear stale trip-detail errors on successful refetch; fix the Next 16 route-id/loading edge cases.
- Add a 15-second `/api/trips` feed cache keyed by auth visibility/filters, with `Cache-Control` headers.
- Fix trip-detail refresh after accept/reject/actions with cache-busted requests; make login demo accounts switch sessions cleanly.
- Update all docs to match implemented behavior and add `docs/DEMO_ACCOUNTS.md`.

### Verification
1. `npx tsc --noEmit` — 0 errors.
2. `npm test` — 6/6 files, 23/23 tests passing.
3. `npm run build` — production build succeeds.
4. Browser pass: accept Farhana on Sajek (published → forming, 2/8, pending list clears); accept Sadia on Saint Martin (women-only, 2/6); open Kuakata ledger (total share = paid = ৳8,100, Balanced, two transfers); open Srimangal ledger (15,501 share, 9,000 paid, 6,501 outstanding, escalated dispute); admin `/admin/kyc`, `/admin/disputes`, `/admin/reports`; switch demo accounts without manual sign-out.
5. Planner/design pass: build a trip in `/trips/new`, verify the live estimate changes with item edits, restore a saved draft after reload, clamp an over-range day to the trip length, validate a missing title, publish a trip, and confirm the trip page renders. Reopen `/trips/[id]` while the API is slow (or cold) and confirm the skeleton stays visible with no “Trip not found”; a genuine missing UUID should show not-found only after the failed request resolves.
6. Performance: warm `/api/trips` repeat requests should return from the 15s feed cache in milliseconds; document the cold-DB first-request cost separately rather than calling it a regression.
