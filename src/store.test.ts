import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test, type TestContext } from "node:test";
import { browserStore, linkStore } from "./store.ts";

const demo = readFileSync(new URL("../public/demo-life.json", import.meta.url), "utf8");
const open = (answer: () => Response) => linkStore("life.json", async () => answer()).load();

/** Gives the test a browser storage of its own. */
function keepIn(t: TestContext, storage: Pick<Storage, "getItem" | "setItem">) {
  const real = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
  t.after(() => (real ? Object.defineProperty(globalThis, "localStorage", real) : Reflect.deleteProperty(globalThis, "localStorage")));
}

test("the demo is a life that opens", async () => {
  const loaded = await open(() => new Response(demo));
  assert.ok(loaded?.life && loaded.life.moments.length > 50);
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

test("a life the browser refuses to save is not replaced by the one it had", async (t) => {
  let kept: string | null = null;
  const storage = {
    getItem: () => kept,
    setItem: (_: string, text: string) => void (kept = text),
  };
  keepIn(t, storage);

  const life = { birth: "1991-05-14", moments: [] };
  const store = browserStore();
  assert.deepEqual(await store.load(), { life: null });
  assert.equal(await store.save(life), null);
  storage.setItem = () => {
    throw new Error("full");
  };
  assert.equal(await store.save({ ...life, birth: "1992-05-14" }), "notSaved");
  assert.equal(await store.load(), null, "nothing new: the page keeps the life it has");
  kept = '{"version":1,"birth":"1993-05-14","moments":[]}'; // by another tab
  assert.deepEqual(await store.load(), { life: { birth: "1993-05-14", moments: [] } });
});

test("an empty text is no life, rather than one that cannot be read", async (t) => {
  keepIn(t, { getItem: () => "", setItem: () => {} });
  assert.deepEqual(await browserStore().load(), { life: null });
});
