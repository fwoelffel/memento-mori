import type { Category } from "../../life.ts";

// Three shades of each colour, so that neighbours can be told apart: plain, light, dark.
export const COLORS: Record<Category, string[]> = {
  family: ["#e2382c", "#f2594a", "#c92c22"],
  love: ["#f08fb4", "#f9aecb", "#e5719c"],
  studies: ["#ffd02e", "#ffdf66", "#fbbd14"],
  work: ["#3d6fd6", "#5d8cea", "#2f5cbd"],
  travel: ["#1b9a59", "#35b874", "#128049"],
  other: ["#f58a1f", "#ffa64a", "#e27610"],
};
// The mark that tells a category without its colour, in the order the scene counts them: nothing, a ring, a cross, a dot, a line and a bar.
export const MARKS: Record<Category, string> = {
  family: "",
  love: "M-.21 0a.21 .21 0 1 0 .42 0a.21 .21 0 1 0-.42 0",
  studies: "M0-.19V.19M-.19 0H.19",
  work: "M-.08 0a.08 .08 0 1 0 .16 0a.08 .08 0 1 0-.16 0",
  travel: "M-.19 0H.19",
  other: "M0-.19V.19",
};

/** A small brick, in SVG. */
export function picture(category: Category): string {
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
