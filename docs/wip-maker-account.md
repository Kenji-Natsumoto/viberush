# WIP restart notes — Maker account (two-stage flow)

**Paused pending final specs.** Docs-only update: 2026-12-16 (Kenji decision @ 14:13 JST).  
**Branch:** `cursor/maker-account-ship-flow-e864` · **Draft PR:** #3  
**Do not merge, publish, deploy, or apply migrations until specs are final and code work resumes.**

Parallel work: Japan sibling (`Kenji-Natsumoto/viberush-japan`) should follow the same two-stage model and column naming.

---

## Spec change (replaces earlier brief)

| Earlier (WIP assumed) | New (Kenji 12/16 14:13 JST) |
|------------------------|-----------------------------|
| Maker account at **start** of 30sec SHIP; required before submit | Public **30sec SHIP stays exactly as today** (name + description only) |
| At least one of X / LinkedIn / email required at SHIP time | **Provisional registration:** SHIP allowed with maker account fields **empty** |
| — | **Full registration (login):** email **required**; X and LinkedIn **optional** |
| Visibility: X/LinkedIn public; email private (owner + admins) | **Unchanged** |

---

## What stays from the existing WIP

Keep and reuse on resume (schema / privacy / building blocks):

| Artifact | Why keep |
|----------|----------|
| `supabase/migrations/20261216_maker_account.sql` | `maker_x_handle`, `maker_linkedin_url` on `products`; private `product_maker_emails.maker_email` + RLS; backfill notes |
| `docs/maker-account-migration.md` | Manual apply instructions (still **not** for production until owner says so) |
| Column naming | `maker_x_handle`, `maker_linkedin_url`, `maker_email` (align with Japan) |
| Email privacy approach | Separate table + RLS — email must never appear in public `products` selects / page HTML |
| `src/lib/makerAccount.ts` | Format helpers (normalize/validate X, LinkedIn, email) — **rework call sites**, not throw away |
| `src/components/MakerAccountFields.tsx` | Reusable field UI — adapt copy/required rules for full-registration context |
| `src/components/MakerAccountPrompt.tsx` | In-app prompt for incomplete accounts — retarget to “finish full registration / add email” |
| `src/hooks/useMakerEmail.ts` | Private email load/upsert + “missing contact” query — adjust “missing” definition to match new rules |
| Types + create/update paths that can write `maker_*` / private email | Useful once wired to login/full registration, not to mandatory SHIP |

---

## What must change when work resumes

### 1. Revert `/ship-guide` 2-step SHIP requirement

Current WIP turned THE 30sec. SHIP into:

1. Maker account (required) → 2. Product name/description

**Required on resume:** restore the public SHIP flow to **today’s behavior** (product name + description only; no maker-account step blocking SHIP). Do not leave a required maker step on `/ship-guide`.

### 2. Drop “at least one channel required at SHIP”

- Remove / stop using `validateMakerAccount` as a **SHIP submit gate**.
- Provisional SHIP: `maker_x_handle` / `maker_linkedin_url` / `maker_email` may all be empty.
- Create-product path must not require maker payload for a successful SHIP.

### 3. Full registration (login) — email required

After login / when completing registration (exact surface TBD — see open questions):

- **Email:** required (store in `product_maker_emails` or agreed maker-scoped store — see open questions)
- **X handle:** optional, public
- **LinkedIn URL:** optional, public

Validation at this stage: email format required; X/LinkedIn validate only if provided.

### 4. Prompt / incomplete state

`MakerAccountPrompt` (and Dashboard wiring) should drive makers toward **full registration (email)**, not “pick any one of three at SHIP time.”  
No outbound email/messages — in-app prompt only (unchanged).

### 5. Admin

Still need admin view/edit of contacts (incl. private email) so the team can register contacts makers reply with. Not implemented yet.

### 6. Public display

Show X / LinkedIn on product (and optionally maker) pages when set. Never render `maker_email` in public HTML or public API responses.

### 7. Tests / PR finish work (still deferred)

Unit tests currently encode “at least one channel required” — update when code resumes. Screenshots, build/lint, preview URL — after implementation matches final specs.

---

## Suggested resume checklist

1. Confirm final specs (resolve open questions below).
2. Revert ShipGuide UX to single-step product fields (keep maker helpers unused there or optional later-polish only if specs say so).
3. Wire full-registration UI: email required; X/LinkedIn optional.
4. Adjust missing-account detection + prompt for “no email yet” (and any product vs maker scope decision).
5. Product page public links; admin edit; MoreDetail / SubmitModal alignment with legacy fields.
6. Update tests; build/lint; screenshots; then ready-for-review only when owner asks.
7. Migration: apply manually per `docs/maker-account-migration.md` only when owner merges/publishes — never from this draft alone.

---

## Open questions (updated for two-stage spec)

1. **Where does “full registration” live?** Auth signup, first Dashboard visit after SHIP, Maker profile editor, More Detail Links tab, a dedicated post-login modal, or something else?
2. **Scope of contacts:** still **per product** (current migration), or **per maker profile** (one email/X/LinkedIn shared across SHIPs)? Two-stage flow makes maker-scoped more natural — confirm.
3. **Provisional → full transition:** Is a SHIP “fully registered” only when that listing (or its maker) has `maker_email`? What if they only add X later but no email — still incomplete?
4. **Legacy fields:** Keep editing `contact_email` / `x_url` / `linkedin_url`, or replace with `maker_*` only after migration?
5. **Admin UI:** Extend `/admin/claims` vs dedicated contacts screen?
6. **Optional maker fields on SHIP?** Spec says public SHIP stays as today (no maker step). Confirm we do **not** even show optional maker fields on `/ship-guide` until full registration.
7. **Japan parity:** Any JP-only copy or auth differences for the email-required login step, beyond shared schema/naming?

---

## Production safety (unchanged)

- Draft PR only; do not mark ready / merge / deploy from this WIP.
- Do not apply `20261216_maker_account.sql` to production until the owner reviews and publishes.
- Code implementation remains paused until specs are final.
