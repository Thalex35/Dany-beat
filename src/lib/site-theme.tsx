import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

export type SiteTheme = {
  theme_primary: string;
  theme_secondary: string;
  theme_accent: string;
  theme_background: string;
  theme_text: string;
};

export const DEFAULT_SITE_THEME: SiteTheme = {
  theme_primary: "#F2A65A",
  theme_secondary: "#454148",
  theme_accent: "#0F6B52",
  theme_background: "#111113",
  theme_text: "#F8F8F8",
};

type ThemeVariables = CSSProperties & {
  [key: `--${string}`]: string;
};

const ThemePreviewContext = createContext<((theme: SiteTheme | null) => void) | null>(null);

export function isHexColor(value: string): boolean {
  return /^#[\da-fA-F]{6}$/.test(value);
}

export function isValidSiteTheme(theme: SiteTheme): boolean {
  return Object.values(theme).every(isHexColor);
}

function getContrastColor(hex: string): string {
  if (!isHexColor(hex)) return "#111113";

  const linearize = (value: number) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const red = linearize(Number.parseInt(hex.slice(1, 3), 16) / 255);
  const green = linearize(Number.parseInt(hex.slice(3, 5), 16) / 255);
  const blue = linearize(Number.parseInt(hex.slice(5, 7), 16) / 255);
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;

  return luminance > 0.179 ? "#111113" : "#F8F8F8";
}

export function getSiteThemeVariables(theme: SiteTheme): ThemeVariables {
  return {
    "--theme-primary": theme.theme_primary,
    "--theme-primary-foreground": getContrastColor(theme.theme_primary),
    "--theme-secondary": theme.theme_secondary,
    "--theme-secondary-foreground": getContrastColor(theme.theme_secondary),
    "--theme-accent": theme.theme_accent,
    "--theme-accent-foreground": getContrastColor(theme.theme_accent),
    "--theme-background": theme.theme_background,
    "--theme-text": theme.theme_text,
  };
}

function getSiteThemeCss(theme: SiteTheme): string {
  const variables = getSiteThemeVariables(theme);
  const declarations = Object.entries(variables)
    .map(([name, value]) => `${name}:${value}`)
    .join(";");

  return `:root{${declarations}}`;
}

export function SiteThemeProvider({ theme, children }: { theme: SiteTheme; children: ReactNode }) {
  const [previewTheme, setPreviewTheme] = useState<SiteTheme | null>(null);
  const setThemePreview = useCallback((nextTheme: SiteTheme | null) => {
    setPreviewTheme(nextTheme);
  }, []);
  const currentTheme = previewTheme ?? theme;

  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", currentTheme.theme_background);
  }, [currentTheme.theme_background]);

  return (
    <ThemePreviewContext.Provider value={setThemePreview}>
      <style>{getSiteThemeCss(currentTheme)}</style>
      <div className="site-theme-root min-h-screen bg-background text-foreground">{children}</div>
    </ThemePreviewContext.Provider>
  );
}

export function useSiteThemePreview() {
  const setThemePreview = useContext(ThemePreviewContext);
  if (!setThemePreview) throw new Error("SiteThemeProvider is required for theme previews.");
  return setThemePreview;
}
