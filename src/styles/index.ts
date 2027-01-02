// The looks of the app, each in its folder. A style decides its layout, its drawing of a life, the small pictures of the categories and its words; the life, what can be done with it and the keyboard are the page's.
import type { Category, Life, Moment } from "../life.ts";
import type { Language, StyleWords } from "../words.ts";
import { style as bricks } from "./bricks/index.ts";

/** What the page has to show. */
export type Shown = {
  life: Life | null;
  /** The chosen week. */
  week: number;
  /** The date of birth is being corrected: no week is chosen. */
  fixing: boolean;
  admiring: boolean;
  /** The last moment placed, and when. */
  placed: { moment: Moment; start: number } | null;
  /** "Reduce motion". */
  calm: boolean;
  /** On paper, where a dark page drinks the ink. */
  printing: boolean;
  /** In seconds. */
  time: number;
};

export type Drawing = {
  /** Another life, or another day. */
  lay(shown: Shown, today: number): void;
  /** Draws, and says whether something still moves. */
  frame(shown: Shown): boolean;
  /** The week seen at a point of the view. */
  weekAt(x: number, y: number): number | null;
  resize(width: number, height: number): void;
};

export type Style = {
  /** Its style sheet, put after `page.css`. */
  css: string;
  words: Record<Language, StyleWords>;
  /** The small picture of a category, in HTML. */
  picture(category: Category): string;
  /** Throws when the browser cannot draw. The canvas has never been used. `over` has the size of the canvas, and lies on it. */
  draw(canvas: HTMLCanvasElement, over: SVGSVGElement): Drawing;
};

// Bricks come with the page. Another style is downloaded once it is chosen: whatever it needs costs nothing to who stays with the bricks.
const STYLES = {
  bricks: () => Promise.resolve(bricks),
  ash: () => import("./ash/index.ts").then(({ style }) => style),
} satisfies Record<string, () => Promise<Style>>;
export type StyleName = keyof typeof STYLES;
export const isStyle = (value: unknown): value is StyleName => typeof value === "string" && Object.hasOwn(STYLES, value);
/** A download that never answers has failed too: at opening, the page waits for it. */
export const loadStyle = (name: StyleName) => Promise.race([STYLES[name](), new Promise<never>((_, fail) => setTimeout(fail, 10_000))]);
export { bricks };
