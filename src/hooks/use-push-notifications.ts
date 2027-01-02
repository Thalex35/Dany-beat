import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  browserSupportsPush,
  decodeVapidPublicKey,
  requestPermissionAfterClick,
} from "@/lib/push-notifications";

type PushState = {
  loading: boolean;
  supported: boolean;
  permission: NotificationPermission | "unsupported";
  subscribed: boolean;
  error: string | null;
};

function publicVapidKey() {
  return import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim() ?? "";
}

function friendlyError(error: unknown) {
  console.error("Push notification configuration failed.", error);
  return "Les notifications n’ont pas pu être configurées. Réessayez dans un instant.";
}

export function usePushNotifications() {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;
  const [state, setState] = useState<PushState>({
    loading: true,
    supported: false,
    permission: "unsupported",
    subscribed: false,
    error: null,
  });

  useEffect(() => {
    let active = true;
    const supported = browserSupportsPush();
    if (!supported) {
      setState({
        loading: false,
        supported: false,
        permission: "unsupported",
        subscribed: false,
        error: null,
      });
      return () => {
        active = false;
      };
    }

    if (authLoading) {
      return () => {
        active = false;
      };
    }

    const permission = Notification.permission;
    if (!userId) {
      setState({ loading: false, supported, permission, subscribed: false, error: null });
      return () => {
        active = false;
      };
    }

    void (async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        let subscribed = false;
        if (subscription) {
          const { data, error } = await supabase.rpc("has_push_subscription", {
            _endpoint: subscription.endpoint,
          });
          if (error) throw error;
          subscribed = data;
        }
        if (active) {
          setState({ loading: false, supported, permission, subscribed, error: null });
        }
      } catch (error) {
        if (active) {
          setState({
            loading: false,
            supported,
            permission,
            subscribed: false,
            error: friendlyError(error),
          });
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, userId]);

  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("dany-beats-push");
    channel.addEventListener("message", (event) => {
      if (event.data?.type === "dany-beats-pushsubscriptionchange") {
        void (async () => {
          try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            if (!subscription || !userId) return;
            const keys = subscription.toJSON().keys;
            if (!keys?.["p256dh"] || !keys["auth"]) return;
            await supabase.rpc("upsert_push_subscription", {
              _endpoint: subscription.endpoint,
              _p256dh: keys["p256dh"],
              _auth: keys["auth"],
            });
          } catch (error) {
            console.error("Push subscription changed but could not be synchronized.", error);
          }
        })();
      }
    });
    return () => channel.close();
  }, [userId]);

  const enable = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      if (authLoading) {
        throw new Error("Veuillez patienter pendant le chargement de votre session.");
      }
      if (!browserSupportsPush()) {
        setState({
          loading: false,
          supported: false,
          permission: "unsupported",
          subscribed: false,
          error: null,
        });
        return { enabled: false, permission: "unsupported" as const };
      }

      const permission =
        Notification.permission === "granted"
          ? "granted"
          : await requestPermissionAfterClick(() => Notification.requestPermission());
      if (permission !== "granted") {
        setState((current) => ({
          ...current,
          loading: false,
          permission,
          error: permission === "denied" ? "permission-denied" : null,
        }));
        return { enabled: false, permission };
      }

      if (!userId) {
        const { error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
      }
      const key = publicVapidKey();
      if (!key) throw new Error("La clé publique VAPID n’est pas configurée.");
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidPublicKey(key),
        });
      }
      const keys = subscription.toJSON().keys;
      if (!keys?.["p256dh"] || !keys["auth"]) {
        throw new Error("Le navigateur n’a pas fourni les clés de l’abonnement push.");
      }
      const { error } = await supabase.rpc("upsert_push_subscription", {
        _endpoint: subscription.endpoint,
        _p256dh: keys["p256dh"],
        _auth: keys["auth"],
      });
      if (error) throw error;

      setState({
        loading: false,
        supported: true,
        permission,
        subscribed: true,
        error: null,
      });
      return { enabled: true, permission };
    } catch (error) {
      setState((current) => ({
        ...current,
        loading: false,
        error: friendlyError(error),
      }));
      return { enabled: false, permission: Notification.permission };
    }
  }, [authLoading, userId]);

  const disable = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        if (!userId) {
          const { error: signInError } = await supabase.auth.signInAnonymously();
          if (signInError) throw signInError;
        }
        const { error } = await supabase.rpc("delete_push_subscription", {
          _endpoint: subscription.endpoint,
        });
        if (error) throw error;
        await subscription.unsubscribe();
      }
      setState((current) => ({
        ...current,
        loading: false,
        subscribed: false,
        permission: Notification.permission,
        error: null,
      }));
      return true;
    } catch (error) {
      setState((current) => ({
        ...current,
        loading: false,
        error: friendlyError(error),
      }));
      return false;
    }
  }, [userId]);

  return { ...state, enable, disable };
}
