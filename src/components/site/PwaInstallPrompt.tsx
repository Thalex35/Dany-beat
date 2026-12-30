import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Download, Share } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import danyLogo from "@/assets/danyLogo.png";
import { useSignedUrl } from "@/lib/media";
import {
  hasInstalledRelatedPwa,
  isPwaInstalled,
  markPwaInstalled,
  OPEN_INSTALL_EVENT,
  PWA_INSTALLED_KEY,
} from "@/lib/pwa-install";
import { useSettings } from "@/lib/settings";

type InstallChoice = {
  outcome: "accepted" | "dismissed";
  platform: string;
};

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};

declare global {
  interface Window {
    __danyBeatsDeferredInstallPrompt?: InstallPromptEvent | undefined;
  }
}

const DISMISSED_AT_KEY = "dany-beats-install-dismissed-at";
const DISMISS_DURATION = 7 * 24 * 60 * 60 * 1000;
let dismissedUntil = 0;

function wasDismissedRecently() {
  if (dismissedUntil > Date.now()) return true;
  try {
    const storedValue = Number(localStorage.getItem(DISMISSED_AT_KEY));
    if (!Number.isFinite(storedValue) || storedValue <= 0) return false;
    if (storedValue > Date.now()) return true;

    // Older versions stored the dismissal timestamp rather than its expiry.
    return Date.now() - storedValue < DISMISS_DURATION;
  } catch {
    console.error("Impossible de vérifier le rappel d'installation enregistré.");
    return dismissedUntil > Date.now();
  }
}

function rememberDismissal() {
  dismissedUntil = Date.now() + DISMISS_DURATION;
  try {
    localStorage.setItem(DISMISSED_AT_KEY, String(dismissedUntil));
  } catch (error) {
    console.error("Impossible d'enregistrer le rappel d'installation.", error);
  }
}

function isAppleMobileDevice() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isMacSafari() {
  return (
    /macintosh/i.test(navigator.userAgent) &&
    /safari/i.test(navigator.userAgent) &&
    !/chrome|chromium|crios|edg/i.test(navigator.userAgent)
  );
}

export function PwaInstallPrompt() {
  const { data: settings } = useSettings();
  const { data: logoUrl } = useSignedUrl("site-assets", settings?.logo_path);
  const [visible, setVisible] = useState(false);
  const [helpVisible, setHelpVisible] = useState(false);
  const [installError, setInstallError] = useState(false);
  const deferredPrompt = useRef<InstallPromptEvent | null>(
    typeof window === "undefined" ? null : (window.__danyBeatsDeferredInstallPrompt ?? null),
  );
  const [installed, setInstalled] = useState(false);
  const [appleDevice, setAppleDevice] = useState(false);
  const [macSafari, setMacSafari] = useState(false);

  const requestInstallation = useCallback(async () => {
    const prompt = deferredPrompt.current;
    if (!prompt) {
      setHelpVisible(true);
      return;
    }

    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      deferredPrompt.current = null;
      window.__danyBeatsDeferredInstallPrompt = undefined;
      if (choice.outcome === "accepted") {
        markPwaInstalled();
        setInstalled(true);
        setVisible(false);
        setHelpVisible(false);
      }
    } catch (error) {
      console.error("La demande d'installation PWA n'a pas pu être lancée.", error);
      setInstallError(true);
      deferredPrompt.current = null;
      window.__danyBeatsDeferredInstallPrompt = undefined;
    }
  }, []);

  useEffect(() => {
    let active = true;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Impossible d'enregistrer le service worker PWA.", error);
      });
    }

    setAppleDevice(isAppleMobileDevice());
    setMacSafari(isMacSafari());

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const prompt = event as InstallPromptEvent;
      deferredPrompt.current = prompt;
      window.__danyBeatsDeferredInstallPrompt = prompt;
      setHelpVisible(false);
    };
    const onAppInstalled = () => {
      markPwaInstalled();
      setInstalled(true);
      setVisible(false);
      setHelpVisible(false);
      deferredPrompt.current = null;
      window.__danyBeatsDeferredInstallPrompt = undefined;
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== PWA_INSTALLED_KEY || event.newValue !== "true") return;
      setInstalled(true);
      setVisible(false);
      setHelpVisible(false);
      deferredPrompt.current = null;
      window.__danyBeatsDeferredInstallPrompt = undefined;
    };
    const onOpenInstall = () => {
      if (isPwaInstalled()) {
        setInstalled(true);
        setVisible(false);
        return;
      }

      setInstallError(false);
      if (deferredPrompt.current) {
        void requestInstallation();
      } else {
        setHelpVisible(true);
        setVisible(true);
      }
    };

    const alreadyInstalled = isPwaInstalled();
    setInstalled(alreadyInstalled);
    if (alreadyInstalled) {
      markPwaInstalled();
    } else {
      void hasInstalledRelatedPwa().then((relatedInstalled) => {
        if (!active || !relatedInstalled) return;
        markPwaInstalled();
        setInstalled(true);
        setVisible(false);
      });
    }

    const showTimer = alreadyInstalled
      ? undefined
      : window.setTimeout(() => {
          if (isPwaInstalled() || wasDismissedRecently()) return;
          void hasInstalledRelatedPwa().then((relatedInstalled) => {
            if (!active) return;
            if (relatedInstalled) {
              markPwaInstalled();
              setInstalled(true);
              setVisible(false);
            } else if (!isPwaInstalled() && !wasDismissedRecently()) {
              setVisible(true);
            }
          });
        }, 3000);

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    window.addEventListener(OPEN_INSTALL_EVENT, onOpenInstall);
    window.addEventListener("storage", onStorage);
    if (window.__danyBeatsDeferredInstallPrompt) {
      deferredPrompt.current = window.__danyBeatsDeferredInstallPrompt;
      setHelpVisible(false);
    }

    return () => {
      active = false;
      if (showTimer !== undefined) window.clearTimeout(showTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      window.removeEventListener(OPEN_INSTALL_EVENT, onOpenInstall);
      window.removeEventListener("storage", onStorage);
    };
  }, [requestInstallation]);

  const onDismiss = () => {
    rememberDismissal();
    setVisible(false);
    setHelpVisible(false);
  };

  const onOpenChange = (open: boolean) => {
    if (!open && visible) onDismiss();
    else setVisible(open);
  };

  if (installed) return null;

  return (
    <Dialog open={visible} onOpenChange={onOpenChange}>
      <DialogContent className="fixed left-1/2 top-1/2 max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[1.75rem] border-primary/70 bg-background p-5 shadow-[0_0_70px_-20px_var(--primary)] ring-1 ring-primary/25 sm:p-7">
        <DialogHeader className="items-center text-center">
          <img
            src={logoUrl || danyLogo}
            alt="Logo DANY BEATS"
            className="size-20 rounded-2xl object-cover shadow-lg shadow-primary/15"
            width={80}
            height={80}
          />
          <DialogTitle className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            INSTALL <span className="text-primary">DANY BEATS</span>
          </DialogTitle>
          <p className="text-sm font-medium text-muted-foreground">
            Your music. Your world. One tap away.
          </p>
          <DialogDescription className="max-w-sm text-sm leading-relaxed">
            Profitez d&apos;une meilleure expérience musicale ! Installez DANY BEATS sur votre
            appareil pour accéder rapidement à vos beats préférés, partout et à tout moment.
          </DialogDescription>
        </DialogHeader>

        <ul className="mx-auto mt-1 flex flex-col gap-2 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
            Accès rapide à vos beats
          </li>
          <li className="flex items-center gap-2">
            <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
            Une expérience musicale améliorée
          </li>
        </ul>

        {helpVisible ? (
          <div className="rounded-xl border border-border bg-surface-2/60 p-4 text-sm leading-relaxed text-muted-foreground">
            {appleDevice ? (
              <p>
                Dans Safari, touchez <strong className="text-foreground">Partager</strong>{" "}
                <Share className="mx-0.5 inline size-4" aria-label="Partager" />, puis choisissez{" "}
                <strong className="text-foreground">« Sur l’écran d’accueil »</strong> et confirmez
                avec <strong className="text-foreground">« Ajouter »</strong>.
              </p>
            ) : macSafari ? (
              <p>
                Dans Safari sur Mac, ouvrez le menu{" "}
                <strong className="text-foreground">Fichier</strong>, choisissez{" "}
                <strong className="text-foreground">« Ajouter au Dock »</strong>, puis confirmez.
              </p>
            ) : (
              <p>
                Ouvrez le menu de votre navigateur (⋮ ou ⋯), puis choisissez{" "}
                <strong className="text-foreground">« Installer l’application »</strong> ou{" "}
                <strong className="text-foreground">« Ajouter à l’écran d’accueil »</strong>.
              </p>
            )}
          </div>
        ) : null}

        {installError ? (
          <p className="text-center text-sm text-destructive">
            La demande d’installation native n’a pas pu être lancée. Réessayez depuis le menu de
            votre navigateur.
          </p>
        ) : null}

        <div className="mt-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => void requestInstallation()}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Download className="size-4" aria-hidden="true" />
            INSTALLER MAINTENANT
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-11 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            PLUS TARD
          </button>
        </div>
        <p className="mt-1 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <span
            aria-hidden="true"
            className="grid size-3.5 place-items-center rounded-sm border border-muted-foreground/70"
          >
            <Check className="size-2.5" />
          </span>
          Ne plus me demander pendant 7 jours
        </p>
      </DialogContent>
    </Dialog>
  );
}
