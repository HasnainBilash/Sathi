# Demo Accounts & Presentation Guide — Sathi (TripTrust)

> **Last Updated:** 2026-12-17
>
> `npm run seed` recreates the demo database from scratch. Every demo account uses the password below, so you can switch accounts instantly during a presentation. The seed is deliberately reset-heavy: running it again clears all demo data and rebuilds the same state.

---

## 1. Accounts

| Account | Email | Password | KYC | Plan / Role | What it demonstrates |
|---|---|---|---|---|---|
| **Tanvir Ahmed** (Host) | `tanvir@sathi.travel` | `sathi123` | Verified | Free host | Sajek host controls, Srimangal locked ledger + dispute, Bandarban completed trip + ratings, manifest |
| **Nusrat Jahan** (Traveler) | `nusrat@sathi.travel` | `sathi123` | Verified | Plus | Cox's Bazar forming trip, versioned bus item, add-on request, Srimangal moderator, Kuakata host + clean settlement |
| **Farhana Islam** (Traveler) | `farhana@sathi.travel` | `sathi123` | Verified | Free | Sajek pending join request, Cox's Bazar member/add proposal, Srimangal payer, Kuakata payer |
| **Sadia Islam** (Traveler) | `sadia@sathi.travel` | `sathi123` | Verified | Plus | Saint Martin pending request (women-only trip), Bandarban ratings & history |
| **Ayesha Khan** (Host) | `ayesha@sathi.travel` | `sathi123` | Verified | Free host | Saint Martin women-only trip, host approval of Sadia's request |
| **Rakib Hasan** (Traveler) | `rakib@sathi.travel` | `sathi123` | **Unverified** | Free | Browse-only preview, KYC gate when posting/joining |
| **Karim Uddin** (Traveler) | `karim@sathi.travel` | `sathi123` | **Pending KYC** | Free | `/admin/kyc` review queue, then unlocking post/join |
| **Sathi Admin** | `admin@sathi.travel` | `admin123` | Verified | Admin | `/admin/kyc`, `/admin/disputes`, `/admin/reports` |

All demo credentials are for local presentations only. Never use them in production.

---

## 2. Seeded Trips

| Trip | Host | Status | Roster | Demo highlights |
|---|---|---|---|---|
| **Sajek Valley & Konglak Hill Weekend** | Tanvir | `published` | Tanvir + Farhana pending | Join request, host approval, 2 line items, women/mixed filters |
| **Cox's Bazar & Marine Drive Escape** | Nusrat | `forming` | Nusrat, Farhana | Versioned bus item (v1 superseded by v2), member comment, pending add-on request |
| **Srimangal Tea Gardens & Lawachara** | Tanvir | `locked` | Tanvir (host), Nusrat (moderator), Farhana | Full ledger: acknowledged ৳9,000, pending ৳3,001, host-involved dispute escalated to admin; ৳6,501 outstanding until the dispute resolves |
| **Bandarban Nilgiri & Boga Lake** | Tanvir | `completed` | Tanvir, Nusrat, Farhana, Sadia | 10 peer ratings, unresolved ৳1,200 notice for Tanvir's profile Audit View |
| **Saint Martin Island Day Trip** | Ayesha | `published` (women-only) | Ayesha + Sadia pending | Women-only restriction, host approval, 3 line items |
| **Kuakata Sunrise & Southern Beach** | Nusrat | `completed` | Nusrat (host), Farhana, Tanvir | Fully acknowledged payments, zero-sum balances, 2 minimum transfers, 6 ratings |

Dates are relative to the current demo date (around 2026-12-17). Sajek/Cox's Bazar/Saint Martin are upcoming; Srimangal/Bandarban/Kuakata are completed or in progress.

---

## 3. 20-Minute Presentation Script

1. **Welcome / problem (2 min).** Open `/` and point to the hero, the live cost calculator, and the "See the math" rounding note.
2. **Join flow (4 min).** Sign in as **Farhana** → open **Sajek** → she has a pending request. Switch to **Tanvir** → open Sajek → approve Farhana → the trip moves to `forming` and Farhana sees the new roster. (If the request was already approved during an earlier run, reset with `npm run seed` first.)
3. **Planning & versioning (4 min).** Sign in as **Nusrat** → **Cox's Bazar** → `Plan & Costs` → show the bus v1 → v2 history, Farhana's comment, and the pending add-on request. Approve the add-on as host to show the member → host workflow.
4. **Ledger & dispute (5 min).** Sign in as **Nusrat** (or Tanvir) → **Srimangal** → `Ledger & Settlement` → show the three notices, the escalated host dispute, the outstanding-balance banner, and the minimum transfers. Switch to **Admin** → `/admin/disputes` → resolve the escalated notice → return to the ledger and show the balances updating.
5. **Clean settlement (2 min).** Sign in as **Nusrat** → **Kuakata** → `Ledger & Settlement` → show total share = total paid, `Balanced`, and the two transfers summing to zero.
6. **Reputation & ratings (3 min).** Sign in as **Tanvir** → **Bandarban** → `Ratings` → show the peer ratings; open `/profile` → reputation bars, travel history, and the unresolved-notice Audit View. Switch to **Sadia** to show her Bandarban history and ratings.
7. **Women-only + pending request (2 min).** Sign in as **Sadia** → **Saint Martin** → pending request. Switch to **Ayesha** → approve it → the trip moves to `forming`.
8. **KYC gates (2 min).** Sign in as **Rakib** → browse `/trips` → try to post/join → show the browse-only/KYC gate. Sign in as **Karim** → `/admin/kyc` as Admin → approve his submission → sign in as Karim → post/join now works.
9. **Admin safety queue (1 min).** As Admin, open `/admin/reports` → show the pending report on the escalated dinner notice and the reviewed report on Sajek.

**Reset:** run `npm run seed` and refresh. This restores the exact demo state above.

---

## 4. Troubleshooting

- **A demo account button does nothing / login fails:** the seed was reset or the DB was changed. Run `npm run seed`, then hard-refresh (`Ctrl/Cmd + Shift + R`).
- **You land on the wrong page after login:** check `NEXTAUTH_URL` in `.env` matches the port you use (the current dev server runs on `http://localhost:3100`; change `NEXTAUTH_URL` and restart `npm run dev` if needed).
- **Ledger shows an outstanding balance:** that is intentional for Srimangal — one expense is disputed and escalated, so it is not counted as paid yet. Kuakata is the clean zero-sum example.
- **Slow first load in this environment:** the demo database is hosted on a managed Postgres with cold-start latency. Subsequent queries are faster; the UI has explicit loading states.
