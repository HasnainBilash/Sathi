# TripTrust (Sathi) — One-Page Project Summary

> **Tagline:** Verified group travel for Bangladesh — plan together, split every Taka fairly, settle with zero drama.

---

## 1. The Problem
Organizing group trips in Bangladesh usually happens across scattered WhatsApp/Facebook threads and ad-hoc bKash transfers. Travelers face three recurring breakdowns:
1. **Trust & Safety:** Joining trips with unverified strangers, especially for solo or women-only groups.
2. **Planning Friction:** Changing itineraries and costs with no clear history of who changed what or who agreed to share which expense.
3. **Payment Disputes:** Unlogged cash/bKash payments, awkward "who owes whom" math, rounding arguments, and no neutral record when a trip goes wrong.

---

## 2. The Solution
**TripTrust (Sathi)** is a full-stack web platform built around a **verified, append-only trust and cost ledger**:

| Pillar | What It Does |
|---|---|
| **Manual KYC & Browse-Only Gate** | Users submit NID/Passport + selfie for admin review. Document numbers are stored using keyed HMAC-SHA256 hashes (duplicate prevention) and AES-256-GCM encryption. Unverified users can browse safely but cannot post or join trips. |
| **Trip Lifecycle & Manifest** | Hosts create trips through a guided 3-step flow and transition states (`draft → published → forming → locked → in_progress → completed → settled → archived`) inside database transactions. Locking generates a shareable Trip Manifest. |
| **Collaborative Planning & Cost Engine** | Hosts/mods manage versioned line items (edit history preserved as `superseded`). Members submit add requests, comment, and vote `share` or `individual` (with personal budget). Costs split with deterministic Taka rounding and a live savings card. |
| **Append-Only Payment Ledger & Settlement** | Members log `expense` (linked to line items + TrxID/receipt) and `settlement` notices. Every action appends an immutable `notice_events` record under `SELECT ... FOR UPDATE` locks. Supports 2/3 quorum auto-acknowledgment, disputes with required notes, automatic admin escalation when the host is involved, and greedy minimum-transaction settlement. |
| **Reputation, Blind Ratings & Safety** | After a trip completes, members submit peer ratings (`reliability`, `communication`, `punctuality`, `overall`) that remain blind until all members submit or the 7-day window closes. Profiles show trip history, disputes lost, and a host/admin-only `unresolved_recorded` audit view. Safety reports feed an admin moderation queue. |
| **AI Itinerary Planner & Fair Tiers** | Host-only AI planner generates categorized BDT draft line items with confidence ranges and "Flag outdated price" controls (with deterministic Bangladesh fallback if `GEMINI_API_KEY` is absent). Tier limits (`Free`: 2 active trips / 3 monthly AI credits, `Plus`: 6 / 20, `Pro`: unlimited / 100) never paywall KYC, joining, or trust signals. |

---

## 3. Architecture & Tech Stack
- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, Lucide icons
- **Backend:** Next.js Route Handlers (`/api/...`), NextAuth v5 (credentials/JWT)
- **Database:** PostgreSQL + Prisma ORM (16 normalized tables with enums, unique constraints, and transactional guards)
- **Security & Privacy:** Keyed HMAC-SHA256 + AES-256-GCM KYC helpers, private local file storage, 30-day KYC retention purge cron, `CRON_SECRET`-protected maintenance endpoints
- **AI:** Google Gemini (`gemini-2.0-flash`) with graceful deterministic fallback
- **Testing:** Vitest unit tests covering KYC crypto, trip state machine, cost splitting & rounding, greedy settlement, blind rating visibility, and subscription tiers

---

## 4. Key Guarantees (Why It's Trustworthy)
1. **Zero-sum ledger:** Every expense notice must allocate to approved/locked line items; greedy settlement transfers always balance to `৳0`.
2. **Conflict-of-interest protection:** A host cannot resolve a payment dispute in which they are the payer or disputer — it auto-escalates to `/admin/disputes`.
3. **Immutable audit trail:** Payment notices never overwrite history; every acknowledgment, dispute, escalation, withdrawal, and cron expiry appends a timestamped `notice_events` row.
4. **Blind accountability:** Ratings stay hidden until everyone submits or 7 days pass, preventing retaliation.
5. **Automated lifecycle hygiene:** Hourly and daily cron endpoints handle 2/3 quorum auto-ack/expiry, trip auto-transitions, reputation recomputation, 90-day archiving, 30-day KYC media purge, and nightly zero-sum reconciliation.

---

## 5. Presentation Hardening (2026-12-17)

- **Brand & shells:** new gradient logo, redesigned Navbar/footer, and a rewritten home page with a live cost calculator, 4-step flow, destinations, and trust section. Login now has an 8-account demo grid and switches users cleanly.
- **Workspaces:** `/my-trips` dashboard (hosted/joined/sent requests with spots left and per-person estimates) and `/profile` (reputation bars, travel history, revealed ratings, and the `unresolved_recorded` Audit View).
- **Cost engine fix:** individual budgets are deducted before the remainder is split among sharers, so every line item sums to its effective total. Added regression tests for mixed share/individual budgets, full individual coverage, and over-budget scaling.
- **Ledger clarity:** the settlement card now shows total share, total paid, and outstanding balance, with a note that only acknowledged/resolved expenses count as paid. Kuakata is the clean zero-sum example; Srimangal intentionally shows ৳6,501 outstanding while its host-involved dispute is escalated.
- **Demo data:** 8 accounts and 6 trips covering published, forming, locked, and completed states; women-only trips; pending join requests; versioned line items; add-on requests; disputes; ratings; and a fully settled trip.
- **Design system:** silver/sky palette (`#e8edf1` canvas with a 22px dot grid, white-to-silver paper cards, ink `#101820`, sky `#2b6f9e`, deep `#173d68`), Instrument Serif + Geist typography, 24–32px radii, glass nav/footer, a sky-gradient logo/favicon, and a dark footer. Small 3D micro-motion — card tilt, logo tilt, button shine/press, and drifting orbs — is used sparingly and respects reduced motion. Discovery cards carry destination imagery, and the home hero keeps the live calculator/4-step/trust rhythm.
- **Dynamic planner:** `/trips/new` is a 3-step wizard (Basics → Plan & costs → Review) with a sticky live budget, add/remove line items, category/day/price/confidence/range/flag controls, AI draft generation with a credit meter, localStorage autosave/restore, clamped day numbers, validation, and explicit Save draft vs Publish. It replaces the old single-column form.
- **Discovery + detail:** `/trips` has a dark editorial hero, image-led cards, and working filters; trip detail keeps a skeleton up while the API is in flight and only shows “Trip not found” after the request fails, so a transient 404 or cold-DB latency cannot flash a not-found screen.
- **Performance:** `/api/trips` uses a 15-second feed cache keyed by auth visibility and filters; repeat warm requests are ~20ms after the first cold query. The managed PostgreSQL cold start remains the first-request cost (~5s in local measurement), which the skeleton and cache soften on repeat visits.
- **UX fixes:** trip detail refetches with a cache-busted request after accept/reject/actions so status and member lists update immediately; login demo accounts sign out before switching; temporary debug code removed.
- **Freshness & empty states:** `/api/my-trips` uses a 15-second per-user cache and is invalidated on trip transitions, join accept/reject, cancellations, and edits; `/api/trips/[id]` detail cache is invalidated the same way. Tanvir (verified host) correctly shows 3 hosted + 1 joined trips on `/my-trips`; the empty state is reserved for users with no trips. A transient API failure shows the skeleton/retry rather than a false not-found.

### Demo guide

See [DEMO_ACCOUNTS.md](DEMO_ACCOUNTS.md) for credentials, the seeded trip map, a 20-minute presentation script, and troubleshooting notes.

## 6. Current Status
- **All 6 planned phases implemented** and verified:
  - `npx tsc --noEmit` — **0 errors**
  - `npm test` — **6/6 test files, 23/23 tests passing**
  - `npm run build` — **27/27 static pages + all dynamic API routes built cleanly**
  - Live HTTP smoke test — all core pages return `200`, all protected/cron APIs return `401` when unauthenticated
- **Demo dataset:** 8 users, 6 trips (published/forming/locked/completed), 10 Bandarban ratings, pending KYC, and an escalated dispute.
- **Next steps before public launch:** Configure production secrets (`NEXTAUTH_SECRET`, `KYC_HASH_SECRET`, `KYC_ENCRYPTION_KEY`, `CRON_SECRET`, `GEMINI_API_KEY`), wire S3/R2 object storage for KYC & receipt uploads, connect a bKash/Nagad/SSLCommerz gateway for `Plus`/`Pro` billing, and schedule the two cron endpoints.
