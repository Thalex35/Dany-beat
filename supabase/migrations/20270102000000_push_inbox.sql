CREATE TABLE public.push_notification_inbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.push_notification_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('beat_published', 'comment_reply', 'comment_like')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX push_notification_inbox_user_unread_idx
  ON public.push_notification_inbox(user_id, created_at DESC)
  WHERE read_at IS NULL;

ALTER TABLE public.push_notification_inbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_notification_inbox FROM anon, authenticated;
GRANT SELECT ON public.push_notification_inbox TO authenticated;
GRANT UPDATE (read_at) ON public.push_notification_inbox TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_notification_inbox TO service_role;

CREATE POLICY "users read their own push notifications"
  ON public.push_notification_inbox FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "users mark their own push notifications as read"
  ON public.push_notification_inbox FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.notify_newly_published_beat()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status = 'published'
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.push_notification_events e
      WHERE e.event_type = 'beat_published'
        AND e.payload ->> 'beat_id' = NEW.id::text
    ) THEN
      PERFORM public.enqueue_push_notification(
        'beat-published:' || NEW.id::text,
        'beat_published',
        NEW.created_by,
        NULL,
        jsonb_build_object(
          'beat_id', NEW.id,
          'slug', NEW.slug,
          'title', NEW.title,
          'description', left(COALESCE(NEW.description, ''), 180),
          'cover_path', NEW.cover_path,
          'youtube_thumbnail_url', NEW.youtube_thumbnail_url
        )
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

NOTIFY pgrst, 'reload schema';
