import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_SITE_THEME, type SiteTheme } from "@/lib/site-theme";

export type SiteSettings = {
  site_name?: string;
  company_name?: string;
  tagline?: string;
  site_description?: string;
  logo_path?: string | null;
  secondary_logo_path?: string | null;
  favicon_path?: string | null;
  og_image_path?: string | null;
  phone_number?: string;
  physical_address?: string;
  currency?: string;
  language?: string;
  timezone?: string;
  producer_name: string;
  producer_bio: string;
  hero_eyebrow: string;
  hero_title: string;
  hero_description: string;
  producer_photo_path: string | null;
  whatsapp_number: string;
  contact_email: string;
  instagram_url: string | null;
  youtube_url: string | null;
  tiktok_url: string | null;
} & Partial<SiteTheme>;

export type SiteSettingsForm = {
  site_name: string;
  company_name: string;
  tagline: string;
  site_description: string;
  logo_path: string | null;
  secondary_logo_path: string | null;
  favicon_path: string | null;
  og_image_path: string | null;
  phone_number: string;
  physical_address: string;
  currency: string;
  language: string;
  timezone: string;
} & {
  producer_name: string;
  producer_bio: string;
  hero_eyebrow: string;
  hero_title: string;
  hero_description: string;
  producer_photo_path: string | null;
  whatsapp_number: string;
  contact_email: string;
  instagram_url: string | null;
  youtube_url: string | null;
  tiktok_url: string | null;
} & SiteTheme;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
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
  producer_name: "",
  producer_bio: "",
  hero_eyebrow: "Catalogue indépendant",
  hero_title: "Des instrumentales pour les artistes qui prennent leur disque au sérieux.",
  hero_description: "",
  producer_photo_path: null,
  whatsapp_number: "",
  contact_email: "",
  instagram_url: null,
  youtube_url: null,
  tiktok_url: null,
  ...DEFAULT_SITE_THEME,
};

export const settingsQuery = {
  queryKey: ["site-settings"],
  staleTime: 5 * 60 * 1000,
  queryFn: async (): Promise<SiteSettings | null> => {
    const { data, error } = await supabase
      .from("site_settings")
      .select(
        "site_name, company_name, tagline, site_description, logo_path, secondary_logo_path, favicon_path, og_image_path, phone_number, physical_address, currency, language, timezone, producer_name, producer_bio, hero_eyebrow, hero_title, hero_description, producer_photo_path, whatsapp_number, contact_email, instagram_url, youtube_url, tiktok_url, primary_color, secondary_color, button_color, text_color, background_color, card_color, border_color, menu_color, player_color, footer_color, font_family, text_scale, button_style, border_radius",
      )
      .maybeSingle();
    if (error) throw error;
    return data as SiteSettings | null;
  },
};

export function useSettings() {
  return useQuery(settingsQuery);
}
