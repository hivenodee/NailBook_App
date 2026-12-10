/**
 * PoroBook design tokens — single source of truth.
 *
 * Consumed by `tailwind.config.ts` to generate utility classes
 * (e.g. `bg-cream-50`, `text-ink-900`, `text-rust-500`, `rounded-pill`).
 *
 * Use the `tokens` const directly in TS/JS for runtime values
 * (e.g. inline styles, chart colors, canvas drawing).
 */

export const tokens = {
  colors: {
    // Palette is black, white and orange (2026-12 refresh). The scale names
    // are kept from the earlier warm palette so call sites did not change:
    // cream = white and light neutral surfaces, ink = neutral greys to
    // near-black, rust = the orange accent.
    cream: {
      50: "#FFFFFF",
      100: "#F5F5F5",
      200: "#E8E8E8",
    },
    rust: {
      50: "#FFF1E8",
      // 400 is the bright orange: decoration, and text on black. Too light
      // for white text or for text on white.
      400: "#FF6B1A",
      // 500 carries white text and reads on white (4.5:1).
      500: "#D4450C",
      600: "#B33807",
    },
    ink: {
      100: "#EFEFEF",
      200: "#E2E2E2",
      300: "#A1A1A1",
      500: "#666666",
      700: "#2E2E2E",
      900: "#0A0A0A",
    },
    success: "#4A7C59",
    warning: "#D4450C",
    error: "#A8423A",
    // Money surfaces only: positive-money data color (chart line, credit
    // amounts, the hero booked figure). Not a status color and not the
    // brand accent. Validated 5.06:1 on white, passes chart chroma floor.
    money: {
      DEFAULT: "#2E7D4A",
      deep: "#1F5A34",
    },
  },

  typography: {
    fontFamily: {
      display: '"Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
      sans: '"DM Sans", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
    },
    fontSize: {
      xs:   ["0.75rem",  { lineHeight: "1rem"     }],
      sm:   ["0.875rem", { lineHeight: "1.25rem"  }],
      base: ["1rem",     { lineHeight: "1.5rem"   }],
      lg:   ["1.125rem", { lineHeight: "1.75rem"  }],
      xl:   ["1.25rem",  { lineHeight: "1.75rem"  }],
      "2xl":["1.5rem",   { lineHeight: "2rem"     }],
      "3xl":["1.875rem", { lineHeight: "2.25rem"  }],
      "4xl":["2.25rem",  { lineHeight: "2.5rem"   }],
      "5xl":["3rem",     { lineHeight: "1.1"      }],
      "6xl":["3.75rem",  { lineHeight: "1.05"     }],
    },
    fontWeight: {
      regular:  "400",
      medium:   "500",
      semibold: "600",
      bold:     "700",
    },
  },

  spacing: {
    0:  "0",
    1:  "4px",
    2:  "8px",
    3:  "12px",
    4:  "16px",
    5:  "20px",
    6:  "24px",
    8:  "32px",
    10: "40px",
    12: "48px",
    16: "64px",
    20: "80px",
    24: "96px",
  },

  radius: {
    none: "0",
    sm:   "6px",
    md:   "14px",
    lg:   "20px",
    pill: "999px",
  },
} as const;

export type Tokens = typeof tokens;

export type CreamShade   = keyof typeof tokens.colors.cream;
export type RustShade    = keyof typeof tokens.colors.rust;
export type InkShade     = keyof typeof tokens.colors.ink;
export type StatusColor  = "success" | "warning" | "error";

export type FontFamily   = keyof typeof tokens.typography.fontFamily;
export type FontSize     = keyof typeof tokens.typography.fontSize;
export type FontWeight   = keyof typeof tokens.typography.fontWeight;

export type SpacingToken = keyof typeof tokens.spacing;
export type RadiusToken  = keyof typeof tokens.radius;
