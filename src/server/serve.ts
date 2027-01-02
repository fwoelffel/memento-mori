import { isUtf8 } from "node:buffer";
import { createHash } from "node:crypto";
import { access, constants, open, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { formatLife, parseLife } from "../life.ts";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
const MAX_BYTES = 10_000_000; // tens of thousands of moments: past it, every change is refused

/** The built app, by path. Read once: no path that comes from a request ever reaches the disk. */
async function readApp(dist: string) {
  const files = (await readdir(dist, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile());
  const app = new Map(
    await Promise.all(
      files.map(async ({ parentPath, name }) => {
        const path = `/${relative(dist, join(parentPath, name)).split(sep).join("/")}`;
        const headers = {
          "Content-Type": TYPES[extname(name)] ?? "application/octet-stream",
          // Browsers never ask for these again: Vite names /assets/ after their content, and a font that changes needs a new name.
          "Cache-Control": /^\/(assets|fonts)\//.test(path) ? "public, max-age=31536000, immutable" : "no-cache",
          "Content-Security-Policy": "frame-ancestors 'none'",
          "X-Content-Type-Options": "nosniff",
        };
        return [path, { headers, body: await readFile(join(parentPath, name)) }] as const;
      }),
    ),
  );
  const index = app.get("/index.html");
  if (!index) throw new Error(`No app in ${dist}: run "npm run build:server" first.`);
  return app.set("/", index);
}

const versionOf = (content: string | Buffer) => createHash("sha256").update(content).digest("hex");

/** `life.json` in this folder. Its version comes from its content, so that a change made by hand is seen. */
function lifeFile(folder: string) {
  const path = join(folder, "life.json");
  let last: Promise<unknown> = Promise.resolve();

  /** An empty text, of version "none", when there is no life yet. What is not in UTF-8 is no life either: read all the same, its accents would be lost for good. */
  async function read() {
    try {
      const content = await readFile(path);
      return { content, text: isUtf8(content) ? content.toString() : "not in UTF-8", version: versionOf(content) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return { content: "", text: "", version: "none" };
    }
  }
  async function replace(text: string, from: string) {
    const old = await read();
    if (old.version !== from) return { isWritten: false, version: old.version };
    if (old.text && !parseLife(old.text)) await writeFile(join(folder, "life.unreadable.json"), old.content);
    // A rename is all or nothing: a crash leaves the old life or the new one, never a mix.
    const file = await open(`${path}.tmp`, "w");
    try {
      await file.writeFile(text);
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(`${path}.tmp`, path);
    return { isWritten: true, version: versionOf(text) };
  }
  return {
    read,
    /** Replaces the version `from`, and no other. */
    write(text: string, from: string) {
      const result = last.then(() => replace(text, from));
      last = result.catch(() => {}); // one at a time, whatever became of the one before
      return result;
    },
  };
}

/** Null when it is too long. The rest is then read and dropped: closing would look like a network failure. */
async function bodyOf(request: IncomingMessage): Promise<string | null> {
  let chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BYTES) chunks = [];
    else chunks.push(chunk);
  }
  return size > MAX_BYTES ? null : Buffer.concat(chunks).toString();
}

/**
 * Reads and replaces the life of this folder. Every answer has a `Life-Version`, unless the file cannot be read:
 * without it, the page knows that it is not talking to this server. As a custom header, it also keeps other sites from writing.
 */
function lifeApi(folder: string) {
  const file = lifeFile(folder);
  return async (request: IncomingMessage, response: ServerResponse) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    const send = (status: number, version: string, body?: string) => void response.writeHead(status, { "Life-Version": version }).end(body);
    try {
      const { text, version } = await file.read();
      if (request.method === "GET") {
        response.setHeader("Content-Type", TYPES[".json"]);
        return send(200, version, text);
      }
      if (request.method !== "PUT") {
        response.setHeader("Allow", "GET, PUT");
        return send(405, version);
      }
      const from = request.headers["life-version"];
      if (typeof from !== "string") return send(400, version);
      const body = await bodyOf(request);
      if (body === null) return send(413, version);
      const life = parseLife(body);
      if (!life) return send(400, version);
      const result = await file.write(formatLife(life), from);
      send(result.isWritten ? 204 : 412, result.version);
    } catch (error) {
      console.error("The life could not be read or written:", error);
      response.writeHead(500).end();
    }
  };
}

type Options = { dist: string; folder: string; port: number };

export async function serve({ dist, folder, port }: Options): Promise<Server> {
  const app = await readApp(dist);
  const api = lifeApi(folder);

  await access(folder, constants.R_OK | constants.W_OK | constants.X_OK).catch(() => {
    const owner = `${process.getuid?.()}:${process.getgid?.()}`;
    console.error(`Cannot write in ${folder}: nothing will be saved. Create the folder mounted there, then give it to the right user: sudo chown -R ${owner} <folder>`);
  });

  const server = createServer((request, response) => {
    const path = (request.url ?? "/").split("?")[0];
    if (path === "/api/life") return void api(request, response);
    const file = app.get(path);
    if (!file) return void response.writeHead(404).end();
    if (request.method !== "GET" && request.method !== "HEAD") return void response.writeHead(405).end();
    response.writeHead(200, file.headers).end(file.body);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject).listen(port, () => resolve(server));
  });
}
