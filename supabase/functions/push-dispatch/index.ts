import { createClient } from "https://esm.sh/@supabase/supabase-js@2.112.3";
import webpush from "npm:web-push@3.6.7";

import {
  canRetryPush,
  notificationForPushEvent,
  shouldNotifyBeatSubscriber,
  shouldNotifyRecipient,
  type PushEvent,
  type PushEventType,
} from "../_shared/push-domain.ts";

type EventRow = {
  id: string;
  event_type: PushEventType;
  actor_user_id: string | null;
  recipient_user_id: string | null;
  payload: Record<string, unknown>;
};

type SubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function secureEqual(left: string, right: string) {
  const encoder = new TextEncoder();
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) {
    difference |= a[index]! ^ b[index]!;
  }
  return difference === 0;
}

function endpointDigest(endpoint: string) {
  return crypto.subtle
    .digest("SHA-256", new TextEncoder().encode(endpoint))
    .then((hash) =>
      Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join(""),
    );
}

function readStatusCode(error: unknown) {
  if (!error || typeof error !== "object" || !("statusCode" in error)) return null;
  const status = error.statusCode;
  return typeof status === "number" ? status : null;
}

function readErrorMessage(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 500) : "Push delivery failed.";
}

function asPushEvent(event: EventRow): PushEvent {
  return {
    event_type: event.event_type,
    recipient_user_id: event.recipient_user_id,
    payload: event.payload,
  };
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const expectedSecret = Deno.env.get("PUSH_EVENT_WEBHOOK_SECRET");
  const suppliedSecret = request.headers.get("x-push-webhook-secret") ?? "";
  if (!expectedSecret || !secureEqual(suppliedSecret, expectedSecret)) {
    return jsonResponse({ error: "Unauthorized." }, 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body." }, 400);
  }
  const eventId =
    body && typeof body === "object" && "event_id" in body && typeof body.event_id === "string"
      ? body.event_id
      : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)) {
    return jsonResponse({ error: "Invalid event ID." }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY");
  const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("VAPID_SUBJECT");
  const siteUrl = Deno.env.get("PUSH_SITE_URL");
  if (
    !supabaseUrl ||
    !serviceKey ||
    !vapidPublicKey ||
    !vapidPrivateKey ||
    !vapidSubject ||
    !siteUrl
  ) {
    console.error("Push dispatch is missing required server configuration.");
    return jsonResponse({ error: "Push notifications are not configured." }, 500);
  }

  let parsedSiteUrl: URL;
  try {
    parsedSiteUrl = new URL(siteUrl);
  } catch {
    return jsonResponse({ error: "PUSH_SITE_URL must be an absolute HTTPS URL." }, 500);
  }
  if (parsedSiteUrl.protocol !== "https:") {
    return jsonResponse({ error: "PUSH_SITE_URL must be an absolute HTTPS URL." }, 500);
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: event, error: eventError } = await admin
    .from("push_notification_events")
    .select("id, event_type, actor_user_id, recipient_user_id, payload")
    .eq("id", eventId)
    .maybeSingle();
  if (eventError) {
    console.error("Unable to load push event.", eventError);
    return jsonResponse({ error: "Unable to load notification event." }, 500);
  }
  if (!event) return jsonResponse({ error: "Notification event not found." }, 404);

  const typedEvent = event as EventRow;
  const notification = notificationForPushEvent(asPushEvent(typedEvent));
  if (!notification) return jsonResponse({ error: "Notification event is incomplete." }, 422);

  if (
    typedEvent.recipient_user_id &&
    !shouldNotifyRecipient(typedEvent.actor_user_id, typedEvent.recipient_user_id)
  ) {
    const { error: processedError } = await admin
      .from("push_notification_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("id", typedEvent.id);
    if (processedError) {
      console.error("Unable to mark the self-notification as processed.", processedError);
      return jsonResponse({ error: "Unable to update notification event." }, 500);
    }
    return jsonResponse({ delivered: 0, skipped: 1 });
  }

  const subscriptions: SubscriptionRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    let pageQuery = admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth");
    if (typedEvent.recipient_user_id) {
      pageQuery = pageQuery.eq("user_id", typedEvent.recipient_user_id);
    }
    const { data: page, error: subscriptionsError } = await pageQuery.range(offset, offset + 999);
    if (subscriptionsError) {
      console.error("Unable to load push subscriptions.", subscriptionsError);
      return jsonResponse({ error: "Unable to load push subscriptions." }, 500);
    }
    const pageRows = (page ?? []) as SubscriptionRow[];
    subscriptions.push(...pageRows);
    if (pageRows.length < 1000) break;
  }

  const inboxUsers = [
    ...new Set(
      subscriptions
        .filter(
          (subscription) =>
            typedEvent.event_type !== "beat_published" ||
            shouldNotifyBeatSubscriber(typedEvent.actor_user_id, subscription.user_id),
        )
        .map((subscription) => subscription.user_id),
    ),
  ];
  if (inboxUsers.length) {
    const { error: inboxError } = await admin.from("push_notification_inbox").upsert(
      inboxUsers.map((userId) => ({
        event_id: typedEvent.id,
        user_id: userId,
        event_type: typedEvent.event_type,
        payload: typedEvent.payload,
      })),
      { onConflict: "event_id,user_id", ignoreDuplicates: true },
    );
    if (inboxError) {
      console.error("Unable to record push notifications in the inbox.", inboxError);
      return jsonResponse({ error: "Unable to record push notifications." }, 500);
    }
  }

  const unreadCounts = new Map<string, number>();
  for (const userId of inboxUsers) {
    const { count, error: countError } = await admin
      .from("push_notification_inbox")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null);
    if (countError) {
      console.error("Unable to count unread push notifications.", countError);
      return jsonResponse({ error: "Unable to count unread notifications." }, 500);
    }
    unreadCounts.set(userId, count ?? 0);
  }

  let image: string | undefined;
  const coverPath = typedEvent.payload["cover_path"];
  if (typeof coverPath === "string" && coverPath.length > 0) {
    const { data: signedCover, error: coverError } = await admin.storage
      .from("covers")
      .createSignedUrl(coverPath, 60 * 60 * 24 * 7);
    if (coverError)
      console.error("Unable to create the beat cover notification image.", coverError);
    else image = signedCover.signedUrl;
  } else {
    const thumbnail = typedEvent.payload["youtube_thumbnail_url"];
    if (typeof thumbnail === "string" && thumbnail.startsWith("https://")) image = thumbnail;
  }

  const notificationPayload = {
    ...notification,
    icon: new URL("/icons/app-icon-192-v2.png", parsedSiteUrl).href,
    badge: new URL("/icons/app-icon-192-v2.png", parsedSiteUrl).href,
    image,
    timestamp: Date.now(),
  };
  let delivered = 0;
  let failed = 0;
  let skipped = 0;

  for (const subscription of subscriptions) {
    if (
      typedEvent.event_type === "beat_published" &&
      !shouldNotifyBeatSubscriber(typedEvent.actor_user_id, subscription.user_id)
    ) {
      skipped += 1;
      continue;
    }

    const hash = await endpointDigest(subscription.endpoint);
    const { data: deliveryId, error: claimError } = await admin.rpc(
      "claim_push_notification_delivery",
      {
        _event_id: typedEvent.id,
        _subscription_id: subscription.id,
        _endpoint_hash: hash,
        _user_id: subscription.user_id,
      },
    );
    if (claimError) {
      console.error("Unable to claim a push delivery.", claimError);
      return jsonResponse({ error: "Unable to claim a push delivery." }, 500);
    }
    if (!deliveryId) {
      skipped += 1;
      continue;
    }

    let deliveryStatus: "sent" | "failed" | "expired" = "failed";
    let statusCode: number | null = null;
    let errorMessage: string | null = null;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          JSON.stringify({
            ...notificationPayload,
            badgeCount: unreadCounts.get(subscription.user_id) ?? 0,
          }),
          { TTL: 60 * 60 * 24 },
        );
        statusCode = response.statusCode;
        deliveryStatus = "sent";
        errorMessage = null;
        break;
      } catch (error) {
        statusCode = readStatusCode(error);
        errorMessage = readErrorMessage(error);
        if (statusCode === 404 || statusCode === 410) {
          deliveryStatus = "expired";
          break;
        }
        if (!canRetryPush(statusCode, attempt)) break;
        await new Promise((resolve) => setTimeout(resolve, attempt * 350));
      }
    }

    if (deliveryStatus === "expired") {
      const { error: deleteError } = await admin
        .from("push_subscriptions")
        .delete()
        .eq("id", subscription.id);
      if (deleteError) console.error("Unable to remove an expired push subscription.", deleteError);
    }

    const { error: updateError } = await admin
      .from("push_notification_deliveries")
      .update({
        status: deliveryStatus,
        status_code: statusCode,
        error_message: errorMessage,
        updated_at: new Date().toISOString(),
      })
      .eq("id", deliveryId);
    if (updateError) {
      console.error("Unable to record push delivery result.", updateError);
      return jsonResponse({ error: "Unable to record push delivery result." }, 500);
    }

    if (deliveryStatus === "sent") delivered += 1;
    else failed += 1;
  }

  const { error: processedError } = await admin
    .from("push_notification_events")
    .update({ processed_at: new Date().toISOString() })
    .eq("id", typedEvent.id);
  if (processedError) {
    console.error("Unable to mark push event as processed.", processedError);
    return jsonResponse({ error: "Unable to update notification event." }, 500);
  }

  return jsonResponse({ delivered, failed, skipped });
});
