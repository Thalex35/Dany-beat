import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

type PushEvent = {
  data: { json: () => unknown } | null;
  waitUntil: (promise: Promise<unknown>) => void;
};

type NotificationClickEvent = {
  notification: {
    data?: { url?: unknown };
    close: () => void;
  };
  waitUntil: (promise: Promise<unknown>) => void;
};

function loadServiceWorker() {
  const handlers = new Map<string, unknown>();
  const registration = { showNotification: vi.fn().mockResolvedValue(undefined) };
  const setAppBadge = vi.fn().mockResolvedValue(undefined);
  const clients = {
    matchAll: vi.fn().mockResolvedValue([]),
    openWindow: vi.fn().mockResolvedValue(undefined),
  };
  const self = {
    location: { origin: "https://dany-beat.vercel.app" },
    registration,
    clients,
    navigator: { setAppBadge },
    skipWaiting: vi.fn(),
    addEventListener: (type: string, handler: unknown) => handlers.set(type, handler),
  };

  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self,
    caches: {},
    URL,
    console,
  });

  return { handlers, registration, clients, setAppBadge };
}

describe("push service worker", () => {
  it("shows a server push notification without any open app clients", async () => {
    const { handlers, registration, clients } = loadServiceWorker();
    const handler = handlers.get("push");
    if (typeof handler !== "function") throw new Error("Push listener was not registered.");

    let completion: Promise<unknown> | undefined;
    handler({
      data: {
        json: () => ({
          title: "Nouveau beat",
          body: "Un beat vient de sortir.",
          url: "/beats/new-beat",
        }),
      },
      waitUntil: (promise) => {
        completion = promise;
      },
    } satisfies PushEvent);

    await completion;
    expect(registration.showNotification).toHaveBeenCalledWith(
      "Nouveau beat",
      expect.objectContaining({
        body: "Un beat vient de sortir.",
        data: { url: "https://dany-beat.vercel.app/beats/new-beat" },
      }),
    );
    expect(clients.matchAll).toHaveBeenCalledOnce();
  });

  it("opens the notification's beat/comment URL when clicked with no existing app window", async () => {
    const { handlers, clients } = loadServiceWorker();
    const handler = handlers.get("notificationclick");
    if (typeof handler !== "function") {
      throw new Error("Notification click listener was not registered.");
    }

    let completion: Promise<unknown> | undefined;
    handler({
      notification: {
        data: { url: "/beats/new-beat#comment-comment-123" },
        close: vi.fn(),
      },
      waitUntil: (promise) => {
        completion = promise;
      },
    } satisfies NotificationClickEvent);

    await completion;
    expect(clients.openWindow).toHaveBeenCalledWith(
      "https://dany-beat.vercel.app/beats/new-beat#comment-comment-123",
    );
  });

  it("uses the supplied cover and unread count for a background push", async () => {
    const { handlers, registration, setAppBadge } = loadServiceWorker();
    const handler = handlers.get("push");
    if (typeof handler !== "function") throw new Error("Push listener was not registered.");

    let completion: Promise<unknown> | undefined;
    handler({
      data: {
        json: () => ({
          title: "Nouveau beat",
          body: "Un beat vient de sortir.",
          url: "/beats/new-beat",
          image: "https://dany-beat.vercel.app/cover.jpg",
          badgeCount: 3,
        }),
      },
      waitUntil: (promise) => {
        completion = promise;
      },
    } satisfies PushEvent);

    await completion;
    expect(registration.showNotification).toHaveBeenCalledWith(
      "Nouveau beat",
      expect.objectContaining({ image: "https://dany-beat.vercel.app/cover.jpg" }),
    );
    expect(setAppBadge).toHaveBeenCalledWith(3);
  });
});
