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

## 5. Current Status
- **All 6 planned phases implemented** and verified:
  - `npx tsc --noEmit` — **0 errors**
  - `npm test` — **6/6 test files, 21/21 tests passing**
  - `npm run build` — **27/27 static pages + all dynamic API routes built cleanly**
  - Live HTTP smoke test — all core pages return `200`, all protected/cron APIs return `401` when unauthenticated
- **Next steps before public launch:** Configure production secrets (`NEXTAUTH_SECRET`, `KYC_HASH_SECRET`, `KYC_ENCRYPTION_KEY`, `CRON_SECRET`, `GEMINI_API_KEY`), wire S3/R2 object storage for KYC & receipt uploads, connect a bKash/Nagad/SSLCommerz gateway for `Plus`/`Pro` billing, and schedule the two cron endpoints.
