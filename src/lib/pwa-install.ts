export const OPEN_INSTALL_EVENT = "dany-beats:open-install-prompt";
export const INSTALL_STATE_EVENT = "dany-beats:install-state-change";

export const PWA_INSTALLED_KEY = "dany-beats-installed";

type InstalledRelatedApp = {
  id?: string;
  platform: string;
  url?: string;
};

export function isPwaInstalled() {
  const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    standaloneNavigator.standalone === true;

  try {
    return isStandalone || localStorage.getItem(PWA_INSTALLED_KEY) === "true";
  } catch (error) {
    console.error("Impossible de vérifier l'état d'installation enregistré.", error);
    return isStandalone;
  }
}

export async function hasInstalledRelatedPwa() {
  const relatedAppsNavigator = navigator as Navigator & {
    getInstalledRelatedApps?: () => Promise<InstalledRelatedApp[]>;
  };
  if (!relatedAppsNavigator.getInstalledRelatedApps) return false;

  try {
    const installedApps = await relatedAppsNavigator.getInstalledRelatedApps();
    const appId = new URL("/", window.location.origin).href;
    const manifestUrl = new URL("/manifest.json", window.location.origin).href;
    return installedApps.some(
      (app) => app.platform === "webapp" && (app.id === appId || app.url === manifestUrl),
    );
  } catch (error) {
    console.error("Impossible de détecter l'application PWA installée.", error);
    return false;
  }
}

export function markPwaInstalled() {
  try {
    localStorage.setItem(PWA_INSTALLED_KEY, "true");
  } catch (error) {
    console.error("Impossible d'enregistrer l'installation de l'application.", error);
  }

  window.dispatchEvent(new CustomEvent(INSTALL_STATE_EVENT, { detail: true }));
}
