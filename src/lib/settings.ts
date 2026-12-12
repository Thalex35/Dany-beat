import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_SITE_THEME, type SiteTheme } from "@/lib/site-theme";

export type SiteSettings = {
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
};

export type SiteSettingsData = SiteSettings & Partial<SiteTheme>;
export type SiteSettingsForm = SiteSettings & SiteTheme;

export const DEFAULT_SITE_SETTINGS: SiteSettingsForm = {
  ...DEFAULT_SITE_THEME,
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
};

export const settingsQuery = {
  queryKey: ["site-settings"],
  staleTime: 5 * 60 * 1000,
  queryFn: async (): Promise<SiteSettingsData | null> => {
    const { data, error } = await supabase
      .from("site_settings")
      .select(
        "producer_name, producer_bio, hero_eyebrow, hero_title, hero_description, producer_photo_path, whatsapp_number, contact_email, instagram_url, youtube_url, tiktok_url, theme_primary, theme_secondary, theme_accent, theme_background, theme_text",
      )
      .maybeSingle();
    if (error) throw error;
    return data as SiteSettingsData | null;
  },
};

export function useSettings() {
  return useQuery(settingsQuery);
}
