import { useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { useAuth } from "@/lib/auth";
import { shouldShowPushPrompt } from "@/lib/push-notifications";

function promptKey(userId: string) {
  return `dany-beats-push-prompt-dismissed:${userId}`;
}

function wasDismissed(userId: string) {
  try {
    return localStorage.getItem(promptKey(userId)) === "true";
  } catch (error) {
    console.error("Impossible de lire la préférence de notifications.", error);
    return false;
  }
}

function rememberDismissal(userId: string) {
  try {
    localStorage.setItem(promptKey(userId), "true");
  } catch (error) {
    console.error("Impossible d'enregistrer la préférence de notifications.", error);
  }
}

export function PushNotificationPrompt() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const push = usePushNotifications();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!userId || push.loading || push.subscribed) return;
    if (
      !shouldShowPushPrompt({
        authenticated: true,
        supported: push.supported,
        dismissed: wasDismissed(userId),
        subscribed: push.subscribed,
      })
    ) {
      return;
    }

    const timer = window.setTimeout(() => setVisible(true), 1800);
    return () => window.clearTimeout(timer);
  }, [push.loading, push.subscribed, push.supported, userId]);

  const dismiss = () => {
    if (user) rememberDismissal(user.id);
    setVisible(false);
  };

  const enable = async () => {
    const result = await push.enable();
    if (result.enabled) {
      if (user) rememberDismissal(user.id);
      setVisible(false);
      toast.success("Les notifications DANY BEATS sont activées.");
    }
  };

  return (
    <Dialog
      open={visible}
      onOpenChange={(open) => {
        if (!open && visible) dismiss();
        else setVisible(open);
      }}
    >
      <DialogContent className="fixed left-1/2 top-1/2 max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[1.75rem] border-primary/70 bg-background p-5 shadow-[0_0_70px_-20px_var(--primary)] ring-1 ring-primary/25 sm:p-7">
        <DialogHeader className="items-center text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <Bell className="size-7" aria-hidden="true" />
          </div>
          <DialogTitle className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Restez connecté à <span className="text-primary">DANNY BEATS !</span>
          </DialogTitle>
          <DialogDescription className="max-w-sm text-sm leading-relaxed">
            Recevez une notification lorsqu&apos;un nouveau beat est publié, lorsque quelqu&apos;un
            répond à votre commentaire ou lorsque quelqu&apos;un aime votre feedback.
          </DialogDescription>
        </DialogHeader>

        {push.permission === "denied" ? (
          <p className="rounded-xl border border-border bg-surface-2/60 p-4 text-sm leading-relaxed text-muted-foreground">
            Les notifications sont bloquées dans votre navigateur. Pour les activer, ouvrez les
            paramètres du site dans votre navigateur ou les réglages de notifications de votre
            appareil, puis autorisez DANNY BEATS. Vous pourrez ensuite les activer depuis votre
            profil.
          </p>
        ) : null}
        {push.error && push.error !== "permission-denied" ? (
          <p
            role="alert"
            className="rounded-xl border border-destructive/40 p-3 text-sm text-destructive"
          >
            {push.error}
          </p>
        ) : null}

        <div className="mt-1 flex flex-col gap-2">
          {push.permission === "denied" ? (
            <button
              type="button"
              onClick={dismiss}
              className="min-h-12 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:brightness-110"
            >
              COMPRIS
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void enable()}
              disabled={push.loading}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110 disabled:opacity-60"
            >
              <Check className="size-4" aria-hidden="true" />
              {push.loading ? "ACTIVATION…" : "ACTIVER LES NOTIFICATIONS"}
            </button>
          )}
          {push.permission !== "denied" ? (
            <button
              type="button"
              onClick={dismiss}
              className="min-h-11 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-2"
            >
              PLUS TARD
            </button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
