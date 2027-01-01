import assert from "node:assert/strict";
import { test } from "node:test";
import { birthProblem, formatLife, parseLife, type Life, type Moment } from "./life.ts";
import { toDay } from "./weeks.ts";

const moment: Moment = { text: "A hike", start: "2016-06-20", end: "2016-06-26", category: "travel" };
const life: Life = { birth: "1991-05-14", moments: [moment] };

test("a saved life is read as it was", () => {
  assert.deepEqual(parseLife(formatLife(life)), life);
  assert.deepEqual(parseLife(JSON.stringify(life)), life); // the first ones had no version
});

test("a life with anything unreadable is refused as a whole", () => {
  for (const bad of [
    null,
    { version: 2, ...life },
    { ...life, birth: "1991-02-30" },
    { ...life, moments: undefined },
    { ...life, moments: [moment, { ...moment, start: "yesterday" }] },
    { ...life, moments: [{ ...moment, end: "2016-06-01" }] },
    { ...life, moments: [{ ...moment, category: "sport" }] },
  ])
    assert.equal(parseLife(JSON.stringify(bad)), null);
  assert.equal(parseLife("{"), null);
});

test("a birth date must fit the plate and the moments already placed", () => {
  const now = toDay("2027-01-01");
  assert.equal(birthProblem("1991-05-14", now, [moment]), null);
  assert.equal(birthProblem("2027-01-01", now), null);
  assert.equal(birthProblem("", now), "missing");
  assert.equal(birthProblem("2027-01-02", now), "future");
  assert.equal(birthProblem("1937-01-01", now), "tooOld");
  assert.equal(birthProblem("1937-01-02", now), null);
  assert.equal(birthProblem("2017-01-01", now, [moment]), "moments");
});
