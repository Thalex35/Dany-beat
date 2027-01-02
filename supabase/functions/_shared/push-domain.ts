export type PushEventType = "beat_published" | "comment_reply" | "comment_like";

export type PushEvent = {
  event_type: PushEventType;
  recipient_user_id: string | null;
  payload: Record<string, unknown>;
};

export type PushNotification = {
  title: string;
  body: string;
  url: string;
  tag?: string;
};

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value.trim() : fallback;
}

function slugPath(payload: Record<string, unknown>, hash?: string) {
  const slug = text(payload["beat_slug"] ?? payload["slug"]);
  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) return "/";
  return `/beats/${encodeURIComponent(slug)}${hash ? `#comment-${encodeURIComponent(hash)}` : ""}`;
}

export function notificationForPushEvent(event: PushEvent): PushNotification | null {
  const payload = event.payload;
  if (event.event_type === "beat_published") {
    const title = text(payload["title"]);
    if (!title) return null;
    const description = text(payload["description"]);
    const beatId = text(payload["beat_id"]);
    return {
      title: "Nouveau beat disponible !",
      body: `Un nouveau beat vient d’être publié : ${title}.${description ? ` ${description}` : ""}`,
      url: slugPath(payload),
      tag: beatId ? `beat-published:${beatId}` : undefined,
    };
  }

  const actor = text(payload["actor_name"], "Un auditeur");
  const beatTitle = text(payload["beat_title"], "un beat");
  const commentId = text(payload["comment_id"]);
  if (!event.recipient_user_id || !commentId) return null;

  if (event.event_type === "comment_reply") {
    const preview = text(payload["reply_preview"]);
    return {
      title: "Nouvelle réponse à votre feedback !",
      body: `${actor} vient de répondre à votre commentaire sur ${beatTitle}.${preview ? ` « ${preview} »` : ""}`,
      url: slugPath(payload, commentId),
      tag: text(payload["reply_id"])
        ? `comment-reply:${text(payload["reply_id"])}`
        : `comment-reply:${commentId}`,
    };
  }

  return {
    title: "Quelqu’un aime votre feedback !",
    body: `${actor} vient d’aimer votre commentaire sur ${beatTitle}.`,
    url: slugPath(payload, commentId),
    tag: `comment-like:${commentId}`,
  };
}

export function canRetryPush(statusCode: number | null, attempt: number) {
  return attempt < 3 && (statusCode === null || statusCode === 429 || statusCode >= 500);
}

export function shouldNotifyRecipient(actorId: string | null, recipientId: string | null) {
  return recipientId !== null && recipientId !== actorId;
}

export function shouldNotifyBeatSubscriber(actorId: string | null, subscriberId: string) {
  return actorId !== subscriberId;
}

export function shouldClaimDelivery(
  status: "sending" | "sent" | "failed" | "expired" | null,
  attempts: number,
  sendingIsStale: boolean,
) {
  if (attempts >= 5 || status === "sent" || status === "expired") return false;
  if (status === null || status === "failed") return true;
  return status === "sending" && sendingIsStale;
}
