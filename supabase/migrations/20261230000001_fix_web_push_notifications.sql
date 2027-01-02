ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS last_used_at timestamptz,
  ADD COLUMN IF NOT EXISTS device_label text;

ALTER TABLE public.push_subscriptions
  DROP CONSTRAINT IF EXISTS push_subscriptions_endpoint_check;

ALTER TABLE public.push_subscriptions
  ADD CONSTRAINT push_subscriptions_endpoint_check
  CHECK (
    char_length(endpoint) <= 2048
    AND endpoint ~* '^https://'
  );

CREATE OR REPLACE FUNCTION public.upsert_push_subscription(
  _endpoint text,
  _p256dh text,
  _auth text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;
  IF _endpoint IS NULL
     OR char_length(_endpoint) > 2048
     OR _endpoint !~* '^https://'
     OR _p256dh IS NULL
     OR char_length(_p256dh) < 40
     OR char_length(_p256dh) > 256
     OR _auth IS NULL
     OR char_length(_auth) < 16
     OR char_length(_auth) > 128 THEN
    RAISE EXCEPTION 'Invalid push subscription';
  END IF;

  INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth)
  VALUES (uid, _endpoint, _p256dh, _auth)
  ON CONFLICT (endpoint) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        updated_at = now();
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_all_push_subscriptions()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  uid uuid := auth.uid();
  deleted_count integer;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;
  DELETE FROM public.push_subscriptions
  WHERE user_id = uid;
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_push_subscription(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_all_push_subscriptions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_push_subscription(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_all_push_subscriptions() TO authenticated;
