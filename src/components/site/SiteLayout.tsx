import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Header } from "@/components/site/Header";
import { BeatAssistant } from "@/components/site/BeatAssistant";
import { usePlayer } from "@/lib/player";
import { useSettings } from "@/lib/settings";

function Footer() {
  const { data: settings } = useSettings();
  const brandName =
    settings?.site_name || settings?.company_name || settings?.producer_name || "Dany Beats";
  const tagline = settings?.tagline || "Des sons qui donnent une direction à vos idées.";
  const description =
    settings?.site_description ||
    "Instrumentales originales, licences claires et contact direct avec le producteur.";
  const socials = [
    { url: settings?.instagram_url, label: "Instagram" },
    { url: settings?.youtube_url, label: "YouTube" },
    { url: settings?.tiktok_url, label: "TikTok" },
  ].filter((s) => !!s.url);

  return (
    <footer className="site-footer mt-24 px-5 py-12 sm:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 border-b border-border pb-12 md:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <p className="eyebrow text-primary">{brandName}</p>
          <p className="font-display mt-3 max-w-sm text-3xl font-semibold tracking-tight">
            {tagline}
          </p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        <div>
          <p className="eyebrow">Navigation</p>
          <nav className="mt-4 grid gap-3 text-sm text-muted-foreground">
            <Link to="/" className="premium-link footer-link">
              Accueil
            </Link>
            <Link to="/beats" className="premium-link footer-link">
              Catalogue
            </Link>
            <Link to="/about" className="premium-link footer-link">
              À propos
            </Link>
            <Link to="/contact" className="premium-link footer-link">
              Contact
            </Link>
          </nav>
        </div>
        <div>
          <p className="eyebrow">Parlons musique</p>
          <div className="mt-4 grid gap-3 text-sm text-muted-foreground">
            {settings?.contact_email ? (
              <a href={`mailto:${settings.contact_email}`} className="premium-link footer-link">
                {settings.contact_email}
              </a>
            ) : (
              <span>hello@danybeats.com</span>
            )}
            <a
              href={
                settings?.whatsapp_number ? `tel:${settings.whatsapp_number}` : "tel:+212600000000"
              }
              className="premium-link footer-link"
            >
              {settings?.whatsapp_number || "+212 6 00 00 00 00"}
            </a>
            <div className="flex flex-wrap gap-4 pt-2">
              {socials.length ? (
                socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.url!}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="premium-link footer-link"
                  >
                    {s.label}
                  </a>
                ))
              ) : (
                <>
                  <a href="#" className="premium-link footer-link">
                    YouTube
                  </a>
                  <a href="#" className="premium-link footer-link">
                    TikTok
                  </a>
                  <a href="#" className="premium-link footer-link">
                    Facebook
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-3 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-sm tracking-tighter uppercase">{brandName}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            © {new Date().getFullYear()} — Instrumentales originales, sous licence pour les
            artistes.
          </p>
        </div>
        <span>
          © {new Date().getFullYear()} {brandName}. Tous droits réservés.
        </span>
      </div>
    </footer>
  );
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const { current } = usePlayer();
  const bottomPadding = current
    ? current.mediaSource === "youtube"
      ? "pb-[24rem] lg:pb-[22rem]"
      : "pb-36 lg:pb-28"
    : "pb-10";
  return (
    <div className={`flex min-h-screen flex-col ${bottomPadding}`}>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <BeatAssistant />
    </div>
  );
}
