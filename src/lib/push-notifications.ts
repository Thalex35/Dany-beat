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
  authenticated,
  supported,
  dismissed,
  subscribed,
}: {
  authenticated: boolean;
  supported: boolean;
  dismissed: boolean;
  subscribed: boolean;
}) {
  return authenticated && supported && !dismissed && !subscribed;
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
  return supportsPush({
    secureContext: window.isSecureContext,
    notifications: "Notification" in window,
    serviceWorker: "serviceWorker" in navigator,
    pushManager: "PushManager" in window,
  });
}
