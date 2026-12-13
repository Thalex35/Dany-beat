import { createContext, useContext, useEffect, type CSSProperties, type ReactNode } from "react";

export type SiteTheme = {
  primary_color: string;
  secondary_color: string;
  button_color: string;
  text_color: string;
  background_color: string;
  card_color: string;
  border_color: string;
  menu_color: string;
  player_color: string;
  footer_color: string;
  font_family: string;
  text_scale: string;
  button_style: string;
  border_radius: string;
};

export const DEFAULT_SITE_THEME: SiteTheme = {
  primary_color: "#F2A65A",
  secondary_color: "#454148",
  button_color: "#F2A65A",
  text_color: "#F8F8F8",
  background_color: "#111113",
  card_color: "#211F24",
  border_color: "#454148",
  menu_color: "#111113",
  player_color: "#211F24",
  footer_color: "#111113",
  font_family: "Space Grotesk",
  text_scale: "1",
  button_style: "pill",
  border_radius: "14",
};

type ThemeVariables = CSSProperties & { [key: `--${string}`]: string };

export function isHexColor(value: string): boolean {
  return /^#[\da-fA-F]{6}$/.test(value);
}

function contrastColor(hex: string): string {
  if (!isHexColor(hex)) return "#111113";
  const linearize = (channel: number) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const red = linearize(Number.parseInt(hex.slice(1, 3), 16));
  const green = linearize(Number.parseInt(hex.slice(3, 5), 16));
  const blue = linearize(Number.parseInt(hex.slice(5, 7), 16));
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? "#111113" : "#F8F8F8";
}

export function getThemeVariables(theme: SiteTheme): ThemeVariables {
  const radius = Math.max(0, Math.min(32, Number(theme.border_radius) || 14));
  return {
    "--theme-primary": theme.primary_color,
    "--theme-primary-foreground": contrastColor(theme.primary_color),
    "--theme-secondary": theme.secondary_color,
    "--theme-button": theme.button_color,
    "--theme-button-foreground": contrastColor(theme.button_color),
    "--theme-text": theme.text_color,
    "--theme-background": theme.background_color,
    "--theme-card": theme.card_color,
    "--theme-border": theme.border_color,
    "--theme-menu": theme.menu_color,
    "--theme-player": theme.player_color,
    "--theme-footer": theme.footer_color,
    "--theme-font": theme.font_family,
    "--theme-text-scale": theme.text_scale,
    "--radius": `${radius}px`,
  };
}

const ThemeContext = createContext<(theme: SiteTheme | null) => void>(() => {});

export function SiteThemeProvider({ theme, children }: { theme: SiteTheme; children: ReactNode }) {
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.menu_color);
  }, [theme.menu_color]);

  return (
    <ThemeContext.Provider value={() => {}}>
      <div className="site-theme-root min-h-screen" style={getThemeVariables(theme)}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}
