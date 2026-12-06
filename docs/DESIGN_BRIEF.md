# Design Brief Document — TripTrust (Sathi)

> **Last Updated:** 2026-12-06

---

## 1. Brand & UX Philosophy

**Tone:** Calm, transparent, trustworthy, and unmistakably built for Bangladesh.  
**Core UX Rule:** Financial clarity and accountability signals must be readable in 3 seconds on a mobile screen. Never hide math, rounding, or dispute history behind opaque scores.

---

## 2. Visual & Copy Guidelines

### 2.1 Trust & Verification Badges
- **Verified Badge:** Green shield icon + `"ID Reviewed"` (tooltip: *"Identity document manually reviewed. Not a government endorsement."*). Never claim "Government-verified".
- **Gender Composition Pill:** Clear pill on trip cards (`Mixed`, `Women-Only`, `Men-Only`).
- **Unverified Browse Banner:** Persistent, non-intrusive top banner on `/trips`: *"You're browsing in preview mode. Complete ID verification to join or host trips."*

### 2.2 Currency & Cost Display
- Always format in Bangladeshi Taka: `৳1,285` (comma-separated, integer Taka for splits).
- **Deterministic Rounding Transparency:** When a line item doesn't divide evenly, display an inline note: *"৳1,286 for earliest-joined members, ৳1,285 for others."*
- **AI Confidence Indicator:** AI-generated estimates show a subtle tag (`Est. Range: ৳8,000–৳10,000`) and a `"Flag outdated price"` action.

### 2.3 Savings Visualization (Strictly Simple)
No charts, graphs, or trendlines. Render a clean 2-column stat card + 1 sentence:
- **Your Savings:** `৳4,200` *(vs. traveling solo)*
- **Group Savings:** `৳21,000` *(total saved together)*
- **Dynamic Copy:** *"If 2 more people join, each person's share drops from ৳1,300 to ৳1,000."*

---

## 3. Color & Status Semantics

| State / Concept | Color Token | Usage |
|---|---|---|
| Verified / Acknowledged / Settled | Emerald (`emerald-600` / `emerald-50`) | Verified badge, settled status, positive net ("owed to you") |
| Pending / Forming / Warning | Amber (`amber-600` / `amber-50`) | Pending KYC, pending payment ack, unvoted items |
| Disputed / Unresolved / Owe | Rose (`rose-600` / `rose-50`) | Disputed notice, `unresolved_recorded` badge, negative net ("you owe") |
| Locked / In Progress / Primary CTA | Teal / Slate (`teal-700` / `slate-900`) | Primary buttons, active trip phase |

---

## 4. Key Screen Layouts (Mobile-First)

1. **Discovery Board (`/trips`):** Sticky filter bar (Destination, Dates, Budget, Gender) + clean trip cards showing Destination, Dates, Host + Verified Badge, Member count (`4/8`), and Est. Per-Person Cost.
2. **Trip Workspace (`/trips/[id]`):**
   - **Header:** Title, Dates, State Badge, Roster Lock / Manifest button, Savings Card.
   - **Tabs:**
     1. *Plan & Costs* (Line items by day/category, Share/Individual vote toggle, Edit history drawer, Comments, Add-Request button).
     2. *Members* (Active roster, Join Requests for host, Promote Mod / Kick actions).
     3. *Ledger & Settlement* (Create Payment Notice, Pending Ack/Dispute cards with 48h countdown, Settlement instructions).
3. **Profile & Reputation (`/profile` & `/users/[id]`):** Multi-signal grid (Verified badge, Avg Rating, Trips Completed, Trips Hosted, Disputes Lost, Audit View for unresolved records).
4. **Admin Console (`/admin`):** Tabbed queue for KYC Review (side-by-side ID + selfie), Escalated Disputes (full `notice_events` timeline), and Safety Reports.
