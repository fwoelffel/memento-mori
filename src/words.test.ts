import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { WORDS } from "./words.ts";

test("every text the page asks for exists in every language", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const keys = [...page.matchAll(/data-t="(\w+)"/g)].map((match) => match[1]);
  assert.ok(keys.length > 5);
  for (const words of Object.values(WORDS)) for (const key of keys) assert.equal(typeof words[key as keyof typeof words], "string", key);
});
