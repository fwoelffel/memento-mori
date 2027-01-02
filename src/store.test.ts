import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test, type TestContext } from "node:test";
import { formatLife } from "./life.ts";
import { browserStore, linkStore, serverStore } from "./store.ts";
import { birthday, toIso, today } from "./weeks.ts";

const demo = readFileSync(new URL("../public/demo-life.json", import.meta.url), "utf8");
const open = (answer: () => Response) => linkStore("life.json", async () => answer()).load();

/** Gives the test something of a browser, which is taken back after it. */
function lend(t: TestContext, name: string, value: unknown) {
  const real = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value, configurable: true });
  t.after(() => (real ? Object.defineProperty(globalThis, name, real) : Reflect.deleteProperty(globalThis, name)));
}
const keepIn = (t: TestContext, storage: Pick<Storage, "getItem" | "setItem">) => lend(t, "localStorage", storage);

test("the demo is a life that opens", async () => {
  const loaded = await open(() => new Response(demo));
  assert.ok(loaded?.life && loaded.life.moments.length > 50);
});

test("a link that gives no life says so", async () => {
  for (const answer of [
    () => new Response(demo, { status: 404 }),
    () => new Response("<h1>Not found</h1>"),
    () => new Response('{"version":1,"birth":"2999-01-01","moments":[]}'),
    () => new Response('{"version":1,"birth":"1991-05-14","moments":[{"text":"","start":"1990-06-20","end":"1990-06-26","category":"work"}]}'),
    () => {
      throw new TypeError("refused");
    },
  ])
    assert.deepEqual(await open(answer), { life: null, problem: "unopened" });
});

test("a life whose plate is full opens", async () => {
  const life = { birth: toIso(birthday(toIso(today()), -90)), moments: [] };
  assert.deepEqual(await open(() => new Response(formatLife(life))), { life });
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

test("a life that cannot be read is set aside before another takes its place", async (t) => {
  const kept = new Map([["memento-mori", "{oops"]]);
  keepIn(t, { getItem: (key) => kept.get(key) ?? null, setItem: (key, text) => void kept.set(key, text) });
  const store = browserStore();
  assert.deepEqual(await store.load(), { life: null, problem: "unreadable" });
  assert.equal(await store.save({ birth: "1991-05-14", moments: [] }), null);
  assert.equal(kept.get("memento-mori:unreadable"), "{oops");
});

test("a server out of reach is asked again every 5 s", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  lend(t, "document", { addEventListener() {} });
  lend(t, "addEventListener", () => {});
  let told = 0;
  const store = serverStore(async () => {
    throw new TypeError("cut");
  });
  store.watch(() => told++);
  for (const times of [1, 2]) {
    await store.load();
    t.mock.timers.tick(4_999);
    assert.equal(told, times - 1);
    t.mock.timers.tick(1);
    assert.equal(told, times);
  }
});
