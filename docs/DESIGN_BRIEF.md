# Design Brief Document — TripTrust (Sathi)

> **Last Updated:** 2026-12-17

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

---

## 6. Visual Refresh (2026-12-17, Dribbble-informed)

The 2026-12-17 pass moves the product from a generic stone/emerald admin look to a calmer, editorial travel brand. Reference patterns came from Dribbble travel-booking concepts: soft rounded cards, glass-like navigation, generous whitespace, a serif display headline over a clean grotesque UI, and a calm earthy palette with one confident accent. No assets or layouts were copied.

### 6.1 Design Tokens
- **Canvas:** warm cream `#f6f3ec`; cards `#fffdf8` at 90% opacity with a 1px `#14201a` / 10% border.
- **Ink:** `#14201a` for headings/body; `#4d5a50` for secondary copy.
- **Brand:** moss `#1d4b35`, deep moss `#0d2419`, lime `#d8f3a1`, sand `#e9ddc6`, sea `#1f6f7d`, clay `#c86a4a`.
- **Tailwind overrides:** `stone` and `emerald` (and `teal`) are re-pointed to warm neutrals and moss/sea tones so every existing screen inherits the new system without a page-by-page rewrite.
- **Type:** `Geist` for UI/data; `Instrument Serif` for `h1`/display moments. Desktop `h1` is 48–52px with a 1.02–1.08 line height; eyebrows are 10px bold, 0.16–0.18em tracking; labels are 11px.
- **Shape/rhythm:** 24–32px card radii, 16–24px control radii, 24–48px section gaps, 1px hairline borders, and soft layered shadows (`0_24px_70px_-45px_rgba(12,24,18,0.45)`). Sticky nav/footer use glass/backdrop blur.

### 6.2 Components & Pages
- **Logo/favicon:** gradient moss badge with a bold cream `S`, saffron sun, and a lime horizon rule; wordmark `সাথী Sathi` with the tagline “Group travel, settled.” Favicon uses the same mark at 64×64.
- **Navbar:** 72px glass bar, real destination search, active-link pill, Post a trip CTA, KYC/status pill, avatar menu, and a mobile drawer with the same actions.
- **Footer:** deep-moss panel with a light logo, two-column links, trip/account CTAs, and a compliance line.
- **Discovery (`/trips`):** dark editorial hero with four trust stat tiles, image-led trip cards (status/group pills, host avatar, per-person price, spots left), loading/empty/error states, and working destination/group/rating/budget/date filters.
- **Post a trip (`/trips/new`):** three-step wizard (Basics → Plan & costs → Review) with a sticky live-budget card. Add/remove line items, category/day/price/confidence/range/flag controls, AI draft generation with credit meter, autosave to `localStorage` and restore, clamped day numbers, validation, and explicit Save draft vs Publish actions.
- **Trip detail (`/trips/[id]`):** clears stale error state when a refetch succeeds so a transient 404 cannot leave a permanent “Trip not found” screen. Draft trips remain host-only.
- **Workspaces:** `/my-trips` and `/profile` keep their functional content and inherit the new palette/type.

### 6.3 Guardrails
- Never present an estimate as a final charge; label live sums as estimates.
- Keep all financial math server-authoritative; the planner’s live total is a preview only.
- Preserve the browse-only gate for unverified users and the host-only draft visibility rule.
- Images need meaningful `alt` text; prefer lazy loading below the fold.
