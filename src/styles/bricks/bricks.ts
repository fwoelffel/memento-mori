import { weeksOf, type Life, type Moment } from "../../life.ts";
import { ROW, weekOf, WEEKS } from "../../weeks.ts";

/** A brick of the plate: `week` is its first stud, `length` its number of studs, `y` the height it rests at. */
export type Brick = { week: number; length: number; y: number; height: number; moment?: Moment; future?: boolean };

const LIVED = 0.42;
const MOMENT = 1.2;

/** Weeks already lived are white bricks; each moment rests on what is there. `heights` gives the top of every week. */
export function layBricks(life: Life, today: number): { bricks: Brick[]; heights: number[] } {
  const now = weekOf(life.birth, today);
  const lived = Math.min(now, WEEKS);
  const bricks: Brick[] = [];
  const heights = Array<number>(WEEKS).fill(0);
  for (let week = 0; week < lived; ) {
    const row = Math.floor(week / ROW);
    const column = week % ROW;
    // Uneven lengths, always the same for a week, so that the field looks built by hand.
    const length = Math.min(1 + ((row * 5 + column * 3) % 4), ROW - column, lived - week);
    bricks.push({ week, length, y: 0, height: LIVED });
    heights.fill(LIVED, week, week + length);
    week += length;
  }
  for (const moment of life.moments) {
    const [first, last] = weeksOf(life.birth, moment);
    for (let week = Math.max(0, first); week <= Math.min(last, WEEKS - 1); week++) {
      bricks.push({ week, length: 1, y: heights[week], height: MOMENT, moment, future: first > now });
      heights[week] += MOMENT;
    }
  }
  return { bricks, heights };
}
