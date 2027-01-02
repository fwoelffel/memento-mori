import { fits, formatLife, parseLife, type Life } from "./life.ts";
import { today } from "./weeks.ts";

/** `unopened`: the life of a link could not be read. `offline`: the server cannot be reached, and the life is the last one known. */
export type Problem = "unreadable" | "unopened" | "offline";
/** `notSaved`: this page is the only one to have it. The others: it is gone, and the life must be loaded again. */
export type Trouble = "notSaved" | "outdated" | "dropped";
/** No life and no problem: there is none yet. */
export type Loaded = { life: Life | null; problem?: Problem };
/** Where a life is kept. */
export type Store = {
  /** Null when there is nothing new. */
  load(): Promise<Loaded | null>;
  /** Null when it is kept. */
  save(life: Life): Promise<Trouble | null>;
  /** Tells when the life may have changed elsewhere. */
  watch(changed: () => void): void;
};

export const LIFE = "memento-mori";
const UNREADABLE = "memento-mori:unreadable";

export function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage is blocked: saving will say so
  }
}
export function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function browserStore(): Store {
  let known: string | null | undefined; // the last text the browser had; undefined: not read yet
  return {
    async load() {
      const saved = read(LIFE);
      if (saved === known) return null; // and a life that could not be saved stays on the page
      known = saved;
      if (!saved) return { life: null };
      const life = parseLife(saved);
      if (life) return { life };
      write(UNREADABLE, saved);
      return { life: null, problem: "unreadable" };
    },
    async save(life) {
      const text = formatLife(life);
      if (!write(LIFE, text)) return "notSaved";
      known = text;
      return null;
    },
    watch(changed) {
      // A null key means that the whole storage was cleared.
      addEventListener("storage", ({ key }) => (key === LIFE || key === null) && changed());
      // A page brought back by the Back button was not told of what changed in the meantime.
      addEventListener("pageshow", ({ persisted }) => persisted && changed());
    },
  };
}

/** The life of a file, by its address, to look at and try out: nothing is kept. Another site must allow it to be read (CORS). */
export const linkStore = (address: string, request = fetch): Store => ({
  async load() {
    try {
      const response = await request(address, { cache: "no-cache", signal: AbortSignal.timeout(10_000) });
      const life = response.ok ? parseLife(await response.text()) : null;
      if (life && fits(life, today())) return { life };
    } catch {
      // the network, or a site that does not allow it
    }
    return { life: null, problem: "unopened" };
  },
  save: async () => null, // the page says from the start that nothing is kept
  watch() {},
});

/** The life of one's own server, the same on every device. One request at a time, so that no answer is older than the one before. */
export function serverStore(request = fetch): Store {
  let known: Life | null = null; // the last life the server had
  let version: string | null = null; // of `known`; null: it is no longer the one of the server
  let line = 0; // goes up when the page must go back to the life of the server: what was built on the old one must not replace it
  let changedAt = 0; // what `line` became when the life last turned out to be changed elsewhere
  let isUnsure = false; // a change was refused or had no answer: what the server has may come from here
  let isOffline = false; // and it was said
  let last: Promise<unknown> = Promise.resolve();
  let retry: ReturnType<typeof setTimeout> | undefined;
  let tell: (() => void) | undefined;

  function queue<T>(task: () => Promise<T>): Promise<T> {
    const result = last.then(task);
    last = result.catch(() => {});
    return result;
  }
  /** Null when the answer does not come from the server of the life: a proxy answers too when it is stopped. */
  async function ask(init?: RequestInit) {
    try {
      const response = await request("/api/life", { cache: "no-store", signal: AbortSignal.timeout(10_000), ...init });
      const answered = response.headers.get("Life-Version");
      return answered === null ? null : { status: response.status, version: answered, text: await response.text() };
    } catch {
      return null;
    }
  }
  return {
    load: () =>
      queue(async () => {
        const answer = await ask();
        if (answer?.status !== 200) {
          clearTimeout(retry);
          if (tell) retry = setTimeout(tell, 5_000);
          if (isOffline) return null;
          isOffline = true;
          line++;
          return { life: known, problem: "offline" };
        }
        const isSame = answer.version === version;
        if (isSame && !isOffline && !isUnsure) return null;
        line++;
        if (!isSame && !isUnsure) changedAt = line;
        isOffline = isUnsure = false;
        version = answer.version;
        known = parseLife(answer.text);
        return answer.text && !known ? { life: null, problem: "unreadable" } : { life: known };
      }),
    save(life) {
      const from = line;
      return queue(async () => {
        if (from !== line) return from < changedAt ? "outdated" : "dropped";
        const answer = await ask({ method: "PUT", headers: { "Life-Version": version ?? "" }, body: formatLife(life) });
        if (answer?.status === 204) {
          version = answer.version;
          known = life;
          isUnsure = false;
          return null;
        }
        line++;
        isOffline = false;
        if (answer?.status === 412 && !isUnsure) {
          version = null;
          changedAt = line;
          return "outdated";
        }
        isUnsure = true;
        return "dropped";
      });
    },
    watch(changed) {
      tell = changed;
      const back = () => document.visibilityState === "visible" && changed();
      document.addEventListener("visibilitychange", back);
      addEventListener("focus", back);
    },
  };
}
