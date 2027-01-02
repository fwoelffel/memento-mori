import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { WORDS as ASH } from "./styles/ash/words.ts";
import { WORDS as BRICKS } from "./styles/bricks/words.ts";
import { WEEKS } from "./weeks.ts";
import { WORDS } from "./words.ts";

const spoken = [BRICKS, ASH].map((style) => ({ en: { ...WORDS.en, ...style.en }, fr: { ...WORDS.fr, ...style.fr } }));
const [{ en, fr }, ash] = spoken;

test("the plate is told in words, for one as for many", () => {
  assert.equal(en.plate(1, 1), "The plate. 1 week lived. 1 moment.");
  assert.equal(en.plate(1853, 411), "The plate. 1,853 weeks lived. 411 moments.");
  assert.equal(fr.plate(0, 2), "La plaque. 0 semaine vécue. 2 moments.");
});

test("the sheet counts what is left, without the week that burns", () => {
  assert.equal(ash.en.lived(1853), "1,853 weeks in ashes.\n2,826 still white.");
  assert.equal(ash.en.lived(WEEKS - 2), "4,678 weeks in ashes.\n1 still white.");
  assert.equal(ash.fr.lived(WEEKS - 1), "4\u202f679 semaines en cendre.\nLa dernière brûle.");
  assert.equal(ash.en.lived(WEEKS), "Ninety years, all in ashes.");
});

test("in French, no punctuation mark can start a line", () => {
  for (const [key, text] of spoken.flatMap(({ fr }) => Object.entries(fr))) {
    const written = typeof text === "function" ? (text as (...values: number[]) => string)(2, 2) : JSON.stringify(text);
    assert.doesNotMatch(written, / [:;?!]/, key);
  }
});

test("every text the page asks for exists in every language", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const keys = [...page.matchAll(/data-t="(\w+)"/g)].map((match) => match[1]);
  assert.ok(keys.length > 5);
  for (const words of spoken.flatMap(({ en, fr }) => [en, fr])) for (const key of keys) assert.equal(typeof words[key as keyof typeof words], "string", key);
});
