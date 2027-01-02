import assert from "node:assert/strict";
import { test } from "node:test";
import { WEEKS } from "../../weeks.ts";
import { middleOf, weekAtPoint } from "./sheet.ts";

test("every week is found again at its place on the sheet", () => {
  for (let week = 0; week < WEEKS; week++) assert.equal(weekAtPoint(...middleOf(week)), week);
  assert.equal(weekAtPoint(-3, 20), null);
  assert.equal(weekAtPoint(26, 90), null);
});
