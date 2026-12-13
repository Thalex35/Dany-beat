import { useEffect, useState } from "react";

import danyLogo from "@/assets/danyLogo.png";
import { useSettings } from "@/lib/settings";
import { useSignedUrl } from "@/lib/media";

function isInstalledMobileApp() {
  const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    standaloneNavigator.standalone === true;
  const isMobile = window.matchMedia("(max-width: 767px)").matches || navigator.maxTouchPoints > 0;

  return isStandalone && isMobile;
}

export function PwaSplashScreen() {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const { data: settings } = useSettings();
  const { data: logoUrl } = useSignedUrl("site-assets", settings?.logo_path);
  const brandName = settings?.site_name || settings?.producer_name || "Dany Beats";

  useEffect(() => {
    if (!isInstalledMobileApp() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    setVisible(true);
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`pwa-splash${exiting ? " pwa-splash--exiting" : ""}`}
      role="status"
      aria-label={`${brandName} se prépare`}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === "opacity") {
          setVisible(false);
        }
      }}
    >
      <div className="pwa-splash__content">
        <div className="pwa-splash__visual" aria-hidden="true">
          <div className="pwa-splash__orbit" />
          <span className="pwa-splash__particle pwa-splash__particle--one" />
          <span className="pwa-splash__particle pwa-splash__particle--two" />
          <span className="pwa-splash__particle pwa-splash__particle--three" />
          <span className="pwa-splash__particle pwa-splash__particle--four" />
          <img className="pwa-splash__logo" src={logoUrl || danyLogo} alt="" />
        </div>
        <p className="pwa-splash__name">{brandName}</p>
        <div className="pwa-splash__progress" aria-hidden="true">
          <span
            onAnimationEnd={(event) => {
              if (event.animationName === "pwa-splash-progress") setExiting(true);
            }}
          />
        </div>
      </div>
    </div>
  );
}
