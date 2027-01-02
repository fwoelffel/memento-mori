// The looks of the app. A style decides its layout, its drawing of a life, the small pictures of the categories and its words; the life, what can be done with it and the keyboard are the page's.
import type { Category, Life, Moment } from "../life.ts";
import type { Language, StyleWords } from "../words.ts";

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
  /** Throws when the browser cannot draw. `over` has the size of the canvas, and lies on it. */
  draw(canvas: HTMLCanvasElement, over: SVGSVGElement): Drawing;
};
