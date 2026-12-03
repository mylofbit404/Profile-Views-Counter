import { readFileSync } from "node:fs";
import path from "node:path";
import { renderBadge, type BadgeStyle } from "../lib/badge/render";

type Case = {
  name: string;
  label: string;
  message: string;
  color: string;
  style: BadgeStyle;
  fixture: string;
};

const fixtureDirectory = path.join("scripts", "fixtures");

const cases: Case[] = [
  {
    name: "flat",
    label: "Profile views",
    message: "327",
    color: "00ffaa",
    style: "flat",
    fixture: "badge-flat.svg",
  },
  {
    name: "flat square",
    label: "Profile views",
    message: "327",
    color: "00ffaa",
    style: "flat-square",
    fixture: "badge-flat-square.svg",
  },
  {
    name: "plastic",
    label: "Profile views",
    message: "327",
    color: "00ffaa",
    style: "plastic",
    fixture: "badge-plastic.svg",
  },
  {
    name: "for the badge",
    label: "Profile views",
    message: "327",
    color: "00ffaa",
    style: "for-the-badge",
    fixture: "badge-for-the-badge.svg",
  },
  {
    name: "pixel",
    label: "Profile views",
    message: "327",
    color: "00ffaa",
    style: "pixel",
    fixture: "badge-pixel.svg",
  },
  {
    name: "empty label",
    label: "",
    message: "327",
    color: "007ec6",
    style: "flat",
    fixture: "badge-empty-label.svg",
  },
  {
    name: "custom label and abbreviation",
    label: "Visitors",
    message: "1.3K",
    color: "9f9f9f",
    style: "flat",
    fixture: "badge-custom.svg",
  },
];

let failures = 0;

for (const testCase of cases) {
  const generated = renderBadge({
    label: testCase.label,
    message: testCase.message,
    color: testCase.color,
    style: testCase.style,
  });
  const fixture = readFileSync(path.join(fixtureDirectory, testCase.fixture), "utf8");

  if (generated === fixture) {
    console.log(`[PASS] ${testCase.name}: byte-identical to ${testCase.fixture}`);
  } else {
    failures += 1;
    console.error(`[FAIL] ${testCase.name}: output differs from ${testCase.fixture}`);
    const generatedLines = generated.split("\n");
    const fixtureLines = fixture.split("\n");
    const limit = Math.max(generatedLines.length, fixtureLines.length);
    for (let index = 0; index < limit; index += 1) {
      if (generatedLines[index] !== fixtureLines[index]) {
        console.error(`  line ${index + 1}`);
        console.error(`  expected: ${fixtureLines[index] ?? "(missing)"}`);
        console.error(`  received: ${generatedLines[index] ?? "(missing)"}`);
        break;
      }
    }
  }
}

if (failures > 0) {
  process.exit(1);
}

console.log(`${cases.length} snapshots match.`);
