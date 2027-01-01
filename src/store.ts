import { birthProblem, formatLife, parseLife, type Life } from "./life.ts";
import { today } from "./weeks.ts";

/** `unopened`: the life of a link could not be read. */
export type Problem = "unreadable" | "unopened";
/** No life and no problem: there is none yet. */
export type Loaded = { life: Life | null; problem?: Problem };
/** Where a life is kept. */
export type Store = {
  load(): Promise<Loaded>;
  /** False when it could not be kept. */
  save(life: Life): Promise<boolean>;
  /** Tells when the life may have changed elsewhere. */
  watch(changed: () => void): void;
};

const LIFE = "memento-mori";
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

export const browserStore = (): Store => ({
  async load() {
    const saved = read(LIFE);
    if (saved === null) return { life: null };
    const life = parseLife(saved);
    if (life) return { life };
    write(UNREADABLE, saved);
    return { life: null, problem: "unreadable" };
  },
  save: async (life) => write(LIFE, formatLife(life)),
  // A null key means that the whole storage was cleared.
  watch: (changed) => addEventListener("storage", ({ key }) => (key === LIFE || key === null) && changed()),
});

/** The life of a file, by its address, to look at and try out: nothing is kept. Another site must allow it to be read (CORS). */
export const linkStore = (address: string, request = fetch): Store => ({
  async load() {
    try {
      const response = await request(address, { cache: "no-cache", signal: AbortSignal.timeout(10_000) });
      const life = response.ok ? parseLife(await response.text()) : null;
      if (life && !birthProblem(life.birth, today(), life.moments)) return { life };
    } catch {
      // the network, or a site that does not allow it
    }
    return { life: null, problem: "unopened" };
  },
  save: async () => true, // the page says from the start that nothing is kept
  watch() {},
});
