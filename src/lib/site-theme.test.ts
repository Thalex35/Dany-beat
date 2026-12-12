import { describe, expect, it } from "vitest";

import {
  DEFAULT_SITE_THEME,
  getSiteThemeVariables,
  isHexColor,
  isValidSiteTheme,
} from "./site-theme";

describe("site theme colors", () => {
  it("accepts six-digit hex colors and rejects other formats", () => {
    expect(isHexColor("#8B5CF6")).toBe(true);
    expect(isHexColor("#8b5cf6")).toBe(true);
    expect(isHexColor("#8B5")).toBe(false);
    expect(isHexColor("8B5CF6")).toBe(false);
    expect(isHexColor("#GG5CF6")).toBe(false);
  });

  it("rejects a palette containing an invalid color", () => {
    expect(isValidSiteTheme(DEFAULT_SITE_THEME)).toBe(true);
    expect(isValidSiteTheme({ ...DEFAULT_SITE_THEME, theme_text: "#xyzxyz" })).toBe(false);
  });

  it("derives readable foregrounds for customized primary and accent colors", () => {
    const variables = getSiteThemeVariables({
      ...DEFAULT_SITE_THEME,
      theme_primary: "#FFFFFF",
      theme_secondary: "#808080",
      theme_accent: "#000000",
    });

    expect(variables["--theme-primary-foreground"]).toBe("#111113");
    expect(variables["--theme-secondary-foreground"]).toBe("#111113");
    expect(variables["--theme-accent-foreground"]).toBe("#F8F8F8");
  });
});
