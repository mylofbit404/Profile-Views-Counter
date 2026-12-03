import { round1 } from "./format";
import { forTheBadgeBoxWidth, standardBoxWidth } from "./measure";

export const BADGE_STYLES = [
  "flat",
  "flat-square",
  "plastic",
  "for-the-badge",
  "pixel",
] as const;

export type BadgeStyle = (typeof BADGE_STYLES)[number];

export type RenderBadgeOptions = {
  label: string;
  message: string;
  color: string;
  style: BadgeStyle;
};

export function isBadgeStyle(value: string): value is BadgeStyle {
  return (BADGE_STYLES as readonly string[]).includes(value);
}

function escapeText(value: string): string {
  return value
    .replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeRawText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeRawAttribute(value: string): string {
  return escapeRawText(value).replace(/"/g, "&quot;");
}

function poserText(value: string): string {
  return value
    .replace(/--+/g, "-")
    .replace(/__/g, "\u0000")
    .replace(/_/g, " ")
    .replace(/\u0000/g, "_");
}

function prepareText(value: string): string {
  return escapeText(poserText(value));
}

function renderFlat(
  label: string,
  message: string,
  color: string,
  square: boolean,
): string {
  const vendorWidth = standardBoxWidth(label);
  const valueWidth = standardBoxWidth(message);
  const totalWidth = round1(vendorWidth + valueWidth);
  const vendorStart = round1(vendorWidth / 2) + 1;
  const valueStart = round1(vendorWidth + round1(valueWidth / 2) - 1);
  const radius = square ? 0 : 3;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20">
    <linearGradient id="b" x2="0" y2="100%">
        <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
        <stop offset="1" stop-opacity=".1"/>
    </linearGradient>
    <mask id="a">
        <rect width="${totalWidth}" height="20" rx="${radius}" fill="#fff"/>
    </mask>
    <g mask="url(#a)">
        <rect width="${vendorWidth}" height="20" fill="#555"/>
        <rect x="${vendorWidth}" width="${valueWidth}" height="20" fill="#${color}"/>
        <rect width="${totalWidth}" height="20" fill="url(#b)"/>
    </g>
    <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">
        <text x="${vendorStart}" y="15" fill="#010101" fill-opacity=".3">${label}</text>
        <text x="${vendorStart}" y="14">${label}</text>
        <text x="${valueStart}" y="15" fill="#010101" fill-opacity=".3">${message}</text>
        <text x="${valueStart}" y="14">${message}</text>
    </g>
</svg>
`;
}

function renderPlastic(label: string, message: string, color: string): string {
  const vendorWidth = standardBoxWidth(label);
  const valueWidth = standardBoxWidth(message);
  const totalWidth = round1(vendorWidth + valueWidth);
  const vendorStart = round1(vendorWidth / 2) + 1;
  const valueStart = round1(vendorWidth + round1(valueWidth / 2) - 1);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="18">
    <linearGradient id="smooth" x2="0" y2="100%">
        <stop offset="0"  stop-color="#fff" stop-opacity=".7"/>
        <stop offset=".1" stop-color="#aaa" stop-opacity=".1"/>
        <stop offset=".9" stop-color="#000" stop-opacity=".3"/>
        <stop offset="1"  stop-color="#000" stop-opacity=".5"/>
    </linearGradient>
    <rect rx="4" width="${totalWidth}" height="18" fill="#555"/>
    <rect rx="4" x="${vendorWidth}" width="${valueWidth}" height="18" fill="#${color}"/>
    <rect x="${vendorWidth}" width="4" height="18" fill="#${color}"/>
    <rect rx="4" width="${totalWidth}" height="18" fill="url(#smooth)"/>
    <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">
        <text x="${vendorStart}" y="13" fill="#010101" fill-opacity=".3">${label}</text>
        <text x="${vendorStart}" y="12">${label}</text>
        <text x="${valueStart}" y="13" fill="#010101" fill-opacity=".3">${message}</text>
        <text x="${valueStart}" y="12">${message}</text>
    </g>
</svg>
`;
}

function renderForTheBadge(label: string, message: string, color: string): string {
  const vendorText = poserText(label).toUpperCase();
  const valueText = poserText(message).toUpperCase();
  const vendorWidth = forTheBadgeBoxWidth(vendorText, false);
  const valueWidth = forTheBadgeBoxWidth(valueText, true);
  const totalWidth = vendorWidth + valueWidth;
  const vendorStart = round1(vendorWidth / 2) + 1;
  const valueStart = vendorWidth + round1(valueWidth / 2) - 1;
  const attributeLabel = escapeRawAttribute(vendorText);
  const attributeValue = escapeRawAttribute(valueText);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="28" role="img" aria-label="${attributeLabel}: ${attributeValue}">
	<title>${attributeLabel}: ${attributeValue}</title>
	<g shape-rendering="crispEdges">
		<rect width="${vendorWidth}" height="28" fill="#555"/>
		<rect x="${vendorWidth}" width="${valueWidth}" height="28" fill="#${color}"/>
	</g>
	<g fill="#fff" text-anchor="middle" text-rendering="geometricPrecision" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="10" letter-spacing="1.1">
		<text x="${vendorStart}" y="17.5" fill="#fff">${escapeRawText(vendorText)}</text>
		<text x="${valueStart}" y="17.5" fill="#fff" font-weight="bold">${escapeRawText(valueText)}</text>
	</g>
</svg>
`;
}

export function renderPixel(): string {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
}

export function renderBadge(options: RenderBadgeOptions): string {
  if (options.style === "pixel") return renderPixel();

  if (options.style === "for-the-badge") {
    return renderForTheBadge(options.label, options.message, options.color);
  }

  const label = prepareText(options.label);
  const message = prepareText(options.message);

  if (options.style === "plastic") {
    return renderPlastic(label, message, options.color);
  }
  return renderFlat(label, message, options.color, options.style === "flat-square");
}

export function renderErrorBadge(
  label: string,
  message: string,
  style: BadgeStyle,
): string {
  return renderBadge({ label, message, color: "e05d44", style });
}
