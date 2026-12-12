ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS theme_primary text NOT NULL DEFAULT '#F2A65A'
    CHECK (theme_primary ~ '^#[0-9A-Fa-f]{6}$'),
  ADD COLUMN IF NOT EXISTS theme_secondary text NOT NULL DEFAULT '#454148'
    CHECK (theme_secondary ~ '^#[0-9A-Fa-f]{6}$'),
  ADD COLUMN IF NOT EXISTS theme_accent text NOT NULL DEFAULT '#0F6B52'
    CHECK (theme_accent ~ '^#[0-9A-Fa-f]{6}$'),
  ADD COLUMN IF NOT EXISTS theme_background text NOT NULL DEFAULT '#111113'
    CHECK (theme_background ~ '^#[0-9A-Fa-f]{6}$'),
  ADD COLUMN IF NOT EXISTS theme_text text NOT NULL DEFAULT '#F8F8F8'
    CHECK (theme_text ~ '^#[0-9A-Fa-f]{6}$');

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT UPDATE ON public.site_settings TO authenticated;

DROP POLICY IF EXISTS "settings are public" ON public.site_settings;
CREATE POLICY "settings are public" ON public.site_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "admins update settings" ON public.site_settings;
CREATE POLICY "admins update settings" ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
