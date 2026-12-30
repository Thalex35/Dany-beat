import { useEffect, useState } from "react";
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
import { useSettings } from "@/lib/settings";

type InstallChoice = {
  outcome: "accepted" | "dismissed";
  platform: string;
};

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};

const DISMISSED_AT_KEY = "dany-beats-install-dismissed-at";
const INSTALLED_KEY = "dany-beats-installed";
const SESSION_DISMISSED_KEY = "dany-beats-install-dismissed-this-session";
const DISMISS_DURATION = 7 * 24 * 60 * 60 * 1000;
const OPEN_INSTALL_EVENT = "dany-beats:open-install-prompt";
let dismissedInMemory = false;

function wasDismissedRecently() {
  if (dismissedInMemory) return true;

  try {
    if (sessionStorage.getItem(SESSION_DISMISSED_KEY) === "true") return true;
  } catch {
    console.error("Impossible de vérifier le rappel d'installation pour cette session.");
  }
  try {
    const dismissedAt = Number(localStorage.getItem(DISMISSED_AT_KEY));
    return (
      Number.isFinite(dismissedAt) &&
      dismissedAt > 0 &&
      dismissedAt <= Date.now() &&
      Date.now() - dismissedAt < DISMISS_DURATION
    );
  } catch {
    console.error("Impossible de vérifier le rappel d'installation enregistré.");
    return false;
  }
}

function rememberDismissal() {
  dismissedInMemory = true;
  try {
    localStorage.setItem(DISMISSED_AT_KEY, String(Date.now()));
  } catch (error) {
    console.error("Impossible d'enregistrer le rappel d'installation.", error);
  }
  try {
    sessionStorage.setItem(SESSION_DISMISSED_KEY, "true");
  } catch (error) {
    console.error("Impossible d'enregistrer le rappel pour cette session.", error);
  }
}

function rememberInstallation() {
  try {
    localStorage.setItem(INSTALLED_KEY, "true");
  } catch (error) {
    console.error("Impossible d'enregistrer l'installation de l'application.", error);
  }
}

function wasInstalled() {
  try {
    return localStorage.getItem(INSTALLED_KEY) === "true";
  } catch (error) {
    console.error("Impossible de vérifier l'état d'installation enregistré.", error);
    return false;
  }
}

function isRunningAsApp() {
  const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    standaloneNavigator.standalone === true
  );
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
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [appleDevice, setAppleDevice] = useState(false);
  const [macSafari, setMacSafari] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
        console.error("Impossible d'enregistrer le service worker PWA.", error);
      });
    }

    if (isRunningAsApp()) return;

    setAppleDevice(isAppleMobileDevice());
    setMacSafari(isMacSafari());

    const showTimer = window.setTimeout(() => {
      if (!wasInstalled() && !wasDismissedRecently()) setVisible(true);
    }, 3000);

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onAppInstalled = () => {
      rememberInstallation();
      setVisible(false);
      setInstallPrompt(null);
    };
    const onOpenInstall = () => {
      if (isRunningAsApp() || wasInstalled()) return;
      setHelpVisible(false);
      setInstallError(false);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    window.addEventListener(OPEN_INSTALL_EVENT, onOpenInstall);

    return () => {
      window.clearTimeout(showTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      window.removeEventListener(OPEN_INSTALL_EVENT, onOpenInstall);
    };
  }, []);

  const onDismiss = () => {
    rememberDismissal();
    setVisible(false);
    setHelpVisible(false);
  };

  const onInstall = async () => {
    if (!installPrompt) {
      setHelpVisible(true);
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === "accepted") {
        rememberDismissal();
        setVisible(false);
      }
    } catch (error) {
      console.error("La demande d'installation PWA n'a pas pu être lancée.", error);
      setInstallError(true);
      setHelpVisible(true);
      setInstallPrompt(null);
    }
  };

  const onOpenChange = (open: boolean) => {
    if (!open && visible) onDismiss();
    else setVisible(open);
  };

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
            {installError ? (
              <p className="mt-2 text-destructive">
                L’installation directe n’est pas disponible pour le moment. Vous pouvez suivre ces
                étapes manuelles.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => void onInstall()}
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
