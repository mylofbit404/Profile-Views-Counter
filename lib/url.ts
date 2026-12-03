import type { BadgeStyle } from "./badge/render";

export const DEFAULT_LABEL = "Profile views";

export type BadgeSettings = {
  color: string;
  style: BadgeStyle;
  label: string;
  base: number;
  abbreviated: boolean;
};

export type BadgeQuery = BadgeSettings & {
  username: string;
};

export function badgeQueryString(
  query: BadgeQuery,
  options: { preview?: boolean; version?: number } = {},
): string {
  const params = new URLSearchParams();
  params.set("username", query.username);
  params.set("color", query.color);
  params.set("style", query.style);

  if (query.label !== DEFAULT_LABEL) {
    params.set("label", query.label);
  }
  if (query.base > 0) {
    params.set("base", String(query.base));
  }
  if (query.abbreviated) {
    params.set("abbreviated", "true");
  }
  if (options.preview) {
    params.set("preview", "1");
  }
  if (options.version !== undefined) {
    params.set("v", String(options.version));
  }

  return params.toString();
}

export function publicBadgeUrl(origin: string, query: BadgeQuery): string {
  return `${origin}/ghpvc?${badgeQueryString(query)}`;
}

export function previewBadgeUrl(query: BadgeQuery, version: number): string {
  return `/ghpvc?${badgeQueryString(query, { preview: true, version })}`;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeMarkdownLabel(value: string): string {
  return value.replace(/([\\[\]])/g, "\\$1");
}

export function htmlEmbed(url: string, alt: string): string {
  return `<img src="${escapeAttribute(url)}" alt="${escapeAttribute(alt)}" />`;
}

export function markdownEmbed(url: string, alt: string): string {
  return `![${escapeMarkdownLabel(alt)}](${url})`;
}
