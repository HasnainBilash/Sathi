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

The 2026-12-17 pass moves the product from a generic stone/emerald admin look to a calm silver-and-sky editorial travel brand. Reference patterns came from Dribbble travel-booking concepts: soft rounded cards, glass-like navigation, generous whitespace, a serif display headline over a clean grotesque UI, and a restrained two-tone palette with one confident sky accent. No assets or layouts were copied.

### 6.1 Design Tokens
- **Canvas:** cool silver `#e8edf1` with a 22px dot grid at 7.5% ink and a 180deg silver gradient (`#f5f8fa → #e9eef2 → #e4e9ee`); fixed attachment.
- **Cards:** paper gradient `#ffffff → #f8fafc`, 1px `rgba(16,24,32,0.12)` border, top-lit inset highlight, and layered shadow (`inset 0 1px 0 rgba(255,255,255,.9)`, `0 1px 2px rgba(16,24,32,.04)`, `0 24px 60px -38px rgba(16,24,32,.35)`).
- **Ink:** `#101820` for headings/body; `#53616e` for secondary copy.
- **Brand:** sky `#2b6f9e`, deep sky `#173d68`, ice `#cfe0ea`, silver slate `#dbe3ea`, steel `#7d97a8`, sea `#2f7f9f`.
- **Tailwind overrides:** `stone` is a cool neutral ramp; `emerald`, `teal`, and their 950 steps are re-pointed to sky/blue so no legacy green surfaces survive. `bg-emerald-950` etc. resolve to navy-blue.
- **Type:** `Geist` for UI/data; `Instrument Serif` for `h1`/display moments. Desktop `h1` is 48–52px with a 1.02–1.08 line height; eyebrows are 10px bold, 0.16–0.18em tracking; labels are 11px.
- **Shape/rhythm:** 24–32px card radii, 16–24px control radii, 24–48px section gaps, hairline borders, and soft layered shadows. Sticky nav/footer use glass/backdrop blur.

### 6.2 Components & Pages
- **Logo/favicon:** gradient sky badge (`#2b6f9e → #1f5880 → #173d68`), pale sun (`#bfe0f0 → #7fb8d8`), white `S`, and a silver horizon rule (`#cfe0ea`); wordmark `সাথী Sathi` with the tagline “Group travel, settled.” Favicon uses the same mark at 64×64.
- **Navbar:** 72px glass bar, real destination search, active-link pill, Post a trip CTA, KYC/status pill, avatar menu, and a mobile drawer with the same actions.
- **Footer:** deep-navy panel with a light logo, two-column links, trip/account CTAs, and a compliance line.
- **Discovery (`/trips`):** dark editorial hero with two slowly drifting orbs, four trust stat tiles, image-led paper trip cards (status/group pills, host avatar, per-person price, spots left), a paper filter bar, and loading/empty/error states. Working destination/group/rating/budget/date filters.
- **Post a trip (`/trips/new`):** three-step wizard (Basics → Plan & costs → Review) with a paper form card and a sticky dark live-budget card. Add/remove line items, category/day/price/confidence/range/flag controls, AI draft generation with credit meter, autosave to `localStorage` and restore, clamped day numbers, validation, and explicit Save draft vs Publish actions.
- **Trip detail (`/trips/[id]`):** paper header/action/line-item/pending-request cards; skeleton until the fetch resolves and “Trip not found” only after a failed request, so a transient 404 or cold-DB latency cannot flash a not-found screen. Draft trips remain host-only.
- **Workspaces:** `/my-trips` and `/profile` keep their functional content and use paper cards, tinted stat tiles, and the same silver/sky palette.

### 6.3 Motion, Loading & Freshness
- **Small 3D:** `.tilt-card` gives a 1.1–1.4° rotate + 3px lift on hover (180ms, transform-only), and is disabled on touch/coarse pointers and under reduced motion. `.brand-tilt` tilts the logo (240ms). `.btn-shine` adds a 160ms lift/press and a 320ms sheen sweep, also transform-only. No interactive animation exceeds 650ms, and ambient orbs drift for 14–18s. The planner form and live preview are intentionally static (no tilt/backdrop blur) for smoothness; the preview sticks at 96px while the form is in view.
- **Loading:** trip detail keeps a skeleton while its request is in flight and only shows “Trip not found” after failure; `/my-trips` and `/profile` use skeletons with a retry path.
- **Freshness:** `/api/trips` has a 15-second feed cache keyed by visibility/filters; `/api/my-trips` has a 15-second per-user cache; `/api/trips/[id]` has a per-viewer detail cache. Trip transitions, join accept/reject, cancellations, and edits invalidate `trip-detail:` and `my-trips:` so workspaces do not serve stale data for the full TTL.
- **Tanvir:** he is a verified host with 3 hosted trips and 1 joined trip, not an empty user. `/my-trips` should load all four; the empty state is reserved for users with no trips. A transient API failure shows the skeleton/retry rather than a false not-found.

### 6.4 Guardrails
- Never present an estimate as a final charge; label live sums as estimates.
- Keep all financial math server-authoritative; the planner’s live total is a preview only.
- Preserve the browse-only gate for unverified users and the host-only draft visibility rule.
- Images need meaningful `alt` text; prefer lazy loading below the fold.
