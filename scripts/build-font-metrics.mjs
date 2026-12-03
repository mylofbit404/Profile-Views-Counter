#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const fontDir = process.argv[2] ?? process.env.POSER_FONT_DIR;
if (!fontDir) {
  console.error("Usage: node scripts/build-font-metrics.mjs <poser-font-directory>");
  process.exit(1);
}

const jobs = [
  { input: "DejaVuSans.svg", output: "dejavu-sans.json", name: "DejaVu Sans" },
  { input: "Verdana.svg", output: "verdana.json", name: "Verdana" },
  { input: "Verdana-Bold.svg", output: "verdana-bold.json", name: "Verdana Bold" },
];

const namedEntities = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeXml(value) {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] === "#") {
      const base = entity[1].toLowerCase() === "x" ? 16 : 10;
      const digits = base === 16 ? entity.slice(2) : entity.slice(1);
      const codePoint = Number.parseInt(digits, base);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
    }
    return namedEntities[entity.toLowerCase()] ?? match;
  });
}

function readAttribute(source, name) {
  const match = source.match(new RegExp(`${name}="([^"]*)"`));
  return match?.[1];
}

function buildMetrics(file, name) {
  const svg = fs.readFileSync(file, "utf8");
  const unitsPerEm = Number(readAttribute(svg.match(/<font-face\b[^>]*>/)?.[0] ?? "", "units-per-em"));
  const fontTag = svg.match(/<font\b[^>]*>/)?.[0] ?? "";
  const defaultAdvance = Number(readAttribute(fontTag, "horiz-adv-x") ?? "0");
  const missingTag = svg.match(/<missing-glyph\b[^>]*>/)?.[0] ?? "";
  const missingAdvance = Number(readAttribute(missingTag, "horiz-adv-x") ?? defaultAdvance);

  if (!Number.isFinite(unitsPerEm) || unitsPerEm <= 0) {
    throw new Error(`Missing units-per-em in ${file}`);
  }

  const glyphs = {};
  for (const match of svg.matchAll(/<glyph\b([^>]*)\/?>/g)) {
    const attrs = match[1];
    const unicode = readAttribute(attrs, "unicode");
    if (unicode === undefined) continue;

    const decoded = decodeXml(unicode);
    if (Array.from(decoded).length !== 1) continue;

    const advance = readAttribute(attrs, "horiz-adv-x");
    glyphs[decoded] = advance ? Number(advance) : defaultAdvance;
  }

  const em = glyphs["m"] ?? defaultAdvance;
  return {
    name,
    unitsPerEm,
    defaultAdvance,
    missingAdvance,
    em,
    glyphs,
  };
}

fs.mkdirSync("lib/badge/fonts", { recursive: true });
const summary = [];

for (const job of jobs) {
  const input = path.join(fontDir, job.input);
  const metrics = buildMetrics(input, job.name);
  const output = path.join("lib/badge/fonts", job.output);
  fs.writeFileSync(output, `${JSON.stringify(metrics)}\n`);
  summary.push({
    file: output,
    glyphs: Object.keys(metrics.glyphs).length,
    bytes: fs.statSync(output).size,
    unitsPerEm: metrics.unitsPerEm,
    em: metrics.em,
  });
}

console.log(JSON.stringify(summary, null, 2));
