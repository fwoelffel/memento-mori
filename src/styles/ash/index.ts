// The second style, dark: one sheet of paper, a line for each year, that burns from the bottom, one week at a time.
import type { Style } from "../index.ts";
import css from "./ash.css?inline";
import { draw } from "./drawing.ts";
import { WORDS } from "./words.ts";

export const style: Style = { css, words: WORDS, picture: () => "", draw };
