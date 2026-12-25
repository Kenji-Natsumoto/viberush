-- Product maker contacts (private) — anonymous 3-field SHIP
-- DO NOT apply to production from the agent — owner applies after review, before Publish.
-- Private email/SNS must NEVER be stored in public.products.contact_email
-- (products has public SELECT policies).

-- ---------------------------------------------------------------------------
-- Allow anonymous SHIP: user_id nullable (logged-in users still get auth.uid())
-- ---------------------------------------------------------------------------
ALTER TABLE public.products
  ALTER COLUMN user_id DROP NOT NULL;

-- ---------------------------------------------------------------------------
-- Private contacts table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.product_maker_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL UNIQUE REFERENCES public.products(id) ON DELETE CASCADE,
  maker_email text,
  maker_sns text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT product_maker_contacts_contact_required CHECK (
    nullif(btrim(coalesce(maker_email, '')), '') IS NOT NULL
    OR nullif(btrim(coalesce(maker_sns, '')), '') IS NOT NULL
  )
);

COMMENT ON TABLE public.product_maker_contacts IS
  'Private maker contact (email and/or SNS). Not readable by anon/authenticated.';
COMMENT ON COLUMN public.product_maker_contacts.maker_email IS
  'Private. Never expose via public products SELECT or API responses.';
COMMENT ON COLUMN public.product_maker_contacts.maker_sns IS
  'Private SNS handle or URL for follow-up. Never expose publicly.';

ALTER TABLE public.product_maker_contacts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.product_maker_contacts FROM anon, authenticated, public;
GRANT ALL ON TABLE public.product_maker_contacts TO service_role;

-- No RLS policies for anon/authenticated → no direct table access.
-- service_role bypasses RLS.

-- ---------------------------------------------------------------------------
-- Atomic create: products + private contact (SECURITY DEFINER)
-- Returns the created public.products row — never email/SNS.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_product_with_contact(
  p_name text,
  p_description text,
  p_maker_email text DEFAULT NULL,
  p_maker_sns text DEFAULT NULL,
  p_url text DEFAULT '',
  p_maker_name text DEFAULT NULL,
  p_icon_url text DEFAULT NULL
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_description text;
  v_url text;
  v_maker_name text;
  v_email text;
  v_sns text;
  v_icon_url text;
  v_row public.products;
BEGIN
  v_name := btrim(COALESCE(p_name, ''));
  v_description := btrim(COALESCE(p_description, ''));
  v_url := COALESCE(nullif(btrim(COALESCE(p_url, '')), ''), '');
  v_maker_name := nullif(btrim(COALESCE(p_maker_name, '')), '');
  v_email := nullif(btrim(COALESCE(p_maker_email, '')), '');
  v_sns := nullif(btrim(COALESCE(p_maker_sns, '')), '');
  v_icon_url := COALESCE(nullif(btrim(COALESCE(p_icon_url, '')), ''), '');

  IF v_name = '' OR char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'invalid_name' USING ERRCODE = 'check_violation';
  END IF;

  IF v_description = '' OR char_length(v_description) > 2000 THEN
    RAISE EXCEPTION 'invalid_description' USING ERRCODE = 'check_violation';
  END IF;

  IF v_email IS NULL AND v_sns IS NULL THEN
    RAISE EXCEPTION 'contact_required' USING ERRCODE = 'check_violation';
  END IF;

  IF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'invalid_maker_email' USING ERRCODE = 'check_violation';
  END IF;

  IF v_url <> '' AND v_url !~* '^https?://' THEN
    RAISE EXCEPTION 'invalid_url' USING ERRCODE = 'check_violation';
  END IF;

  IF v_email IS NOT NULL THEN
    v_email := lower(v_email);
  END IF;

  INSERT INTO public.products (
    name,
    description,
    tagline,
    url,
    proxy_creator_name,
    user_id,
    contact_email,
    icon_url,
    tools_used,
    time_to_build,
    category
  )
  VALUES (
    v_name,
    v_description,
    '',
    v_url,
    v_maker_name,
    auth.uid(),
    '',
    v_icon_url,
    '{}'::text[],
    '1 hour',
    'Other'
  )
  RETURNING * INTO v_row;

  INSERT INTO public.product_maker_contacts (product_id, maker_email, maker_sns)
  VALUES (v_row.id, v_email, v_sns);

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.create_product_with_contact FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_product_with_contact TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
