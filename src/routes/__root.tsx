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
import { PwaSplashScreen } from "../components/site/PwaSplashScreen";
import { Toaster } from "../components/ui/sonner";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { useRealtimeSync } from "../lib/realtime";
import { SiteThemeProvider, DEFAULT_SITE_THEME, type SiteTheme } from "../lib/site-theme";
import { settingsQuery, type SiteSettingsData } from "../lib/settings";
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
  loader: async ({ context }) => {
    try {
      return await context.queryClient.ensureQueryData(settingsQuery);
    } catch (error) {
      console.error("[Site theme] Impossible de charger les paramètres.", error);
      return null;
    }
  },
  head: ({ loaderData }) => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      },
      {
        name: "theme-color",
        content: loaderData?.theme_background ?? DEFAULT_SITE_THEME.theme_background,
      },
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
  const initialSettings = Route.useLoaderData();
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
  const content = <RootContent initialSettings={initialSettings} />;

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

function RootContent({ initialSettings }: { initialSettings: SiteSettingsData | null }) {
  useQuery({ ...publicCatalogueRevisionQuery, enabled: typeof window !== "undefined" });
  const settings = useQuery({
    ...settingsQuery,
    initialData: initialSettings ?? undefined,
  });
  const theme: SiteTheme = {
    theme_primary: settings.data?.theme_primary ?? DEFAULT_SITE_THEME.theme_primary,
    theme_secondary: settings.data?.theme_secondary ?? DEFAULT_SITE_THEME.theme_secondary,
    theme_accent: settings.data?.theme_accent ?? DEFAULT_SITE_THEME.theme_accent,
    theme_background: settings.data?.theme_background ?? DEFAULT_SITE_THEME.theme_background,
    theme_text: settings.data?.theme_text ?? DEFAULT_SITE_THEME.theme_text,
  };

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
        </PlayerProvider>
      </AuthProvider>
    </SiteThemeProvider>
  );
}
