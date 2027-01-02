import { layBricks } from "./bricks.ts";
import { birthProblem, CATEGORIES, fits, formatLife, parseLife, TEXT_MAX, weeksOf, type Category, type Life, type Moment } from "./life.ts";
import { createScene, fallTime, type Box, type Camera, type Color, type Scene } from "./scene.ts";
import { browserStore, LIFE, linkStore, read, serverStore, write, type Problem } from "./store.ts";
import { ROW, toDay, toIso, today, weekOf, WEEKS, weekSpan, YEARS } from "./weeks.ts";
import { isLanguage, WORDS, type Language } from "./words.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// Three shades of each colour, so that neighbours can be told apart: plain, light, dark.
const COLORS: Record<Category, string[]> = {
  family: ["#e2382c", "#f2594a", "#c92c22"],
  love: ["#f08fb4", "#f9aecb", "#e5719c"],
  studies: ["#ffd02e", "#ffdf66", "#fbbd14"],
  work: ["#3d6fd6", "#5d8cea", "#2f5cbd"],
  travel: ["#1b9a59", "#35b874", "#128049"],
  other: ["#f58a1f", "#ffa64a", "#e27610"],
};
// The mark that tells a category without its colour, in the order the scene counts them: nothing, a ring, a cross, a dot, a line and a bar.
const MARKS: Record<Category, string> = {
  family: "",
  love: "M-.21 0a.21 .21 0 1 0 .42 0a.21 .21 0 1 0-.42 0",
  studies: "M0-.19V.19M-.19 0H.19",
  work: "M-.08 0a.08 .08 0 1 0 .16 0a.08 .08 0 1 0-.16 0",
  travel: "M-.19 0H.19",
  other: "M0-.19V.19",
};
const rgb = (hex: string): Color => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as unknown as Color;
const SHADES = Object.fromEntries(Object.entries(COLORS).map(([category, shades]) => [category, shades.map(rgb)])) as Record<Category, Color[]>;
const WHITES = ["#ffffff", "#f3f9fc", "#e9f3f8"].map(rgb);
// --sky and --plate of style.css, written again: Safari can run this before the styles are there to be read.
const [SKY, PLATE, STUD] = ["#8ed0f2", "#bfe6f8", "#cbecfa"].map(rgb);

// ?life=<path or address> shows the life of that file, and never touches the one that is kept.
const link = new URLSearchParams(location.search).get("life");
// Chosen when the app is built: "--mode server" keeps the life on the server that gives the page.
const isServed = import.meta.env.MODE === "server";
const store = link ? linkStore(link) : isServed ? serverStore() : browserStore();
const DEMO = "demo-life.json";
const LANGUAGE = "memento-mori:language";

const chosen = read(LANGUAGE);
let language: Language = isLanguage(chosen) ? chosen : navigator.language.startsWith("fr") ? "fr" : "en";
let words = WORDS[language];
let life: Life | null = null;
let misfit: Life | null = null; // the life that is kept, while it cannot be shown: its date of birth must be corrected first
let isLoaded = false;
let problem: Problem | "notSaved" | undefined; // what is still wrong
let before: Life | null = null; // what "Undo" goes back to
let refused: Life | null = null; // the last change said not to be kept
let week = 0;
let seenDay = today(); // the day the week was chosen, or last compared with the one in progress
let last: Category = CATEGORIES[0];
let fixing = false; // the birth date is being corrected
let admiring = false;
let takenOut = 0; // when a press took a brick out; 0 once another press has come
let fallen: { moment: Moment; start: number } | null = null; // the last brick placed

const thisWeek = ({ birth }: Life, day = today()) => Math.min(weekOf(birth, day), WEEKS - 1);

/** The only way to set the week: without its day, followDay() would take the week in progress for one that was chosen. */
function choose(next: number) {
  week = next;
  seenDay = today();
  clearErrors();
}

/** What was wrong with a date is over, or was said in the other language. */
function clearErrors() {
  $("birth-error").textContent = $("day-error").textContent = "";
  $<HTMLInputElement>("birth").ariaInvalid = "false";
}

/** Says what is wrong with the date of the form, if anything is. */
function checkBirth() {
  const field = $<HTMLInputElement>("birth");
  const problem = birthProblem(field.value, today(), (life ?? misfit)?.moments);
  const errors = { missing: words.birthMissing, future: words.birthFuture, tooOld: words.birthTooOld, moments: words.birthMoments };
  $("birth-error").textContent = problem ? errors[problem] : "";
  field.ariaInvalid = String(problem !== null);
  return problem;
}

const isSame = (one: Life | null, other: Life | null) => !!one && !!other && formatLife(one) === formatLife(other);

async function open() {
  const loaded = await store.load();
  if (!loaded) return;
  const wrong = loaded.life && !fits(loaded.life, today()) ? loaded.life : null;
  // Whether the form was correcting another life, or one that is gone. For the same one, a date being typed stays.
  const isStale = wrong ? !isSame(wrong, misfit) : !loaded.life && (fixing || !!misfit);
  misfit = wrong;
  if (misfit) loaded.life = null;
  if (loaded.life && loaded.life.birth !== life?.birth) choose(thisWeek(loaded.life)); // the same number would be another week
  const wasOnlyHere = problem === "notSaved";
  // Rather than what became of the last change. One that is there after all was kept: only the answer of the server was lost.
  const isStanding = $("message").textContent === standing() || isSame(loaded.life, refused);
  isLoaded = true;
  ({ life, problem } = loaded);
  if (wasOnlyHere) say(words.outdated);
  else if (problem || isStanding || isStale) say("");
  before = null;
  if (!life) admiring = fixing = false; // a plate without a life has neither words nor buttons, and nothing to cancel back to
  if (isStale) {
    $<HTMLInputElement>("birth").value = misfit?.birth ?? "";
    if (misfit) checkBirth();
    else clearErrors();
  }
  const focused = document.activeElement;
  render();
  refocus(focused);
}

/** The focus goes to the week when what had it is gone: a cross was written again, or Undo is hidden. Without a life, it goes to the date that starts one. */
function refocus(focused: Element | null) {
  if (focused && !focused.checkVisibility()) $(life ? "address" : "birth").focus({ preventScroll: true }); // after a tap, the page stays where it is; with the keyboard, "focusin" scrolls to the week
}

/** Every change goes through here: shown, said, kept, and ready to be undone. */
async function change(next: Life, message: string) {
  before = life;
  life = next;
  misfit = refused = null;
  if (problem !== "offline") problem = undefined; // only open() knows that the server is back
  say(problem ? words[problem] : message); // a server out of reach is about to refuse the change
  const trouble = await store.save(next);
  if (!trouble) return;
  if (trouble === "notSaved") {
    problem = trouble;
    render();
  } else {
    await open(); // back to what the server has
    if (isSame(life, next)) return;
    refused = next;
  }
  say(words[trouble]);
}

/** What the page says when there is nothing else to say: what is still wrong, or that the life is being opened. */
const standing = () => (!isLoaded ? words.opening : !problem ? "" : problem === "unreadable" && isServed ? words.unreadableOnServer : words[problem]);

function say(message: string) {
  const text = message || standing();
  // A screen reader says again what is written again: fine for a second brick, not for what has not changed.
  if (message || $("message").textContent !== text) $("message").textContent = text;
}

// ---------- The words
function brick(category: Category): string {
  const [plain, light, dark] = COLORS[category];
  const point = (x: number, y: number, z: number) => [(x - z) * 9.5, (x + z) * 5.5 - y * 11];
  const face = (color: string, ...points: number[][]) => `<path fill="${color}" d="M${points.map(([x, y, z]) => point(x, y, z).join(" ")).join("L")}Z"/>`;
  // The mark of its category, larger than on the plate to be read in a list.
  const print = (x: number, z: number, right: number) => `<path transform="translate(${point(x, 0.625, z).join(" ")}) matrix(${right * 9.5} 5.5 0 -11 0 0) scale(1.7)" d="${MARKS[category]}"/>`;
  const studs = [0, 1, 2, 3, 4, 5].map((k) => {
    const [x, y] = point((k % 3) + 0.5, 1.25, Math.floor(k / 3) + 0.5);
    return `<path fill="${plain}" d="M${x - 4} ${y - 3}v3a4 2.3 0 0 0 8 0v-3z"/><ellipse cx="${x}" cy="${y - 3}" rx="4" ry="2.3" fill="${light}"/>`;
  });
  return `<svg viewBox="-21 -20 52 50" aria-hidden="true"><g stroke="var(--ink)" stroke-width="1.5" stroke-linejoin="round">
    ${face(plain, [0, 0, 2], [3, 0, 2], [3, 1.25, 2], [0, 1.25, 2])}${face(dark, [3, 0, 0], [3, 0, 2], [3, 1.25, 2], [3, 1.25, 0])}
    ${face(light, [0, 1.25, 0], [3, 1.25, 0], [3, 1.25, 2], [0, 1.25, 2])}${studs.join("")}</g><g fill="none" stroke="var(--ink)" stroke-width=".16" stroke-linecap="round">${print(1.5, 2, 1)}${print(3, 1, -1)}</g></svg>`;
}

/** The chosen language, in the region of the browser: 31 December in the United Kingdom, December 31 in the United States. */
const dateFormat = () => new Intl.DateTimeFormat(navigator.languages.find((tag) => tag.startsWith(language)) ?? language, { dateStyle: "long", timeZone: "UTC" });
const momentName = ({ text, category }: Moment) => text || words.categories[category];

function momentLine(moment: Moment): HTMLLIElement {
  const line = document.createElement("li");
  line.innerHTML = `${brick(moment.category)}<span></span><button type="button" class="icon"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button>`;
  const text = line.querySelector("span")!;
  if (moment.text) text.append(Object.assign(document.createElement("b"), { textContent: moment.text }));
  text.append(words.categories[moment.category]);
  const remove = line.querySelector("button")!;
  remove.ariaLabel = words.remove(momentName(moment));
  remove.addEventListener("click", ({ timeStamp }) => {
    if (!life) return;
    takenOut = timeStamp;
    void change({ ...life, moments: life.moments.filter((other) => other !== moment) }, words.removed(momentName(moment)));
    render();
    $("undo").focus();
  });
  return line;
}

/** A button for each moment, in date order, that leads to its week. */
function momentEntries(moments: Moment[]): HTMLLIElement[] {
  const format = dateFormat();
  return moments.toSorted((a, b) => toDay(a.start) - toDay(b.start)).map((moment) => {
    const entry = document.createElement("li");
    entry.innerHTML = `<button type="button">${brick(moment.category)}<span></span></button>`;
    const text = entry.querySelector("span")!;
    if (moment.text) text.append(Object.assign(document.createElement("b"), { textContent: moment.text }));
    text.append(`${words.categories[moment.category]}, ${format.formatRange(toDay(moment.start) * 864e5, toDay(moment.end) * 864e5)}`);
    entry.firstElementChild!.addEventListener("click", () => {
      list.close();
      if (life) select(weeksOf(life.birth, moment)[0]);
      $("address").focus();
    });
    return entry;
  });
}

/** Writes the page again from the life and the chosen week. The bricks are only laid again for another life, another day or another scene. */
function render() {
  const now = today();
  const setup = !life || fixing;
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll<HTMLElement>("[data-t]")) element.textContent = words[element.dataset.t as "title"];
  document.title = words.title;
  $("language").textContent = language === "fr" ? "English" : "Français";
  $("language").lang = language === "fr" ? "en" : "fr";
  const isShut = !life && (!isLoaded || !!link || problem === "offline"); // nothing to show, and nothing to start
  $("setup").hidden = !setup || isShut;
  $("building").hidden = setup;
  $("moments").hidden = setup;
  $("build").textContent = fixing || misfit ? words.correct : words.build;
  $("cancel").hidden = !fixing;
  $("fix-birth").hidden = setup || !!link;
  $("mine").hidden = !link;
  $("shared").hidden = !link || !life;
  $("shared").textContent = link === DEMO ? words.demo : words.shared;
  $("private").hidden = !!link || problem === "notSaved";
  $("export").hidden = setup && problem !== "notSaved" && !canExportText(); // these two problems say to export
  $("private").textContent = (isServed ? words.onServer : words.private) + ($("export").hidden ? "" : ` ${words.advice}`);
  $("import").hidden = fixing || !!link || isShut;
  $("undo").hidden = !before || setup;
  $("admire").hidden = setup || !scene;
  $("admire").textContent = admiring ? words.back : words.admire;
  $("view").classList.toggle("ready", !setup && !!scene);
  document.body.classList.toggle("admiring", admiring);
  const lived = life ? Math.min(weekOf(life.birth, now), WEEKS) : 0;
  const count = life?.moments.length ?? 0;
  $("lead").textContent = life ? words.lived(lived) : words.intro;
  canvas.ariaLabel = words.plate(lived, count);
  $("all").hidden = setup || !count;
  $("all").textContent = `${words.all} (${count.toLocaleString(language)})`;
  $<HTMLInputElement>("birth").max = toIso(now);
  if (life) {
    const { birth, moments } = life;
    const [start, end] = weekSpan(birth, week);
    const here = thisWeek(life);
    $("address").textContent = words.address(Math.floor(week / ROW), (week % ROW) + 1);
    $("dates").textContent = dateFormat().formatRange(start * 864e5, end * 864e5);
    // Another week or another language: what was said of it is no longer true.
    if (!$("heard").textContent.startsWith(`${$("address").textContent}. ${$("dates").textContent}`)) $("heard").textContent = "";
    const [from, to] = [toIso(start), toIso(end)]; // dates written this way sort as text: only the moments that touch the week are parsed
    const isOn = ([first, last]: [number, number]) => first <= week && week <= last;
    const inWeek = moments.filter((moment) => moment.start <= to && from <= moment.end && isOn(weeksOf(birth, moment)));
    $("moments").replaceChildren(...inWeek.map(momentLine));
    $("previous").ariaDisabled = String(week === 0);
    $("next").ariaDisabled = String(week === WEEKS - 1);
    $("this-week").hidden = week === here;
    const day = $<HTMLInputElement>("day");
    if (day.min !== birth) {
      // Only then: setting them cuts short a date being typed.
      day.min = birth;
      day.max = toIso(weekSpan(birth, WEEKS - 1)[1]);
      $("day-error").textContent = ""; // it named the other date of birth
    }
    const shown = toDay(day.value);
    if (!(start <= shown && shown <= end)) day.value = toIso(start);
    $<HTMLInputElement>("text").placeholder = week < here ? words.past : week > here ? words.future : words.present;
  }
  $("framed").textContent = words.categories[last];
  for (const [k, button] of [...$("bricks").children].entries()) {
    button.lastChild!.textContent = words.categories[CATEGORIES[k]];
    button.classList.toggle("last", CATEGORIES[k] === last);
  }
  if (life !== laidFrom.life || now !== laidFrom.now || scene !== laidFrom.scene) build(now);
  wake();
}

// ---------- The bricks
const view = $("view");
const canvas = $<HTMLCanvasElement>("scene");
const slot = document.querySelectorAll("#slot path");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(pointer: coarse)");
const clock = () => performance.now() / 1000;
const DROP = 6;
let scene: Scene | null = null;
let heights: number[] = Array<number>(WEEKS).fill(0);
let laidFrom: { life: Life | null; now: number; scene: Scene | null } = { life: null, now: 0, scene: null }; // a life is replaced, never changed in place: comparing it is enough

function start() {
  try {
    scene = createScene(canvas);
    scene.resize(view.clientWidth, view.clientHeight);
  } catch (error) {
    console.error(error);
    $("no-scene").hidden = false;
  }
}

function build(now: number) {
  laidFrom = { life, now, scene };
  const box = { depth: 1, mark: 0, studs: true, glass: false, drop: 0 };
  const boxes: Box[] = [{ ...box, x: -0.7, y: -1, z: -0.7, length: ROW + 1.4, height: 1, depth: YEARS + 1.4, color: PLATE, studs: false }];
  for (let row = 0; row < YEARS; row++) boxes.push({ ...box, x: 0, y: 0, z: row, length: ROW, height: 0, color: STUD });
  if (life) {
    const laid = layBricks(life, now);
    heights = laid.heights;
    for (const { week: at, length, y, height, moment, future } of laid.bricks) {
      const [x, z] = [at % ROW, Math.floor(at / ROW)];
      const color = moment ? SHADES[moment.category][Math.round(at + y) % 3] : WHITES[(z * 7 + x) % 3];
      const drop = moment && moment === fallen?.moment && !calm.matches ? DROP : 0;
      boxes.push({ ...box, x, y, z, length, height, color, mark: moment ? Object.keys(MARKS).indexOf(moment.category) : 0, glass: future ?? false, drop });
    }
  }
  scene?.set(boxes);
}

let camera: Camera | null = null;
/** Where the camera goes: the whole plate to admire it, the chosen week to build. */
function aim(): Camera {
  const [width, height] = [view.clientWidth, view.clientHeight];
  if (!life || admiring) {
    const pitch = Math.atan(Math.SQRT1_2); // true isometric
    const diagonal = (ROW + YEARS + 3) * Math.SQRT1_2;
    const zoom = Math.min((width * 0.94) / diagonal, (height * 0.9) / (diagonal * Math.sin(pitch) + 5));
    return { x: ROW / 2, z: YEARS / 2, zoom, yaw: Math.PI / 4, pitch };
  }
  const [yaw, pitch] = [0.5, 0.7];
  const up = Math.max(0, heights[week] - 4) / Math.tan(pitch); // a tall stack must not leave the view by the top
  const zoom = Math.min(27, Math.max(touch.matches ? 24 : 16, height / 24)); // a finger needs larger studs
  return { x: (week % ROW) + 0.5 - Math.sin(yaw) * up, z: Math.floor(week / ROW) + 0.5 - Math.cos(yaw) * up, zoom, yaw, pitch };
}

let asked = 0;
let drawn = 0;
function wake() {
  asked ||= requestAnimationFrame(frame);
}
function frame() {
  asked = 0;
  if (!scene) return;
  const time = clock();
  const goal = aim();
  const share = calm.matches || !camera ? 1 : 1 - Math.exp(-Math.min(0.05, time - drawn) * 5.5);
  drawn = time;
  const from = camera ?? goal;
  const glide = (key: keyof Camera) => (Math.abs(goal[key] - from[key]) < 0.002 ? goal[key] : from[key] + (goal[key] - from[key]) * share);
  camera = { x: glide("x"), z: glide("z"), zoom: glide("zoom"), yaw: glide("yaw"), pitch: glide("pitch") };
  const since = time - (fallen?.start ?? time); // counted from the last brick: in a page left open for days, the clock is too large a number for the shader
  const landing = fallen && !calm.matches ? fallTime(DROP) : -9;
  const at = fallen && life ? weeksOf(life.birth, fallen.moment)[0] : 0;
  scene.render(camera, since, { x: (at % ROW) + 0.5, z: Math.floor(at / ROW) + 0.5, time: landing }, SKY);
  drawSlot(scene, camera);
  const settled = (Object.keys(goal) as (keyof Camera)[]).every((key) => camera?.[key] === goal[key]);
  if (!settled || since < landing + 2) wake();
}

/** Draws at once, when the canvas is about to be shown or printed: a browser does not keep its picture any longer. */
function drawNow() {
  cancelAnimationFrame(asked);
  frame();
}

/** The red slot of the chosen week. */
function drawSlot(from: Scene, seen: Camera) {
  let line = "";
  if (life && !admiring && !fixing) {
    const [x, z] = [week % ROW, Math.floor(week / ROW)];
    const corners = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]];
    line = `M${corners.map(([a, b]) => from.project(seen, a, heights[week], b).join(" ")).join("L")}Z`;
  }
  for (const path of slot) path.setAttribute("d", line);
}

/** The week seen at a point of the view: going down from the highest brick, the first one met. */
function weekAt(px: number, py: number): number | null {
  if (!scene || !camera) return null;
  for (let y = Math.max(...heights); y >= 0; y -= 0.1) {
    const [x, z] = scene.unproject(camera, px, py, y).map(Math.floor);
    const at = z * ROW + x;
    if (x >= 0 && x < ROW && z >= 0 && z < YEARS && heights[at] >= y - 0.1) return at;
  }
  return null;
}

// ---------- What the person does
function select(next: number) {
  if (next < 0 || next >= WEEKS) return;
  if (next !== week) {
    say("");
    before = null;
  }
  choose(next);
  render();
  // One sentence for screen readers, here only: placing a brick must not say the week again.
  $("heard").textContent = [$("address"), $("dates"), ...$("moments").querySelectorAll<HTMLElement>("li > span")].map((element) => element.innerText).join(". ");
}

function place(category: Category) {
  if (!life) return;
  const field = $<HTMLInputElement>("text");
  const [first, end] = weekSpan(life.birth, week);
  const moment: Moment = { text: field.value.trim(), start: toIso(first), end: toIso(end), category };
  last = category;
  fallen = { moment, start: clock() };
  void change({ ...life, moments: [...life.moments, moment] }, words.placed(momentName(moment)));
  field.value = "";
  render();
}

for (const category of CATEGORIES) {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = `${brick(category)}<span></span>`;
  button.addEventListener("click", () => place(category));
  $("bricks").append(button);
}
$<HTMLInputElement>("text").maxLength = TEXT_MAX;
// A key held down places one brick, not one at each repeat.
$("place").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.repeat) event.preventDefault();
});
$("place").addEventListener("submit", (event) => {
  event.preventDefault();
  place(last);
});

$("setup").addEventListener("submit", (event) => {
  event.preventDefault();
  const field = $<HTMLInputElement>("birth");
  if (checkBirth()) return field.focus();
  fixing = false;
  const old = life ?? misfit;
  void change({ birth: field.value, moments: old?.moments ?? [] }, old && old.birth !== field.value ? words.corrected : "");
  before = null;
  choose(thisWeek(life!));
  render();
  $("text").focus();
});
$("fix-birth").addEventListener("click", () => {
  fixing = true;
  $<HTMLInputElement>("birth").value = life?.birth ?? "";
  say("");
  render();
  $("birth").focus();
});
$("cancel").addEventListener("click", () => {
  fixing = false;
  clearErrors();
  render();
  $("fix-birth").focus();
});

// Firefox leaves a control where it is when only a part of it is hidden. A button must not move under the pointer, and a date is not always :focus-visible.
$("words").addEventListener("focusin", ({ target }) => {
  if ((target as Element).matches(":focus-visible, input")) (target as Element).scrollIntoView({ block: "nearest" });
});
// Taking a brick out moves the page under the pointer: the second half of a double click would press a brick, Undo or another cross. Only time tells a double tap: some browsers count each tap as a first click.
$("words").addEventListener("click", (event) => {
  if (takenOut && (event.detail > 1 || (event.detail === 1 && event.timeStamp - takenOut < 400))) {
    event.preventDefault();
    event.stopPropagation();
  } else takenOut = 0;
}, true);
$("previous").addEventListener("click", () => select(week - 1));
$("next").addEventListener("click", () => select(week + 1));
$("this-week").addEventListener("click", () => {
  if (life) select(thisWeek(life));
  $("address").focus();
});
const day = $<HTMLInputElement>("day");
// A year being typed goes through dates that are off the plate: only leaving the field says so.
day.addEventListener("change", () => {
  if (life && day.value && day.validity.valid) select(weekOf(life.birth, toDay(day.value)));
});
day.addEventListener("blur", () => {
  if (!life || (day.value && day.validity.valid)) return;
  const isEmpty = !day.value && !day.validity.badInput;
  day.value = "";
  render();
  const error = $("day-error");
  error.textContent = isEmpty ? "" : words.offPlate(dateFormat().format(toDay(life.birth) * 864e5));
  if (!isEmpty) error.scrollIntoView({ block: "nearest" }); // on a small phone, the field may be the last thing on the screen
});

$("undo").addEventListener("click", ({ detail }) => {
  if (!before) return;
  if (before.birth !== life?.birth) choose(thisWeek(before));
  void change(before, words.undone);
  before = null;
  render();
  $("address").focus({ preventScroll: detail > 0 }); // on a phone, a tap leaves the bricks on the screen
});
let wasAt = 0; // how far the page was scrolled before admiring, which has nothing to scroll
$("admire").addEventListener("click", () => {
  if (!admiring) wasAt = scrollY;
  admiring = !admiring;
  render();
  if (!admiring) scrollTo(0, wasAt);
});
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && admiring) $("admire").click();
});
view.addEventListener("click", (event) => {
  if (!life || fixing || (event.target as Element).closest("button")) return;
  const box = canvas.getBoundingClientRect();
  const at = weekAt(event.clientX - box.left, event.clientY - box.top);
  if (at === null) return;
  admiring = false;
  select(at);
});
const list = $<HTMLDialogElement>("list");
$("all").addEventListener("click", () => {
  if (!life) return;
  $("entries").replaceChildren(...momentEntries(life.moments));
  list.showModal();
});
list.addEventListener("close", () => $("entries").replaceChildren()); // thousands of elements would slow down every render()
$("language").addEventListener("click", () => {
  language = language === "fr" ? "en" : "fr";
  words = WORDS[language];
  write(LANGUAGE, language);
  say("");
  clearErrors();
  if (misfit) checkBirth();
  render();
});

// ---------- A life in a file
/** A life that cannot be read or shown is given back as it is. On a server, its file is at hand. */
const canExportText = () => (problem === "unreadable" || !!misfit) && !isServed;

$("export").addEventListener("click", () => {
  const text = life ? formatLife(life) : canExportText() && read(LIFE);
  if (!text) return;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  link.download = `memento-mori-${toIso(today())}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000); // Safari reads it after the click
});

const file = $<HTMLInputElement>("file");
const dialog = $<HTMLDialogElement>("replace");
let picked: Life | null = null;

function bringIn(next: Life) {
  void change(next, words.imported);
  choose(thisWeek(next));
  fallen = null;
  render();
  $("address").focus();
}
$("import").addEventListener("click", () => file.click());
file.addEventListener("change", async () => {
  const chosenFile = file.files?.[0];
  if (!chosenFile) return;
  picked = parseLife(await chosenFile.text().catch(() => ""));
  file.value = ""; // or the same file could not be picked again
  if (!picked || !fits(picked, today())) return say(words.notALife);
  const old = life ?? misfit;
  if (!old) return bringIn(picked);
  $("ask-replace").textContent = words.askReplace(picked.moments.length, old.moments.length);
  dialog.returnValue = "keep"; // what Escape means
  dialog.showModal();
});
dialog.addEventListener("close", () => {
  if (dialog.returnValue === "replace" && picked) bringIn(picked);
});

// Changed elsewhere, such as in another tab: this page must not write over it.
store.watch(() => void open());

/** The page may have been left open since another day: the week in progress follows, unless another one was chosen or words are being typed. */
function followDay() {
  const now = today();
  if (document.hidden || now === seenDay) return;
  const next = life && week === thisWeek(life, seenDay) && !$<HTMLInputElement>("text").value ? thisWeek(life) : week;
  seenDay = now;
  const focused = document.activeElement;
  if (next === week) render();
  else select(next);
  refocus(focused);
}
document.addEventListener("visibilitychange", followDay);
addEventListener("focus", followDay);

// A phone takes the graphics away from a page left in the background.
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  scene = null;
});
canvas.addEventListener("webglcontextrestored", () => {
  start();
  render();
});
calm.addEventListener("change", wake);
new ResizeObserver(([{ contentRect }]) => {
  scene?.resize(view.clientWidth, view.clientHeight); // it empties the canvas
  $("slot").setAttribute("viewBox", `0 0 ${contentRect.width} ${contentRect.height}`); // on paper, the slot follows the size of the picture
  drawNow();
}).observe(view);
matchMedia("(min-resolution: 1.5dppx)").addEventListener("change", wake); // on a sharper screen, the view keeps its size. Between two screens on the same side of 1.5, the next gesture draws it again
let scrolled = 0; // on paper the page is shorter: Chrome and Safari would leave it at the top
addEventListener("beforeprint", () => {
  scrolled = scrollY;
  drawNow();
});
addEventListener("afterprint", () => requestAnimationFrame(() => scrollTo(0, scrolled))); // not at once: Firefox still holds the page of the paper

start();
say("");
render();
await open();
