import { weeksOf } from "../../life.ts";
import { ROW, weekOf, WEEKS } from "../../weeks.ts";
import type { Drawing, Shown } from "../index.ts";
import { createFire, type Camera } from "./fire.ts";
import { LINE, middleOf, pointAt, weekAtPoint } from "./sheet.ts";

const WHITE = -ROW / 2; // the sheet before there is a life: the fire has just been lit under it
const AGES = Array.from({ length: 18 }, (_, k) => (k + 1) * 5);
// A loop drawn by hand around a week, whose ends cross.
const LOOP = `M${Array.from({ length: 40 }, (_, k) => {
  const angle = -2.2 + (k / 39) * 7;
  const wide = 1 + 0.05 * Math.sin(angle * 2 + 1) + k * 0.0035;
  return `${(Math.cos(angle) * 0.56 * wide).toFixed(3)} ${(Math.sin(angle) * 0.47 * wide).toFixed(3)}`;
}).join("L")}`;

export function draw(canvas: HTMLCanvasElement, over: SVGSVGElement): Drawing {
  const fire = createFire(canvas);
  let [width, height, covered, text] = [1, 1, 0, 1]; // `covered`: how much of the view lies under the words, at the left. `text`: its size, next to the usual one
  const paper = document.createElement("canvas"); // what is printed
  paper.id = "paper";
  let camera: Camera | null = null;
  let [now, goal, front] = [0, WHITE, WHITE];
  let drawn = 0;
  let [sharp, best] = [0, 0]; // pixels of the canvas for one of the page: now, and at most
  let slow = 0; // pictures in a row that came late
  over.innerHTML = `<g id="loop">${`<path d="${LOOP}" />`.repeat(2)}</g>${AGES.map((age) => `<text>${age}</text>`).join("")}`;
  const [loop, ...ages] = over.children;

  /** Where the camera goes: the whole sheet to watch it, or while the fire climbs to today, then the chosen week to write on it. */
  function aim({ life, week, admiring, calm }: Shown): Camera {
    const isNarrow = width < 600;
    const isClimbing = !calm && goal - front > ROW / 2 && week === Math.min(now, WEEKS - 1);
    if (!life || admiring || isClimbing) {
      // To watch, the title is at the top left, or at the bottom of a narrow window: the sheet goes beside it, or the other side of it where it is larger.
      const title = !admiring ? 0 : covered ? 230 : 190;
      const [beside, apart] = [Math.min(height / 88, (width - covered) / 68), Math.min((height - title) / 88, width / 68)];
      const isBeside = !title || (covered > 0 && beside > apart);
      const zoom = isBeside ? beside : apart;
      const spare = life && covered ? Math.min(150, width - covered - 68 * zoom) : 0; // room for the button, when there is
      return { x: isBeside && covered ? 26 : 27.6, y: 36.5 + (isBeside ? 0 : covered ? title : -title) / 2 / zoom, zoom, turn: -0.022, shift: isBeside ? (covered - spare) / 2 : 0, shade: !life || !covered ? 0 : admiring ? 1 : covered * 0.72 }; // as much smoke as the sheet beside it allows: it is about to come closer
    }
    const [x, y] = middleOf(week);
    const zoom = isNarrow ? 44 : 50;
    const clear = (width - covered) / 2 - (x + 2.3) * zoom; // how far from the words the sheet begins: then it needs no smoke
    return { x, y: y + (isNarrow ? 0.9 : 0.4), zoom, turn: -0.05, shift: covered / 2, shade: covered && Math.max(60, covered - Math.max(0, clear) * 3) };
  }

  const toView = ({ x, y, zoom, turn, shift }: Camera, [px, py]: [number, number]): [number, number] => {
    const [a, b, c, s] = [px - x, py - y, Math.cos(turn), Math.sin(turn)];
    return [width / 2 + shift + (c * a + s * b) * zoom, height / 2 - (c * b - s * a) * zoom];
  };

  /** The loop around the chosen week, and the ages along the right edge, of the sheet or of the view: every ten years, and every five from close by. */
  function write(seen: Camera, week: number | null) {
    const [x, y] = toView(seen, middleOf(week ?? 0));
    loop.setAttribute("transform", week === null ? "scale(0)" : `translate(${x} ${y}) scale(${seen.zoom})`);
    const isClose = seen.zoom > 25;
    for (const [k, text] of ages.entries()) {
      let u = 54.3; // where the sheet ends
      let at = toView(seen, pointAt(u, AGES[k] + u / ROW + 0.5));
      const edge = Math.min(width - 14, toView(seen, [54.6, LINE * (AGES[k] + 1)])[0] + 34);
      for (let step = 0; step < 3 && edge < at[0]; step++) {
        u += (edge - at[0]) / seen.zoom;
        at = toView(seen, pointAt(u, AGES[k] + u / ROW + 0.5));
      }
      text.setAttribute("x", String(edge));
      const isSeen = at[1] > 9 && at[1] < height - (isClose && covered ? 80 : 9) && (isClose || AGES[k] % 10 === 0); // whole and away from the button, or not at all
      text.setAttribute("y", String(isSeen ? at[1] : -99));
    }
  }

  /** On paper, the whole sheet whatever the window. Chrome prints the last picture a WebGL canvas showed rather than the one just drawn: another canvas carries it. */
  function print(week: number | null) {
    const view = [width, height];
    [width, height, front] = [700, 920, goal];
    const whole = { x: 27.6, y: 36.5, zoom: height / 90, turn: -0.022, shift: 0, shade: 0 };
    fire.resize(width, height, 2);
    fire.render({ camera: whole, front, near: 0, text, time: 0, blow: null, calm: true, printing: true });
    [paper.width, paper.height] = [canvas.width, canvas.height];
    paper.getContext("2d")?.drawImage(canvas, 0, 0);
    canvas.before(paper);
    over.setAttribute("viewBox", `0 0 ${width} ${height}`);
    write(whole, week);
    [width, height] = view;
  }

  return {
    lay({ life }, today) {
      now = life ? Math.min(weekOf(life.birth, today), WEEKS) : 0;
      const isWritten = life?.moments.some((moment) => weeksOf(life.birth, moment)[0] <= now && now <= weeksOf(life.birth, moment)[1]);
      goal = !life ? WHITE : now === WEEKS ? WEEKS : now + (isWritten ? 0.95 : 0.5);
      if (life) front = Math.max(front, 0);
      fire.write(life, now);
      drawn = 0;
    },
    frame(shown) {
      const { life, week, fixing, admiring, placed, calm, printing, time } = shown;
      if (printing) {
        print(life && !admiring && !fixing ? week : null);
        return false;
      }
      if (paper.isConnected) {
        paper.remove();
        fire.resize(width, height, sharp);
        drawn = 0;
      }
      over.setAttribute("viewBox", `0 0 ${width} ${height}`);
      const to = aim(shown);
      const from = camera ?? to;
      const since = time - drawn;
      const age = placed && life?.moments.includes(placed.moment) ? time - placed.start : 99; // undone, it burns no more
      const isMoving = front !== goal || age < 6 || (Object.keys(to) as (keyof Camera)[]).some((key) => from[key] !== to[key]);
      // A fire at rest is as alive at 30 pictures a second, and costs half as much.
      if (!isMoving && since < 0.03) return true;
      // A graphics card that cannot keep up gets fewer pixels.
      slow = since > 0.045 && since < 0.5 ? slow + 1 : 0;
      if (slow > 20 && sharp > 0.6) {
        [sharp, slow] = [sharp * 0.8, 0];
        fire.resize(width, height, sharp);
      }
      const share = (speed: number) => (calm || (!drawn && !camera) ? 1 : 1 - Math.exp(-Math.min(0.05, since) * speed));
      const glide = (key: keyof Camera, speed = 4.2) => (Math.abs(to[key] - from[key]) < 0.002 ? to[key] : from[key] + (to[key] - from[key]) * share(speed));
      const seen = { x: glide("x"), y: glide("y"), zoom: glide("zoom"), turn: glide("turn"), shift: glide("shift"), shade: glide("shade", to.shade > from.shade ? 30 : 1.6) }; // the smoke is there before the sheet gets under the words, and lifts once it has left
      camera = seen;
      front = calm || goal === WHITE || Math.abs(goal - front) < 0.02 ? goal : front + (goal - front) * (1 - Math.exp(-Math.min(0.05, since) * 2.4));
      drawn = time;
      text = parseFloat(getComputedStyle(canvas).fontSize) / 17; // it may grow without a change of the window
      const near = Math.min(1, Math.max(0, (seen.zoom - 16) / 22));
      const blow = placed && life && !calm && age < 6 ? { week: weeksOf(life.birth, placed.moment)[0], age } : null;
      fire.render({ camera: seen, front, near, text: life && !fixing ? text : 0, time: calm ? 12 : time, blow, calm, printing: false });
      write(seen, life && !admiring && !fixing ? week : null);
      loop.setAttribute("opacity", String(blow?.week === week && week <= front ? Math.max(0, 1 - age * 8, Math.min(1, age * 2 - 3)) : 1)); // nothing over the ember being born
      return !calm || camera !== seen;
    },
    weekAt(px, py) {
      if (!camera) return null;
      const [a, b] = [(px - width / 2 - camera.shift) / camera.zoom, (height / 2 - py) / camera.zoom];
      const [c, s] = [Math.cos(camera.turn), Math.sin(camera.turn)];
      return weekAtPoint(camera.x + c * a - s * b, camera.y + s * a + c * b);
    },
    resize(w, h) {
      if (paper.isConnected) return; // the size of the paper, not of the window
      [width, height, drawn] = [w, h, 0];
      const most = Math.min(devicePixelRatio || 1, w < 600 ? 2 : 1.5); // fire is soft: more would only heat the computer
      if (most !== best) sharp = best = most;
      covered = parseFloat(getComputedStyle(canvas).getPropertyValue("--covered")) || 0;
      fire.resize(w, h, sharp);
    },
  };
}
