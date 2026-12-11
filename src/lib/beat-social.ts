import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { BEAT_COLUMNS, type Beat } from "@/lib/beats";

export type BeatSocialMetadata = {
  title: string;
  description: string;
  image: string;
  url: string;
};

export type BeatSocialData = {
  beat: Beat | null;
  metadata: BeatSocialMetadata | null;
};

type CachedBeatSocialData = {
  expiresAt: number;
  result: BeatSocialData;
};

export function buildBeatSocialMetadata(
  beat: Pick<Database["public"]["Tables"]["beats"]["Row"], "title" | "slug" | "description">,
  origin: string,
  image: string,
): BeatSocialMetadata {
  return {
    title: `${beat.title} | DANY BEATS`,
    description:
      beat.description?.trim() ||
      `Découvre ${beat.title}, une nouvelle production musicale signée DANY BEATS.`,
    image,
    url: new URL(`/beats/${encodeURIComponent(beat.slug)}`, origin).toString(),
  };
}

const METADATA_CACHE_TTL_MS = 5 * 60 * 1000;
const METADATA_CACHE_LIMIT = 128;
const metadataCache = new Map<string, CachedBeatSocialData>();
const DEFAULT_SITE_ORIGIN = "https://dany-beat.vercel.app";

export const getBeatSocialMetadata = createServerFn({ method: "GET" })
  .validator((slug: unknown) => (typeof slug === "string" ? slug : ""))
  .handler(async ({ data: slug }): Promise<BeatSocialData> => {
    if (!slug || slug.length > 100 || !/^[a-z0-9-]+$/i.test(slug)) {
      return { beat: null, metadata: null };
    }

    const cached = metadataCache.get(slug);
    if (cached && cached.expiresAt > Date.now()) return cached.result;
    if (cached) metadataCache.delete(slug);

    const supabaseUrl = process.env["SUPABASE_URL"];
    const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!supabaseUrl || !publishableKey) {
      console.error(
        "[Beat social metadata] SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required.",
      );
      return { beat: null, metadata: null };
    }

    const supabase = createClient<Database>(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    let beat: Beat | null;
    try {
      const { data, error } = await supabase
        .from("beats")
        .select(BEAT_COLUMNS)
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (error) {
        console.error("[Beat social metadata] Unable to load the published beat.", error);
        return { beat: null, metadata: null };
      }
      beat = data as unknown as Beat | null;
    } catch (error) {
      console.error("[Beat social metadata] Supabase is temporarily unavailable.", error);
      return { beat: null, metadata: null };
    }

    if (!beat) return { beat: null, metadata: null };

    const origin = DEFAULT_SITE_ORIGIN;
    const fallbackImage = new URL("/icons/app-icon-512.png", origin).toString();
    const candidateImage = beat.cover_path
      ? supabase.storage.from("covers").getPublicUrl(beat.cover_path).data.publicUrl
      : beat.media_source === "youtube"
        ? beat.youtube_thumbnail_url
        : null;

    let image = fallbackImage;
    if (candidateImage) {
      try {
        const candidateUrl = new URL(candidateImage);
        const supabaseOrigin = new URL(supabaseUrl).origin;
        const allowedImageHost =
          candidateUrl.protocol === "https:" &&
          (candidateUrl.origin === supabaseOrigin || candidateUrl.hostname === "i.ytimg.com");
        if (!allowedImageHost) {
          console.warn(
            "[Beat social metadata] Cover host is not allowed; using the default image.",
          );
        } else {
          const response = await fetch(candidateImage, {
            method: "HEAD",
            redirect: "manual",
            signal: AbortSignal.timeout(2500),
          });
          if (response.ok) image = candidateImage;
          else {
            console.warn(
              `[Beat social metadata] Cover returned HTTP ${response.status}; using the default image.`,
            );
          }
        }
      } catch (error) {
        console.warn(
          "[Beat social metadata] Cover could not be verified; using the default image.",
          error,
        );
      }
    }

    const result = {
      beat,
      metadata: buildBeatSocialMetadata(beat, origin, image),
    };

    if (metadataCache.size >= METADATA_CACHE_LIMIT) {
      const oldestSlug = metadataCache.keys().next().value;
      if (oldestSlug) metadataCache.delete(oldestSlug);
    }
    metadataCache.set(slug, { result, expiresAt: Date.now() + METADATA_CACHE_TTL_MS });

    return result;
  });
