import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { OpenDetectedLinkButton } from "@/components/site/DetectedLinks";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { supabase } from "@/integrations/supabase/client";
import { findHttpUrls } from "@/lib/detected-links";

export const Route = createFileRoute("/_authenticated/admin/links")({
  component: AdminDetectedLinks,
});

type LinkSource = "description" | "comment";
type DetectedLinkRow = {
  key: string;
  url: string;
  source: LinkSource;
  beatId: string;
  beatTitle: string;
  beatSlug: string;
  excerpt: string;
};

const detectedLinksQuery = {
  queryKey: ["admin", "detected-links"],
  queryFn: async (): Promise<DetectedLinkRow[]> => {
    const [beatsResult, commentsResult] = await Promise.all([
      supabase
        .from("beats")
        .select("id, title, slug, description")
        .order("created_at", { ascending: false }),
      supabase
        .from("comments")
        .select("id, beat_id, content, beat:beats(id, title, slug)")
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);
    if (beatsResult.error) throw beatsResult.error;
    if (commentsResult.error) throw commentsResult.error;

    const rows: DetectedLinkRow[] = [];
    for (const beat of beatsResult.data ?? []) {
      if (!beat.description) continue;
      for (const [index, match] of findHttpUrls(beat.description).entries()) {
        rows.push({
          key: `description-${beat.id}-${index}`,
          url: match.url,
          source: "description",
          beatId: beat.id,
          beatTitle: beat.title,
          beatSlug: beat.slug,
          excerpt: beat.description,
        });
      }
    }

    for (const comment of commentsResult.data ?? []) {
      const beat = Array.isArray(comment.beat) ? comment.beat[0] : comment.beat;
      if (!beat) continue;
      for (const [index, match] of findHttpUrls(comment.content).entries()) {
        rows.push({
          key: `comment-${comment.id}-${index}`,
          url: match.url,
          source: "comment",
          beatId: beat.id,
          beatTitle: beat.title,
          beatSlug: beat.slug,
          excerpt: comment.content,
        });
      }
    }
    return rows;
  },
};

function AdminDetectedLinks() {
  const links = useQuery(detectedLinksQuery);
  const [filter, setFilter] = useState<"all" | LinkSource>("all");
  const filteredLinks = useMemo(
    () => (links.data ?? []).filter((link) => filter === "all" || link.source === filter),
    [filter, links.data],
  );

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié");
    } catch {
      toast.error("Le lien n'a pas pu être copié.");
    }
  }

  if (links.isError) {
    return (
      <ErrorState
        title="Une erreur est survenue"
        description="Les liens détectés n'ont pas pu être chargés."
        onRetry={() => void links.refetch()}
      />
    );
  }

  return (
    <div>
      <div className="admin-page-heading mb-6">
        <div>
          <p className="eyebrow text-primary">Modération</p>
          <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight">
            Liens détectés
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Liens HTTP(S) trouvés dans les descriptions et commentaires. Ils ne sont jamais visités
            automatiquement.
          </p>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" aria-label="Filtrer les liens détectés">
        {[
          { value: "all", label: "Tous" },
          { value: "description", label: "Descriptions" },
          { value: "comment", label: "Commentaires" },
        ].map((option) => (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={filter === option.value ? "default" : "outline"}
            aria-pressed={filter === option.value}
            onClick={() => setFilter(option.value as "all" | LinkSource)}
          >
            {option.label}
          </Button>
        ))}
      </div>

      {links.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : filteredLinks.length === 0 ? (
        <EmptyState
          title="Aucun lien détecté"
          description="Aucun lien HTTP ou HTTPS ne correspond à ce filtre."
        />
      ) : (
        <ul className="space-y-3">
          {filteredLinks.map((link) => (
            <li key={link.key} className="min-w-0 rounded-2xl bg-surface p-4 ring-1 ring-border">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">
                    {link.source === "description" ? "Description" : "Commentaire"} ·{" "}
                    <a
                      href={`/beats/${encodeURIComponent(link.beatSlug)}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {link.beatTitle}
                    </a>
                  </p>
                  <p className="mt-2 break-all text-sm font-medium text-sky-600 dark:text-sky-400">
                    {link.url}
                  </p>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    Domaine : {new URL(link.url).hostname}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{link.excerpt}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                    onClick={() => void copyLink(link.url)}
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                    Copier
                  </button>
                  <OpenDetectedLinkButton url={link.url} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 flex items-center gap-1 text-xs text-muted-foreground">
        <ExternalLink className="size-3" aria-hidden="true" />
        Les domaines potentiellement trompeurs demandent confirmation avant ouverture.
      </p>
    </div>
  );
}
