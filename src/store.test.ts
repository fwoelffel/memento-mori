import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { linkStore } from "./store.ts";

const demo = readFileSync(new URL("../public/demo-life.json", import.meta.url), "utf8");
const open = (answer: () => Response) => linkStore("life.json", async () => answer()).load();

test("the demo is a life that opens", async () => {
  const { life, problem } = await open(() => new Response(demo));
  assert.equal(problem, undefined);
  assert.ok(life && life.moments.length > 50);
});

test("a link that gives no life says so", async () => {
  for (const answer of [
    () => new Response(demo, { status: 404 }),
    () => new Response("<h1>Not found</h1>"),
    () => new Response('{"version":1,"birth":"2999-01-01","moments":[]}'),
    () => {
      throw new TypeError("refused");
    },
  ])
    assert.deepEqual(await open(answer), { life: null, problem: "unopened" });
});
