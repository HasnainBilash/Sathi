# Product Requirements Document (PRD) — TripTrust (Sathi)

> **Status:** Implemented (Phases 1–6 Complete)  
> **Last Updated:** 2026-12-13  
> **Platform:** Web-first responsive app (Next.js App Router, mobile-first UI)

---

## 1. Executive Summary

In Bangladesh, group travelers rely on Facebook groups for trip discovery, which provides zero accountability: hosts collect money and disappear, members bail without paying, cost-splitting happens over messy DMs, and bad actors return under new accounts.

**TripTrust (built on Sathi)** is a trust-first group trip planner combining:
1. **Manual Identity Verification (KYC)** before any user can post, join, or transact.
2. **Collaborative, Versioned Trip Planning** with transparent per-item cost sharing (`share` vs. `individual`).
3. **Append-Only Payment Tracking & Group Acknowledgment** (no money held in-app; bKash/Nagad/cash off-app).
4. **Permanent Dispute & Reputation History** so behavior follows users across trips.
5. **AI-Assisted Itinerary & Cost Planning** for hosts.

---

## 2. Locked Product Decisions

| Decision | Choice | Rationale |
|---|---|---|
| **Unverified User Access** | **Browse-only** | Unverified users can browse redacted/summary trip cards on the discovery board to see platform value, but **must complete KYC** to view member-only logistics, post trips, request to join, vote, or create payment notices. |
| **Payment Quorum** | **2/3 (66.7%, rounded up, min 1) with 0 disputes** | Prevents 1–2 unresponsive travelers in larger groups from invalidating legitimate expenses at the 48h deadline, while remaining safer than 50% against collusion. |
| **In-Trip Chat** | **Out of scope** | High moderation burden; users already use WhatsApp/Messenger. Coordination happens via `add_requests` and `line_item_comments`. |
| **Money Handling** | **Tracking only (no escrow)** | App never holds funds; users pay via bKash/Nagad/cash and log `payment_notices`. |
| **Savings Visualization** | **2 numbers + 1 sentence** | No charts. Show per-member savings, group savings, and one dynamic sentence (*"If 2 more people join, each person's share drops from ৳1,300 to ৳1,000"*). |
| **Rounding Rule** | **Deterministic Taka remainder** | Odd Taka goes 1 each to the earliest-joined `share` participants. |

---

## 3. Target Users & Roles

### User Personas
- **Trip Joiner (Primary):** Travelers (20–40) seeking cost savings and verified companions.
- **Trip Host (Primary):** Individual organizers (not agencies) who want to fill trips efficiently with clear cost tracking and a credible host record.
- **Local Tour Operator (Future B2B):** Deferred to Phase 5+; supported in schema via nullable `trips.organization_id`.

### System & Trip Roles
- **Guest / Unverified User:** Can browse public trip cards and submit KYC.
- **Verified User:** Can post trips, request to join, and participate in trips.
- **Host:** Creator of a trip; manages join requests, moderators, line items, and roster locking.
- **Moderator:** Member promoted by Host; can add/edit/delete line items, approve `add_requests`, and resolve disputes (unless host or self is involved).
- **Platform Admin:** Reviews KYC queue, safety `reports`, and escalated disputes.

---

## 4. Functional Requirements

### 4.1 Identity Verification (KYC) & Trust
- **FR-1.1:** Users submit legal name, phone (OTP-verified), document type (`nid` | `passport`), document number, front/back document images, and a selfie holding the ID.
- **FR-1.2:** Submissions enter a manual admin review queue. Deduplication checks a keyed HMAC-SHA256 hash of the document number against existing verified or banned accounts.
- **FR-1.3:** Verified users receive a **"Verified" badge** (copy: *"Identity document reviewed"*, never *"Government-verified"*).
- **FR-1.4:** Users can flag/report any user, trip, or payment notice (`reports` queue).
- **FR-1.5:** Locked trips generate a shareable **Trip Manifest** (who, where, when, optional emergency contact).

### 4.2 Trip Discovery & Lifecycle
- **FR-2.1:** Discovery board lists `PUBLISHED` and `FORMING` trips with filters: destination, dates, budget range, gender preference (`mixed`, `women_only`, `men_only`), and host rating.
- **FR-2.2:** Trips follow a strict, auditable state machine: `DRAFT → PUBLISHED → FORMING → LOCKED → IN_PROGRESS → COMPLETED → SETTLED → ARCHIVED` (with `CANCELLED` branch from `PUBLISHED`/`FORMING`/`LOCKED`).
- **FR-2.3:** `FORMING → LOCKED` requires all active members to have voted on every approved line item. If `join_deadline` is reached with unvoted items, a 24h nudge is sent and the host can remove non-responders or default remaining votes.
- **FR-2.4:** Cancelling a trip with `acknowledged` payment notices moves it to `CANCELLED` and immediately computes settlement so payers are reimbursed.

### 4.3 Trip Posting & AI Planning
- **FR-3.1:** 3-step host flow: (1) Basic Info → `DRAFT`, (2) Optional AI Itinerary & Cost Generator, (3) Review deadlines & Publish.
- **FR-3.2:** AI access is **host-only**, produces editable drafts with confidence indicators (e.g., "estimated range"), supports outdated-price flagging, and enforces monthly per-tier credit caps (`ai_usage_logs`).
- **FR-3.3:** The posting flow is a dynamic 3-step wizard with a live per-person preview, add/remove line items, date/day clamping, validation, localStorage autosave/restore, and explicit Save draft vs Publish actions. The live total is an estimate; the server remains authoritative for the saved ledger.

### 4.4 Joining & Collaborative Planning
- **FR-4.1:** Verified users submit join requests with an optional intro message. Hosts see the requester's verified badge, trip history, ratings, and dispute history before accepting/rejecting.
- **FR-4.2:** Line items are categorized (`transport`, `accommodation`, `food`, `activity`, `other`) and **versioned** (`version`, `supersedes_id`). Every edit preserves history (*who changed what, when*).
- **FR-4.3:** Regular members cannot directly edit line items; they submit `add_requests` (new item or edit) and comment via `line_item_comments`.

### 4.5 Cost Model & Participation
- **FR-5.1:** Every active member votes `share` or `individual` (with `individual_budget`) on each approved line item before `LOCKED`.
- **FR-5.2:** Kicked or departed members have their `line_item_participation` rows soft-voided (`voided_at = now()`), while their acknowledged payment notices remain intact.

### 4.6 Payment Tracking, Disputes & Settlement
- **FR-6.1:** Members log `payment_notices` (`expense` or `settlement`) with amount, date, optional TrxID/receipt image, and linked `line_item_payments` (required for `expense` notices to preserve zero-sum).
- **FR-6.2:** Eligible active members (excluding payer and prior `departed` members) acknowledge or dispute within `deadline_at` (48h, extended to `trip.end_date + 48h` for mid-trip notices to account for poor cellular connectivity).
- **FR-6.3:** Any single dispute halts acknowledgment and opens resolution. Uninvolved host/mod can uphold or reject; if the host is payer or disputer, it escalates to **Admin Review**.
- **FR-6.4:** At `COMPLETED`/`SETTLED`, a greedy minimum-transaction algorithm computes "who owes whom" (`Σ net[user] == 0`). Users settle off-app and confirm via `settlement` notices.

### 4.7 Reputation & Ratings
- **FR-7.1:** 7-day post-trip rating window (`reliability`, `communication`, `punctuality`, `overall`, 1–5). Hidden until window closes or all members submit.
- **FR-7.2:** Public profile displays multiple signals (Verified badge, traveler rating, trip counts, host reliability, dispute history) rather than a single opaque score.

---

## 5. Non-Functional Requirements
- **Auditability:** `notice_events` is strictly append-only (no `UPDATE` or `DELETE`).
- **Concurrency:** State transitions and ledger updates use serializable/row-locked database transactions.
- **Security:** KYC images stored in private encrypted storage with signed URLs and purged 30 days post-verification; NID numbers hashed with keyed HMAC-SHA256.
- **Localization:** Currency in BDT (`৳`), Bangladesh-specific destinations and payment references (bKash, Nagad, SSLCOMMERZ).

---

## 6. Out of Scope (MVP)
- Holding funds, escrow, or split-payment processing.
- In-trip real-time chat.
- Automated Election Commission NID API integration.
- Flight/hotel booking commissions (Duffel) and B2B operator dashboards.
