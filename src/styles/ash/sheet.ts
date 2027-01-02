import { ROW, YEARS } from "../../weeks.ts";

// The sheet lies flat: x in weeks, y up, birth at the bottom. Its lines are years, and wave as the fire did: (u, v) is the same point in weeks and years, each line climbing by one from its first week to its last, so that the next goes on from there.
// The fire (`fire.ts`) writes the same two waves again for the graphics card.
/** The height of a line, in weeks. */
export const LINE = 0.82;

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const swell = (x: number, y: number) => (2.4 * Math.sin(x * 0.083 + 1.3 + y * 0.02) + 1.3 * Math.sin(x * 0.19 - y * 0.035 + 4) + 0.55 * Math.sin(x * 0.43 + y * 0.06)) * (1 - smooth(52, 72, y));
const sway = (y: number) => 0.4 * Math.sin(y * 0.3) + 0.28 * Math.sin(y * 0.71 + 2);

/** The point of the sheet at `u` weeks along the line and `v` years up. */
export function pointAt(u: number, v: number): [number, number] {
  let y = LINE * v;
  for (let k = 0; k < 24; k++) y += 0.7 * (LINE * (v - swell(u - sway(y), y)) - y);
  return [u - sway(y), y];
}

/** The middle of a week. */
export const middleOf = (week: number) => pointAt((week % ROW) + 0.5, Math.floor(week / ROW) + 0.5 + ((week % ROW) + 0.5) / ROW);

/** The week at a point of the sheet. */
export function weekAtPoint(x: number, y: number): number | null {
  const u = x + sway(y);
  const [column, line] = [Math.floor(u), Math.floor(y / LINE + swell(x, y) - u / ROW)];
  return column >= 0 && column < ROW && line >= 0 && line < YEARS ? line * ROW + column : null;
}
