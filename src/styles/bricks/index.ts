// The first style: a plate of studs, in a blue sky.
import type { Style } from "../index.ts";
import css from "./bricks.css?inline";
import { draw } from "./drawing.ts";
import { picture } from "./picture.ts";
import { WORDS } from "./words.ts";

export const style: Style = { css, words: WORDS, picture, draw };
