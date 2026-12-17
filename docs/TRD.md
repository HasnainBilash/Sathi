# Technical Requirements Document (TRD) — TripTrust (Sathi)

> **Status:** Implemented (Phases 1–6 Complete)  
> **Last Updated:** 2026-12-17
> **Base Repository:** `/home/hasnainbilash/Documents/Sathi`

---

## 1. Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| **Framework** | Next.js 16 (App Router, Turbopack, TypeScript) | Existing repo foundation (`next: 16.4.6`, `react: 19.3.0`) |
| **Styling** | Tailwind CSS v4 + Lucide React | Mobile-first responsive UI |
| **Database & ORM** | PostgreSQL (Neon Serverless) + Prisma 6 (`^6.4.1`) | Relational integrity + `$transaction` |
| **Authentication** | NextAuth.js v5 (`next-auth@^5.0.0-beta.32`) | Credentials + Phone OTP (Bangladesh SMS provider in prod, simulated/dev OTP in local) |
| **File Storage** | S3-compatible (AWS S3 / DigitalOcean Spaces) | Private bucket with SSE-KMS/AES256 & signed URLs; local filesystem/mock adapter for dev |
| **Background Jobs** | Cron / Scheduled Worker (Vercel Cron / `pg-boss` / node-cron) | Hourly notice sweep, daily trip transitions, reputation recompute, KYC purge |
| **AI Layer** | Google Gemini (`gemini-2.0-flash`) via Next.js server routes (`src/lib/ai/planner.ts`) | Structured JSON itinerary output with deterministic Bangladesh fallback + credit metering (`ai_usage_logs`) |

---

## 2. Security & Data Protection

### 2.1 KYC & Sensitive PII
- **Keyed Deduplication Hash:** Compute `document_number_hash = HMAC_SHA256(KYC_HASH_SECRET, normalized_doc_type + ":" + normalized_doc_number)`. Never use an unkeyed SHA-256 hash because 10/17-digit NIDs are low-entropy.
- **Encryption at Rest:** Encrypt `document_number_encrypted` using AES-256-GCM with `KYC_ENCRYPTION_KEY` before storing in PostgreSQL.
- **Private Media Access:** KYC images (`document_front_url`, `document_back_url`, `selfie_url`) and payment receipts (`receipt_url`) must **never** be stored in `public/`. Serve only to authorized reviewers/trip members via short-lived signed URLs (e.g., 5-minute TTL).
- **Retention Purge:** Daily job deletes raw KYC images and `document_number_encrypted` 30 days after `kyc_verified_at` and sets `purged_at = now()`, preserving `document_number_hash` for ban-evasion and duplicate checks.

### 2.2 Authorization & Access Control
Every API route and Server Action must enforce three layers:
1. **Session Auth:** Valid NextAuth session (`user.id`, `user.role`, `user.kycStatus`, `user.bannedAt`).
2. **KYC Gate:** Unverified users (`kycStatus !== 'verified'`) are blocked (`403 Forbidden`) from creating trips, requesting to join, viewing member-only trip logistics, voting, commenting, or posting payment notices.
3. **Resource / Trip Role Gate:** Verify active `trip_members` row (`voided_at IS NULL`) and role (`host`, `moderator`, `member`) or `user.role === 'admin'`.

---

## 3. Financial Ledger & Concurrency Architecture

### 3.1 Append-Only Event Sourcing (`notice_events`)
- `notice_events` is **immutable** (application code only ever runs `INSERT`).
- `payment_notices.status` is a derived cache updated atomically in the same Prisma `$transaction` as the `notice_events` insert.
- A nightly reconciliation job replays `notice_events` for active/completed trips and asserts `payment_notices.status` matches the derived state.

### 3.2 Concurrency & Race Condition Prevention
- **Problem:** The hourly deadline sweep job could mark a notice `unresolved_recorded` at the exact millisecond a member submits an `acknowledged` or `disputed` event, or two moderators could resolve a dispute simultaneously.
- **Solution:** All state-changing operations on `payment_notices` and `trips` must run inside `prisma.$transaction` using row-level locking (`SELECT ... FOR UPDATE` via `$queryRaw`) and verify the current `status` before appending the event and updating the cached status.

### 3.3 Deterministic Cost & Settlement Engine
- Implement cost calculation and minimum-transaction settlement as **pure, unit-tested TypeScript functions** in `src/lib/ledger/`:
  - `calculateLineItemShares(lineItem, participations, memberJoinOrder)` → returns integer Taka map (assigning `remainder` 1 Taka each to earliest-joined `share` members).
  - `calculateTripNets(lineItems, participations, expenseNotices)` → asserts `sum(nets) === 0`.
  - `computeMinimumSettlements(nets)` → greedy creditor/debtor matching returning `{ fromUserId, toUserId, amount }[]`.

---

### 3.4 Planner Client State & Feed Caching
- `/trips/new` keeps draft state in React and autosaves a JSON blob to `localStorage` (`sathi:trip-draft:v1`) after a 700ms debounce. The draft is read through a lazy `useState` initializer on the client, so restoration happens before first paint and no restore effect fires after mount.
- Day numbers are derived-clamped to the selected date range (`itemsWithClampedDays`); the source state is not rewritten in an effect. Submit and AI generation use the clamped view.
- `/api/trips` keeps a 15-second in-process feed cache on `globalThis` (survives dev module reloads), keyed by auth visibility and all filter values. The cache is a per-key map with a 100-entry bound; responses are `Cache-Control: private, no-store`. Cold managed-DB latency remains a first-request cost; repeat warm requests are served from cache.
- `/api/my-trips` uses a 15-second per-user cache and `/api/trips/[id]` a 10-second per-viewer/per-trip cache. Mutations (trip transitions, join accept/reject, cancellations, edits) invalidate `trip-detail:` and `my-trips:` entries so workspaces update immediately; `?fresh=1` bypasses any cache for a one-off read.
- `/api/trips/[id]` uses cache-busted `fetch` calls (`cache: "no-store"`). On mount/route change the effect sets `loading = true` and clears the error, renders the skeleton until the response resolves, and only shows “Trip not found” after a failed request. This prevents a transient 404 or cold-DB latency from flashing a not-found screen.

## 4. Scheduled Jobs (Background Workers)

| Job | Frequency | Logic |
|---|---|---|
| **Notice Deadline Sweep** | Hourly | Find `pending`/`disputed` notices where `deadline_at < now()`. Lock row: if `pending` with ≥ 2/3 eligible active members acknowledged and 0 disputes → `acknowledged` (`auto_acknowledged`); else → `unresolved_recorded` (`auto_expired`). |
| **Trip Auto-Transition** | Daily (00:05 BDT) | `LOCKED → IN_PROGRESS` when `start_date <= today`; `IN_PROGRESS → COMPLETED` when `end_date < today`; `COMPLETED → SETTLED` after 7-day grace if all notices are terminal. |
| **Reputation Recompute** | Daily | Recompute `user_reputation` from `trip_ratings`, `trips`, and `notice_events`. |
| **Archive Sweep** | Daily | `SETTLED` / `CANCELLED` trips older than 90 days → `ARCHIVED`. |
| **KYC Retention Purge** | Daily | Purge raw KYC media & encrypted doc numbers > 30 days post-verification. |
| **Ledger Reconciliation** | Nightly | Verify `payment_notices.status` matches replay of `notice_events`. |

---

## 5. Environment Variables Required

```env
DATABASE_URL="postgresql://..."
NEXTAUTH_SECRET="..."
NEXTAUTH_URL="http://localhost:3000"
KYC_HASH_SECRET="32-byte-hex-secret"
KYC_ENCRYPTION_KEY="32-byte-hex-key"
STORAGE_PROVIDER="local" # or "s3"
LLM_API_KEY="..."        # for Phase 6 AI planning
CRON_SECRET="..."        # protects /api/cron/* endpoints
```

---

## 6. Testing & Quality Requirements

### 6.1 Test Runner & Phase Gate Checks
- **Test Runner:** Vitest (`npm test`) for pure unit & integration tests.
- **Pre-Push Gate (every phase):** `npm test`, `npm run lint`, `npx tsc --noEmit`, and `npm run build` must all pass before requesting user verification or pushing to GitHub.

### 6.2 Mandatory Edge-Case Test Matrix
1. **KYC & Auth Guards (`src/lib/crypto/kyc.ts`):**
   - Keyed HMAC-SHA256 produces deterministic hashes for duplicate NID detection regardless of whitespace/formatting.
   - AES-256-GCM encrypt/decrypt round-trip succeeds and fails cleanly on tampered ciphertext.
   - Unverified users receive `403` on trip creation, join requests, voting, and payment notice endpoints.
2. **Trip State Machine (`src/lib/trips/stateMachine.ts`):**
   - `FORMING → LOCKED` blocks if any active member has unvoted approved line items.
   - `CANCELLED` with existing `acknowledged` notices triggers settlement computation rather than blocking cancellation.
   - Kicked/departed members are excluded from future splits and future notice quorums while preserving prior obligations.
3. **Cost & Taka Rounding Engine (`src/lib/ledger/costs.ts`):**
   - Deterministic remainder distribution: e.g., `৳10,001` split among 3 `share` members yields `৳3,334`, `৳3,334`, `৳3,333` in `joined_at ASC` order.
   - Mixed `share` + `individual` budgets sum accurately; `voided_at` participations are excluded.
4. **Payment Quorum, Disputes & Settlement (`src/lib/ledger/settlement.ts`):**
   - 2/3 quorum math (`Math.max(1, Math.ceil((eligible * 2) / 3))`) across group sizes 2, 3, 4, 6, and 10.
   - Mid-trip notice deadline extends to `max(created_at + 48h, trip.end_date + 48h)`.
   - Zero-sum invariant: `sum(nets) === 0` across all scenarios, including kicked members with acknowledged payments.
   - `settlement` notices are excluded from `expense` net totals (no double-counting).
   - Host involvement in a dispute forces escalation to admin (`dispute_escalated`).
