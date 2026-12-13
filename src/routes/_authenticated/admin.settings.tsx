import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Building2, Globe2, ImagePlus, Link2, Palette, Save, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { supabase } from "@/integrations/supabase/client";
import { fileExtension } from "@/lib/media";
import { settingsQuery, type SiteSettingsForm } from "@/lib/settings";
import { getThemeVariables, isHexColor } from "@/lib/site-theme";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  component: AdminSettings,
});

const empty: SiteSettingsForm = {
  site_name: "Dany Beats",
  company_name: "Dany Beats",
  tagline: "Des sons qui donnent une direction à vos idées.",
  site_description:
    "Instrumentales originales, licences claires et contact direct avec le producteur.",
  logo_path: null,
  secondary_logo_path: null,
  favicon_path: null,
  og_image_path: null,
  phone_number: "",
  physical_address: "",
  currency: "EUR",
  language: "fr",
  timezone: "Europe/Paris",
  primary_color: "#F2A65A",
  secondary_color: "#454148",
  button_color: "#F2A65A",
  text_color: "#F8F8F8",
  background_color: "#111113",
  card_color: "#211F24",
  border_color: "#454148",
  menu_color: "#111113",
  player_color: "#211F24",
  footer_color: "#111113",
  font_family: "Space Grotesk",
  text_scale: "1",
  button_style: "pill",
  border_radius: "14",
  producer_name: "",
  producer_bio: "",
  hero_eyebrow: "Catalogue indépendant",
  hero_title: "Des instrumentales pour les artistes qui prennent leur disque au sérieux.",
  hero_description: "",
  producer_photo_path: null,
  whatsapp_number: "",
  contact_email: "",
  instagram_url: "",
  youtube_url: "",
  tiktok_url: "",
};

function AdminSettings() {
  const queryClient = useQueryClient();
  const settings = useQuery(settingsQuery);
  const [form, setForm] = useState<SiteSettingsForm>(empty);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (settings.data) {
      setForm({
        ...settings.data,
        site_name: settings.data.site_name ?? empty.site_name,
        company_name: settings.data.company_name ?? empty.company_name,
        tagline: settings.data.tagline ?? empty.tagline,
        site_description: settings.data.site_description ?? empty.site_description,
        logo_path: settings.data.logo_path ?? null,
        secondary_logo_path: settings.data.secondary_logo_path ?? null,
        favicon_path: settings.data.favicon_path ?? null,
        og_image_path: settings.data.og_image_path ?? null,
        phone_number: settings.data.phone_number ?? "",
        physical_address: settings.data.physical_address ?? "",
        currency: settings.data.currency ?? "EUR",
        language: settings.data.language ?? "fr",
        timezone: settings.data.timezone ?? "Europe/Paris",
        primary_color: settings.data.primary_color ?? empty.primary_color,
        secondary_color: settings.data.secondary_color ?? empty.secondary_color,
        button_color: settings.data.button_color ?? empty.button_color,
        text_color: settings.data.text_color ?? empty.text_color,
        background_color: settings.data.background_color ?? empty.background_color,
        card_color: settings.data.card_color ?? empty.card_color,
        border_color: settings.data.border_color ?? empty.border_color,
        menu_color: settings.data.menu_color ?? empty.menu_color,
        player_color: settings.data.player_color ?? empty.player_color,
        footer_color: settings.data.footer_color ?? empty.footer_color,
        font_family: settings.data.font_family ?? "Space Grotesk",
        text_scale: settings.data.text_scale ?? "1",
        button_style: settings.data.button_style ?? "pill",
        border_radius: settings.data.border_radius ?? "14",
        hero_eyebrow: settings.data.hero_eyebrow ?? empty.hero_eyebrow,
        hero_title: settings.data.hero_title ?? empty.hero_title,
        hero_description: settings.data.hero_description ?? "",
        producer_photo_path: settings.data.producer_photo_path ?? null,
        instagram_url: settings.data.instagram_url ?? "",
        youtube_url: settings.data.youtube_url ?? "",
        tiktok_url: settings.data.tiktok_url ?? "",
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

  async function uploadBrandAsset(
    key: "logo_path" | "secondary_logo_path" | "favicon_path" | "og_image_path",
    file: File,
  ) {
    try {
      const extension = fileExtension(file.name) || "png";
      const path = `branding/${key}-${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from("site-assets").upload(path, file);
      if (error) throw error;
      setForm((previous) => ({ ...previous, [key]: path }));
      toast.success("Image prête à être enregistrée");
    } catch {
      toast.error("L'image n'a pas pu être importée.");
    }
  }

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("site_settings")
        .update({
          site_name: form.site_name.trim(),
          company_name: form.company_name.trim(),
          tagline: form.tagline.trim(),
          site_description: form.site_description.trim(),
          logo_path: form.logo_path,
          secondary_logo_path: form.secondary_logo_path,
          favicon_path: form.favicon_path,
          og_image_path: form.og_image_path,
          phone_number: form.phone_number.trim(),
          physical_address: form.physical_address.trim(),
          currency: form.currency.trim().toUpperCase(),
          language: form.language.trim(),
          timezone: form.timezone.trim(),
          primary_color: form.primary_color,
          secondary_color: form.secondary_color,
          button_color: form.button_color,
          text_color: form.text_color,
          background_color: form.background_color,
          card_color: form.card_color,
          border_color: form.border_color,
          menu_color: form.menu_color,
          player_color: form.player_color,
          footer_color: form.footer_color,
          font_family: form.font_family,
          text_scale: form.text_scale,
          button_style: form.button_style,
          border_radius: form.border_radius,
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
        })
        .eq("id", true);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["site-settings"] });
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
          <Building2 />
          <span>Configuration du site</span>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Field label="Nom du site" htmlFor="site_name">
            <Input
              id="site_name"
              value={form.site_name}
              onChange={(e) => set("site_name")(e.target.value)}
              required
            />
          </Field>
          <Field label="Nom de l'entreprise ou marque" htmlFor="company_name">
            <Input
              id="company_name"
              value={form.company_name}
              onChange={(e) => set("company_name")(e.target.value)}
              required
            />
          </Field>
          <Field label="Slogan" htmlFor="tagline">
            <Input
              id="tagline"
              value={form.tagline}
              onChange={(e) => set("tagline")(e.target.value)}
            />
          </Field>
          <Field label="Devise" htmlFor="currency">
            <Input
              id="currency"
              value={form.currency}
              maxLength={3}
              onChange={(e) => set("currency")(e.target.value)}
              placeholder="EUR"
            />
          </Field>
          <Field label="Langue principale" htmlFor="language">
            <select
              id="language"
              className="h-11 w-full rounded-xl bg-background px-3 text-sm"
              value={form.language}
              onChange={(e) => set("language")(e.target.value)}
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="pt">Português</option>
            </select>
          </Field>
          <Field label="Fuseau horaire" htmlFor="timezone">
            <Input
              id="timezone"
              value={form.timezone}
              onChange={(e) => set("timezone")(e.target.value)}
              placeholder="Europe/Paris"
            />
          </Field>
        </div>
        <div className="mt-5">
          <Field label="Description du site" htmlFor="site_description">
            <Textarea
              id="site_description"
              rows={4}
              value={form.site_description}
              onChange={(e) => set("site_description")(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Field label="Téléphone" htmlFor="phone_number">
            <Input
              id="phone_number"
              value={form.phone_number}
              onChange={(e) => set("phone_number")(e.target.value)}
              placeholder="+33..."
            />
          </Field>
          <Field label="Adresse physique" htmlFor="physical_address">
            <Input
              id="physical_address"
              value={form.physical_address}
              onChange={(e) => set("physical_address")(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["logo_path", "Logo principal"],
              ["secondary_logo_path", "Logo secondaire"],
              ["favicon_path", "Favicon"],
              ["og_image_path", "Image de partage"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="admin-photo-drop min-h-36 cursor-pointer p-4">
              <ImagePlus className="size-6 text-primary" />
              <span className="mt-2 text-sm font-medium">{label}</span>
              <span className="mt-1 text-xs text-muted-foreground">
                {form[key] ? "Image sélectionnée" : "Choisir une image"}
              </span>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/svg+xml,image/x-icon"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadBrandAsset(key, file);
                }}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="admin-settings-panel">
        <div className="admin-section-label">
          <Palette />
          <span>Apparence du site</span>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ["primary_color", "Couleur principale"],
              ["secondary_color", "Couleur secondaire"],
              ["button_color", "Couleur des boutons"],
              ["text_color", "Couleur des textes"],
              ["background_color", "Arrière-plan"],
              ["card_color", "Cartes"],
              ["border_color", "Bordures"],
              ["menu_color", "Menus"],
              ["player_color", "Lecteur"],
              ["footer_color", "Footer"],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label} htmlFor={key}>
              <div className="flex gap-3">
                <input
                  aria-label={label}
                  type="color"
                  className="h-11 w-14 rounded-lg border border-border p-1"
                  value={isHexColor(form[key]) ? form[key] : "#111113"}
                  onChange={(event) => set(key)(event.target.value.toUpperCase())}
                />
                <Input
                  id={key}
                  value={form[key]}
                  maxLength={7}
                  onChange={(event) => set(key)(event.target.value.toUpperCase())}
                />
              </div>
            </Field>
          ))}
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          <Field label="Police d'écriture" htmlFor="font_family">
            <select
              id="font_family"
              className="h-11 w-full rounded-xl bg-background px-3 text-sm"
              value={form.font_family}
              onChange={(e) => set("font_family")(e.target.value)}
            >
              <option value="Space Grotesk">Space Grotesk</option>
              <option value="Inter">Inter</option>
              <option value="Arial">Arial</option>
              <option value="Georgia">Georgia</option>
            </select>
          </Field>
          <Field label="Taille des textes" htmlFor="text_scale">
            <select
              id="text_scale"
              className="h-11 w-full rounded-xl bg-background px-3 text-sm"
              value={form.text_scale}
              onChange={(e) => set("text_scale")(e.target.value)}
            >
              <option value="0.95">Petite</option>
              <option value="1">Normale</option>
              <option value="1.05">Grande</option>
            </select>
          </Field>
          <Field label="Arrondi des composants" htmlFor="border_radius">
            <Input
              id="border_radius"
              type="number"
              min="0"
              max="32"
              value={form.border_radius}
              onChange={(e) => set("border_radius")(e.target.value)}
            />
          </Field>
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Field label="Style des boutons" htmlFor="button_style">
            <select
              id="button_style"
              className="h-11 w-full rounded-xl bg-background px-3 text-sm"
              value={form.button_style}
              onChange={(e) => set("button_style")(e.target.value)}
            >
              <option value="pill">Arrondi</option>
              <option value="square">Carré</option>
              <option value="soft">Doux</option>
            </select>
          </Field>
        </div>
        <div className="mt-6 rounded-2xl border p-5" style={getThemeVariables(form)}>
          <p className="text-xs uppercase tracking-[0.16em]" style={{ color: form.text_color }}>
            Aperçu en direct
          </p>
          <div
            className="mt-3 rounded-xl p-5"
            style={{
              background: form.card_color,
              border: `1px solid ${form.border_color}`,
              color: form.text_color,
            }}
          >
            <p className="text-lg font-semibold" style={{ fontFamily: form.font_family }}>
              {form.site_name || "Nom du site"}
            </p>
            <p className="mt-1 text-sm opacity-70">{form.tagline || "Votre slogan"}</p>
            <button
              type="button"
              className="mt-4 rounded-lg px-4 py-2 text-sm font-medium"
              style={{
                background: form.button_color,
                color: isHexColor(form.button_color) ? undefined : undefined,
              }}
            >
              Bouton
            </button>
          </div>
        </div>
      </section>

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

      <Button className="admin-save-button" type="submit" disabled={save.isPending}>
        <Save />
        {save.isPending ? "Enregistrement…" : "Enregistrer les paramètres"}
      </Button>
    </form>
  );
}
