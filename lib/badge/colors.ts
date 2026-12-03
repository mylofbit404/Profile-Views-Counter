export type NamedColor = {
  name: string;
  hex: string;
};

export const NAMED_COLORS: Record<string, string> = {
  brightgreen: "44cc11",
  green: "97ca00",
  yellowgreen: "a4a61d",
  yellow: "dfb317",
  orange: "fe7d37",
  red: "e05d44",
  blue: "007ec6",
  lightgray: "9f9f9f",
  lightgrey: "9f9f9f",
  gray: "555555",
  grey: "555555",
  blueviolet: "8a2be2",
  success: "97ca00",
  important: "fe7d37",
  critical: "e05d44",
  informational: "007ec6",
  inactive: "9f9f9f",
};

export const COLOR_PRESETS: NamedColor[] = [
  { name: "Bright green", hex: "44cc11" },
  { name: "Green", hex: "97ca00" },
  { name: "Yellow green", hex: "a4a61d" },
  { name: "Yellow", hex: "dfb317" },
  { name: "Orange", hex: "fe7d37" },
  { name: "Red", hex: "e05d44" },
  { name: "Blue", hex: "007ec6" },
  { name: "Grey", hex: "555555" },
  { name: "Light grey", hex: "9f9f9f" },
  { name: "Blue violet", hex: "8a2be2" },
  { name: "Pink", hex: "ff69b4" },
  { name: "Mint", hex: "00ffaa" },
];

export function normalizeColor(value: string): string | null {
  const trimmed = value.trim();
  const named = NAMED_COLORS[trimmed];
  let hex = named ?? trimmed.replace(/^#/, "");

  if (/^[0-9a-f]{3}$/i.test(hex)) {
    hex = hex
      .split("")
      .map((character) => character + character)
      .join("");
  }

  return /^[0-9a-f]{6}$/i.test(hex) ? hex : null;
}

export function isHexColor(value: string): boolean {
  return normalizeColor(value) !== null;
}
