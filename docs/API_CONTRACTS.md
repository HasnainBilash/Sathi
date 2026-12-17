# API Contracts — TripTrust (Sathi)

> **Last Updated:** 2026-12-17
> **Convention:** Next.js App Router Route Handlers (`/api/...`), JSON responses, standard HTTP status codes (`401` unauthenticated, `403` unverified/forbidden, `409` invalid state transition, `429` AI credit limit reached).

---

## 1. Auth & KYC
- `POST /api/auth/register` — Create account (phone + email + password).
- `POST /api/auth/otp/send` & `POST /api/auth/otp/verify` — Phone OTP verification.
- `POST /api/kyc/submit` — Authenticated user submits document type, number, front/back, selfie. Returns `201`.
- `GET /api/kyc/status` — Returns current user's `kyc_status` and rejection reason (never raw document numbers/URLs).

## 2. Trips & Discovery
- `GET /api/trips` — Public/unverified browse. Supports filters: `destination`, `startDate`, `endDate`, `minBudget`, `maxBudget`, `gender`, `minHostRating`. Returns redacted cards for unverified users.
- `POST /api/trips` — **Requires Verified KYC.** Creates `DRAFT` trip. Enforces subscription tier active-trip cap (`free`: 2, `plus`: 6, `pro`: unlimited; returns `403 ACTIVE_TRIP_LIMIT_REACHED`).
- `GET /api/trips/[id]` — Returns summary for verified non-members; full plan + ledger for active members.
- `GET /api/my-trips` — Authenticated dashboard for the signed-in user. Returns `hostedTrips`, `joinedTrips`, and `sentRequests` with `spotsLeft`, `estimatedPerPerson`, `pendingJoinRequests`, and creator reputation. Requires only a session (not verified KYC).
- `PATCH /api/trips/[id]` — Host only. Update basic info (`DRAFT`/`PUBLISHED`/`FORMING`).
- `POST /api/trips/[id]/transition` — Host only. Execute state transition (`publish`, `lock`, `start`, `complete`, `cancel`) with precondition checks inside `$transaction`.
- `GET /api/trips/[id]/manifest` — Active members only (`LOCKED`+). Returns shareable manifest JSON.

## 3. Join Requests & Members
- `POST /api/trips/[id]/join-requests` — **Requires Verified KYC.** Submit join request + intro message.
- `PATCH /api/trips/[id]/join-requests/[reqId]` — Host only. `accept` or `reject`.
- `PATCH /api/trips/[id]/members/[userId]` — Host only. Promote/demote `moderator`, `kick`, or mark `departed_mid_trip`.
- `POST /api/trips/[id]/leave` — Member leaves trip (subject to §5.4 rules).

## 4. Collaborative Planning & Costs
- `POST /api/trips/[id]/line-items` — Host/Mod only. Create line item.
- `PATCH /api/trips/[id]/line-items/[itemId]` — Host/Mod only. Creates new `version`, marks prior `superseded`.
- `POST /api/trips/[id]/line-items/[itemId]/vote` — Active member. Set `share` or `individual` (+ `individual_budget`).
- `POST /api/trips/[id]/line-items/[itemId]/comments` — Active member. Add comment.
- `POST /api/trips/[id]/add-requests` — Member. Propose new item or edit.
- `PATCH /api/trips/[id]/add-requests/[reqId]` — Host/Mod. `approve` or `reject`.
- `GET /api/trips/[id]/costs` — Returns deterministic per-member shares, Taka rounding, and savings summary.
  Individual-budget rule: each member's `individual` amount is deducted from the line item before the remainder is split among `share` participants. Every item's shares sum to its `effectiveTotal`; voided participations are excluded.

## 5. Payment Notices, Disputes & Settlement
- `GET /api/trips/[id]/notices` — Active member. Lists payment notices with linked `line_item_payments` and immutable `events` timeline.
- `POST /api/trips/[id]/notices` — Active member. Create `expense` (with `line_item_payments` allocations) or `settlement` notice.
- `POST /api/trips/[id]/notices/[noticeId]/events` — Active member / Host / Mod. Append `acknowledged`, `disputed` (note required), `withdrawn`, `resolution_upheld`, or `resolution_rejected` inside `SELECT ... FOR UPDATE` transaction.
- `GET /api/trips/[id]/settlement` — Returns `net[user]` and minimum-transaction settlement instructions.
  Nets include only `acknowledged` / `resolved` expense notices. Disputed, pending, or unlogged expenses stay outstanding, so nets may not sum to `৳0`; the UI shows the outstanding balance and transfers only settle confirmed balances.

## 6. Reputation, Safety & AI
- `GET /api/trips/[id]/ratings` — Active member. Returns blind-window status, submission counts, peers, own submitted ratings, and revealed ratings (once all members submit or 7 days pass).
- `POST /api/trips/[id]/ratings` — Active member in `COMPLETED` (within 7 days). Submit/update peer ratings (`reliability`, `communication`, `punctuality`, `overall`, `note`).
- `GET /api/users/[id]/reputation` — Public reputation summary + revealed ratings (plus host/admin/self-only `unresolved_recorded` Audit View).
- `POST /api/reports` — Verified user. Flag `user`, `trip`, or `payment_notice`.
- `GET /api/ai/draft-plan` — Verified user. Returns subscription tier, monthly AI credit limit, used count, and remaining credits.
- `POST /api/ai/draft-plan` — Verified user. Generates editable draft itinerary items (confidence ranges + BDT estimates) for `/trips/new` Step 2 within tier credit limit (`429 AI_CREDIT_LIMIT_REACHED` when exhausted).
- `POST /api/trips/[id]/ai-plan` — Host only. Generate or chat-edit itinerary for an existing `DRAFT` trip within tier credit limit (optional `apply: true` persists items).

## 7. Admin & Cron
- `GET /api/admin/kyc` & `POST /api/admin/kyc/[id]/review` — Admin only. Approve/reject KYC (with signed media URLs).
- `GET /api/admin/disputes` & `POST /api/admin/disputes/[noticeId]/resolve` — Admin only. Resolve escalated disputes.
- `GET /api/admin/reports` & `PATCH /api/admin/reports/[id]` — Admin only. Action/dismiss safety reports.
- `POST /api/cron/hourly-notices` & `POST /api/cron/daily-maintenance` — Protected by `CRON_SECRET`.
