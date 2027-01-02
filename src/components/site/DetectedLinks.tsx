import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { classifyHttpUrl, findHttpUrls } from "@/lib/detected-links";

function openHttpUrl(url: string) {
  const classification = classifyHttpUrl(url);
  if (classification === "blocked") {
    window.alert("Ce lien vers une adresse locale ou contenant des identifiants a été bloqué.");
    return;
  }
  if (
    classification === "warn" &&
    !window.confirm(
      `Ce domaine peut être trompeur ou suspect : ${new URL(url).hostname}\n\nVoulez-vous continuer ?`,
    )
  ) {
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export function DetectedLinks({ text, className }: { text: string; className?: string }) {
  const matches = findHttpUrls(text);
  if (matches.length === 0) return <>{text}</>;

  const nodes: ReactNode[] = [];
  let cursor = 0;
  matches.forEach((match, index) => {
    nodes.push(text.slice(cursor, match.start));
    nodes.push(
      <button
        type="button"
        key={`${match.start}-${index}`}
        onClick={(event) => {
          event.preventDefault();
          openHttpUrl(match.url);
        }}
        className={`inline-flex max-w-full cursor-pointer items-baseline gap-1 break-all text-left text-sky-600 underline underline-offset-2 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 ${className ?? ""}`}
      >
        {text.slice(match.start, match.end)}
        <ExternalLink className="inline size-3 shrink-0 self-center" aria-hidden="true" />
      </button>,
    );
    cursor = match.end;
  });
  nodes.push(text.slice(cursor));
  return <>{nodes}</>;
}

export function OpenDetectedLinkButton({ url }: { url: string }) {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 hover:underline dark:text-sky-400"
      onClick={() => openHttpUrl(url)}
    >
      <ExternalLink className="size-3.5" aria-hidden="true" />
      Ouvrir le lien
    </button>
  );
}
