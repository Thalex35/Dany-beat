import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, BellOff, CheckCheck, Disc3 } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Cover } from "@/components/site/Cover";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import type { Json } from "@/integrations/supabase/types";

type InboxItem = {
  id: string;
  event_type: string;
  payload: Json;
  read_at: string | null;
  created_at: string;
};

function payloadObject(value: Json): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function valueText(value: Json | undefined, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function notificationTitle(item: InboxItem) {
  const payload = payloadObject(item.payload);
  if (item.event_type === "beat_published") {
    return `Nouveau beat : ${valueText(payload["title"], "Nouvelle production")}`;
  }
  if (item.event_type === "comment_reply") {
    return `${valueText(payload["actor_name"], "Un auditeur")} a répondu à votre commentaire`;
  }
  return `${valueText(payload["actor_name"], "Un auditeur")} aime votre feedback`;
}

function notificationDescription(item: InboxItem) {
  const payload = payloadObject(item.payload);
  if (item.event_type === "beat_published") {
    return "Nouveau beat disponible ! Venez écouter cette nouvelle production sur DANY BEATS.";
  }
  if (item.event_type === "comment_reply") {
    return valueText(
      payload["reply_preview"],
      `À propos de ${valueText(payload["beat_title"], "un beat")}`,
    );
  }
  return `Sur ${valueText(payload["beat_title"], "un beat")}`;
}

function notificationUrl(item: InboxItem) {
  const payload = payloadObject(item.payload);
  const slug = valueText(payload["beat_slug"] ?? payload["slug"]);
  return slug && /^[a-z0-9-]+$/i.test(slug) ? `/beats/${encodeURIComponent(slug)}` : "/beats";
}

function updateFavicon(unread: number) {
  const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
  const originals = links.map((link) => link.href);
  const badgeApi = navigator as Navigator & {
    setAppBadge?: (count?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  if (unread === 0) {
    void badgeApi.clearAppBadge?.().catch((error) => {
      console.error("Impossible de retirer le badge de l’application.", error);
    });
    return () => {};
  }

  void badgeApi.setAppBadge?.(unread).catch((error) => {
    console.error("Impossible d’actualiser le badge de l’application.", error);
  });
  if (!links.length) return () => {};

  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(image, 0, 0, 64, 64);
    context.beginPath();
    context.arc(51, 13, 12, 0, Math.PI * 2);
    context.fillStyle = "#ef4444";
    context.fill();
    context.strokeStyle = "#ffffff";
    context.lineWidth = 3;
    context.stroke();
    links.forEach((link) => {
      link.href = canvas.toDataURL("image/png");
    });
  };
  image.src = "/icons/app-icon-192-v2.png";
  return () => links.forEach((link, index) => (link.href = originals[index] ?? link.href));
}

export function NotificationCenter() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const queryClient = useQueryClient();
  const push = usePushNotifications();
  const [open, setOpen] = useState(false);
  const inbox = useQuery({
    queryKey: ["push-notification-inbox", userId],
    enabled: Boolean(userId),
    refetchInterval: 30_000,
    queryFn: async (): Promise<InboxItem[]> => {
      const { data, error } = await supabase
        .from("push_notification_inbox")
        .select("id, event_type, payload, read_at, created_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });
  const items = useMemo(() => inbox.data ?? [], [inbox.data]);
  const unread = useMemo(() => items.filter((item) => !item.read_at).length, [items]);

  useEffect(() => updateFavicon(unread), [unread]);
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "dany-beats-push-received") {
        void queryClient.invalidateQueries({ queryKey: ["push-notification-inbox"] });
      }
    };
    worker.addEventListener("message", onMessage);
    return () => worker.removeEventListener("message", onMessage);
  }, [queryClient]);

  const markAllAsRead = useCallback(async () => {
    if (!userId || unread === 0) return;
    const { error } = await supabase
      .from("push_notification_inbox")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);
    if (error) {
      toast.error("Les notifications n’ont pas pu être marquées comme lues.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["push-notification-inbox", userId] });
  }, [queryClient, unread, userId]);

  useEffect(() => {
    if (open && unread > 0) void markAllAsRead();
  }, [markAllAsRead, open, unread]);

  async function markAsRead(item: InboxItem) {
    if (userId && !item.read_at) {
      const { error } = await supabase
        .from("push_notification_inbox")
        .update({ read_at: new Date().toISOString() })
        .eq("id", item.id)
        .eq("user_id", userId);
      if (error) {
        toast.error("Cette notification n’a pas pu être marquée comme lue.");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["push-notification-inbox", userId] });
    }
    window.location.assign(notificationUrl(item));
  }

  async function togglePush() {
    if (push.subscribed) {
      if (await push.disable()) toast.success("Les notifications ont été désactivées.");
      return;
    }
    const result = await push.enable();
    if (result.enabled) toast.success("Les notifications DANY BEATS sont activées.");
    else if (push.error) toast.error(push.error);
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Notifications${unread ? `, ${unread} non lue${unread > 1 ? "s" : ""}` : ""}`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="relative grid size-10 shrink-0 place-items-center rounded-full text-foreground transition-colors hover:bg-surface-2"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid min-h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
        }}
      >
        <DialogContent className="fixed left-1/2 top-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100%-1rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border-border bg-background p-0 shadow-2xl">
          <DialogHeader className="border-b border-border p-5 pb-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <DialogTitle className="font-display text-xl font-bold">Notifications</DialogTitle>
                <DialogDescription className="mt-1">
                  Les dernières nouveautés de DANY BEATS.
                </DialogDescription>
              </div>
              {push.supported ? (
                <Button
                  type="button"
                  variant={push.subscribed ? "outline" : "default"}
                  size="sm"
                  disabled={push.loading}
                  onClick={() => void togglePush()}
                  aria-label={
                    push.subscribed ? "Désactiver les notifications" : "Activer les notifications"
                  }
                  className="shrink-0"
                >
                  {push.subscribed ? (
                    <BellOff className="size-4" aria-hidden="true" />
                  ) : (
                    <Bell className="size-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">
                    {push.loading ? "Mise à jour…" : push.subscribed ? "Désactiver" : "Activer"}
                  </span>
                </Button>
              ) : null}
            </div>
            {push.error ? (
              <p role="alert" className="mt-2 text-sm text-destructive">
                {push.error}
              </p>
            ) : null}
          </DialogHeader>
          <div className="flex items-center justify-between border-b border-border px-5 py-3 sm:px-6">
            <p className="text-xs text-muted-foreground">
              {unread ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Tout est à jour"}
            </p>
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              disabled={!unread}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary disabled:opacity-50"
            >
              <CheckCheck className="size-4" aria-hidden="true" />
              Tout marquer comme lu
            </button>
          </div>
          <div className="max-h-[min(60dvh,34rem)] overflow-y-auto p-3 sm:p-4">
            {!userId ? (
              <div className="grid justify-items-center gap-2 p-8 text-center">
                <Disc3 className="size-9 text-muted-foreground/50" aria-hidden="true" />
                <p className="font-medium">Bienvenue sur DANY BEATS</p>
                <p className="text-sm text-muted-foreground">
                  Activez les notifications pour recevoir les nouveaux beats et retrouver leur
                  historique ici.
                </p>
              </div>
            ) : inbox.isPending ? (
              <p className="p-6 text-center text-sm text-muted-foreground">Chargement…</p>
            ) : inbox.isError ? (
              <div className="p-6 text-center">
                <p className="text-sm text-destructive">L’historique n’a pas pu être chargé.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => void inbox.refetch()}
                >
                  Réessayer
                </Button>
              </div>
            ) : items.length === 0 ? (
              <div className="grid justify-items-center gap-2 p-8 text-center">
                <Disc3 className="size-9 text-muted-foreground/50" aria-hidden="true" />
                <p className="font-medium">Aucune notification pour le moment</p>
                <p className="text-sm text-muted-foreground">
                  Les nouveaux beats apparaîtront ici.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((item) => {
                  const payload = payloadObject(item.payload);
                  const isBeat = item.event_type === "beat_published";
                  const coverPath = valueText(payload["cover_path"]);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void markAsRead(item)}
                        className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-surface-2 ${
                          item.read_at ? "" : "bg-primary/5"
                        }`}
                      >
                        {isBeat && coverPath ? (
                          <Cover path={coverPath} alt="" className="size-14 shrink-0 rounded-xl" />
                        ) : (
                          <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                            <Bell className="size-5" aria-hidden="true" />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold leading-snug">
                            {notificationTitle(item)}
                          </span>
                          <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                            {notificationDescription(item)}
                          </span>
                          <time className="mt-1.5 block text-xs text-muted-foreground">
                            {new Date(item.created_at).toLocaleString("fr-FR", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </time>
                        </span>
                        {!item.read_at ? (
                          <span
                            className="size-2.5 shrink-0 rounded-full bg-destructive"
                            aria-label="Non lue"
                          />
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
