import dejavuSans from "./fonts/dejavu-sans.json";
import verdana from "./fonts/verdana.json";
import verdanaBold from "./fonts/verdana-bold.json";

type FontMetrics = {
  unitsPerEm: number;
  defaultAdvance: number;
  missingAdvance: number;
  em: number;
  glyphs: Record<string, number>;
};

const dejaVu = dejavuSans as FontMetrics;
const verdanaRegular = verdana as FontMetrics;
const verdanaBoldMetrics = verdanaBold as FontMetrics;

function textWidth(text: string, metrics: FontMetrics, size: number): number {
  let advance = 0;
  for (const character of text) {
    advance += metrics.glyphs[character] ?? metrics.missingAdvance;
  }
  return (advance / metrics.unitsPerEm) * size;
}

function forTheBadgeWidth(text: string, metrics: FontMetrics): number {
  const fontSize = 10;
  const letterSpacing = 0.1;
  let width = 0;

  for (const character of text) {
    const advance = metrics.glyphs[character];
    if (advance === undefined) continue;
    width += (advance * fontSize) / metrics.unitsPerEm;
    width += (metrics.em * letterSpacing * fontSize) / metrics.unitsPerEm;
  }

  return width;
}

export function standardTextWidth(text: string): number {
  return textWidth(text, dejaVu, 11);
}

export function standardBoxWidth(text: string): number {
  return Math.round((standardTextWidth(text) + 10) * 10) / 10;
}

export function forTheBadgeBoxWidth(text: string, bold: boolean): number {
  const metrics = bold ? verdanaBoldMetrics : verdanaRegular;
  return forTheBadgeWidth(text, metrics) + 20;
}
