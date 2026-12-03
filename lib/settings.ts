import { normalizeColor } from "./badge/colors";
import { isValidUsername, normalizeUsername } from "./badge/format";
import { isBadgeStyle, type BadgeStyle } from "./badge/render";
import { DEFAULT_LABEL } from "./url";

export type GeneratorSettings = {
  usernames: string[];
  color: string;
  style: BadgeStyle;
  label: string;
  base: string;
  abbreviated: boolean;
};

export const DEFAULT_GENERATOR_SETTINGS: GeneratorSettings = {
  usernames: ["nashzhee404"],
  color: "00ffaa",
  style: "flat-square",
  label: DEFAULT_LABEL,
  base: "",
  abbreviated: false,
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function settingsFromSearchParams(params: SearchParams): GeneratorSettings {
  const hasUsernames = "usernames" in params || "username" in params;
  const rawUsernames = first(params.usernames) ?? first(params.username) ?? "";
  const usernames = hasUsernames
    ? [...new Set(rawUsernames.split(",").map(normalizeUsername).filter(Boolean))]
        .filter(isValidUsername)
        .slice(0, 12)
    : DEFAULT_GENERATOR_SETTINGS.usernames;

  const color = normalizeColor(first(params.color) ?? "") ?? DEFAULT_GENERATOR_SETTINGS.color;
  const styleParam = first(params.style) ?? "";
  const style = isBadgeStyle(styleParam) ? styleParam : DEFAULT_GENERATOR_SETTINGS.style;
  const label = (first(params.label) ?? DEFAULT_GENERATOR_SETTINGS.label).slice(0, 32);
  const rawBase = first(params.base) ?? "";
  const base = /^\d+$/.test(rawBase) ? rawBase : "";
  const abbreviated = ["1", "true", "yes", "on"].includes(
    (first(params.abbreviated) ?? "").toLowerCase(),
  );

  return { usernames, color, style, label, base, abbreviated };
}
