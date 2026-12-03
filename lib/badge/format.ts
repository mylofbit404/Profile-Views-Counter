const ABBREVIATIONS = ["", "K", "M", "B", "T", "Qa", "Qi"];

export const USERNAME_PATTERN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
export const USERNAME_ERROR =
  "Username may only contain alphanumeric characters or single hyphens, and cannot begin or end with a hyphen.";

export function normalizeUsername(value: string): string {
  return value.trim().replace(/^@/, "").toLowerCase();
}

export function isValidUsername(value: string): boolean {
  return USERNAME_PATTERN.test(value);
}

export function usernameError(value: string): string | null {
  if (value.length === 0) return null;
  if (value.length > 39) {
    return `Expected a value to contain at most 39 characters. Got: "${value}"`;
  }
  if (!USERNAME_PATTERN.test(value)) return USERNAME_ERROR;
  return null;
}

export function parseUsernameList(value: string): string[] {
  return value
    .split(/[\s,]+/)
    .map(normalizeUsername)
    .filter(Boolean);
}

export function formatCount(value: number, abbreviated: boolean): string {
  if (abbreviated) {
    let scaled = value;
    let index = 0;
    while (scaled >= 1000 && index < ABBREVIATIONS.length - 1) {
      scaled /= 1000;
      index += 1;
    }
    return `${phpRound(scaled, 1)}${ABBREVIATIONS[index]}`;
  }

  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function phpRound(value: number, precision = 0): number {
  const factor = 10 ** precision;
  const abs = Math.abs(value);
  return (Math.sign(value) * Math.round((abs + Number.EPSILON) * factor)) / factor;
}

export function round1(value: number): number {
  return phpRound(value, 1);
}

export function parseBase(value: string): { value: number; error: string | null } {
  if (value === "") return { value: 0, error: null };
  if (!/^\d+$/.test(value)) {
    return { value: 0, error: "The base count must only contain digits" };
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    return { value: 0, error: "The maximum number of views has been reached" };
  }
  return { value: parsed, error: null };
}
