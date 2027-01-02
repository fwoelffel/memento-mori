import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { WORDS } from "./words.ts";

test("the plate is told in words, for one as for many", () => {
  assert.equal(WORDS.en.plate(1, 1), "The plate. 1 week lived. 1 moment.");
  assert.equal(WORDS.en.plate(1853, 411), "The plate. 1,853 weeks lived. 411 moments.");
  assert.equal(WORDS.fr.plate(0, 2), "La plaque. 0 semaine vécue. 2 moments.");
});

test("in French, no punctuation mark can start a line", () => {
  for (const [key, text] of Object.entries(WORDS.fr)) {
    const written = typeof text === "function" ? (text as (...values: number[]) => string)(2, 2) : JSON.stringify(text);
    assert.doesNotMatch(written, / [:;?!]/, key);
  }
});

test("every text the page asks for exists in every language", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const keys = [...page.matchAll(/data-t="(\w+)"/g)].map((match) => match[1]);
  assert.ok(keys.length > 5);
  for (const words of Object.values(WORDS)) for (const key of keys) assert.equal(typeof words[key as keyof typeof words], "string", key);
});
