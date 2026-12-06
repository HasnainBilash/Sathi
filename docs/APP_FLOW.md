# App Flow & State Machines — TripTrust (Sathi)

> **Last Updated:** 2026-12-06

---

## 1. Trip Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Host creates trip
    DRAFT --> PUBLISHED: Host publishes (verified + dates + >=1 item)
    PUBLISHED --> FORMING: 1st join request accepted
    FORMING --> LOCKED: Host locks OR join_deadline (all voted)
    LOCKED --> IN_PROGRESS: start_date reached OR host starts
    IN_PROGRESS --> COMPLETED: end_date reached OR host completes
    COMPLETED --> SETTLED: All notices terminal + 7d window closed
    SETTLED --> ARCHIVED: 90 days post-SETTLED

    PUBLISHED --> CANCELLED: Host cancels
    FORMING --> CANCELLED: Host cancels
    LOCKED --> CANCELLED: Host cancels (settles prior ack notices)
    CANCELLED --> ARCHIVED: 90 days post-CANCELLED
```

---

## 2. Payment Notice State Machine

```mermaid
stateDiagram-v2
    [*] --> pending: Member creates notice (deadline = +48h or end_date+48h)
    pending --> acknowledged: All eligible members ack
    pending --> acknowledged: Deadline passed + >=2/3 ack + 0 disputes (auto_acknowledged)
    pending --> unresolved_recorded: Deadline passed + <2/3 ack (auto_expired)
    pending --> withdrawn: Payer withdraws before dispute
    pending --> disputed: Any eligible member disputes (with note)

    disputed --> resolved: Uninvolved Host/Mod/Admin upholds or rejects
    disputed --> unresolved_recorded: 48h dispute deadline passed (auto_expired)
```

---

## 3. Core User Flows

### Flow A: Onboarding & KYC (Unverified → Verified)
1. User signs up (`email`, `phone` + OTP, `password`, `full_name`).
2. User lands on Discovery (`/trips`) in **Browse-Only Mode** (banner: *"Verify your identity to post or join trips"*).
3. User clicks **"Request to Join"** or **"Post a Trip"** → redirected to `/verify`.
4. User submits NID/Passport number, front/back photos, and selfie holding ID.
5. Status becomes `pending`. Admin reviews in `/admin/kyc`.
6. On approval, `kyc_status = 'verified'`, user receives Verified badge, and all actions unlock.

### Flow B: Trip Creation & AI Planning (Host)
1. Verified Host goes to `/trips/new`.
2. **Step 1 (Basic Info):** Title, destination(s), dates, max members, gender preference, rough budget → saves `DRAFT`.
3. **Step 2 (Planning + AI):** Host optionally prompts AI assistant to generate a day-by-day, categorized itinerary with confidence-indicated BDT estimates. Host edits/approves items.
4. **Step 3 (Deadlines & Publish):** Host sets `join_deadline` and `payment_ack_deadline_hours` (default 48h) → clicks **Publish** (`PUBLISHED`).

### Flow C: Discovery, Join Request & Collaborative Voting
1. Unverified or Verified user browses `/trips` with filters (destination, dates, budget, gender, host rating).
2. Verified user opens `/trips/[id]` (summary plan + host reputation visible; member payment details hidden).
3. User clicks **"Request to Join"** with intro note.
4. Host views requester's Verified badge, trip count, ratings, and dispute history → **Accept** or **Reject**.
5. Accepted member enters `/trips/[id]` workspace:
   - Votes `share` or `individual` (with budget) on every approved line item.
   - Submits `add_requests` for new items/edits or comments on existing items.
   - Sees live **Savings Indicator** (per-member savings, group savings, next-member drop sentence).
6. Once all active members vote on all approved items, Host locks roster (`LOCKED`) → generates shareable **Trip Manifest**.

### Flow D: Payment Tracking, Disputes & Settlement
1. During `LOCKED`, `IN_PROGRESS`, or up to 7 days in `COMPLETED`, a member who paid logs an `expense` notice linked to line item(s) with TrxID/receipt.
2. Active members receive notification to **Acknowledge** or **Dispute** (with required reason).
3. If disputed:
   - If Host is neither payer nor disputer → uninvolved Host or Moderator resolves (`resolution_upheld` or `resolution_rejected`).
   - If Host is payer or disputer → auto-escalates to `/admin/disputes`.
4. At `COMPLETED`, system computes `net[user]` and minimum-transaction settlement instructions (*"Ahmed pays Karim ৳450"*).
5. Debtors pay via bKash/Nagad/cash and log a `settlement` notice (`recipient_id = Karim`). Karim acknowledges → loop closes.
6. After 7-day rating window + all notices terminal → trip moves to `SETTLED`.
