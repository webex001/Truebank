import { createTheme } from "@mui/material/styles";
import type {} from "@mui/x-charts/themeAugmentation";

/*
 * Truebank design tokens, built on top of MUI rather than around it.
 *
 * Custom tokens are added through MUI's module augmentation, so they're
 * type-checked everywhere `theme` is used, just like built-in ones:
 *   - palette.money.in / palette.money.out: colours for credits and debits
 *   - typography variant "amount": tabular numbers so columns of money line up
 *
 * Colour pairs were chosen to meet WCAG 2.2 AA contrast (4.5:1 for text).
 *
 * Design direction ("calm ledger"): paper-white surfaces on cool grey, with
 * deep navy as the single brand accent. Every other colour carries meaning
 * (green = money in, amber = pending, red = a problem) and is never decorative.
 * The navy-to-teal gradient is kept for the two brand moments: the sign-in
 * panel and the balance hero. One corner radius, one chip style, one
 * progress-bar style and one table style are set here, so every screen matches.
 */

declare module "@mui/material/styles" {
  interface Palette {
    money: { in: string; out: string };
  }
  interface PaletteOptions {
    money?: { in: string; out: string };
  }
  interface TypographyVariants {
    amount: React.CSSProperties;
  }
  interface TypographyVariantsOptions {
    amount?: React.CSSProperties;
  }
}

declare module "@mui/material/Typography" {
  interface TypographyPropsVariantOverrides {
    amount: true;
  }
}

const border = "#DDE3E9";

export const theme = createTheme({
  palette: {
    primary: {
      main: "#0B3D5C",
      light: "#2A6A90",
      dark: "#062A40",
      contrastText: "#FFFFFF",
    },
    secondary: { main: "#0E7C66", contrastText: "#FFFFFF" },
    success: { main: "#0B7A43" },
    error: { main: "#B3261E" },
    warning: { main: "#8A5300" },
    background: { default: "#F4F6F8", paper: "#FFFFFF" },
    text: { primary: "#14202B", secondary: "#4A5866" },
    divider: border,
    money: { in: "#0B7A43", out: "#14202B" },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily:
      '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    h1: { fontSize: "1.75rem", fontWeight: 700, letterSpacing: "-0.02em" },
    h2: { fontSize: "1.2rem", fontWeight: 600, letterSpacing: "-0.01em" },
    h3: { fontSize: "1rem", fontWeight: 600 },
    button: { textTransform: "none", fontWeight: 600 },
    amount: { fontVariantNumeric: "tabular-nums", fontWeight: 600 },
  },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiCard: {
      defaultProps: { variant: "outlined" },
      styleOverrides: { root: { borderColor: border } },
    },
    MuiTextField: { defaultProps: { fullWidth: true } },
    MuiLink: { defaultProps: { underline: "always" } },
    MuiTableCell: {
      styleOverrides: {
        head: { fontWeight: 600, color: "#4A5866", fontSize: "0.8125rem" },
        // Sticky headers would otherwise take the page grey: every table header is white.
        stickyHeader: { backgroundColor: "#FFFFFF" },
      },
    },
    // One progress-bar style everywhere: a light track, so the filled part is what you see.
    MuiLinearProgress: {
      styleOverrides: {
        root: { height: 8, borderRadius: 4, backgroundColor: border },
        bar: { borderRadius: 4 },
      },
    },
    // One chip style: outlined and quiet. Colour is added only when the status needs attention.
    MuiChip: {
      defaultProps: { variant: "outlined" },
      styleOverrides: {
        sizeSmall: { height: 22, fontSize: "0.75rem", fontWeight: 600 },
        iconSmall: { fontSize: 14 },
      },
    },
    MuiTypography: { defaultProps: { variantMapping: { amount: "span" } } },
  },
});
