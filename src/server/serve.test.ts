import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { formatLife, type Life, type Moment } from "../life.ts";
import { serverStore } from "../store.ts";
import { serve } from "./serve.ts";

const moment: Moment = { text: "A hike", start: "2016-06-20", end: "2016-06-26", category: "travel" };
const empty: Life = { birth: "1991-05-14", moments: [] };
const life: Life = { ...empty, moments: [moment] };

async function start(t: TestContext) {
  const folder = await mkdtemp(join(tmpdir(), "serve-"));
  await mkdir(join(folder, "data"));
  for (const name of ["assets", "fonts"]) await mkdir(join(folder, "dist", name), { recursive: true });
  await writeFile(join(folder, "dist/index.html"), "<h1>app</h1>");
  await writeFile(join(folder, "dist/assets/app-123.js"), "run()");
  await writeFile(join(folder, "dist/fonts/font.woff2"), "font");
  for (const name of ["icon.svg", "share.png"]) await writeFile(join(folder, "dist", name), "picture");
  const server = await serve({ dist: join(folder, "dist"), folder: join(folder, "data"), port: 0 });
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    await rm(folder, { recursive: true });
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  /** A page open on one device, whose network can be cut, or lose the answers alone. */
  const device = () => {
    const network = { isCut: false, isDeaf: false };
    const store = serverStore(async (path, init) => {
      if (network.isCut) throw new TypeError("cut");
      const answer = await fetch(base + String(path), init);
      if (network.isDeaf) throw new TypeError("lost");
      return answer;
    });
    return { ...store, network };
  };
  const put = (body: string, version?: string) => fetch(`${base}/api/life`, { method: "PUT", body, headers: version === undefined ? {} : { "Life-Version": version } });
  return { base, device, put, file: join(folder, "data/life.json") };
}

test("a life is kept in the file, and found on another device", async (t) => {
  const { device, file } = await start(t);
  const one = device();
  assert.deepEqual(await one.load(), { life: null });
  assert.equal(await one.save(empty), null);
  assert.equal(await one.save(life), null);
  assert.equal(await one.load(), null); // nothing new
  assert.equal(await readFile(file, "utf8"), formatLife(life));
  assert.deepEqual(await device().load(), { life });
});

test("a change made on an old life is refused, with those made on top of it", async (t) => {
  const { device } = await start(t);
  const [one, two] = [device(), device()];
  await one.load();
  await one.save(empty);
  await two.load();
  await one.save(life);
  const other: Life = { ...empty, birth: "1990-01-01" };
  // Two changes in a row, and the page reads again at the same time: none may write over the other device.
  assert.deepEqual(await Promise.all([two.save(other), two.save(other), two.load()]), ["outdated", "outdated", { life }]);
  assert.equal(await two.save({ ...life, birth: "1990-01-01" }), null);
});

test("a change made while a newer life is being read is refused", async (t) => {
  const { device } = await start(t);
  const [one, two] = [device(), device()];
  await one.load();
  await two.load();
  await one.save(life);
  assert.deepEqual(await Promise.all([two.load(), two.save(empty)]), [{ life }, "outdated"]);
  assert.deepEqual(await device().load(), { life });
});

test("without the server, a change is dropped and the last life known stays", async (t) => {
  const { device } = await start(t);
  const one = device();
  await one.load();
  await one.save(empty);
  one.network.isCut = true;
  assert.equal(await one.save(life), "dropped");
  assert.deepEqual(await one.load(), { life: empty, problem: "offline" });
  assert.equal(await one.load(), null); // already said
  one.network.isCut = false;
  assert.deepEqual(await one.load(), { life: empty });
});

test("a server that does not answer is not a life changed elsewhere", async (t) => {
  const { device } = await start(t);
  const one = device();
  await one.load();
  await one.save(empty);
  one.network.isCut = true;
  assert.deepEqual(await Promise.all([one.load(), one.save(life), one.save(life)]), [{ life: empty, problem: "offline" }, "dropped", "dropped"]);
  one.network.isCut = false;
  assert.deepEqual(await Promise.all([one.load(), one.save(life)]), [{ life: empty }, "dropped"]);
  one.network.isCut = true;
  await one.load();
  one.network.isCut = false;
  assert.equal(await one.save(life), null, "back before the page knew it: the change is kept");
  assert.deepEqual(await one.load(), { life }, "and the page is told that the server is back");
});

test("a life changed elsewhere is said so, whenever the server was out of reach", async (t) => {
  const { device } = await start(t);
  const [one, two] = [device(), device()];
  await one.load();
  await one.save(empty);
  await two.load();
  await one.save(life);
  await two.load();
  await one.save(empty);
  two.network.isCut = true;
  await two.load();
  two.network.isCut = false;
  assert.equal(await two.save(life), "outdated", "out of reach, then changed");

  await two.load();
  await one.save(life);
  const loads = [two.load(), two.load().then(() => void (two.network.isCut = true)), two.load()];
  const saved = two.save(empty);
  await Promise.all(loads);
  assert.equal(await saved, "outdated", "changed, then out of reach");
});

test("a change whose answer is lost is found again, and nobody else is blamed for it", async (t) => {
  const { device } = await start(t);
  const one = device();
  await one.load();
  await one.save(empty);
  one.network.isDeaf = true;
  assert.equal(await one.save(life), "dropped");
  assert.deepEqual(await one.load(), { life: empty, problem: "offline" });
  one.network.isDeaf = false;
  assert.equal(await one.save({ ...empty, birth: "1990-01-01" }), "dropped", "it was made without the change before");
  assert.deepEqual(await Promise.all([one.load(), one.save(empty)]), [{ life }, "dropped"]);
  assert.equal(await one.save(empty), null);
});

test("an answer that is not from this server is not an empty life", async () => {
  const proxy = serverStore(async () => new Response("", { status: 200 }));
  assert.deepEqual(await proxy.load(), { life: null, problem: "offline" });
});

test("an unreadable file is set aside before a life takes its place", async (t) => {
  const { device, file } = await start(t);
  await writeFile(file, "{oops");
  const one = device();
  assert.deepEqual(await one.load(), { life: null, problem: "unreadable" });
  await one.save(life);
  assert.equal(await readFile(file.replace("life.json", "life.unreadable.json"), "utf8"), "{oops");
  assert.equal(await readFile(file, "utf8"), formatLife(life));
});

test("a file that is not in UTF-8 is unreadable, and set aside to the byte", async (t) => {
  for (const encoding of ["utf16le", "latin1"] as const) {
    const { device, file } = await start(t);
    const content = Buffer.from(formatLife({ ...life, moments: [{ ...moment, text: "Été à la mer" }] }), encoding);
    await writeFile(file, content);
    const one = device();
    assert.deepEqual(await one.load(), { life: null, problem: "unreadable" }, encoding);
    assert.deepEqual(await readFile(file), content);
    assert.equal(await one.save(life), null);
    assert.deepEqual(await readFile(file.replace("life.json", "life.unreadable.json")), content);
  }
});

test("the server refuses what is not a life, and other sites", async (t) => {
  const { base, device, file, put } = await start(t);
  const one = device();
  await one.load();
  await one.save(life);
  const version = (await fetch(`${base}/api/life`)).headers.get("Life-Version") ?? "";
  for (const [body, from, status] of [
    [formatLife(empty), undefined, 400],
    [formatLife(empty), "none", 412],
    ["nope", version, 400],
    [" ".repeat(10_000_001), version, 413],
  ] as const)
    assert.equal((await put(body, from)).status, status);
  assert.equal(await readFile(file, "utf8"), formatLife(life));
  const asked = await fetch(`${base}/api/life`, { method: "OPTIONS", headers: { Origin: "https://example.com" } });
  assert.equal(asked.status, 405);
  assert.equal(asked.headers.get("Access-Control-Allow-Origin"), null);
});

test("the server gives the app, and nothing else", async (t) => {
  const { base } = await start(t);
  const page = await fetch(`${base}/?life=demo-life.json`);
  assert.equal(await page.text(), "<h1>app</h1>");
  assert.equal(page.headers.get("Content-Type"), "text/html; charset=utf-8");
  for (const [path, type] of [["/icon.svg", "image/svg+xml"], ["/share.png", "image/png"]]) assert.equal((await fetch(base + path)).headers.get("Content-Type"), type);
  for (const path of ["/assets/app-123.js", "/fonts/font.woff2"]) assert.match((await fetch(base + path)).headers.get("Cache-Control") ?? "", /immutable/, path);
  for (const path of ["/nowhere", "/..%2fdata/life.json", "//", "/%"]) assert.equal((await fetch(base + path)).status, 404, path);
  assert.equal((await fetch(base, { method: "POST" })).status, 405);
});
