import { isDate, toDay, weekOf, WEEKS } from "./weeks.ts";

export const CATEGORIES = ["family", "love", "studies", "work", "travel", "other"] as const;
export type Category = (typeof CATEGORIES)[number];
/** `start` and `end` are its first and last day: a moment keeps its dates when the birth date is corrected. */
export type Moment = { text: string; start: string; end: string; category: Category };
export type Life = { birth: string; moments: Moment[] };

export const TEXT_MAX = 80;

/** First and last week of a moment. One no longer than a week, which has up to 9 days, is on the week of its middle day alone: it stays one brick when the birth date is corrected. */
export function weeksOf(birth: string, { start, end }: Moment): [number, number] {
  const [first, last] = [toDay(start), toDay(end)];
  if (last - first >= 9) return [weekOf(birth, first), weekOf(birth, last)];
  const week = weekOf(birth, Math.floor((first + last) / 2));
  return [week, week];
}

/** Whether a life can be shown: it is born, and its moments are on the plate. Past 90 years, the plate is full and still shown. */
export const fits = ({ birth, moments }: Life, today: number) =>
  toDay(birth) <= today && moments.every((moment) => weeksOf(birth, moment)[0] >= 0 && weeksOf(birth, moment)[1] < WEEKS);

/** What keeps a birth date from being used, or null. */
export function birthProblem(birth: string, today: number, moments: Moment[] = []): "missing" | "future" | "tooOld" | "moments" | null {
  if (!isDate(birth)) return "missing";
  if (toDay(birth) > today) return "future";
  if (weekOf(birth, today) >= WEEKS) return "tooOld";
  return fits({ birth, moments }, today) ? null : "moments";
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isDay = (value: unknown): value is string => typeof value === "string" && isDate(value);

function isMoment(value: unknown): value is Moment {
  return (
    isObject(value) &&
    typeof value.text === "string" &&
    isDay(value.start) &&
    isDay(value.end) &&
    value.start <= value.end &&
    CATEGORIES.some((category) => category === value.category)
  );
}

/** A life as it is saved, in the browser and in a file. */
export const formatLife = (life: Life): string => JSON.stringify({ version: 1, ...life });

/** Reads a saved life. All or nothing: a moment that cannot be read must not vanish in silence. */
export function parseLife(json: string): Life | null {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return null;
  }
  // The first lives were saved without a version.
  if (!isObject(value) || (value.version ?? 1) !== 1) return null;
  if (!isDay(value.birth) || !Array.isArray(value.moments) || !value.moments.every(isMoment)) return null;
  return { birth: value.birth, moments: value.moments };
}
