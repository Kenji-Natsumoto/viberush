# WIP restart notes — Maker account (SPEC v1.2 + anon SHIP)

**Paused pending final specs.** Docs-only.  
**Branch:** `cursor/maker-account-ship-flow-e864` · **Draft PR:** #3  
**Do not merge, publish, deploy, or apply migrations until specs are final and code work resumes.**

**SPEC lineage**

| When (JST) | Decision |
|------------|----------|
| Earlier | At least one of X/LI/email at SHIP; / or 2-step maker-first WIP |
| 14:13 | SHIP may leave contacts empty; email required only at login — **superseded** |
| **14:16 v1.2** | Email **required at SHIP** (private); name/X/LI optional; full-reg = login; single-page SHIP |
| **14:19 addendum** | On **both EN and JP**, maker may **SHIP without logging in** (anonymous 30sec SHIP). EN today requires login — must **add** no-login SHIP. |

**JP + EN:** same product design. JP copies EN as-is except **UI language** and **2 existing listings**.

---

## Current source of truth (v1.2 + 14:19)

| Stage | Rule |
|-------|------|
| **Provisional = 30sec SHIP** | **No login required** (anonymous OK). **Single page** (not 2-step). Product name + description + **maker email REQUIRED**. Maker name, X, LinkedIn **optional**. |
| **Email privacy** | Never public. Separate RLS table. Visible only to **verified maker** (after claim/login) and **admins**. |
| **Full registration** | **Login** (or complete email-verified claim → session). Then optional X / LinkedIn. |
| **EN delta vs today** | Today EN blocks SHIP until login. **Must add** anonymous SHIP path (JP same rules). |

### Decided (open item 1 — closed by Kenji 14:19)

1. **Anonymous SHIP is allowed** on EN and JP. Login is not required to publish a provisional listing. Email remains required and private.

### Open items 2–8 (still undecided — keep listed)

2. Contacts **per product** (current migration) vs **per maker profile**?
3. Legacy `contact_email` / `x_url` / `linkedin_url`: deprecate vs dual-write? (Proxy rows often hold **Kenji’s** contacts — no blind backfill.)
4. When the user **is** already logged in, pre-fill SHIP email from auth email?
5. Admin UI: extend `/admin/claims` vs dedicated contacts screen?
6. JP admin UUID in RLS (must not copy EN UUID).
7. JP’s 2 listings: who owns each; manual email vs maker claim flow?
8. On the 30sec page, also show optional maker name / X / LinkedIn, or only name+description+email (socials only after full registration)?

---

## Anonymous SHIP — storage without `user_id`

Today EN schema: `products.user_id UUID NOT NULL` + RLS “authenticated insert with `auth.uid() = user_id`”. Browser **anon must not** get a wide-open `INSERT` on `products` (spam / scrape abuse).

### Recommended insert path (both sites)

```text
Browser (no session)
  → CAPTCHA / bot check (provider TBD at implement time)
  → call Edge Function or SECURITY DEFINER RPC (service role / elevated)
       - rate limit by IP + email hash
       - validate payload (name, description, email format; optional X/LI/name)
       - INSERT products with user_id NULL (requires migration: drop NOT NULL)
         and/or claim_status = 'unclaimed' / owner_id NULL
       - INSERT product_maker_emails (product_id, maker_email) in same transaction
       - never return maker_email in response body beyond ack
  → return public product id + “check email to claim” messaging
```

| Approach | Use? |
|----------|------|
| Make `user_id` **nullable** for unclaimed anon SHIPs | **Yes** (migration when coding resumes) |
| Sentinel “anonymous system user” uuid as `user_id` | Possible alternative; prefer NULL + `claim_status` for clarity |
| Client anon key `insert` into `products` | **No** — too abusable |
| Edge Function / RPC + rate limit + captcha | **Yes** — required companion to anon SHIP |

Logged-in SHIP keeps today’s path: client insert with `user_id = auth.uid()` + private email row (still required email).

---

## Claiming an anonymous listing at login (email verification)

Anonymous listing has **no** trusted `user_id`/`owner_id` until claim.

```text
After anon SHIP
  → maker has product URL / id; private email on file

Claim / full registration
  → “Claim this SHIP” (from success screen, email deep link, or Dashboard entry)
  → system sends magic link or OTP **only** to product_maker_emails.maker_email
       (never echo the address back from a public product id lookup without care)
  → maker proves control of that inbox → Supabase Auth session created/linked
  → set owner_id = auth.uid() (and optionally user_id if still null)
  → claim_status → claimed / none as appropriate
  → now RLS treats them as maker: read/edit private email; add optional X/LI
```

**Do not** grant ownership by “typed email matches row” alone without magic link/OTP.  
**Do not** expose `maker_email` on a public “lookup by product id” API.

### Coexistence with existing flows

| Flow | How it coexists |
|------|-----------------|
| **Logged-in SHIP** (EN today) | Still supported. `user_id` set at insert; email still required + private. Full-reg = same session can add X/LI. |
| **Anonymous SHIP** (new) | `user_id` null / unclaimed → email-verify claim → `owner_id` (and/or `user_id`) set. |
| **`/admin/claims`** | Remains for **proxy/curator** transfers (admin submitted for someone else). Admin may also set/fix private email. Anon email-claim does **not** remove admin claims; both attach verified `owner_id`. |
| **Proxy listings** | Ops should put **real maker** email at SHIP/claim time, not Kenji’s. Blind legacy backfill still forbidden. |

---

## What stays from PR #3 WIP code

| Artifact | Keep? | Notes |
|----------|-------|-------|
| Migration shape (`maker_x_handle`, `maker_linkedin_url`, `product_maker_emails` + RLS) | Yes | Extend: nullable `user_id` / claim flags; **no** open anon insert policies |
| Naming `maker_*` | Yes | EN/JP shared |
| Helpers / `MakerAccountFields` / `useMakerEmail` | Rework | SHIP gate = email required; support anon create via Edge/RPC |
| Types + write paths | Rework | Split logged-in client insert vs anon Edge/RPC |

---

## What must change when code resumes

### Revert / rework

1. Revert `/ship-guide` **2-step** → **single** 30sec form.  
2. Remove login-required gate on SHIP submit (EN today + WIP).  
3. Drop “at least one of three” validation → **email required** only.  
4. Schema: allow unclaimed rows (`user_id` nullable and/or claim_status).

### Add

5. Required email field on single SHIP page.  
6. **Anon SHIP Edge Function/RPC** + captcha + rate limit.  
7. Private email write on create (both anon and logged-in paths).  
8. **Claim flow:** magic link/OTP to SHIP email → set `owner_id`.  
9. Full-reg UI: optional X/LI after login/claim.  
10. Prompt for existing listings missing private email (in-app only).  
11. Public X/LI display; never email in public HTML/API.  
12. Admin contacts view/edit alongside claims.  
13. Privacy + abuse tests.

---

## Production safety

- Draft PR only; no ready / merge / deploy.  
- Do not apply migrations to production until owner reviews and publishes.  
- Code remains paused until specs are marked final.

---

# Design proposal — reference for EN + JP (v1.2 + anon SHIP)

**Audience:** `viberush` (EN) and `viberush-japan` (JP).  
JP copies this design; UI language + 2 listings differ.

---

## A. Shared product rules

| Stage | Auth | Required | Optional |
|-------|------|----------|----------|
| Provisional SHIP | **None** (or logged-in if they already are) | Name, description, **email** | Maker name, X, LinkedIn |
| Full registration | Login / email-verified claim | Proven ownership | Add/edit X, LinkedIn; manage email |
| Public | — | — | Show X/LI only; **never email** |

---

## B. Auth, insert paths, claim

| Path | Mechanism |
|------|-----------|
| Logged-in SHIP | Existing client insert; `user_id = auth.uid()`; private email row; captcha optional but rate limits still wise |
| Anonymous SHIP | **Edge Function or SECURITY DEFINER RPC** only; captcha + IP/email rate limits; `user_id` NULL / unclaimed; private email in same txn |
| Claim | Magic link or OTP to `maker_email` → Auth user → set `owner_id` (+ `user_id` if null) |
| Admin claims | Existing `/admin/claims` for proxy `owner_id` transfer; can edit private email |
| Admin UUID | EN hardcoded admin in app+RLS; **JP substitutes JP admin UUID** |

Schema note: migration must allow `products.user_id` NULL (or equivalent unclaimed model). Private email RLS: after claim, owner via `owner_id`/`user_id`; before claim, **only admin** (and service role in Edge) can read email — anon browsers never SELECT `product_maker_emails`.

---

## C. Schema names (identical EN/JP)

- Public: `maker_x_handle`, `maker_linkedin_url` on `products`  
- Private: `product_maker_emails(product_id, maker_email, …)` + RLS, no anon access  
- Unclaimed: nullable `user_id` and/or `claim_status` / `owner_id` null  

Legacy `contact_email` / `x_url` / `linkedin_url`: not source of truth; no blind proxy backfill (Kenji contacts risk).

---

## D. Stay · revert · add

**Stay:** migration privacy approach, `maker_*` names, helpers/components (reconfigure), admin claims concept.  

**Revert:** 2-step `/ship-guide`; at-least-one-of-three; EN login-required SHIP UX.  

**Add:** anon SHIP pipeline (Edge/RPC + captcha + rate limit); required email; claim via magic link/OTP; full-reg X/LI; prompts; public socials; admin email edit; tests.

---

## E. Leak protection

1. Email only in `product_maker_emails` — not on public product selects.  
2. No anon SELECT/INSERT on private table; no open anon INSERT on `products`.  
3. Edge Function uses service role server-side; responses omit email (or mask).  
4. Claim endpoints must not reveal whether an email exists for a product beyond sending to the address already on file for that claim token.  
5. Public pages/components never render email; mapper never attaches email from public fetch.  
6. Tests: anon cannot read emails; public HTML has no email; rate limit / captcha required on anon create; claim without token fails.

---

## F. Work estimate (hours) — revised for anon SHIP

### EN (reference implementation)

| Step | Hours |
|------|------:|
| Kenji decisions on open items 2–8 | 1–2 |
| Revert 2-step SHIP → single page + required email UI | 2–3 |
| Schema: nullable `user_id` / claim flags + private email table review | 2–3 |
| **Anon SHIP Edge/RPC + captcha + rate limiting** | **6–10** |
| Logged-in SHIP path still writes private email | 1–2 |
| **Claim flow (magic link/OTP → set owner_id)** | **5–8** |
| Full-reg optional X/LI + public display | 2–4 |
| Existing-listing prompt (missing email) | 1–2 |
| Admin contacts edit (with claims) | 2–4 |
| Legacy/proxy Kenji-contact handling | 1–3 |
| Privacy + abuse tests, lint/build, screenshots | 3–5 |
| **EN total** | **~26–46** |

### JP port (after EN reference)

| Step | Hours |
|------|------:|
| Port schema/RLS with **JP admin UUID**; anon Edge/RPC + claim | 6–12 |
| JA UI copy on SHIP / claim / prompts | 2–4 |
| Careful handling of **2** existing listings | 1–2 |
| Tests / screenshots smoke | 2–3 |
| **JP port total** | **~11–21** |

Anon SHIP + verified claim is the main cost increase vs prior ~14–26h EN estimate.

---

## G. Points Kenji must check himself

1. ~~Anonymous SHIP?~~ **Decided yes (14:19).**  
2–8. See open items above.  
Also: captcha vendor; magic link vs OTP preference; when to apply production SQL; confirm Edge Function hosting (Supabase) for both sites.

---

## H. EN-specific vs JP-specific

| Topic | EN | JP |
|-------|----|----|
| Anon SHIP + required private email + claim | Reference | Copy as-is |
| Today requires login to SHIP | **Must add** anon path | Same product rule (implement/port) |
| Admin UUID | EN | **JP’s** |
| UI language | English | Japanese |
| Existing data | Many + proxy/Kenji contacts | **2 listings** |
| Draft PR | #3 this branch | Separate JP PR |

---

## I. Implementation order

1. Close open items 2–8 as needed; confirm captcha/claim channel.  
2. EN: revert 2-step → single SHIP + email → schema unclaimed → Edge anon create → claim OTP/magic link → full-reg X/LI → admin → tests.  
3. Owner merges → manual migration → publish.  
4. JP ports with JA UI + JP admin UUID + 2 listings.  

Until then: **docs-only**.
