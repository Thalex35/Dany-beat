const CACHE_NAME = "dany-beats-v7";
const APP_SHELL = [
  "/manifest.json",
  "/favicon.ico",
  "/dany-beats.svg",
  "/assistant-logo.svg",
  "/icons/app-icon-192-v2.png",
  "/icons/app-icon-512-v2.png",
  "/icons/app-icon-512-maskable-v2.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("dany-beats-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(async () => {
        if (self.navigator.clearAppBadge) {
          try {
            await self.navigator.clearAppBadge();
          } catch (error) {
            console.error("Impossible de retirer l'ancien badge de l'application.", error);
          }
        }
        await self.clients.claim();
      }),
  );
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (error) {
    console.error("Le contenu de la notification push n'est pas valide.", error);
  }

  const notificationUrl = new URL("/icons/app-icon-192-v2.png", self.location.origin).href;
  const body =
    payload && typeof payload === "object" && typeof payload.body === "string"
      ? payload.body
      : "Découvrez les nouveautés DANY BEATS.";
  const title =
    payload && typeof payload === "object" && typeof payload.title === "string"
      ? payload.title
      : "DANY BEATS";
  const rawUrl =
    payload && typeof payload === "object" && typeof payload.url === "string" ? payload.url : "/";
  const parsedUrl = new URL(rawUrl, self.location.origin);
  const targetUrl =
    parsedUrl.origin === self.location.origin && parsedUrl.pathname.startsWith("/")
      ? parsedUrl.href
      : new URL("/", self.location.origin).href;

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body,
        icon: notificationUrl,
        badge: notificationUrl,
        image:
          payload && typeof payload === "object" && typeof payload.image === "string"
            ? payload.image
            : undefined,
        data: { url: targetUrl },
        tag:
          payload && typeof payload === "object" && typeof payload.tag === "string"
            ? payload.tag
            : undefined,
        timestamp:
          payload && typeof payload === "object" && typeof payload.timestamp === "number"
            ? payload.timestamp
            : Date.now(),
        renotify: false,
        silent: false,
      }),
      payload && typeof payload === "object" && typeof payload.badgeCount === "number"
        ? self.navigator.setAppBadge?.(payload.badgeCount)
        : Promise.resolve(),
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: "dany-beats-push-received" });
        }
      }),
    ]),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    Promise.all([
      self.clients.matchAll({ type: "window", includeUncontrolled: true }),
      event.oldSubscription?.unsubscribe().catch(() => undefined),
    ]).then(([clients]) => {
      for (const client of clients) {
        client.postMessage({
          type: "dany-beats-pushsubscriptionchange",
        });
      }
      const channel = new BroadcastChannel("dany-beats-push");
      channel.postMessage({ type: "dany-beats-pushsubscriptionchange" });
      channel.close();
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const rawUrl = event.notification.data?.url;
  let targetUrl = new URL("/", self.location.origin);
  if (typeof rawUrl === "string") {
    try {
      const candidate = new URL(rawUrl, self.location.origin);
      if (candidate.origin === self.location.origin) targetUrl = candidate;
    } catch (error) {
      console.error("Impossible d'ouvrir la destination de la notification.", error);
    }
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          if (client.url !== targetUrl.href && "navigate" in client) {
            await client.navigate(targetUrl.href);
          }
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl.href);
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.search ||
    request.headers.has("range") ||
    url.pathname.startsWith("/storage/v1/") ||
    url.pathname.startsWith("/rest/v1/") ||
    url.pathname.startsWith("/functions/v1/")
  ) {
    return;
  }

  if (["script", "style", "image", "font"].includes(request.destination)) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok && response.type === "basic") {
          event.waitUntil(
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, response.clone()))
              .catch((error) =>
                console.error("Impossible de mettre la ressource en cache.", error),
              ),
          );
        }
        return response;
      }),
    );
  }
});
