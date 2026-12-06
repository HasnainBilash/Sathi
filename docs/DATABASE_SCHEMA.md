# Database & Backend Schema — TripTrust (Sathi)

> **Last Updated:** 2026-12-06  
> **Database:** PostgreSQL (Neon) via Prisma 6  
> **Migration Note:** The existing `prisma/schema.prisma` contains an earlier prototype (`User`, `Trip`, `TripMember`, `JoinRequest`, `Message`, `Reference`). Phase 1 will migrate/replace this schema to match the authoritative TripTrust model below.

---

## 1. Schema Overview & Conventions

- **Primary Keys:** `uuid` (`@id @default(uuid())`) across all tables.
- **Timestamps:** `created_at` and `updated_at` (`timestamptz`) on all mutable tables.
- **Append-Only:** `notice_events` has **no** `updated_at` and never receives `UPDATE` or `DELETE`.
- **Soft-Voiding:** `trip_members` and `line_item_participation` use `voided_at` to preserve financial history when a member leaves or is kicked.

---

## 2. Tables & Columns

### 2.1 Core & Identity

#### `users`
- `id` (uuid PK), `full_name` (text), `email` (text unique), `phone` (text unique), `phone_verified_at` (timestamptz?), `password_hash` (text)
- `role`: enum `user` | `community_moderator` | `admin` (default `user`)
- `gender`: enum `male` | `female` | `other` | `prefer_not_to_say`
- `kyc_status`: enum `unverified` | `pending` | `verified` | `rejected` (default `unverified`)
- `kyc_verified_at` (timestamptz?)
- `subscription_tier`: enum `free` | `plus` | `pro` (default `free`)
- `emergency_contact` (jsonb?)
- `suspended_at` (timestamptz?), `banned_at` (timestamptz?)

#### `kyc_submissions`
- `id` (uuid PK), `user_id` (uuid FK → `users`)
- `document_type`: enum `nid` | `passport`
- `document_number_hash` (text, indexed — keyed HMAC-SHA256 for deduplication & ban checks)
- `document_number_encrypted` (bytea?, AES-256-GCM; nulled on retention purge)
- `document_front_url` (text?, private storage key; nulled on purge)
- `document_back_url` (text?, nullable)
- `selfie_url` (text?, private storage key; nulled on purge)
- `status`: enum `pending` | `approved` | `rejected`
- `reviewed_by` (uuid? FK → `users`), `reviewed_at` (timestamptz?), `rejection_reason` (text?)
- `purged_at` (timestamptz?)

#### `trips`
- `id` (uuid PK), `host_id` (uuid FK → `users`), `organization_id` (uuid?, future B2B)
- `title` (text), `destination` (jsonb), `start_date` (date), `end_date` (date)
- `max_members` (int?), `budget_min` (numeric 12,2?), `budget_max` (numeric 12,2?)
- `gender_preference`: enum `mixed` | `women_only` | `men_only`
- `status`: enum `draft` | `published` | `forming` | `locked` | `in_progress` | `completed` | `settled` | `cancelled` | `archived`
- `join_deadline` (timestamptz), `payment_ack_deadline_hours` (int, default `48`)
- `published_at`, `locked_at`, `completed_at`, `cancelled_at` (timestamptz?), `cancellation_reason` (text?)

#### `trip_members`
- `id` (uuid PK), `trip_id` (uuid FK), `user_id` (uuid FK)
- `role`: enum `host` | `moderator` | `member`
- `joined_at` (timestamptz), `voided_at` (timestamptz?), `void_reason`: enum `kicked` | `left` | `departed_mid_trip`?
- **Unique:** `(trip_id, user_id)`

#### `join_requests`
- `id` (uuid PK), `trip_id` (uuid FK), `user_id` (uuid FK), `intro_message` (text?)
- `status`: enum `pending` | `accepted` | `rejected` | `withdrawn`
- `responded_at` (timestamptz?), `responded_by` (uuid? FK)

---

### 2.2 Collaborative Planning

#### `line_items`
- `id` (uuid PK), `trip_id` (uuid FK), `title` (text), `description` (text?)
- `category`: enum `transport` | `accommodation` | `food` | `activity` | `other`
- `day_number` (int?)
- `estimated_total` (numeric 12,2), `actual_total` (numeric 12,2?), `currency` (char 3, default `BDT`)
- `version` (int, default `1`), `supersedes_id` (uuid? self-FK)
- `status`: enum `proposed` | `approved` | `locked` | `cancelled` | `superseded`
- `created_by` (uuid FK), `approved_by` (uuid? FK)

#### `line_item_participation`
- `id` (uuid PK), `line_item_id` (uuid FK), `user_id` (uuid FK)
- `mode`: enum `share` | `individual`, `individual_budget` (numeric 12,2?)
- `voted_at` (timestamptz), `voided_at` (timestamptz?)
- **Partial Unique Index:** `(line_item_id, user_id) WHERE voided_at IS NULL`

#### `line_item_payments`
- `id` (uuid PK), `line_item_id` (uuid FK), `notice_id` (uuid FK → `payment_notices`), `allocated_amount` (numeric 12,2)

#### `line_item_comments`
- `id` (uuid PK), `line_item_id` (uuid FK), `user_id` (uuid FK), `body` (text)

#### `add_requests`
- `id` (uuid PK), `trip_id` (uuid FK), `requested_by` (uuid FK), `line_item_id` (uuid? FK)
- `payload` (jsonb), `status`: enum `pending` | `approved` | `rejected`
- `responded_by` (uuid? FK), `responded_at` (timestamptz?)

---

### 2.3 Financial Ledger (Append-Only)

#### `payment_notices`
- `id` (uuid PK), `trip_id` (uuid FK), `notice_type`: enum `expense` | `settlement`
- `payer_id` (uuid FK), `recipient_id` (uuid? FK — required for `settlement`)
- `amount` (numeric 12,2), `currency` (char 3, default `BDT`), `paid_at` (timestamptz)
- `evidence_type`: enum `none` | `transaction_id` | `receipt_image` | `both`
- `transaction_id` (text?), `receipt_url` (text?), `note` (text?)
- `status`: enum `pending` | `acknowledged` | `disputed` | `resolved` | `unresolved_recorded` | `withdrawn`
- `deadline_at` (timestamptz)

#### `notice_events` (Immutable)
- `id` (uuid PK), `notice_id` (uuid FK), `actor_id` (uuid? FK)
- `event_type`: enum `created` | `acknowledged` | `disputed` | `dispute_escalated` | `resolution_upheld` | `resolution_rejected` | `withdrawn` | `auto_acknowledged` | `auto_expired`
- `note` (text?), `created_at` (timestamptz)

---

### 2.4 Reputation, Safety & AI

#### `trip_ratings`
- `id` (uuid PK), `trip_id` (uuid FK), `rater_id` (uuid FK), `ratee_id` (uuid FK)
- `reliability`, `communication`, `punctuality`, `overall` (smallint 1–5), `note` (text?), `submitted_at` (timestamptz)
- **Unique:** `(trip_id, rater_id, ratee_id)`

#### `user_reputation` (Materialized / Recomputable)
- `user_id` (uuid PK FK), `trips_completed` (int), `trips_hosted` (int), `trips_cancelled_as_host` (int)
- `avg_rating` (numeric 3,2), `disputes_lost_as_payer` (int), `disputes_lost_as_disputer` (int), `last_computed_at` (timestamptz)

#### `reports`
- `id` (uuid PK), `reporter_id` (uuid FK), `target_type`: enum `user` | `trip` | `payment_notice`, `target_id` (uuid), `reason` (text)
- `status`: enum `pending` | `reviewed` | `actioned` | `dismissed`, `reviewed_by` (uuid?), `reviewed_at` (timestamptz?)

#### `ai_usage_logs`
- `id` (uuid PK), `user_id` (uuid FK), `trip_id` (uuid?), `action`: enum `generate_plan` | `chat_edit`, `tokens_used` (int), `created_at` (timestamptz)

---

## 3. Core Formulas

1. **Deterministic Taka Share:**
   - `base = floor(total / count(sharers))`
   - `remainder = total % count(sharers)`
   - First `remainder` sharers sorted by `trip_members.joined_at ASC` pay `base + 1`; others pay `base`.
2. **2/3 Quorum Threshold:**
   - `required_acks = Math.max(1, Math.ceil((eligible_members_count * 2) / 3))`
3. **Zero-Sum Net Balance:**
   - `net[u] = SUM(acknowledged/resolved expense notices paid by u) - SUM(u's share across approved/locked line_items)`
   - `Σ net[u] === 0`
