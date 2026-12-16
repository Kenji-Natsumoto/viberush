-- =====================================================
-- Maker account contacts for SHIP follow-ups (2026-12-16)
-- Naming aligned with Kenji-Natsumoto/viberush-japan:
--   maker_x_handle, maker_linkedin_url (public on products)
--   maker_email (private — separate table, NOT on products)
--
-- DO NOT auto-apply to production from CI. Apply manually in the
-- Supabase SQL Editor after review. See docs/maker-account-migration.md.
-- =====================================================

-- Public maker handles on products (readable by anyone via existing SELECT policy)
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS maker_x_handle TEXT,
  ADD COLUMN IF NOT EXISTS maker_linkedin_url TEXT;

COMMENT ON COLUMN public.products.maker_x_handle IS
  'Public X/Twitter handle for the maker (e.g. @name). Shown on product pages.';
COMMENT ON COLUMN public.products.maker_linkedin_url IS
  'Public LinkedIn profile URL for the maker. Shown on product pages.';

-- Optional format guards (NULL allowed; empty strings normalized by the app)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_maker_x_handle_format'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_maker_x_handle_format
      CHECK (
        maker_x_handle IS NULL
        OR maker_x_handle ~ '^@[A-Za-z0-9_]{1,15}$'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_maker_linkedin_url_format'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_maker_linkedin_url_format
      CHECK (
        maker_linkedin_url IS NULL
        OR maker_linkedin_url ~* '^https?://([a-z0-9-]+\.)?linkedin\.com/in/[A-Za-z0-9_-]+/?(\?.*)?$'
      );
  END IF;
END $$;

-- =====================================================
-- Private email — NEVER exposed by public product SELECT
-- =====================================================
CREATE TABLE IF NOT EXISTS public.product_maker_emails (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  maker_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT product_maker_emails_format CHECK (
    maker_email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
  )
);

COMMENT ON TABLE public.product_maker_emails IS
  'Private maker email for outreach. Readable only by product owner and admin. Never join into public product feeds.';
COMMENT ON COLUMN public.product_maker_emails.maker_email IS
  'Private contact email. Not shown on product/maker pages or in public API responses.';

DROP TRIGGER IF EXISTS product_maker_emails_updated_at ON public.product_maker_emails;
CREATE TRIGGER product_maker_emails_updated_at
  BEFORE UPDATE ON public.product_maker_emails
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.product_maker_emails ENABLE ROW LEVEL SECURITY;

-- Admin UID matches useIsAdmin / chronicles / claims hardcode
-- a23fa7e2-b1e6-40c4-a99e-0bdfbb6f5d31

DROP POLICY IF EXISTS "owners and admin can read maker emails" ON public.product_maker_emails;
CREATE POLICY "owners and admin can read maker emails"
  ON public.product_maker_emails FOR SELECT
  TO authenticated
  USING (
    auth.uid() = 'a23fa7e2-b1e6-40c4-a99e-0bdfbb6f5d31'::uuid
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id
        AND (p.user_id = auth.uid() OR p.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "owners and admin can insert maker emails" ON public.product_maker_emails;
CREATE POLICY "owners and admin can insert maker emails"
  ON public.product_maker_emails FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = 'a23fa7e2-b1e6-40c4-a99e-0bdfbb6f5d31'::uuid
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id
        AND (p.user_id = auth.uid() OR p.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "owners and admin can update maker emails" ON public.product_maker_emails;
CREATE POLICY "owners and admin can update maker emails"
  ON public.product_maker_emails FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = 'a23fa7e2-b1e6-40c4-a99e-0bdfbb6f5d31'::uuid
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id
        AND (p.user_id = auth.uid() OR p.owner_id = auth.uid())
    )
  )
  WITH CHECK (
    auth.uid() = 'a23fa7e2-b1e6-40c4-a99e-0bdfbb6f5d31'::uuid
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id
        AND (p.user_id = auth.uid() OR p.owner_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "owners and admin can delete maker emails" ON public.product_maker_emails;
CREATE POLICY "owners and admin can delete maker emails"
  ON public.product_maker_emails FOR DELETE
  TO authenticated
  USING (
    auth.uid() = 'a23fa7e2-b1e6-40c4-a99e-0bdfbb6f5d31'::uuid
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id
        AND (p.user_id = auth.uid() OR p.owner_id = auth.uid())
    )
  );

-- Explicitly deny anon (no policies for anon + RLS enabled = no access)
REVOKE ALL ON public.product_maker_emails FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_maker_emails TO authenticated;

-- Backfill public handles from legacy product social fields when present
UPDATE public.products
SET maker_x_handle = CASE
  WHEN x_url ~* '^(https?://)?(www\.)?(x\.com|twitter\.com)/@?([A-Za-z0-9_]{1,15})/?$'
    THEN '@' || substring(x_url from '(?i)(?:x\.com|twitter\.com)/@?([A-Za-z0-9_]{1,15})')
  WHEN x_url ~ '^@[A-Za-z0-9_]{1,15}$' THEN x_url
  WHEN x_url ~ '^[A-Za-z0-9_]{1,15}$' THEN '@' || x_url
  ELSE maker_x_handle
END
WHERE maker_x_handle IS NULL
  AND x_url IS NOT NULL
  AND btrim(x_url) <> '';

UPDATE public.products
SET maker_linkedin_url = CASE
  WHEN linkedin_url ~* '^https?://([a-z0-9-]+\.)?linkedin\.com/in/' THEN linkedin_url
  WHEN linkedin_url ~* '^([a-z0-9-]+\.)?linkedin\.com/in/' THEN 'https://' || linkedin_url
  ELSE maker_linkedin_url
END
WHERE maker_linkedin_url IS NULL
  AND linkedin_url IS NOT NULL
  AND btrim(linkedin_url) <> '';

-- Backfill private emails from legacy contact_email (owners only; never public)
INSERT INTO public.product_maker_emails (product_id, maker_email)
SELECT p.id, lower(btrim(p.contact_email))
FROM public.products p
WHERE p.contact_email IS NOT NULL
  AND btrim(p.contact_email) <> ''
  AND p.contact_email ~* '^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$'
ON CONFLICT (product_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
