import { describe, expect, it, vi } from "vitest";

import {
  decodeVapidPublicKey,
  requestPermissionAfterClick,
  shouldShowPushPrompt,
  supportsPush,
} from "./push-notifications";

describe("push capability and first-visit prompt", () => {
  it("requires HTTPS and all browser push APIs", () => {
    expect(
      supportsPush({
        secureContext: true,
        notifications: true,
        serviceWorker: true,
        pushManager: true,
      }),
    ).toBe(true);
    expect(
      supportsPush({
        secureContext: false,
        notifications: true,
        serviceWorker: true,
        pushManager: true,
      }),
    ).toBe(false);
    expect(
      supportsPush({
        secureContext: true,
        notifications: true,
        serviceWorker: true,
        pushManager: false,
      }),
    ).toBe(false);
  });

  it("only shows the prompt to a signed-in, supported, not-yet-subscribed user who has not dismissed it", () => {
    expect(
      shouldShowPushPrompt({
        authenticated: true,
        supported: true,
        dismissed: false,
        subscribed: false,
      }),
    ).toBe(true);
    expect(
      shouldShowPushPrompt({
        authenticated: false,
        supported: true,
        dismissed: false,
        subscribed: false,
      }),
    ).toBe(false);
    expect(
      shouldShowPushPrompt({
        authenticated: true,
        supported: true,
        dismissed: true,
        subscribed: false,
      }),
    ).toBe(false);
  });
});

describe("VAPID permission helpers", () => {
  it("decodes a valid P-256 application server key", () => {
    const key = btoa(String.fromCharCode(4, ...new Array(64).fill(7)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
    expect(decodeVapidPublicKey(key)).toBeInstanceOf(ArrayBuffer);
    expect(new Uint8Array(decodeVapidPublicKey(key))).toHaveLength(65);
  });

  it("rejects malformed or wrong-size VAPID keys", () => {
    expect(() => decodeVapidPublicKey("not a key")).toThrow("invalide");
    expect(() => decodeVapidPublicKey(btoa("short"))).toThrow("P-256");
  });

  it("requests browser permission only when explicitly invoked by the user action", async () => {
    const requestPermission = vi.fn().mockResolvedValue("granted" satisfies NotificationPermission);
    expect(requestPermission).not.toHaveBeenCalled();
    await expect(requestPermissionAfterClick(requestPermission)).resolves.toBe("granted");
    expect(requestPermission).toHaveBeenCalledOnce();
    await expect(
      requestPermissionAfterClick(async () => "denied" satisfies NotificationPermission),
    ).resolves.toBe("denied");
  });
});
