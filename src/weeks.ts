/** Days are counted from 1 January 1970, without time or time zone. Weeks are counted from birth. */
export const ROW = 52;
// shortcut: every plate holds 90 years, until their number can be chosen (1 to 120).
export const YEARS = 90;
export const WEEKS = YEARS * ROW;

export const toDay = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 864e5);
export const toIso = (day: number) => new Date(day * 864e5).toISOString().slice(0, 10);
export const isDate = (text: string) => /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(toDay(text)) && toIso(toDay(text)) === text;
/** The day it is where the person is. */
export const today = (now = new Date()) => Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5);

const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** Born on 29 February: the 28th in the other years. */
export function birthday(birth: string, age: number): number {
  const year = Number(birth.slice(0, 4)) + age;
  const day = birth.slice(5);
  return toDay(`${String(year).padStart(4, "0")}-${day === "02-29" && !isLeap(year) ? "02-28" : day}`);
}

/** The week a day falls in. A row is a year of life: its 52nd week takes the one or two days left. */
export function weekOf(birth: string, day: number): number {
  let age = new Date(day * 864e5).getUTCFullYear() - Number(birth.slice(0, 4));
  if (birthday(birth, age) > day) age--;
  return ROW * age + Math.min(ROW - 1, Math.floor((day - birthday(birth, age)) / 7));
}

/** First and last day of a week. */
export function weekSpan(birth: string, week: number): [number, number] {
  const age = Math.floor(week / ROW);
  const start = birthday(birth, age) + 7 * (week % ROW);
  return [start, week % ROW === ROW - 1 ? birthday(birth, age + 1) - 1 : start + 6];
}
