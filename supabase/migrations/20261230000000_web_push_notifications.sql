CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (
    char_length(endpoint) <= 2048
    AND endpoint ~* '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)(/|:443/)'
  ),
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions(user_id);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO service_role;

CREATE TABLE public.comment_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (comment_id, user_id)
);

CREATE INDEX comment_likes_comment_idx ON public.comment_likes(comment_id);
ALTER TABLE public.comment_likes ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.comment_likes TO anon, authenticated;
GRANT INSERT, DELETE ON public.comment_likes TO authenticated;

CREATE POLICY "comment likes are public"
  ON public.comment_likes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "users like comments as themselves"
  ON public.comment_likes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users remove their own comment likes"
  ON public.comment_likes FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE public.push_notification_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE,
  event_type text NOT NULL CHECK (event_type IN ('beat_published', 'comment_reply', 'comment_like')),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  recipient_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  dispatch_attempts integer NOT NULL DEFAULT 0 CHECK (dispatch_attempts >= 0),
  last_dispatched_at timestamptz,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX push_notification_events_retry_idx
  ON public.push_notification_events(last_dispatched_at)
  WHERE processed_at IS NULL;
CREATE INDEX push_notification_events_actor_idx
  ON public.push_notification_events(event_type, actor_user_id, recipient_user_id, created_at DESC);
ALTER TABLE public.push_notification_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_notification_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.push_notification_events TO service_role;

CREATE TABLE public.push_notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.push_notification_events(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.push_subscriptions(id) ON DELETE SET NULL,
  endpoint_hash text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('sending', 'sent', 'failed', 'expired')),
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts > 0),
  status_code integer,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, endpoint_hash)
);

CREATE INDEX push_notification_deliveries_retry_idx
  ON public.push_notification_deliveries(status, updated_at)
  WHERE status IN ('failed', 'sending');
ALTER TABLE public.push_notification_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_notification_deliveries FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.push_notification_deliveries TO service_role;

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
  IF _endpoint IS NULL OR char_length(_endpoint) > 2048
     OR _endpoint !~* '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)(/|:443/)'
     OR _p256dh IS NULL OR char_length(_p256dh) < 40 OR char_length(_p256dh) > 256
     OR _auth IS NULL OR char_length(_auth) < 16 OR char_length(_auth) > 128 THEN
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

CREATE OR REPLACE FUNCTION public.has_push_subscription(_endpoint text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.push_subscriptions
    WHERE user_id = auth.uid() AND endpoint = _endpoint
  );
$$;

CREATE OR REPLACE FUNCTION public.delete_push_subscription(_endpoint text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;
  DELETE FROM public.push_subscriptions
  WHERE user_id = auth.uid() AND endpoint = _endpoint;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_push_subscription(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_push_subscription(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_push_subscription(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_push_subscription(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_push_subscription(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_push_subscription(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_push_notification_delivery(
  _event_id uuid,
  _subscription_id uuid,
  _endpoint_hash text,
  _user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  claimed_id uuid;
BEGIN
  INSERT INTO public.push_notification_deliveries (
    event_id, subscription_id, endpoint_hash, user_id, status
  )
  VALUES (_event_id, _subscription_id, _endpoint_hash, _user_id, 'sending')
  ON CONFLICT (event_id, endpoint_hash) DO UPDATE
    SET subscription_id = EXCLUDED.subscription_id,
        user_id = EXCLUDED.user_id,
        status = 'sending',
        attempts = public.push_notification_deliveries.attempts + 1,
        status_code = NULL,
        error_message = NULL,
        updated_at = now()
    WHERE public.push_notification_deliveries.attempts < 5
      AND (
        public.push_notification_deliveries.status = 'failed'
        OR (
          public.push_notification_deliveries.status = 'sending'
          AND public.push_notification_deliveries.updated_at < now() - interval '5 minutes'
        )
      )
  RETURNING id INTO claimed_id;
  RETURN claimed_id;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_push_notification_delivery(uuid, uuid, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_push_notification_delivery(uuid, uuid, text, uuid)
  TO service_role;

CREATE OR REPLACE FUNCTION public.dispatch_push_notification_event(_event_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault, net, pg_temp
AS $$
DECLARE
  webhook_secret text;
BEGIN
  SELECT decrypted_secret INTO webhook_secret
  FROM vault.decrypted_secrets
  WHERE name = 'push_event_webhook_secret'
  LIMIT 1;

  IF webhook_secret IS NULL THEN
    RAISE WARNING 'Push event webhook secret is not configured in Supabase Vault';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := 'https://nmazlkadzwbqucnxqixg.supabase.co/functions/v1/push-dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-push-webhook-secret', webhook_secret
    ),
    body := jsonb_build_object('event_id', _event_id),
    timeout_milliseconds := 5000
  );
  UPDATE public.push_notification_events
  SET dispatch_attempts = dispatch_attempts + 1,
      last_dispatched_at = now()
  WHERE id = _event_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.dispatch_new_push_notification_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM public.dispatch_push_notification_event(NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER push_notification_event_dispatch
  AFTER INSERT ON public.push_notification_events
  FOR EACH ROW EXECUTE FUNCTION public.dispatch_new_push_notification_event();

CREATE OR REPLACE FUNCTION public.retry_push_notification_events()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  pending_event record;
BEGIN
  FOR pending_event IN
    SELECT DISTINCT e.id
    FROM public.push_notification_events e
    LEFT JOIN public.push_notification_deliveries d ON d.event_id = e.id
    WHERE e.dispatch_attempts < 5
      AND (
        (
          e.processed_at IS NULL
          AND (
            e.last_dispatched_at IS NULL
            OR e.last_dispatched_at < now() - interval '5 minutes'
          )
        )
        OR (d.status = 'failed' AND d.attempts < 5)
      )
    ORDER BY e.id
    LIMIT 100
  LOOP
    PERFORM public.dispatch_push_notification_event(pending_event.id);
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.dispatch_push_notification_event(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.retry_push_notification_events() FROM PUBLIC, anon, authenticated;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'push-notification-retries'
  ) THEN
    PERFORM cron.schedule(
      'push-notification-retries',
      '* * * * *',
      'SELECT public.retry_push_notification_events();'
    );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.enqueue_push_notification(
  _event_key text,
  _event_type text,
  _actor_user_id uuid,
  _recipient_user_id uuid,
  _payload jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.push_notification_events (
    event_key, event_type, actor_user_id, recipient_user_id, payload
  )
  VALUES (_event_key, _event_type, _actor_user_id, _recipient_user_id, _payload)
  ON CONFLICT (event_key) DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.enqueue_push_notification(text, text, uuid, uuid, jsonb)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_newly_published_beat()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status = 'published'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    PERFORM public.enqueue_push_notification(
      'beat-published:' || NEW.id::text || ':' || COALESCE(NEW.published_at::text, NEW.created_at::text),
      'beat_published',
      NEW.created_by,
      NULL,
      jsonb_build_object(
        'beat_id', NEW.id,
        'slug', NEW.slug,
        'title', NEW.title,
        'description', left(COALESCE(NEW.description, ''), 180)
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER beats_push_on_publish
  AFTER INSERT OR UPDATE OF status ON public.beats
  FOR EACH ROW EXECUTE FUNCTION public.notify_newly_published_beat();

CREATE OR REPLACE FUNCTION public.notify_comment_reply()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  parent_author_id uuid;
  beat_title text;
  beat_slug text;
  actor_name text;
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT c.user_id INTO parent_author_id
  FROM public.comments c
  WHERE c.id = NEW.parent_id AND c.beat_id = NEW.beat_id;
  IF parent_author_id IS NULL OR parent_author_id = NEW.user_id THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.push_notification_events e
    WHERE e.event_type = 'comment_reply'
      AND e.actor_user_id = NEW.user_id
      AND e.recipient_user_id = parent_author_id
      AND e.payload ->> 'comment_id' = NEW.parent_id::text
      AND e.created_at > now() - interval '30 seconds'
  ) THEN
    RETURN NEW;
  END IF;

  SELECT b.title, b.slug INTO beat_title, beat_slug
  FROM public.beats b WHERE b.id = NEW.beat_id;
  SELECT COALESCE(NULLIF(p.display_name, ''), 'Un auditeur') INTO actor_name
  FROM public.profiles p WHERE p.id = NEW.user_id;

  PERFORM public.enqueue_push_notification(
    'comment-reply:' || NEW.id::text,
    'comment_reply',
    NEW.user_id,
    parent_author_id,
    jsonb_build_object(
      'beat_title', COALESCE(beat_title, 'un beat'),
      'beat_slug', beat_slug,
      'comment_id', NEW.parent_id,
      'reply_id', NEW.id,
      'actor_name', COALESCE(actor_name, 'Un auditeur'),
      'reply_preview', left(NEW.content, 180)
    )
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER comments_push_on_reply
  AFTER INSERT ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.notify_comment_reply();

CREATE OR REPLACE FUNCTION public.notify_comment_like()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  comment_author_id uuid;
  beat_id uuid;
  beat_title text;
  beat_slug text;
  actor_name text;
BEGIN
  SELECT c.user_id, c.beat_id, b.title, b.slug
    INTO comment_author_id, beat_id, beat_title, beat_slug
  FROM public.comments c
  JOIN public.beats b ON b.id = c.beat_id
  WHERE c.id = NEW.comment_id;
  IF comment_author_id IS NULL OR comment_author_id = NEW.user_id THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.push_notification_events e
    WHERE e.event_type = 'comment_like'
      AND e.actor_user_id = NEW.user_id
      AND e.recipient_user_id = comment_author_id
      AND e.payload ->> 'comment_id' = NEW.comment_id::text
      AND e.created_at > now() - interval '10 minutes'
  ) THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(NULLIF(p.display_name, ''), 'Un auditeur') INTO actor_name
  FROM public.profiles p WHERE p.id = NEW.user_id;

  PERFORM public.enqueue_push_notification(
    'comment-like:' || NEW.id::text,
    'comment_like',
    NEW.user_id,
    comment_author_id,
    jsonb_build_object(
      'beat_id', beat_id,
      'beat_title', COALESCE(beat_title, 'un beat'),
      'beat_slug', beat_slug,
      'comment_id', NEW.comment_id,
      'actor_name', COALESCE(actor_name, 'Un auditeur')
    )
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER comment_likes_push_on_insert
  AFTER INSERT ON public.comment_likes
  FOR EACH ROW EXECUTE FUNCTION public.notify_comment_like();

NOTIFY pgrst, 'reload schema';
