import assert from "node:assert/strict";
import { test } from "node:test";
import { layBricks } from "./bricks.ts";
import type { Moment } from "./life.ts";
import { ROW, toDay, toIso, weekOf, weekSpan } from "./weeks.ts";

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

test("a moment whose days spread over two weeks covers both", () => {
  const moment: Moment = { ...at(10), end: toIso(weekSpan(birth, 11)[0]) };
  const { bricks } = layBricks({ birth, moments: [moment] }, today);
  assert.deepEqual(bricks.filter((brick) => brick.moment).map(({ week }) => week), [10, 11]);
});
