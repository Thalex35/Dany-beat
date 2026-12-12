import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Eye, EyeOff, Globe2, ImagePlus, Link2, RotateCcw, Save, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { supabase } from "@/integrations/supabase/client";
import { fileExtension } from "@/lib/media";
import { DEFAULT_SITE_SETTINGS, settingsQuery, type SiteSettingsForm } from "@/lib/settings";
import {
  DEFAULT_SITE_THEME,
  getSiteThemeVariables,
  isHexColor,
  isValidSiteTheme,
  useSiteThemePreview,
  type SiteTheme,
} from "@/lib/site-theme";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  component: AdminSettings,
});

const empty: SiteSettingsForm = DEFAULT_SITE_SETTINGS;

const themeFields: { key: keyof SiteTheme; label: string }[] = [
  { key: "theme_primary", label: "Couleur principale" },
  { key: "theme_secondary", label: "Couleur secondaire" },
  { key: "theme_accent", label: "Couleur d'accentuation" },
  { key: "theme_background", label: "Couleur de fond" },
  { key: "theme_text", label: "Couleur du texte" },
];

function AdminSettings() {
  const queryClient = useQueryClient();
  const settings = useQuery(settingsQuery);
  const setThemePreview = useSiteThemePreview();
  const [form, setForm] = useState<SiteSettingsForm>(empty);
  const [uploading, setUploading] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const theme: SiteTheme = {
    theme_primary: form.theme_primary,
    theme_secondary: form.theme_secondary,
    theme_accent: form.theme_accent,
    theme_background: form.theme_background,
    theme_text: form.theme_text,
  };

  useEffect(() => () => setThemePreview(null), [setThemePreview]);

  useEffect(() => {
    if (settings.data) {
      setForm({
        ...settings.data,
        hero_eyebrow: settings.data.hero_eyebrow ?? empty.hero_eyebrow,
        hero_title: settings.data.hero_title ?? empty.hero_title,
        hero_description: settings.data.hero_description ?? "",
        producer_photo_path: settings.data.producer_photo_path ?? null,
        instagram_url: settings.data.instagram_url ?? "",
        youtube_url: settings.data.youtube_url ?? "",
        tiktok_url: settings.data.tiktok_url ?? "",
        theme_primary: settings.data.theme_primary ?? DEFAULT_SITE_THEME.theme_primary,
        theme_secondary: settings.data.theme_secondary ?? DEFAULT_SITE_THEME.theme_secondary,
        theme_accent: settings.data.theme_accent ?? DEFAULT_SITE_THEME.theme_accent,
        theme_background: settings.data.theme_background ?? DEFAULT_SITE_THEME.theme_background,
        theme_text: settings.data.theme_text ?? DEFAULT_SITE_THEME.theme_text,
      });
    }
  }, [settings.data]);

  async function uploadPhoto(file: File) {
    setUploading(true);
    try {
      const extension = fileExtension(file.name) || "jpg";
      const path = `producer/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("site-assets").upload(path, file);
      if (error) throw error;
      setForm((prev) => ({ ...prev, producer_photo_path: path }));
      toast.success("Photo importée");
    } catch {
      toast.error("La photo n'a pas pu être importée.");
    } finally {
      setUploading(false);
    }
  }

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("site_settings")
        .update({
          producer_name: form.producer_name.trim(),
          producer_bio: form.producer_bio,
          hero_eyebrow: form.hero_eyebrow.trim(),
          hero_title: form.hero_title.trim(),
          hero_description: form.hero_description.trim(),
          producer_photo_path: form.producer_photo_path,
          whatsapp_number: form.whatsapp_number.trim(),
          contact_email: form.contact_email.trim(),
          instagram_url: form.instagram_url?.trim() || null,
          youtube_url: form.youtube_url?.trim() || null,
          tiktok_url: form.tiktok_url?.trim() || null,
          theme_primary: form.theme_primary,
          theme_secondary: form.theme_secondary,
          theme_accent: form.theme_accent,
          theme_background: form.theme_background,
          theme_text: form.theme_text,
        })
        .eq("id", true);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.setQueryData(settingsQuery.queryKey, form);
      void queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
      setThemePreview(null);
      setPreviewing(false);
      toast.success("Paramètres enregistrés");
    },
    onError: () => toast.error("Les paramètres n'ont pas pu être enregistrés."),
  });

  if (settings.isPending) return <Skeleton className="h-72 w-full max-w-xl" />;
  if (settings.isError)
    return (
      <ErrorState
        title="Une erreur est survenue"
        description="Les paramètres n'ont pas pu être chargés."
        onRetry={() => void settings.refetch()}
      />
    );

  const set = (key: keyof SiteSettingsForm) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setThemeColor = (key: keyof SiteTheme, value: string) => {
    const updatedTheme = { ...theme, [key]: value };
    setForm((prev) => ({ ...prev, [key]: value }));
    if (previewing && isValidSiteTheme(updatedTheme)) setThemePreview(updatedTheme);
  };

  return (
    <form
      className="admin-settings space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow text-primary">Identité du site</p>
          <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight">Paramètres</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Façonnez la présence de Dany Beats. Chaque modification est visible sur le site public.
          </p>
        </div>
        <div className="admin-settings-status">
          <span className="size-2 rounded-full bg-success" /> Site connecté
        </div>
      </header>

      <section className="admin-settings-panel">
        <div className="admin-section-label">
          <Sparkles />
          <span>Identité du producteur</span>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-[1fr_0.8fr]">
          <div className="space-y-5">
            <Field label="Nom du producteur" htmlFor="producer_name">
              <Input
                id="producer_name"
                value={form.producer_name}
                onChange={(e) => set("producer_name")(e.target.value)}
                required
              />
            </Field>
            <Field
              label="Biographie"
              htmlFor="producer_bio"
              hint="Affichée sur l'accueil et la page À propos."
            >
              <Textarea
                id="producer_bio"
                rows={5}
                value={form.producer_bio}
                onChange={(e) => set("producer_bio")(e.target.value)}
              />
            </Field>
          </div>
          <div className="admin-photo-drop">
            <ImagePlus className="size-7 text-primary" />
            <p className="mt-4 text-sm font-medium">Portrait du producteur</p>
            <p className="mt-1 text-xs text-muted-foreground">JPG, PNG ou WebP</p>
            <label className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90">
              Importer une photo
              <Input
                id="producer_photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void uploadPhoto(file);
                }}
              />
            </label>
            <p className="mt-3 truncate text-xs text-muted-foreground">
              {form.producer_photo_path
                ? "Photo prête à être enregistrée"
                : "Aucune photo personnalisée"}
            </p>
          </div>
        </div>
      </section>

      <section className="admin-settings-panel">
        <div className="admin-section-label">
          <Globe2 />
          <span>Accueil public</span>
        </div>
        <div className="mt-4 space-y-5">
          <Field label="Petit titre" htmlFor="hero_eyebrow">
            <Input
              id="hero_eyebrow"
              value={form.hero_eyebrow}
              onChange={(e) => set("hero_eyebrow")(e.target.value)}
            />
          </Field>
          <Field label="Titre principal" htmlFor="hero_title">
            <Textarea
              id="hero_title"
              rows={3}
              value={form.hero_title}
              onChange={(e) => set("hero_title")(e.target.value)}
              required
            />
          </Field>
          <Field label="Description d'accueil" htmlFor="hero_description">
            <Textarea
              id="hero_description"
              rows={3}
              value={form.hero_description}
              onChange={(e) => set("hero_description")(e.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="admin-settings-panel">
        <div className="admin-section-label">
          <Link2 />
          <span>Contact et réseaux</span>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Field label="Numéro WhatsApp" htmlFor="whatsapp_number">
            <Input
              id="whatsapp_number"
              value={form.whatsapp_number}
              onChange={(e) => set("whatsapp_number")(e.target.value)}
              placeholder="+212600000000"
            />
          </Field>
          <Field label="E-mail de contact" htmlFor="contact_email">
            <Input
              id="contact_email"
              type="email"
              value={form.contact_email}
              onChange={(e) => set("contact_email")(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-3">
          <Field label="Instagram" htmlFor="instagram_url">
            <Input
              id="instagram_url"
              value={form.instagram_url ?? ""}
              onChange={(e) => set("instagram_url")(e.target.value)}
              placeholder="https://"
            />
          </Field>
          <Field label="YouTube" htmlFor="youtube_url">
            <Input
              id="youtube_url"
              value={form.youtube_url ?? ""}
              onChange={(e) => set("youtube_url")(e.target.value)}
              placeholder="https://"
            />
          </Field>
          <Field label="TikTok" htmlFor="tiktok_url">
            <Input
              id="tiktok_url"
              value={form.tiktok_url ?? ""}
              onChange={(e) => set("tiktok_url")(e.target.value)}
              placeholder="https://"
            />
          </Field>
        </div>
      </section>

      <section className="admin-settings-panel space-y-6">
        <div className="admin-section-label">
          <Sparkles />
          <span>Apparence du site</span>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Choisissez les couleurs principales de Dany Beats. L'aperçu se met à jour au fur et à
          mesure ; les autres visiteurs verront ces couleurs après l'enregistrement.
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          {themeFields.map(({ key, label }) => (
            <Field key={key} label={label} htmlFor={key}>
              <div className="flex items-center gap-3">
                <input
                  aria-label={`Sélecteur ${label.toLowerCase()}`}
                  className="h-11 w-14 cursor-pointer rounded-lg border border-border bg-transparent p-1"
                  type="color"
                  value={isHexColor(form[key]) ? form[key] : DEFAULT_SITE_THEME[key]}
                  onChange={(event) => setThemeColor(key, event.target.value.toUpperCase())}
                />
                <Input
                  id={key}
                  value={form[key]}
                  maxLength={7}
                  placeholder="#8B5CF6"
                  aria-invalid={!isHexColor(form[key])}
                  onChange={(event) => setThemeColor(key, event.target.value.toUpperCase())}
                />
              </div>
              {!isHexColor(form[key]) && (
                <span className="mt-1 block text-xs text-destructive">
                  Saisissez une couleur HEX valide, par exemple #8B5CF6.
                </span>
              )}
            </Field>
          ))}
        </div>

        <div
          className="space-y-4 rounded-2xl border border-border p-5"
          style={getSiteThemeVariables(theme)}
        >
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Aperçu de la palette
          </p>
          <div className="rounded-xl bg-background p-5 text-foreground">
            <p className="text-xs uppercase tracking-[0.16em] text-primary">Dany Beats</p>
            <p className="mt-2 font-display text-xl font-semibold">Votre site, vos couleurs.</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                Bouton principal
              </span>
              <span className="rounded-lg bg-secondary px-4 py-2 text-sm text-secondary-foreground">
                Élément secondaire
              </span>
              <span className="text-sm text-accent">Accentuation</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            aria-pressed={previewing}
            disabled={!previewing && !isValidSiteTheme(theme)}
            onClick={() => {
              const nextPreviewing = !previewing;
              setPreviewing(nextPreviewing);
              setThemePreview(nextPreviewing ? theme : null);
            }}
          >
            {previewing ? <EyeOff /> : <Eye />}
            {previewing ? "Fermer l'aperçu" : "Aperçu des changements"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setForm((previous) => ({ ...previous, ...DEFAULT_SITE_THEME }));
              if (previewing) setThemePreview(DEFAULT_SITE_THEME);
            }}
          >
            <RotateCcw />
            Réinitialiser les couleurs
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          La réinitialisation remet la palette par défaut dans le formulaire. Enregistrez pour
          l'appliquer à tous les visiteurs.
        </p>
      </section>

      <Button
        className="admin-save-button"
        type="submit"
        disabled={save.isPending || !isValidSiteTheme(theme)}
      >
        <Save />
        {save.isPending ? "Enregistrement…" : "Enregistrer les modifications"}
      </Button>
    </form>
  );
}
