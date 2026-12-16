# WIP restart notes — Maker account (SPEC v1.2)

**Paused pending final specs.** Docs-only.  
**Branch:** `cursor/maker-account-ship-flow-e864` · **Draft PR:** #3  
**Do not merge, publish, deploy, or apply migrations until specs are final and code work resumes.**

**SPEC v1.2 (Kenji 12/16 14:16 JST) SUPERSEDES** earlier briefs (including “email only at login / SHIP may leave all contacts empty” @ 14:13, and the original “at least one of X/LinkedIn/email at SHIP start”).

**JP + EN:** same product design. JP (`viberush-japan`) copies EN as-is; differs only in **UI language** and its **2 existing listings**.

---

## SPEC v1.2 (current source of truth)

| Stage | Rule |
|-------|------|
| **Provisional registration = 30-second SHIP** | Single-page flow (not 2-step). Fields: product name, description, **maker email (REQUIRED)**. Maker name, X, LinkedIn **optional** (may be empty). |
| **Email privacy** | Never shown publicly. Stored in separate RLS table. Visible only to the **maker** and **admins**. |
| **Full registration** | Requires **login**. Maker can then add/edit **optional** X and LinkedIn (public). Email already collected at SHIP; editable by owner/admin as needed. |
| **Visibility** | X + LinkedIn **public** when set. Email **private** always. |

### What this replaces

| Superseded idea | v1.2 instead |
|-----------------|--------------|
| Maker account as required first step / 2-step `/ship-guide` | Keep **one** 30sec page; add **one required email** field |
| At least one of X / LinkedIn / email at SHIP | Only **email** required at SHIP; X/LI optional |
| Email required only at login; SHIP with all contacts empty | Email required **at SHIP**; login unlocks full registration (X/LI etc.) |
| SHIP unchanged (name + description only) | SHIP = name + description + **required email** |

---

## How SHIP email links a listing to the owner at login

Goal: the email collected at provisional SHIP is the contact for follow-ups, and after login the same person (or admin-verified owner) can manage the listing without leaking that email publicly.

```text
SHIP (logged-in submitter, same as today)
  → products row: user_id = auth.uid()
  → product_maker_emails: product_id + maker_email (private)
  → optional: maker_x_handle / maker_linkedin_url / proxy_creator_name (maker name)

Later login as same account
  → user_id match → owner of provisional SHIP
  → can read/edit own maker_email (RLS) and add optional X / LinkedIn
  → in-app prompt if public socials still empty (optional polish) or if email missing on older listings

Proxy / curator SHIP (admin user_id, proxy_creator_name set)
  → email at SHIP should be the **real maker’s** email (ops discipline), not Kenji’s by default
  → admin transfers owner_id via /admin/claims to the maker’s auth user
  → after transfer, owner_id match → maker logs in → full registration (add X/LI; see/edit email)
  → admin can always view/edit private email (RLS)

Linking summary
  Ownership: user_id (submitter) and/or owner_id (after claim) — existing model
  Contact:   product_maker_emails.maker_email — keyed by product_id, not by publishing email in public HTML
  Do NOT use public pages or select * on products to “find” email
```

**Important:** Matching “login email == SHIP maker_email” is a **convenience signal**, not a substitute for `user_id` / `owner_id`. Auth ownership remains the source of truth for who may edit. Admin claims remain the path for proxy listings.

---

## What stays from the existing WIP (PR #3 code)

| Artifact | Keep? | Notes under v1.2 |
|----------|-------|------------------|
| `supabase/migrations/20261216_maker_account.sql` | Yes | Public `maker_x_handle` / `maker_linkedin_url`; private `product_maker_emails`; review **backfill** (proxy/Kenji contacts) before apply |
| `docs/maker-account-migration.md` | Yes | Manual apply only |
| Naming `maker_*` + separate email table | Yes | Shared EN/JP |
| Format helpers in `makerAccount.ts` | Yes | SHIP gate = **email required** only; not “at least one of three” |
| `MakerAccountFields` | Rework | SHIP: email required (+ optional X/LI/name if shown). Full-reg: X/LI optional |
| `MakerAccountPrompt` | Rework | Existing makers **without** private email after login |
| `useMakerEmail` | Yes | Adjust “missing” = no row in `product_maker_emails` |
| Types + create/update writing maker fields | Yes | SHIP create must write private email |

---

## What must change when code resumes (v1.2)

### Revert / rework

1. **Revert `/ship-guide` 2-step** (“1. Maker account → 2. Product”). Restore **single** 30sec form.
2. On that single form, add **one required email** field (private). Product name + description remain. Optional: maker name, X, LinkedIn on same page or only later at full registration — default recommendation: **email on SHIP**; X/LI primarily at full registration / More Detail (optional on SHIP if product wants them empty-capable).
3. Drop validate-at-SHIP rule “at least one of X/LinkedIn/email”. Replace with **email required + format check** at SHIP.
4. Update unit tests accordingly.

### Add

5. Persist email to `product_maker_emails` on SHIP create (never onto public `products` columns as the source of truth).
6. Full registration after login: optional X / LinkedIn add/edit; email visible only to owner/admin.
7. Prompt for **existing** listings missing private email (in-app only).
8. Public product page: show X/LI when set; never email.
9. Admin view/edit contacts (extend `/admin/claims` or equivalent).
10. Privacy tests (RLS + no email in public queries/HTML).

---

## Open questions (v1.2)

1. On the 30sec page, show optional X/LinkedIn/maker name immediately, or only email (+ name/description) and defer X/LI to post-login full registration?
2. Contacts **per product** (current migration) vs **per maker profile**?
3. Legacy `contact_email` / `x_url` / `linkedin_url`: deprecate vs dual-write? (Proxy rows often hold **Kenji’s** contacts — no blind backfill.)
4. Should login email be pre-filled into the SHIP email field when the user is already authenticated?
5. Admin UI: extend `/admin/claims` vs dedicated screen?
6. JP admin UUID in RLS (must not copy EN UUID).
7. For JP’s 2 listings: manual email entry vs maker completes after login?

---

## Production safety

- Draft PR only; no ready / merge / deploy from this WIP.
- Do not apply migration to production until owner reviews and publishes.
- Code remains paused until specs are marked final.

---

# Design proposal — reference for EN + JP (SPEC v1.2)

**Audience:** `viberush` (EN) and `viberush-japan` (JP).  
**Rule (Kenji):** JP copies this design as-is except UI language and 2 existing listings.

PR #3 code is partially wrong relative to v1.2 (2-step SHIP, at-least-one validation). Use this section as the target.

---

## A. Shared product rules

| Stage | Required | Optional | Storage / visibility |
|-------|----------|----------|----------------------|
| Provisional SHIP | Product name, description, **maker email** | Maker name, X, LinkedIn | Email → private table; X/LI → public columns if provided |
| Full registration (login) | Being logged in as owner (`user_id` or `owner_id`) | Add/edit X, LinkedIn; view/edit own email | Same |
| Public site | — | — | X/LI links OK; **no email** in HTML/API public selects |

No app-sent outreach email in this feature; in-app prompts only.

---

## B. Auth method (both sites)

| Concept | Implementation |
|---------|----------------|
| Auth | Existing **Supabase Auth** (`/auth`). No new provider. |
| Submitter | `products.user_id = auth.uid()` on insert (SHIP already requires login today). |
| Verified owner | `owner_id` after `/admin/claims` transfer; else self-SHIP `user_id`. |
| Admin | Site-specific hardcoded admin UUID in hooks **and** RLS. EN: `a23fa7e2-b1e6-40c4-a99e-0bdfbb6f5d31`. **JP: JP’s own UUID.** |
| Email ↔ owner link | At SHIP, email is stored under `product_id` while `user_id` is the logged-in submitter. At later login, **auth uid** matching `user_id`/`owner_id` unlocks that private row. Optional UX: compare auth email to `maker_email` for prompts only — **do not** grant edit rights by email string match alone. |

---

## C. Schema (identical names EN/JP)

**Public on `products`:**

- `maker_x_handle` (nullable, public)
- `maker_linkedin_url` (nullable, public)

**Private:**

```text
product_maker_emails (
  product_id uuid PK → products(id) ON DELETE CASCADE,
  maker_email text NOT NULL,
  created_at, updated_at
)
```

- RLS on; **no anon policies**; revoke ALL from anon.
- authenticated read/write if admin UUID **or** product `user_id`/`owner_id` = `auth.uid()`.

EN draft SQL: `supabase/migrations/20261216_maker_account.sql` (substitute JP admin UUID for JP).

**Legacy columns** `contact_email`, `x_url`, `linkedin_url`: do not treat as source of truth for v1.2. Especially **do not blind-backfill proxy listings** that contain Kenji’s contacts into `maker_email` for the wrong maker.

---

## D. Stay · revert · add (rework map)

### Stay

- Migration shape + private email table + RLS idea  
- `maker_*` naming  
- Helpers, hooks, field components (reconfigure rules)  
- Ability for create/update to write private email + public handles  

### Revert

- `/ship-guide` **2-step** maker-then-product flow → **single page**  
- “At least one of three channels” SHIP validation  

### Add

- Required **email** input on single 30sec SHIP (+ validation)  
- Write `product_maker_emails` on create  
- Full-reg after login: optional X/LI  
- Prompt for listings missing private email  
- Public X/LI display; admin edit; privacy tests  
- JP: Japanese copy + careful handling of 2 listings  

---

## E. Existing listings → verified owner

Reuse existing ownership; do not invent a second system.

| Listing type | Path to full registration |
|--------------|---------------------------|
| Self-SHIP | Login as `user_id` → manage email + optional X/LI |
| Proxy (admin submitter) | Admin sets `owner_id` via claims → maker logs in → same |
| Missing email (pre-v1.2 data) | Prompt after login until private email saved; admin may enter |

SHIP email does **not** replace claims; it is the private contact attached to the listing once ownership is known via auth.

---

## F. Admin verification & email non-leak

1. Email only in `product_maker_emails` — never as a public `products` column used in feeds.  
2. RLS: owner + admin only; anon denied.  
3. App: public queries/components never select or render email.  
4. Admin UI can view/edit for outreach ops.  
5. Proxy + Kenji legacy contacts: treat as unverified; clear/ignore until real maker email is set.  
6. Tests: SHIP requires email; public mapper has no email; anon cannot read private table; optional lint grep on public pages.

---

## G. Work estimate (hours)

Single-site (EN). JP ≈ similar after EN lands; less discovery; add translation + 2 listings.

| Step | Hours |
|------|------:|
| Kenji decisions (open questions) | 1–2 |
| Revert 2-step SHIP → single page + required email | 2–3 |
| Migration review (backfill safety, admin UUID) | 1–2 |
| Persist private email on create + owner read/edit | 2–3 |
| Full-reg optional X/LI + public display | 2–4 |
| Existing-maker prompt (missing email) | 1–2 |
| Admin contacts edit | 2–4 |
| Legacy/proxy Kenji-contact handling | 1–3 |
| Tests, lint/build, screenshots | 2–3 |
| **EN total** | **~14–26** |
| **JP port** | **~8–16** |

---

## H. Points Kenji must check himself

1. Optional X/LI/maker name on the 30sec page or only after login?  
2. Per-product vs per-maker-profile storage?  
3. Approve **no blind backfill** of proxy/Kenji legacy contacts?  
4. EN vs JP admin UUIDs in RLS.  
5. Pre-fill SHIP email from auth user email when logged in?  
6. When to run production SQL (after merge/publish only).  
7. JP’s 2 listings: who owns each; who enters email.  

---

## I. EN-specific vs JP-specific

| Topic | EN | JP |
|-------|----|----|
| Spec v1.2 / schema / RLS shape / linking | Reference | Copy as-is |
| Column/table names | Same | Same |
| UI language | English | Japanese |
| Admin UUID | EN | **JP’s** |
| Existing data | Many listings; proxies with Kenji contacts | **2 listings** — same caution, less volume |
| SHIP route | `/ship-guide` (revert 2-step WIP) | JP SHIP page — same single-page + required email |
| PR | Draft #3 | Separate JP PR; do not merge EN WIP blindly |
| SNS/OG marketing docs | EN-only noise | Need not port for this feature |

---

## J. Implementation order

1. Kenji closes open questions / confirms v1.2 final.  
2. EN: revert 2-step → required email on SHIP → private persist → full-reg X/LI → prompt → admin → tests → screenshots.  
3. Owner merges → **manual** migration → publish.  
4. JP ports with JA UI + JP admin UUID + 2 listings.  

Until then: **docs-only**.
