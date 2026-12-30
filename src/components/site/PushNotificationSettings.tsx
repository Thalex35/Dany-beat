import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/use-push-notifications";

export function PushNotificationSettings() {
  const push = usePushNotifications();

  const toggle = async () => {
    if (push.subscribed) {
      const disabled = await push.disable();
      if (disabled) toast.success("Les notifications ont été désactivées.");
      return;
    }
    const result = await push.enable();
    if (result.enabled) toast.success("Les notifications DANNY BEATS sont activées.");
    else if (result.permission === "denied") {
      toast.error(
        "Autorisez les notifications DANNY BEATS dans les paramètres de votre navigateur.",
      );
    }
  };

  const status = !push.supported
    ? "Les notifications push ne sont pas prises en charge par ce navigateur ou nécessitent HTTPS."
    : push.permission === "denied"
      ? "Les notifications sont bloquées dans les paramètres du navigateur ou de l’appareil."
      : push.subscribed
        ? "Vous recevrez les nouveaux beats, les réponses à vos commentaires et les likes sur vos commentaires."
        : "Recevez les nouveautés et les réactions à vos commentaires sur cet appareil.";

  return (
    <section className="mt-8 max-w-2xl rounded-3xl p-6 ring-1 ring-border sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            {push.subscribed ? (
              <Bell className="size-5" aria-hidden="true" />
            ) : (
              <BellOff className="size-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold">Notifications</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{status}</p>
          </div>
        </div>
        {push.supported ? (
          <Button type="button" onClick={() => void toggle()} disabled={push.loading}>
            {push.loading ? "Mise à jour…" : push.subscribed ? "Désactiver" : "Activer"}
          </Button>
        ) : null}
      </div>
      {push.error && push.error !== "permission-denied" ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {push.error}
        </p>
      ) : null}
    </section>
  );
}
