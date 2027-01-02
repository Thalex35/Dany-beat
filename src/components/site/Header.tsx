import { Link } from "@tanstack/react-router";
import { Download, Heart, Menu, ShoppingCart, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { NotificationCenter } from "@/components/site/NotificationCenter";
import { useAuth } from "@/lib/auth";
import { useCartIds } from "@/lib/realtime";
import { useSettings } from "@/lib/settings";
import danyLogo from "@/assets/danyLogo.png";
import { useSignedUrl } from "@/lib/media";
import {
  hasInstalledRelatedPwa,
  INSTALL_STATE_EVENT,
  isPwaInstalled,
  markPwaInstalled,
  OPEN_INSTALL_EVENT,
  PWA_INSTALLED_KEY,
} from "@/lib/pwa-install";

const links = [
  { to: "/", label: "Accueil" },
  { to: "/beats", label: "Beats" },
  { to: "/about", label: "À propos" },
  { to: "/contact", label: "Contact" },
] as const;

function openInstallPrompt() {
  window.dispatchEvent(new Event(OPEN_INSTALL_EVENT));
}

export function Header() {
  const [open, setOpen] = useState(false);
  const [installed, setInstalled] = useState<boolean | null>(null);
  const { user, isAdmin, profile } = useAuth();
  const { data: settings } = useSettings();
  const { data: cartIds } = useCartIds();
  const cartCount = cartIds?.length ?? 0;
  const { data: logoUrl } = useSignedUrl("site-assets", settings?.logo_path);
  const brandName = settings?.site_name || settings?.producer_name || "Dany Beats";

  useEffect(() => {
    let active = true;
    const onInstallStateChange = (event: Event) => {
      setInstalled((event as CustomEvent<boolean>).detail);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === PWA_INSTALLED_KEY && event.newValue === "true") setInstalled(true);
    };

    window.addEventListener(INSTALL_STATE_EVENT, onInstallStateChange);
    window.addEventListener("storage", onStorage);
    if (isPwaInstalled()) {
      setInstalled(true);
    } else {
      void hasInstalledRelatedPwa().then((alreadyInstalled) => {
        if (!active) return;
        if (alreadyInstalled) markPwaInstalled();
        else setInstalled(false);
      });
    }

    return () => {
      active = false;
      window.removeEventListener(INSTALL_STATE_EVENT, onInstallStateChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return (
    <header className="site-header sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
        <Link
          to="/"
          className="site-brand inline-flex items-center"
          aria-label={`${brandName} — Accueil`}
        >
          <img
            src={logoUrl || danyLogo}
            alt={brandName}
            className="size-16 object-contain"
            width={64}
            height={64}
          />
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="site-nav-link text-sm"
              activeProps={{ className: "site-nav-link is-active text-sm" }}
              activeOptions={{ exact: l.to === "/" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <NotificationCenter />
          {installed === false ? (
            <Button variant="ghost" size="sm" onClick={openInstallPrompt}>
              <Download />
              Installer
            </Button>
          ) : null}
          {isAdmin ? (
            <Button asChild variant="ghost" size="sm">
              <Link to="/admin">Administration</Link>
            </Button>
          ) : null}
          {user ? (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/profile" hash="favorites" aria-label="Voir mes favoris">
                  <Heart />
                  Favoris
                </Link>
              </Button>
              <Button asChild variant="surface" size="sm">
                <Link to="/profile">{profile?.display_name ?? "Mon compte"}</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/profile" hash="cart" aria-label="Voir le panier">
                  <ShoppingCart />
                  Panier
                  {cartCount > 0 ? (
                    <span className="ml-1 grid size-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                      {cartCount}
                    </span>
                  ) : null}
                </Link>
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link to="/auth">Connexion</Link>
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <NotificationCenter />
          <button
            className="button-contour grid size-9 place-items-center rounded-full ring-1 ring-border"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-border bg-background px-5 py-4 md:hidden">
          <nav aria-label="Navigation mobile" className="flex flex-col gap-1">
            {installed === false ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openInstallPrompt();
                }}
                className="site-mobile-link flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-primary"
              >
                <Download className="size-4" aria-hidden="true" />
                Installer DANY BEATS
              </button>
            ) : null}
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setOpen(false)}
                className="site-mobile-link rounded-xl px-3 py-2.5 text-sm text-muted-foreground"
                activeProps={{
                  className: "site-mobile-link is-active rounded-xl px-3 py-2.5 text-sm",
                }}
                activeOptions={{ exact: l.to === "/" }}
              >
                {l.label}
              </Link>
            ))}
            {isAdmin ? (
              <Link
                to="/admin"
                onClick={() => setOpen(false)}
                className="site-mobile-link rounded-xl px-3 py-2.5 text-sm text-muted-foreground"
                activeProps={{
                  className: "site-mobile-link is-active rounded-xl px-3 py-2.5 text-sm",
                }}
              >
                Administration
              </Link>
            ) : null}
            {user ? (
              <>
                <Link
                  to="/profile"
                  hash="favorites"
                  onClick={() => setOpen(false)}
                  className="site-mobile-link flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted-foreground"
                  activeProps={{
                    className:
                      "site-mobile-link is-active flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm",
                  }}
                >
                  <Heart className="size-4" aria-hidden="true" />
                  Favoris
                </Link>
                <Link
                  to="/profile"
                  onClick={() => setOpen(false)}
                  className="site-mobile-link rounded-xl px-3 py-2.5 text-sm text-muted-foreground"
                  activeProps={{
                    className: "site-mobile-link is-active rounded-xl px-3 py-2.5 text-sm",
                  }}
                >
                  Mon compte
                </Link>
                <Link
                  to="/profile"
                  hash="cart"
                  onClick={() => setOpen(false)}
                  className="site-mobile-link flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-muted-foreground"
                  activeProps={{
                    className:
                      "site-mobile-link is-active flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm",
                  }}
                >
                  <ShoppingCart className="size-4" aria-hidden="true" />
                  Panier
                  {cartCount > 0 ? (
                    <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                      {cartCount}
                    </span>
                  ) : null}
                </Link>
              </>
            ) : (
              <Link
                to="/auth"
                onClick={() => setOpen(false)}
                className="button-contour mt-2 rounded-full bg-primary px-4 py-2.5 text-center text-sm font-medium text-primary-foreground"
              >
                Connexion
              </Link>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
