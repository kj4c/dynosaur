import type {
  BlankStyle,
  ColorwayPlacement,
  InkTint,
  TeeColor,
} from "./schema";
import { BLANK_STYLES } from "./schema";

export const TEE_COLOR_SWATCHES: Record<
  TeeColor,
  { label: string; hex: string }
> = {
  white: { label: "White", hex: "#ffffff" },
  black: { label: "Black", hex: "#111111" },
  charcoal: { label: "Charcoal", hex: "#36454f" },
  cream: { label: "Cream", hex: "#f3ead7" },
  navy: { label: "Navy", hex: "#1e3a5f" },
  stone: { label: "Stone", hex: "#c4b8a5" },
  apricot: { label: "Apricot", hex: "#f3c7a4" },
  red: { label: "Red", hex: "#c4453c" },
};

export const PLACEMENT_LABELS: Record<ColorwayPlacement, string> = {
  chest: "Chest",
  center: "Center",
  back: "Back",
};

export const INK_TINT_SWATCHES: Record<
  InkTint,
  { label: string; hex: string | null }
> = {
  original: { label: "Original", hex: null },
  white: { label: "White ink", hex: "#f8f5ef" },
  black: { label: "Black ink", hex: "#1a1a1a" },
  cream: { label: "Cream ink", hex: "#efe4cc" },
  navy: { label: "Navy ink", hex: "#1b365d" },
  red: { label: "Red ink", hex: "#b42318" },
  gold: { label: "Gold ink", hex: "#c4a35a" },
};

export const BLANK_STYLE_LABELS: Record<BlankStyle, string> = {
  boxy_fit: "Boxy fit",
  cotton_tee_normal: "Cotton tee",
  snow_washed_oversized_cotton_tee: "Snow washed oversized",
};

export const BLANK_STYLE_COLORS: Record<BlankStyle, readonly TeeColor[]> = {
  boxy_fit: ["white", "black", "navy"],
  cotton_tee_normal: ["white", "apricot", "navy"],
  snow_washed_oversized_cotton_tee: ["black", "red"],
};

export const BLANK_VIEWS = ["front", "back"] as const;
export type BlankView = (typeof BLANK_VIEWS)[number];

export function isBlankStyle(value: string): value is BlankStyle {
  return (BLANK_STYLES as readonly string[]).includes(value);
}

export function isBlankView(value: string): value is BlankView {
  return (BLANK_VIEWS as readonly string[]).includes(value);
}

export function colorsForBlankStyle(style: BlankStyle): readonly TeeColor[] {
  return BLANK_STYLE_COLORS[style];
}

export function blankViewForPlacement(
  placement: ColorwayPlacement,
): BlankView {
  return placement === "back" ? "back" : "front";
}

export function blankImageUrl(
  style: BlankStyle,
  color: TeeColor,
  view: BlankView,
): string {
  return `/api/blanks/${style}/${color}/${view}`;
}
