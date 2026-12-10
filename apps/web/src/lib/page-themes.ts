/**
 * Page themes for a provider's public pages (profile, booking, manage, pay).
 *
 * A theme overrides the CSS variables behind the `cream-*`, `ink-*` and
 * `rust-*` Tailwind scales (see tailwind.config.ts), so every existing
 * component re-skins without knowing about themes. `classic` is the Porobook
 * default and overrides nothing.
 *
 * Roles, which every theme must keep:
 *   cream-50  page surface            cream-100/200  quiet fills and tracks
 *   ink-900   blocks, dark panels     ink-500/700    body and secondary text
 *   rust-400  bright decoration       rust-500/600   carries white text (4.5:1)
 *   heading   big section titles
 *
 * To add a theme: add an entry here. It shows up in the dashboard picker.
 */
import type { CSSProperties } from "react";

type Scale<K extends number> = Record<K, string>;

export type PageTheme = {
  key: string;
  label: string;
  description: string;
  /** Swatches for the dashboard picker: surface, block, accent. */
  swatches: [string, string, string];
  colors?: {
    cream: Scale<50 | 100 | 200>;
    rust: Scale<50 | 400 | 500 | 600>;
    ink: Scale<100 | 200 | 300 | 500 | 700 | 900>;
    heading: string;
  };
  /** Fills for the "Before your appointment" cards, in order. */
  tints: [string, string, string, string];
  /** Stylist's first name set in the script face. */
  scriptName: boolean;
};

export const PAGE_THEMES: Record<string, PageTheme> = {
  classic: {
    key: "classic",
    label: "Classic",
    description: "Black, white and orange.",
    swatches: ["#FFFFFF", "#0A0A0A", "#FF6B1A"],
    tints: ["#FFFFFF", "#FFF1E8", "#EFEFEF", "#F5F5F5"],
    scriptName: false,
  },
  blush: {
    key: "blush",
    label: "Blush",
    description: "Soft blush, charcoal and pink.",
    swatches: ["#FBF3EE", "#2E2E2E", "#FFB8E2"],
    colors: {
      cream: { 50: "#FBF3EE", 100: "#F4E8E1", 200: "#E9D9D0" },
      // 400 is the pink display color. 500/600 are charcoal so buttons and
      // links stay readable; pink never carries text.
      rust: { 50: "#FDE2FA", 400: "#FFB8E2", 500: "#2E2E2E", 600: "#161616" },
      ink: {
        100: "#F1E6E0",
        200: "#E4D6CF",
        300: "#A59BA6",
        500: "#6E6470",
        700: "#453D47",
        900: "#2E2E2E",
      },
      heading: "#331C3C",
    },
    tints: ["#FFFFFF", "#FDE2FA", "#CFC4B7", "#DEE0A3"],
    scriptName: true,
  },
};

export const DEFAULT_PAGE_THEME = "classic";

export function getPageTheme(key: string | null | undefined): PageTheme {
  return PAGE_THEMES[key ?? DEFAULT_PAGE_THEME] ?? PAGE_THEMES[DEFAULT_PAGE_THEME];
}

/** "#FBF3EE" -> "251 243 238", the form the Tailwind color vars expect. */
export function hexToChannels(hex: string): string {
  const h = hex.replace("#", "");
  const n = parseInt(h, 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** Inline style that applies a theme to everything inside the element. */
export function pageThemeStyle(key: string | null | undefined): CSSProperties {
  const theme = getPageTheme(key);
  const vars: Record<string, string> = {};
  theme.tints.forEach((t, i) => {
    vars[`--tint-${i + 1}`] = t;
  });
  if (theme.colors) {
    for (const scale of ["cream", "rust", "ink"] as const) {
      for (const [step, hex] of Object.entries(theme.colors[scale])) {
        vars[`--c-${scale}-${step}`] = hexToChannels(hex);
      }
    }
    vars["--c-heading"] = hexToChannels(theme.colors.heading);
    // Legacy vars some older components still read.
    vars["--bg-base"] = theme.colors.cream[50];
    vars["--bg-card"] = theme.colors.cream[50];
    vars["--bg-border"] = theme.colors.ink[200];
    vars["--bg-muted"] = theme.colors.cream[200];
    vars["--text-primary"] = theme.colors.ink[900];
    vars["--text-secondary"] = theme.colors.ink[500];
  }
  return vars as CSSProperties;
}
