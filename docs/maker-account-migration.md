# Maker account migration (manual apply)

**Do not apply from CI.** After the PR is merged, an owner should paste the SQL below into the Supabase SQL Editor for the VibeRush (global) project and run it once.

Source of truth in repo: `supabase/migrations/20261216_maker_account.sql`

## What it does

1. Adds public columns on `products`:
   - `maker_x_handle` (e.g. `@name`) — visible on product pages
   - `maker_linkedin_url` — visible on product pages
2. Creates private table `product_maker_emails` with column `maker_email`
3. Enables RLS so only the product owner (`user_id` / `owner_id`) and the admin UID can read/write emails
4. Revokes all access from `anon` on the private table
5. Best-effort backfill from legacy `x_url` / `linkedin_url` / `contact_email`

## Why email is a separate table

`products` has `FOR SELECT USING (true)`. Any column on that table is readable by anyone (including via `select *`). Putting `maker_email` on `products` would leak it in public API responses and page data. A separate table with no anon policies keeps email out of public feeds and HTML.

## Apply

1. Open Supabase Dashboard → SQL Editor
2. Paste the full contents of `supabase/migrations/20261216_maker_account.sql`
3. Run
4. Confirm: `select maker_x_handle, maker_linkedin_url from products limit 1;` works as anon; `select * from product_maker_emails;` as anon returns permission/RLS empty

## Preview / local

If a preview environment needs the schema, apply the same SQL there only — never against production until the owner merges and publishes.
