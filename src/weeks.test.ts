import assert from "node:assert/strict";
import { test } from "node:test";
import { birthday, isDate, ROW, toDay, toIso, today, weekOf, weekSpan } from "./weeks.ts";

test("every day falls in the week that spans it, and weeks follow each other", () => {
  for (const birth of ["1991-05-14", "1992-02-29", "1990-12-31", "1990-01-01"]) {
    let last = -1;
    for (let day = toDay(birth); day < birthday(birth, 9); day++) {
      const week = weekOf(birth, day);
      const [start, end] = weekSpan(birth, week);
      assert.ok(start <= day && day <= end, `${birth} ${toIso(day)}`);
      assert.ok(week === last || week === last + 1, `${birth} ${toIso(day)}`);
      last = week;
    }
    assert.equal(last, 9 * ROW - 1);
  }
});

test("a year of life starts on the birthday, and its last week takes the days left", () => {
  assert.equal(toIso(weekSpan("1991-05-14", 20 * ROW)[0]), "2011-05-14");
  const [start, end] = weekSpan("1991-05-14", ROW - 1);
  assert.equal(end - start + 1, 9); // 1992 is a leap year
});

test("29 February becomes the 28th in the other years", () => {
  assert.equal(toIso(birthday("1992-02-29", 1)), "1993-02-28");
  assert.equal(toIso(birthday("1992-02-29", 4)), "1996-02-29");
});

test("the day before birth is before the first week", () => {
  assert.ok(weekOf("1991-05-14", toDay("1991-05-13")) < 0);
});

test("only real dates are dates", () => {
  assert.ok(isDate("2024-02-29"));
  for (const text of ["2023-02-29", "2023-13-01", "2023-1-1", "", "hello"]) assert.ok(!isDate(text), text);
});

test("today is the day of the clock, even just before midnight", () => {
  assert.equal(toIso(today(new Date(2026, 11, 31, 23, 59))), "2026-12-31");
});
