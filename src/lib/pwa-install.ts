export const OPEN_INSTALL_EVENT = "dany-beats:open-install-prompt";
export const INSTALL_STATE_EVENT = "dany-beats:install-state-change";

const INSTALLED_KEY = "dany-beats-installed";

export function isPwaInstalled() {
  const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    standaloneNavigator.standalone === true;

  try {
    return isStandalone || localStorage.getItem(INSTALLED_KEY) === "true";
  } catch (error) {
    console.error("Impossible de vérifier l'état d'installation enregistré.", error);
    return isStandalone;
  }
}

export function markPwaInstalled() {
  try {
    localStorage.setItem(INSTALLED_KEY, "true");
  } catch (error) {
    console.error("Impossible d'enregistrer l'installation de l'application.", error);
  }

  window.dispatchEvent(new CustomEvent(INSTALL_STATE_EVENT, { detail: true }));
}
