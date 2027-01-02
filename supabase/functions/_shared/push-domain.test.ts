import { describe, expect, it } from "vitest";

import {
  canRetryPush,
  notificationForPushEvent,
  shouldClaimDelivery,
  shouldNotifyBeatSubscriber,
  shouldNotifyRecipient,
} from "./push-domain";

describe("notificationForPushEvent", () => {
  it("builds a beat publication notification without using the cover image", () => {
    expect(
      notificationForPushEvent({
        event_type: "beat_published",
        recipient_user_id: null,
        payload: { title: "Night Drive", slug: "night-drive", description: "Dark drill" },
      }),
    ).toEqual({
      title: "Nouveau beat disponible !",
      body: "Un nouveau beat vient d’être publié : Night Drive. Dark drill",
      url: "/beats/night-drive",
    });
  });

  it("opens the original comment for a reply", () => {
    expect(
      notificationForPushEvent({
        event_type: "comment_reply",
        recipient_user_id: "owner-id",
        payload: {
          actor_name: "Mika",
          beat_title: "Night Drive",
          beat_slug: "night-drive",
          comment_id: "comment-id",
          reply_preview: "This sounds great",
        },
      }),
    ).toMatchObject({
      title: "Nouvelle réponse à votre feedback !",
      body: "Mika vient de répondre à votre commentaire sur Night Drive. « This sounds great »",
      url: "/beats/night-drive#comment-comment-id",
    });
  });

  it("builds a comment-like notification and rejects missing recipients or unsafe slugs", () => {
    expect(
      notificationForPushEvent({
        event_type: "comment_like",
        recipient_user_id: "owner-id",
        payload: {
          actor_name: "Noah",
          beat_title: "Night Drive",
          beat_slug: "night-drive",
          comment_id: "comment-id",
        },
      })?.url,
    ).toBe("/beats/night-drive#comment-comment-id");
    expect(
      notificationForPushEvent({
        event_type: "comment_like",
        recipient_user_id: null,
        payload: { comment_id: "comment-id" },
      }),
    ).toBeNull();
    expect(
      notificationForPushEvent({
        event_type: "beat_published",
        recipient_user_id: null,
        payload: { title: "Night Drive", slug: "https://example.com" },
      })?.url,
    ).toBe("/");
  });
});

describe("push delivery policy", () => {
  it("retries transient errors at most three times but not expired endpoints", () => {
    expect(canRetryPush(503, 1)).toBe(true);
    expect(canRetryPush(429, 2)).toBe(true);
    expect(canRetryPush(410, 1)).toBe(false);
    expect(canRetryPush(null, 3)).toBe(false);
  });

  it("claims new and failed deliveries only, and reclaims stale sends", () => {
    expect(shouldClaimDelivery(null, 0, false)).toBe(true);
    expect(shouldClaimDelivery("failed", 1, false)).toBe(true);
    expect(shouldClaimDelivery("sending", 1, false)).toBe(false);
    expect(shouldClaimDelivery("sending", 1, true)).toBe(true);
    expect(shouldClaimDelivery("sent", 1, true)).toBe(false);
    expect(shouldClaimDelivery("failed", 5, true)).toBe(false);
    expect(shouldClaimDelivery("expired", 1, true)).toBe(false);
  });

  it("does not notify the actor about their own comment activity", () => {
    expect(shouldNotifyRecipient("same-user", "same-user")).toBe(false);
    expect(shouldNotifyRecipient("actor", "comment-owner")).toBe(true);
    expect(shouldNotifyRecipient("actor", null)).toBe(false);
  });

  it("does not send beat publications to the publishing author", () => {
    expect(shouldNotifyBeatSubscriber("author-id", "author-id")).toBe(false);
    expect(shouldNotifyBeatSubscriber("author-id", "listener-id")).toBe(true);
    expect(shouldNotifyBeatSubscriber(null, "listener-id")).toBe(true);
  });
});
