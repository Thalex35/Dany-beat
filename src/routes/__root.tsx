import { QueryClientProvider, useQuery, type QueryClient } from "@tanstack/react-query";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useMemo, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { AuthProvider } from "../lib/auth";
import { PlayerProvider } from "../lib/player";
import { PlayerBar } from "../components/site/PlayerBar";
import { PwaInstallPrompt } from "../components/site/PwaInstallPrompt";
import { PushNotificationPrompt } from "../components/site/PushNotificationPrompt";
import { PwaSplashScreen } from "../components/site/PwaSplashScreen";
import { Toaster } from "../components/ui/sonner";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { useRealtimeSync } from "../lib/realtime";
import { SiteThemeProvider, DEFAULT_SITE_THEME } from "../lib/site-theme";
import { useSettings } from "../lib/settings";
import {
  PUBLIC_CATALOGUE_CACHE_MAX_AGE,
  publicCatalogueRevisionQuery,
  shouldPersistCatalogueQuery,
} from "../lib/catalogue-cache";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page introuvable</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La page que vous cherchez n'existe pas ou a été déplacée.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Retour à l'accueil
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Cette page n'a pas pu se charger
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Une erreur est survenue de notre côté. Réessayez ou revenez à l'accueil.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Réessayer
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Retour à l'accueil
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      { name: "theme-color", content: "#101010" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Dany Beats" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { title: "Dany Beats — Instrumentales rap & trap premium" },
      {
        name: "description",
        content:
          "Écoutez et licenciez les instrumentales rap, trap et afro originales du producteur Dany Beats.",
      },
      { name: "author", content: "Dany Beats" },
      { property: "og:title", content: "Dany Beats — Instrumentales rap & trap premium" },
      {
        property: "og:description",
        content: "Écoutez et licenciez les instrumentales originales du producteur Dany Beats.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://dany-beat.vercel.app/" },
      { property: "og:image", content: "https://dany-beat.vercel.app/icons/app-icon-512.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Dany Beats — Instrumentales rap & trap premium" },
      {
        name: "twitter:description",
        content: "Écoutez et licenciez les instrumentales originales du producteur Dany Beats.",
      },
      { name: "twitter:image", content: "https://dany-beat.vercel.app/icons/app-icon-512.png" },
      { name: "twitter:site", content: "@DanyBeats" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "apple-touch-icon", href: "/icons/app-icon-192-v2.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('beforeinstallprompt', function(event) { event.preventDefault(); window.__danyBeatsDeferredInstallPrompt = event; });",
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useRealtimeSync(queryClient);
  const persister = useMemo(() => {
    if (typeof window === "undefined") return null;
    try {
      return createSyncStoragePersister({
        storage: window.localStorage,
        key: "dany-beats-public-catalogue",
        throttleTime: 1000,
      });
    } catch {
      return null;
    }
  }, []);
  const content = <RootContent />;

  return persister ? (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: PUBLIC_CATALOGUE_CACHE_MAX_AGE,
        buster: "public-catalogue-v1",
        dehydrateOptions: { shouldDehydrateQuery: shouldPersistCatalogueQuery },
      }}
    >
      {content}
    </PersistQueryClientProvider>
  ) : (
    <QueryClientProvider client={queryClient}>{content}</QueryClientProvider>
  );
}

function RootContent() {
  useQuery({ ...publicCatalogueRevisionQuery, enabled: typeof window !== "undefined" });
  const { data: settings } = useSettings();
  const theme = settings
    ? {
        primary_color: settings.primary_color ?? DEFAULT_SITE_THEME.primary_color,
        secondary_color: settings.secondary_color ?? DEFAULT_SITE_THEME.secondary_color,
        button_color: settings.button_color ?? DEFAULT_SITE_THEME.button_color,
        text_color: settings.text_color ?? DEFAULT_SITE_THEME.text_color,
        background_color: settings.background_color ?? DEFAULT_SITE_THEME.background_color,
        card_color: settings.card_color ?? DEFAULT_SITE_THEME.card_color,
        border_color: settings.border_color ?? DEFAULT_SITE_THEME.border_color,
        menu_color: settings.menu_color ?? DEFAULT_SITE_THEME.menu_color,
        player_color: settings.player_color ?? DEFAULT_SITE_THEME.player_color,
        footer_color: settings.footer_color ?? DEFAULT_SITE_THEME.footer_color,
        font_family: settings.font_family ?? DEFAULT_SITE_THEME.font_family,
        text_scale: settings.text_scale ?? DEFAULT_SITE_THEME.text_scale,
        button_style: settings.button_style ?? DEFAULT_SITE_THEME.button_style,
        border_radius: settings.border_radius ?? DEFAULT_SITE_THEME.border_radius,
      }
    : DEFAULT_SITE_THEME;

  useEffect(() => {
    if (!settings) return;
    const brandName =
      settings.site_name || settings.company_name || settings.producer_name || "Dany Beats";
    const description = settings.site_description || settings.hero_description || "";
    document.title = `${brandName} — ${settings.tagline || "Musique originale"}`;
    const setMeta = (selector: string, attribute: "content" | "href", value: string) => {
      const element = document.querySelector(selector);
      if (element) element.setAttribute(attribute, value);
    };
    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[name="author"]', "content", brandName);
    setMeta(
      'meta[property="og:title"]',
      "content",
      `${brandName} — ${settings.tagline || "Musique originale"}`,
    );
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[name="apple-mobile-web-app-title"]', "content", brandName);
  }, [settings]);

  return (
    <SiteThemeProvider theme={theme}>
      <AuthProvider>
        <PlayerProvider>
          <PwaSplashScreen />
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
          <PlayerBar />
          <Toaster position="top-center" />
          <PwaInstallPrompt />
          <PushNotificationPrompt />
        </PlayerProvider>
      </AuthProvider>
    </SiteThemeProvider>
  );
}
