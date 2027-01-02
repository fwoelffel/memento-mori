import type { Life } from "../../life.ts";
import { weeksOf, type Category } from "../../life.ts";
import { ROW, WEEKS, YEARS } from "../../weeks.ts";
import type { Drawing } from "../index.ts";
import { layBricks } from "./bricks.ts";
import { COLORS, MARKS } from "./picture.ts";
import { createScene, fallTime, type Box, type Camera, type Color } from "./scene.ts";

const rgb = (hex: string): Color => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as unknown as Color;
const SHADES = Object.fromEntries(Object.entries(COLORS).map(([category, shades]) => [category, shades.map(rgb)])) as Record<Category, Color[]>;
const WHITES = ["#ffffff", "#f3f9fc", "#e9f3f8"].map(rgb);
// --sky and --plate of bricks.css, written again.
const [SKY, PLATE, STUD] = ["#8ed0f2", "#bfe6f8", "#cbecfa"].map(rgb);
const DROP = 6;
const touch = matchMedia("(pointer: coarse)");

export function draw(canvas: HTMLCanvasElement, over: SVGSVGElement): Drawing {
  const scene = createScene(canvas);
  let [width, height] = [1, 1];
  let heights: number[] = Array<number>(WEEKS).fill(0);
  let camera: Camera | null = null;
  let drawn = 0;
  over.innerHTML = '<path class="halo" /><path />';

  /** Where the camera goes: the whole plate to admire it, the chosen week to build. */
  function aim(life: Life | null, week: number, admiring: boolean): Camera {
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

  /** The red slot of the chosen week. */
  function drawSlot(week: number | null, seen: Camera) {
    let line = "";
    if (week !== null) {
      const [x, z] = [week % ROW, Math.floor(week / ROW)];
      const corners = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]];
      line = `M${corners.map(([a, b]) => scene.project(seen, a, heights[week], b).join(" ")).join("L")}Z`;
    }
    for (const path of over.children) path.setAttribute("d", line);
  }

  return {
    lay({ life, placed, calm }, today) {
      const box = { depth: 1, mark: 0, studs: true, glass: false, drop: 0 };
      const boxes: Box[] = [{ ...box, x: -0.7, y: -1, z: -0.7, length: ROW + 1.4, height: 1, depth: YEARS + 1.4, color: PLATE, studs: false }];
      for (let row = 0; row < YEARS; row++) boxes.push({ ...box, x: 0, y: 0, z: row, length: ROW, height: 0, color: STUD });
      if (life) {
        const laid = layBricks(life, today);
        heights = laid.heights;
        for (const { week, length, y, height, moment, future } of laid.bricks) {
          const [x, z] = [week % ROW, Math.floor(week / ROW)];
          const color = moment ? SHADES[moment.category][Math.round(week + y) % 3] : WHITES[(z * 7 + x) % 3];
          const drop = moment && moment === placed?.moment && !calm ? DROP : 0;
          boxes.push({ ...box, x, y, z, length, height, color, mark: moment ? Object.keys(MARKS).indexOf(moment.category) : 0, glass: future ?? false, drop });
        }
      }
      scene.set(boxes);
    },
    frame({ life, week, fixing, admiring, placed, calm, time }) {
      const goal = aim(life, week, admiring);
      const share = calm || !camera ? 1 : 1 - Math.exp(-Math.min(0.05, time - drawn) * 5.5);
      drawn = time;
      const from = camera ?? goal;
      const glide = (key: keyof Camera) => (Math.abs(goal[key] - from[key]) < 0.002 ? goal[key] : from[key] + (goal[key] - from[key]) * share);
      const seen = { x: glide("x"), z: glide("z"), zoom: glide("zoom"), yaw: glide("yaw"), pitch: glide("pitch") };
      camera = seen;
      const since = time - (placed?.start ?? time); // counted from the last brick: in a page left open for days, the clock is too large a number for the shader
      const landing = placed && !calm ? fallTime(DROP) : -9;
      const at = placed && life ? weeksOf(life.birth, placed.moment)[0] : 0;
      scene.render(seen, since, { x: (at % ROW) + 0.5, z: Math.floor(at / ROW) + 0.5, time: landing }, SKY);
      drawSlot(life && !admiring && !fixing ? week : null, seen);
      const settled = (Object.keys(goal) as (keyof Camera)[]).every((key) => seen[key] === goal[key]);
      return !settled || since < landing + 2;
    },
    /** Going down from the highest brick, the first one met. */
    weekAt(px, py) {
      if (!camera) return null;
      for (let y = Math.max(...heights); y >= 0; y -= 0.1) {
        const [x, z] = scene.unproject(camera, px, py, y).map(Math.floor);
        const at = z * ROW + x;
        if (x >= 0 && x < ROW && z >= 0 && z < YEARS && heights[at] >= y - 0.1) return at;
      }
      return null;
    },
    resize(w, h) {
      [width, height] = [w, h];
      scene.resize(w, h);
    },
  };
}
