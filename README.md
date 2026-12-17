# TripTrust (সাথী / Sathi) — Verified Group Travel for Bangladesh

> **One-liner:** A trust-first group trip platform for Bangladesh with manual KYC verification, collaborative versioned planning, deterministic Taka cost splitting, an append-only payment & dispute ledger, blind peer ratings, and a host-only AI itinerary planner.

---

## Key Features (Phases 1–6 Complete)

1. **Manual KYC & Browse-Only Gate** (`/verify`, `/admin/kyc`)
   - NID/passport + selfie submission with private storage and admin review queue.
   - Keyed HMAC-SHA256 document hashing (duplicate prevention) and AES-256-GCM encryption.
   - Unverified users can browse `/trips` in preview mode but cannot post or join trips.

2. **Trip Lifecycle, Discovery & Manifest** (`/trips`, `/trips/new`, `/trips/[id]/manifest`)
   - Discovery board with destination, date, budget, gender preference, and host rating filters.
   - Transactional state machine: `draft → published → forming → locked → in_progress → completed → settled → archived` (plus `cancelled`).
   - Join requests with host reputation review, moderator promotion, kick/leave, and shareable Trip Manifest.

3. **Collaborative Planning & Cost Engine** (`Plan & Costs` tab)
   - Versioned `line_items` (edit history preserved as `superseded`), member `add_requests`, and comments.
   - Per-item `share` vs. `individual` (with personal budget) voting and lock guards.
   - Deterministic Taka rounding and live group savings indicator.

4. **Append-Only Payment Ledger & Settlement** (`Ledger & Settlement` tab, `/admin/disputes`)
   - Expense notices linked to line items with optional TrxID/receipt URLs, plus `settlement` notices.
   - Concurrency-safe (`SELECT ... FOR UPDATE`) immutable `notice_events` timeline.
   - 2/3 quorum auto-acknowledgment, disputes with required notes, automatic admin escalation when the host is involved, and greedy minimum-transaction settlement.

5. **Reputation, Blind Ratings, Safety Reports & Crons** (`Ratings` tab, `/users/[id]`, `/admin/reports`)
   - 7-day blind post-trip peer ratings (`reliability`, `communication`, `punctuality`, `overall`).
   - Public reputation cards + host/admin/self-only `unresolved_recorded` Audit View.
   - `Report` modal on users, trips, and notices feeding `/admin/reports`.
   - `CRON_SECRET`-protected `/api/cron/hourly-notices` and `/api/cron/daily-maintenance` (auto-transitions, 30-day KYC purge, reputation recompute, zero-sum reconciliation).

6. **AI Itinerary Planner & Subscription Tiers** (`/trips/new`, `/api/ai/draft-plan`, `/api/trips/[id]/ai-plan`)
   - Host-only Gemini (`gemini-2.0-flash`) planner with deterministic Bangladesh fallback when `GEMINI_API_KEY` is unset.
   - Confidence indicators, BDT price ranges, and "Flag outdated price" toggle.
   - Tier limits (`Free`: 2 active trips / 3 monthly AI credits, `Plus`: 6 / 20, `Pro`: unlimited / 100) — never paywalls KYC, joining, or trust signals.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling:** Tailwind CSS 4, Lucide React
- **Database:** PostgreSQL + Prisma 6 (16 normalized tables)
- **Auth:** NextAuth.js v5
- **Testing:** Vitest (`npm test`)

---

## Local Setup

```bash
npm install
cp .env.example .env      # fill DATABASE_URL and secrets
npx prisma db push
npm run seed              # seeds verified, unverified, pending KYC, and admin accounts
npm run dev
```

Open [http://localhost:3100](http://localhost:3100) (this checkout's dev server; if you use another port, update `NEXTAUTH_URL` in `.env` and restart).

## Demo Accounts & Presentation

`npm run seed` recreates the demo database from scratch. Every account uses the password below, so you can switch users instantly during a presentation. See [docs/DEMO_ACCOUNTS.md](docs/DEMO_ACCOUNTS.md) for the full trip/account map and a 20-minute script.

| Account | Email | Password | Role / demo |
|---|---|---|---|
| Tanvir Ahmed | `tanvir@sathi.travel` | `sathi123` | Verified host — Sajek, Srimangal, Bandarban |
| Nusrat Jahan | `nusrat@sathi.travel` | `sathi123` | Verified plus — Cox's Bazar, Kuakata, Srimangal moderator |
| Farhana Islam | `farhana@sathi.travel` | `sathi123` | Verified free — pending Sajek request, add proposals |
| Sadia Islam | `sadia@sathi.travel` | `sathi123` | Verified plus — Saint Martin pending request, Bandarban ratings |
| Ayesha Khan | `ayesha@sathi.travel` | `sathi123` | Verified free host — women-only Saint Martin trip |
| Rakib Hasan | `rakib@sathi.travel` | `sathi123` | Unverified — browse-only / KYC gate |
| Karim Uddin | `karim@sathi.travel` | `sathi123` | Pending KYC — `/admin/kyc` queue |
| Sathi Admin | `admin@sathi.travel` | `admin123` | Admin — KYC, disputes, reports |

Demo credentials are for local presentations only. Never use them in production.

## Verification Commands

```bash
npx tsc --noEmit
npm test
npm run build
```

---

## Documentation

- [docs/DEMO_ACCOUNTS.md](docs/DEMO_ACCOUNTS.md) — Demo credentials, seeded trips, and a 20-minute presentation script
- [docs/PROJECT_SUMMARY.md](docs/PROJECT_SUMMARY.md) — One-page presentation summary
- [docs/TESTING_GUIDE.md](docs/TESTING_GUIDE.md) — Full automated & manual testing checklist (with seeded accounts)
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) — Phased roadmap & completion status
- [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md) — API endpoint contracts
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — Authoritative 16-table schema
- [docs/APP_FLOW.md](docs/APP_FLOW.md) — State machines & core user flows
- [docs/PRD.md](docs/PRD.md) · [docs/TRD.md](docs/TRD.md) · [docs/DESIGN_BRIEF.md](docs/DESIGN_BRIEF.md)
