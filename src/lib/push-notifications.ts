export type PushCapabilities = {
  secureContext: boolean;
  notifications: boolean;
  serviceWorker: boolean;
  pushManager: boolean;
};

export function supportsPush(capabilities: PushCapabilities) {
  return (
    capabilities.secureContext &&
    capabilities.notifications &&
    capabilities.serviceWorker &&
    capabilities.pushManager
  );
}

export function shouldShowPushPrompt({
  supported,
  dismissed,
  subscribed,
}: {
  supported: boolean;
  dismissed: boolean;
  subscribed: boolean;
}) {
  return supported && !dismissed && !subscribed;
}

export function describePushSetupError(error: unknown) {
  const details =
    error && typeof error === "object"
      ? {
          code: "code" in error && typeof error.code === "string" ? error.code : "",
          name: "name" in error && typeof error.name === "string" ? error.name : "",
          message: "message" in error && typeof error.message === "string" ? error.message : "",
        }
      : { code: "", name: "", message: "" };
  const message = details.message.toLowerCase();

  if (/anonymous sign-ins are disabled|anonymous sign-in.*disabled/.test(message)) {
    return "Supabase bloque la création du compte visiteur. Activez les connexions anonymes dans les réglages Auth du projet.";
  }
  if (
    details.code === "PGRST202" ||
    /schema cache|could not find the function|function .* does not exist/.test(message)
  ) {
    return "Les fonctions Push de Supabase sont absentes du schéma API. Appliquez les migrations Web Push puis rechargez le schéma.";
  }
  if (details.code === "23514" || message.includes("push_subscriptions_endpoint_check")) {
    return "Supabase a rejeté l’endpoint de cet appareil. Appliquez la migration de correction des abonnements Push.";
  }
  if (details.code === "42501" || /permission denied for function/.test(message)) {
    return "La session n’a pas les droits Supabase requis pour gérer les abonnements Push. Reconnectez-vous et vérifiez les permissions RPC.";
  }
  if (/vapid|applicationserverkey/.test(message)) {
    return "La clé VAPID est absente ou invalide. Vérifiez la clé publique Vercel et sa paire privée côté Supabase.";
  }
  if (details.name === "NotAllowedError") {
    return "Le navigateur a bloqué les notifications ou l’abonnement Push. Autorisez les notifications du site dans ses réglages.";
  }

  const reference = details.code || details.name;
  return reference
    ? `Les notifications n’ont pas pu être configurées (référence ${reference}). Réessayez dans un instant.`
    : "Les notifications n’ont pas pu être configurées. Réessayez dans un instant.";
}

export function decodeVapidPublicKey(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  if (!normalized || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    throw new Error("La clé publique VAPID est invalide.");
  }
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  if (bytes.length !== 65 || bytes[0] !== 4) {
    throw new Error("La clé publique VAPID doit être au format P-256.");
  }
  return bytes.buffer;
}

export async function requestPermissionAfterClick(
  requestPermission: () => Promise<NotificationPermission>,
) {
  return requestPermission();
}

export function browserSupportsPush() {
  const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
  const appleMobile =
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    standaloneNavigator.standalone === true;

  if (appleMobile && !standalone) {
    return false;
  }

  return supportsPush({
    secureContext: window.isSecureContext,
    notifications: "Notification" in window,
    serviceWorker: "serviceWorker" in navigator,
    pushManager: "PushManager" in window,
  });
}
