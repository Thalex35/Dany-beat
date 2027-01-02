import { describe, expect, it, vi } from "vitest";

import {
  decodeVapidPublicKey,
  describePushSetupError,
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

  it("shows the opt-in prompt to a supported visitor unless dismissed or subscribed", () => {
    expect(
      shouldShowPushPrompt({
        supported: true,
        dismissed: false,
        subscribed: false,
      }),
    ).toBe(true);
    expect(
      shouldShowPushPrompt({
        supported: true,
        dismissed: true,
        subscribed: false,
      }),
    ).toBe(false);
    expect(
      shouldShowPushPrompt({
        supported: true,
        dismissed: false,
        subscribed: true,
      }),
    ).toBe(false);
  });
});

describe("push setup error messages", () => {
  it("explains common Supabase setup failures without exposing raw server errors", () => {
    expect(
      describePushSetupError({
        code: "PGRST202",
        message: "Could not find the function in the schema cache",
      }),
    ).toContain("Appliquez les migrations Web Push");
    expect(
      describePushSetupError({
        message: "Anonymous sign-ins are disabled",
      }),
    ).toContain("Activez les connexions anonymes");
    expect(
      describePushSetupError({
        code: "23514",
        message: "push_subscriptions_endpoint_check",
      }),
    ).toContain("migration de correction");
  });

  it("reports a safe diagnostic reference for otherwise unknown failures", () => {
    expect(
      describePushSetupError({
        code: "NETWORK_ERROR",
        message: "private push endpoint details",
      }),
    ).toContain("référence NETWORK_ERROR");
    expect(
      describePushSetupError({
        code: "NETWORK_ERROR",
        message: "private push endpoint details",
      }),
    ).not.toContain("private push endpoint details");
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
