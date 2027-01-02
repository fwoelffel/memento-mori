import { birthProblem, CATEGORIES, fits, formatLife, parseLife, TEXT_MAX, weeksOf, type Category, type Life, type Moment } from "./life.ts";
import { browserStore, LIFE, linkStore, read, serverStore, write, type Problem } from "./store.ts";
import { bricks, isStyle, loadStyle, type Drawing, type Shown, type Style, type StyleName } from "./styles/index.ts";
import { ROW, toDay, toIso, today, weekOf, WEEKS, weekSpan } from "./weeks.ts";
import { isLanguage, WORDS, type Language } from "./words.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// ?life=<path or address> shows the life of that file, and never touches the one that is kept.
const link = new URLSearchParams(location.search).get("life");
// Chosen when the app is built: "--mode server" keeps the life on the server that gives the page.
const isServed = import.meta.env.MODE === "server";
const store = link ? linkStore(link) : isServed ? serverStore() : browserStore();
const DEMO = "demo-life.json";
const LANGUAGE = "memento-mori:language";
const STYLE = "memento-mori:style";

const chosen = read(LANGUAGE);
let language: Language = isLanguage(chosen) ? chosen : navigator.language.startsWith("fr") ? "fr" : "en";
const remembered = read(STYLE);
let styleName: StyleName = isStyle(remembered) ? remembered : "bricks"; // the one asked for, perhaps still on its way
let style: Style = bricks;
const wordsNow = () => ({ ...WORDS[language], ...style.words[language] });
let words = wordsNow();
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
let placed: Shown["placed"] = null;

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
  const isStanding = (!!standing() && $("message").textContent.startsWith(standing())) || isSame(loaded.life, refused);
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
/** The chosen language, in the region of the browser: 31 December in the United Kingdom, December 31 in the United States. */
const dateFormat = () => new Intl.DateTimeFormat(navigator.languages.find((tag) => tag.startsWith(language)) ?? language, { dateStyle: "long", timeZone: "UTC" });
const momentName = ({ text, category }: Moment) => text || words.categories[category];

function momentLine(moment: Moment): HTMLLIElement {
  const line = document.createElement("li");
  line.innerHTML = `${style.picture(moment.category)}<span></span><button type="button" class="icon"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button>`;
  const text = line.querySelector("span")!;
  if (moment.text) text.append(Object.assign(document.createElement("b"), { textContent: moment.text }));
  text.append(words.categories[moment.category]);
  const remove = line.querySelector("button")!;
  const wait = life ? weeksOf(life.birth, moment)[0] - thisWeek(life) : 0;
  remove.ariaLabel = words.remove(momentName(moment), wait);
  remove.addEventListener("click", ({ timeStamp }) => {
    if (!life) return;
    takenOut = timeStamp;
    void change({ ...life, moments: life.moments.filter((other) => other !== moment) }, words.removed(momentName(moment), wait));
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
    entry.innerHTML = `<button type="button">${style.picture(moment.category)}<span></span></button>`;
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

/** Writes the page again from the life and the chosen week. The life is only laid again when it is another one, on another day or in another drawing. */
function render() {
  const now = today();
  const setup = !life || fixing;
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll<HTMLElement>("[data-t]")) element.textContent = words[element.dataset.t as "title"];
  document.title = words.title;
  $("language").textContent = language === "fr" ? "English" : "Français";
  $("language").lang = language === "fr" ? "en" : "fr";
  $("style").textContent = words.styles[otherStyle()];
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
  $("admire").hidden = setup || !drawing;
  $("admire").textContent = admiring ? words.back : words.admire;
  $("view").classList.toggle("ready", !setup && !!drawing);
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
  for (const [k, button] of [...$("categories").children].entries()) {
    button.lastChild!.textContent = words.categories[CATEGORIES[k]];
    button.classList.toggle("last", CATEGORIES[k] === last);
  }
  if (life !== laidFrom.life || now !== laidFrom.now || drawing !== laidFrom.drawing) {
    laidFrom = { life, now, drawing };
    drawing?.lay(shown(), now);
  }
  wake();
}

// ---------- The drawing
const view = $("view");
let canvas = $<HTMLCanvasElement>("scene");
const over = document.querySelector<SVGSVGElement>("#over")!;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clock = () => performance.now() / 1000;
let drawing: Drawing | null = null;
let printing = false;
let laidFrom: { life: Life | null; now: number; drawing: Drawing | null } = { life: null, now: 0, drawing: null }; // a life is replaced, never changed in place: comparing it is enough
const shown = (): Shown => ({ life, week, fixing, admiring, placed, calm: calm.matches, printing, time: clock() });

function start() {
  for (const left of view.querySelectorAll("canvas")) if (left !== canvas) left.remove(); // of a drawing lost while it was being printed
  try {
    drawing = style.draw(canvas, over);
    drawing.resize(canvas.clientWidth, canvas.clientHeight);
  } catch (error) {
    console.error(error);
  }
  $("no-scene").hidden = !!drawing;
}

const sheet = new CSSStyleSheet(); // a <style> would be refused by a server that only allows its own files
document.adoptedStyleSheets = [sheet];
/** Puts a style on the page, which keeps all the rest: the week, the words being typed, what can be undone. */
function wear(next: Style) {
  style = next;
  words = wordsNow();
  sheet.replaceSync(style.css);
  document.body.hidden = false;
  document.documentElement.className = ""; // the colours the page opened on
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = getComputedStyle(document.documentElement).backgroundColor;
  for (const [k, button] of [...$("categories").children].entries()) button.innerHTML = `${style.picture(CATEGORIES[k])}<span></span>`;
  // A canvas keeps the first context it gives, and draws no more once it is released: each drawing has its own.
  const old = canvas;
  canvas = old.cloneNode() as HTMLCanvasElement;
  old.replaceWith(canvas);
  if (drawing) old.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  drawing = null;
  over.replaceChildren();
  listen(canvas);
  start();
}

/** A phone takes the graphics away from a page left in the background. */
function listen(to: HTMLCanvasElement) {
  to.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (to === canvas) drawing = null;
  });
  to.addEventListener("webglcontextrestored", () => {
    if (to !== canvas) return;
    start();
    render();
  });
}

let asked = 0;
function wake() {
  asked ||= requestAnimationFrame(frame);
}
function frame() {
  asked = 0;
  if (drawing?.frame(shown())) wake();
}

/** Draws at once, when the canvas is about to be shown or printed: a browser does not keep its picture any longer. */
function drawNow() {
  cancelAnimationFrame(asked);
  frame();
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
  placed = { moment, start: clock() };
  void change({ ...life, moments: [...life.moments, moment] }, words.placed(momentName(moment), week - thisWeek(life)));
  field.value = "";
  render();
}

for (const category of CATEGORIES) {
  const button = document.createElement("button");
  button.type = "button";
  button.addEventListener("click", () => place(category));
  $("categories").append(button);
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
  if (!life || fixing || event.target !== canvas) return;
  const box = canvas.getBoundingClientRect();
  const at = drawing?.weekAt(event.clientX - box.left, event.clientY - box.top) ?? null;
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
  write(LANGUAGE, language);
  words = wordsNow();
  reword();
});

/** Everything that was said is said again in other words, or no more. */
function reword() {
  say("");
  clearErrors();
  if (misfit) checkBirth();
  render();
}

/** What is still wrong matters more: it is said first. */
const sayNotStyled = () => say(problem ? `${standing()} ${words.notStyled}` : words.notStyled);
const otherStyle = (): StyleName => (styleName === "bricks" ? "ash" : "bricks");
/** The style on the page stays until the next one is there. Only the last one asked for counts. */
$("style").addEventListener("click", async () => {
  const before = styleName;
  const name = (styleName = otherStyle());
  render();
  const next = await loadStyle(name).catch(() => null);
  if (styleName !== name) return;
  if (!next) {
    styleName = before;
    render();
    return sayNotStyled();
  }
  write(STYLE, name);
  if (next === style) return;
  if (list.open) list.close(); // its entries hold the pictures of the other style
  wear(next);
  reword();
  if (!document.activeElement?.matches("input")) $("style").scrollIntoView({ block: "nearest" }); // one may have gone back to writing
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
  placed = null;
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

calm.addEventListener("change", wake);
new ResizeObserver(([{ contentRect }]) => {
  drawing?.resize(canvas.clientWidth, canvas.clientHeight); // it empties the canvas
  over.setAttribute("viewBox", `0 0 ${contentRect.width} ${contentRect.height}`); // on paper, it follows the size of the picture
  drawNow();
}).observe(view);
matchMedia("(min-resolution: 1.5dppx)").addEventListener("change", wake); // on a sharper screen, the view keeps its size. Between two screens on the same side of 1.5, the next gesture draws it again
let scrolled = 0; // on paper the page is shorter: Chrome and Safari would leave it at the top
addEventListener("beforeprint", () => {
  scrolled = scrollY;
  printing = true;
  drawNow();
});
addEventListener("afterprint", () => {
  printing = false;
  requestAnimationFrame(() => scrollTo(0, scrolled)); // not at once: Firefox still holds the page of the paper
  wake();
});

const opening = await loadStyle(styleName).catch(() => null); // one that cannot be downloaded leaves the bricks
if (!opening) styleName = "bricks";
wear(opening ?? bricks);
say("");
render();
await open();
if (!opening) sayNotStyled();
