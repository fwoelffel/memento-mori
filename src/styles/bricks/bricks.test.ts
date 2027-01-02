import assert from "node:assert/strict";
import { test } from "node:test";
import { layBricks } from "./bricks.ts";
import type { Moment } from "../../life.ts";
import { ROW, toDay, toIso, weekOf, WEEKS, weekSpan } from "../../weeks.ts";

const birth = "1991-05-14";
const today = toDay("2027-01-01");
const now = weekOf(birth, today);
const at = (week: number): Moment => {
  const [start, end] = weekSpan(birth, week).map(toIso);
  return { text: "", start, end, category: "family" };
};

test("white bricks cover every week lived, once, without crossing a row", () => {
  const { bricks, heights } = layBricks({ birth, moments: [] }, today);
  const covered = bricks.flatMap(({ week, length }) => Array.from({ length }, (_, k) => week + k));
  assert.deepEqual(covered, Array.from({ length: now }, (_, week) => week));
  for (const { week, length } of bricks) assert.equal(Math.floor(week / ROW), Math.floor((week + length - 1) / ROW));
  assert.equal(heights[now], 0);
});

test("moments of the same week are stacked", () => {
  const { bricks, heights } = layBricks({ birth, moments: [at(100), at(100)] }, today);
  const [first, second] = bricks.filter(({ moment }) => moment);
  assert.equal(second.y, first.y + first.height);
  assert.equal(heights[100], second.y + second.height);
});

test("only a moment that starts after this week is in the future", () => {
  const { bricks } = layBricks({ birth, moments: [at(now - 1), at(now), at(now + 1)] }, today);
  assert.deepEqual(bricks.filter(({ moment }) => moment).map(({ future }) => future), [false, false, true]);
});

test("a moment of a week stays one brick when the date of birth is corrected", () => {
  // Every week a correction of a year keeps on the plate, the long ones that end a row included.
  const moments = Array.from({ length: WEEKS - 4 * ROW }, (_, k) => at(k + 2 * ROW));
  const corrected = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((days) => toIso(toDay(birth) + days));
  for (const other of [...corrected, "1990-05-14", "1992-05-14"]) {
    const laid = layBricks({ birth: other, moments }, today).bricks.flatMap(({ moment }) => moment ?? []);
    assert.deepEqual(laid, moments, other);
  }
});

test("a moment longer than any week covers all the weeks of its days", () => {
  const lasting = (days: number): Moment => ({ ...at(10), end: toIso(weekSpan(birth, 10)[0] + days - 1) });
  const weeks = (moment: Moment) => layBricks({ birth, moments: [moment] }, today).bricks.filter((brick) => brick.moment).map(({ week }) => week);
  assert.deepEqual(weeks(lasting(9)), [10]);
  assert.deepEqual(weeks(lasting(10)), [10, 11]);
  assert.deepEqual(weeks(lasting(15)), [10, 11, 12]);
});
