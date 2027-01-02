/** Draws bricks and studs in 3D with WebGL 2: one mesh for each, repeated, a shadow map and a camera without perspective. It knows nothing of weeks. */
export type Color = readonly [number, number, number];
/** One unit is a stud. `mark`: what is printed on it, from 1 to 5 a ring, a cross, a dot, a line and a bar (0: nothing). `start` and `drop`: when it falls, in seconds on the clock given to `render()`, and from how high (0: it is at rest). */
export type Box = { x: number; y: number; z: number; length: number; height: number; depth: number; color: Color; mark: number; studs: boolean; glass: boolean; start: number; drop: number };
/** `x`, `z`: the point of the plate in the middle of the view. `zoom`: pixels per stud. */
export type Camera = { x: number; z: number; zoom: number; yaw: number; pitch: number };
/** Where and when a brick lands: the bricks around it jump. */
export type Hit = { x: number; z: number; time: number };
type Vec = readonly [number, number, number];

const GRAVITY = 0.34;
/** Seconds a brick takes to fall from a height. The same as in the shader. */
export const fallTime = (drop: number) => GRAVITY * Math.sqrt(drop / 4.5);

const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 aV;    // mesh: a box of side 1, or a cylinder (stud)
layout(location=1) in vec3 aN;
layout(location=2) in vec3 iPos;
layout(location=3) in vec4 iSize; // length, height, depth, place of the stud along the length
layout(location=4) in vec3 iCol;
layout(location=5) in vec2 iAnim; // start, drop
layout(location=6) in float iMark;
uniform mat4 uVP; uniform float uTime, uStud; uniform vec3 uHit;
out vec3 vN, vC, vW; out vec2 vUV; flat out vec2 vS; flat out float vMark;
void main() {
  float t = uTime - iAnim.x, fall = ${GRAVITY} * sqrt(iAnim.y / 4.5), lift = 0., squash = 1.;
  if (iAnim.y > 0.) {
    float k = clamp(t / fall, 0., 1.), u = t - fall;
    lift = iAnim.y * (1. - k * k);
    if (u > 0. && u < .8) squash = 1. - .34 * exp(-9. * u) * cos(24. * u);
  }
  if (iPos.y >= 0. && iSize.y > 0.) { // bricks jump, the plate does not
    float d = distance(iPos.xz + iSize.xz * .5, uHit.xy), w = uTime - uHit.z - d / 42.;
    if (w > 0. && w < 1.2) lift += .75 * abs(sin(w * 13.)) * exp(-w * 6.) * exp(-d / 13.) * step(.6, d);
  }
  bool stud = uStud > .5;
  vec3 p = stud ? vec3(aV.x * .3 + iSize.w, aV.y * .2 + iSize.y * squash, aV.z * .3 + .5) : aV * vec3(iSize.x, iSize.y * squash, iSize.z);
  p += iPos; p.y += lift;
  vN = aN; vC = iCol; vW = p; vMark = iMark;
  vS = stud ? vec2(1.) : abs(aN.y) > .5 ? iSize.xz : abs(aN.x) > .5 ? iSize.zy : iSize.xy;
  vUV = stud ? aV.xz : (abs(aN.y) > .5 ? aV.xz : abs(aN.x) > .5 ? aV.zy : aV.xy) * vS;
  gl_Position = uVP * vec4(p, 1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN, vC, vW; in vec2 vUV; flat in vec2 vS; flat in float vMark;
uniform sampler2DShadow uShadow; uniform mat4 uLight; uniform vec3 uEye, uSun, uSide; uniform float uStud, uZoom, uAlpha, uTexel;
out vec4 o;
float lit(vec3 n) {
  if (dot(n, uSun) <= .02) return 0.;
  vec3 p = (uLight * vec4(vW + n * .05, 1.)).xyz * .5 + .5; float s = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture(uShadow, vec3(p.xy + vec2(x, y) * uTexel * 1.1, p.z - .0012));
  return s / 9.;
}
float pill(vec2 p) { return length(vec2(max(abs(p.x) - .19, 0.), p.y)) - .08; }
void main() {
  vec3 n = normalize(vN), ink = vec3(.086, .141, .18); // --ink of style.css
  float l = lit(n), white = smoothstep(.3, .75, min(vC.r, min(vC.g, vC.b)));
  float side = n.y > .5 ? 1. : mix(.86, .93, white) + mix(.1, .06, white) * dot(n, uSide);
  vec3 c = vC * side; c = mix(c * mix(vec3(.84, .68, .74), vec3(.68, .77, .9), white), c, n.y > .5 ? l : mix(mix(.55, .74, white), 1., l));
  float line, near = smoothstep(9., 17., uZoom), strength = clamp((uZoom - 3.) / 15., mix(.66, .36, white), .92);
  if (uStud > .5) {
    float r = length(vUV), w = max(fwidth(r), 1e-4);
    line = n.y > .5 ? smoothstep(1. - 2.2 * w, 1. - .9 * w, r) : 1. - smoothstep(.12, .34, abs(dot(n, uEye)) / max(length(uEye.xz), .2));
    strength = n.y > .5 ? mix(.16, .74, near) : .74 * near; // from afar, outlined studs turn white to grey
  } else {
    vec2 w = max(fwidth(vUV), vec2(1e-4)), e = min(vUV, vS - vUV) / w;
    line = 1. - smoothstep(.5, 1.35, min(e.x, e.y));
  }
  // The mark is on the sides of a brick and on top of its studs. See-through, only in front: the other side shows through the next brick.
  bool marked = vMark > .5 && (uStud > .5 ? n.y > .5 : n.z > .5 || (n.x > .5 && uAlpha > .99));
  vec2 p = uStud > .5 ? vUV * .42 : vUV - vS * .5;
  float r = length(p), d = vMark < 1.5 ? abs(r - .21) - .065 : vMark < 2.5 ? min(pill(p), pill(p.yx)) : vMark < 3.5 ? r - .16 : vMark < 4.5 ? pill(p) : pill(p.yx);
  float soft = max(.5 * fwidth(d), 1e-4), drawn = max(line * strength, marked ? near * (1. - smoothstep(-soft, soft, d)) : 0.);
  o = vec4(mix(c, ink, drawn), mix(uAlpha, 1., drawn));
}`;

const DEPTH = `#version 300 es
precision mediump float; void main() {}`;

/** Two triangles for each side seen; the bottom never is. Position, then normal. */
function boxMesh(): number[] {
  const mesh: number[] = [];
  const quad = (n: Vec, a: Vec, b: Vec, c: Vec, d: Vec) => {
    for (const v of [a, b, c, a, c, d]) mesh.push(...v, ...n);
  };
  quad([0, 1, 0], [0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]);
  quad([0, 0, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]);
  quad([0, 0, -1], [1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]);
  quad([1, 0, 0], [1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]);
  quad([-1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]);
  return mesh;
}

function studMesh(sides = 18): number[] {
  const mesh: number[] = [];
  for (let i = 0; i < sides; i++) {
    const [x, z, X, Z] = [i, i + 1].flatMap((k) => [Math.cos((k / sides) * 2 * Math.PI), Math.sin((k / sides) * 2 * Math.PI)]);
    mesh.push(0, 1, 0, 0, 1, 0, X, 1, Z, 0, 1, 0, x, 1, z, 0, 1, 0);
    const [a, b, c, d] = [[x, 0, z, x, 0, z], [x, 1, z, x, 0, z], [X, 1, Z, X, 0, Z], [X, 0, Z, X, 0, Z]];
    mesh.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  return mesh;
}

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Right, up and towards the eye. */
function axes(yaw: number, pitch: number): [Vec, Vec, Vec] {
  const [s, c, S, C] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  return [[c, 0, -s], [-S * s, C, -S * c], [s * C, S, c * C]];
}
const ortho = ([r, u, e]: [Vec, Vec, Vec], at: Vec, sx: number, sy: number, sz: number) =>
  new Float32Array([r[0] * sx, u[0] * sy, -e[0] * sz, 0, r[1] * sx, u[1] * sy, -e[1] * sz, 0, r[2] * sx, u[2] * sy, -e[2] * sz, 0, -dot(r, at) * sx, -dot(u, at) * sy, dot(e, at) * sz, 1]);

export type Scene = ReturnType<typeof createScene>;

/** Throws when the browser cannot draw it. */
export function createScene(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false });
  if (!context) throw new Error("WebGL 2 is missing");
  const gl = context;

  function program(fragment: string) {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("WebGL 2 has no shader left");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? "shaders");
    return { made, at: (name: string) => gl.getUniformLocation(made, name) };
  }
  const color = program(FRAGMENT);
  const depth = program(DEPTH);

  const FLOATS = 13;
  function batch(mesh: number[]) {
    const array = gl.createVertexArray();
    const instances = gl.createBuffer();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
    for (const k of [0, 1]) {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (const [k, size, offset] of [[2, 3, 0], [3, 4, 3], [4, 3, 7], [5, 2, 10], [6, 1, 12]]) {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, size, gl.FLOAT, false, FLOATS * 4, offset * 4);
      gl.vertexAttribDivisor(k, 1);
    }
    let count = 0;
    return {
      set(rows: number[][]) {
        count = rows.length;
        gl.bindBuffer(gl.ARRAY_BUFFER, instances);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows.flat()), gl.DYNAMIC_DRAW);
      },
      draw() {
        gl.bindVertexArray(array);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.length / 6, count);
      },
    };
  }
  const solid = { boxes: batch(boxMesh()), studs: batch(studMesh()) };
  const glass = { boxes: batch(boxMesh()), studs: batch(studMesh()) };

  const SIZE = Math.min(matchMedia("(max-width: 760px)").matches ? 2048 : 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const shadow = gl.createTexture();
  const target = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, shadow);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);

  let width = 1;
  let height = 1;
  const sharp = (size: number) => Math.round(size * Math.min(devicePixelRatio || 1, 2));

  return {
    resize(w: number, h: number) {
      [width, height] = [w, h];
      canvas.width = sharp(w);
      canvas.height = sharp(h);
    },
    set(boxes: Box[]) {
      for (const [to, seeThrough] of [[solid, false], [glass, true]] as const) {
        const some = boxes.filter((box) => box.glass === seeThrough);
        const row = (b: Box, stud: number) => [b.x, b.y, b.z, b.length, b.height, b.depth, stud, ...b.color, b.start, b.drop, b.mark];
        to.boxes.set(some.filter((box) => box.height > 0).map((box) => row(box, 0)));
        to.studs.set(some.filter((box) => box.studs).flatMap((box) => Array.from({ length: box.length }, (_, k) => row(box, k + 0.5))));
      }
    },
    /** From the scene to pixels of the view. */
    project(camera: Camera, x: number, y: number, z: number): [number, number] {
      const [right, up] = axes(camera.yaw, camera.pitch);
      const p: Vec = [x - camera.x, y, z - camera.z];
      return [width / 2 + dot(right, p) * camera.zoom, height / 2 - dot(up, p) * camera.zoom];
    },
    /** From a pixel of the view to the point of the scene seen there at height `y`. */
    unproject(camera: Camera, px: number, py: number, y: number): [number, number] {
      const [r, u, e] = axes(camera.yaw, camera.pitch);
      const a = (px - width / 2) / camera.zoom;
      const b = (height / 2 - py) / camera.zoom;
      const s = (y - u[1] * b) / e[1];
      return [r[0] * a + u[0] * b + e[0] * s + camera.x, r[2] * a + u[2] * b + e[2] * s + camera.z];
    },
    render(camera: Camera, time: number, hit: Hit, sky: Color) {
      if (canvas.width !== sharp(width)) this.resize(width, height); // the window went to another screen
      const at: Vec = [camera.x, 0, camera.z];
      const sun = axes(camera.yaw - 1.3, 0.86);
      const radius = Math.min(60, (Math.max(width, height) / camera.zoom) * 0.7 + 8);
      const light = ortho(sun, at, 1 / radius, 1 / radius, 1 / 160);
      const eye = axes(camera.yaw, camera.pitch);
      const draw = ({ made, at: place }: typeof color, view: Float32Array) => {
        gl.useProgram(made);
        gl.uniformMatrix4fv(place("uVP"), false, view);
        gl.uniform1f(place("uTime"), time);
        gl.uniform3f(place("uHit"), hit.x, hit.z, hit.time);
        return (group: typeof solid, studs: boolean) => {
          gl.uniform1f(place("uStud"), 0);
          group.boxes.draw();
          gl.uniform1f(place("uStud"), 1);
          if (studs) group.studs.draw();
        };
      };
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, SIZE, SIZE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      draw(depth, light)(solid, camera.zoom > 11.5); // from afar, the shadows of the studs only grey the white field
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...sky, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const paint = draw(color, ortho(eye, at, (2 * camera.zoom) / width, (2 * camera.zoom) / height, 1 / 260));
      gl.uniformMatrix4fv(color.at("uLight"), false, light);
      gl.uniform3fv(color.at("uEye"), eye[2]);
      gl.uniform3fv(color.at("uSun"), sun[2]);
      gl.uniform3fv(color.at("uSide"), axes(camera.yaw - 1.08, 0)[2]);
      gl.uniform1f(color.at("uZoom"), camera.zoom);
      gl.uniform1f(color.at("uTexel"), 1 / SIZE);
      gl.uniform1f(color.at("uAlpha"), 1);
      paint(solid, true);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(color.at("uAlpha"), 0.66);
      paint(glass, true);
    },
  };
}
