import { weeksOf, type Life } from "../../life.ts";
import { ROW, WEEKS, YEARS } from "../../weeks.ts";
import { LINE, middleOf, pointAt } from "./sheet.ts";

/** Draws the sheet and its fire with WebGL 2: one shader for the whole view, and the sparks. */
/** `x`, `y`: the point of the sheet in the middle of the view, which `shift` moves aside, in pixels. `zoom`: pixels a week. `shade`: how far the words reach from the left, in pixels; 1 when only the title and the button in the corner are left. */
export type Camera = { x: number; y: number; zoom: number; turn: number; shift: number; shade: number };
export type Seen = {
  camera: Camera;
  /** How many weeks have burnt. */
  front: number;
  /** From 0, the whole sheet, to 1, close enough to read the weeks. */
  near: number;
  /** How large the text is, next to its usual size: the button in the corner grows with it. 0 when there is no button. */
  text: number;
  time: number;
  /** The moment being blown on: its week, and for how long. */
  blow: { week: number; age: number } | null;
  calm: boolean;
  printing: boolean;
};

// The waves of `sheet.ts`, written again.
const SHARED = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uSize, uHearth; uniform vec4 uCam; uniform float uShade, uText, uNear, uDpr, uTurn, uTime, uFront, uBlowAge; uniform vec3 uBlow; // where, and 1 on the ash or 2 on the paper
const float H = ${LINE};
vec2 place(vec2 p) {
  float swell = (2.4*sin(p.x*.083+1.3+p.y*.02) + 1.3*sin(p.x*.19-p.y*.035+4.) + .55*sin(p.x*.43+p.y*.06)) * (1.-smoothstep(52.,72.,p.y));
  return vec2(p.x + .4*sin(p.y*.3) + .28*sin(p.y*.71+2.), p.y/H + swell);
}
mat2 turned(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
/** The smoke the words lie in: at the left, around the title and the button in the corner, and behind the ages. c: pixels of the page, from its bottom left. n: how far it drifts. */
float lit(vec2 c, float n) {
  float wide = uSize.x/uDpr, k = min(1., wide/1150.), right = wide - c.x, edge = uShade*1.7 - 266., margin = min(120., wide*.16), long_ = wide < 861. ? 82. : 96.;
  float button = length(max(abs(vec2(right, c.y) - (wide < 861. ? vec2(44., 30.) : vec2(64., 48.)) - vec2(long_, 0.)*uText) - vec2(long_, 14.)*uText, 0.)) + (uText > 0. ? 0. : 999.);
  float title = length(max(vec2(c.x - 390., uSize.y/uDpr - c.y - 210.*uText), 0.));
  float words = mix(1., smoothstep(edge, edge + 230.*k, c.x - 190.*k*n), clamp(uShade/60. - .02, 0., 1.));
  return words * mix(1., smoothstep(16., 84., button - 34.*(n - .5)) * smoothstep(8., 62., title - 30.*(n - .5)), min(1., uShade)) * mix(1., smoothstep(.2*margin, margin, right - margin*.5*n), uNear);
}`;

const SHEET = `${SHARED}
uniform sampler2D uNoise, uMarks, uGlow;
uniform float uCalm, uTarget, uPrint, uLit;
out vec4 o;
vec4 n4(vec2 p) { return texture(uNoise, p); }
float fbm(vec2 p) { return n4(p).r*.5 + n4(p*2.03+.17).g*.27 + n4(p*4.1+.4).b*.15 + n4(p*8.3+.7).a*.08; }
// What burns: dark red, orange, nearly white.
vec3 hot(float h) { h = max(h, 0.); return vec3(1.1*smoothstep(0.,.6,h) + .55*h*h, .20*smoothstep(.15,.9,h) + .95*smoothstep(.75,2.1,h), .012*h + .8*smoothstep(1.5,2.9,h)) * min(1.7, .25 + h*.95); }
float px;
/** A tongue of fire over its foot, high in weeks. */
float tongue(vec2 e, float high, float seed) {
  float up = e.y/high; if (up < -.1 || up > 1.) return 0.;
  e.x += (n4(vec2(e.y*.05 - uTime*.40, seed)).r-.5)*.55*up*high + (n4(vec2(e.x*.3 + seed, e.y*.16 - uTime*.9)).g-.5)*.9*up;
  float wide = high*.19*pow(max(0., 1.-up), .7)*mix(.62, 1., smoothstep(0., .22, up)) + .015;
  return smoothstep(0., .6, 1. - abs(e.x)/wide) * (1. - smoothstep(.55, 1., up));
}
/** A line of ink: thinner than a pixel, it pales instead. */
float ink(float away, float half_) { return (1. - smoothstep(half_, half_ + px, away)) * min(1., (2.*half_ + px*.5)/px); }
/** How far from the strokes of a week: one for each moment, leaning like handwriting, and a fifth across. What lasted runs along the line. */
float strokes(vec2 l, int bits, float g, vec2 q) {
  int n = bits & 15; float near = 9.;
  for (int k = 0; k < min(n, 4); k++) {
    float a = fract(g*7.31 + float(k)*.37), b = fract(g*3.7 + float(k)*.61);
    vec2 e = l - vec2((float(k) - float(min(n, 4)-1)*.5)*.19 + (a-.5)*.05, .03 + (b-.5)*.05);
    e.x -= e.y*(.26 + .2*(a-.5)) + .022*sin(e.y*11. + g*40.);
    near = min(near, length(vec2(e.x, max(abs(e.y) - .15 - .06*b, 0.))));
  }
  if (n > 4) { vec2 e = l - vec2(0., .03); e.y -= e.x*.3; near = min(near, length(vec2(max(abs(e.x)-.40, 0.), e.y))); }
  if ((bits & 48) > 0) near = min(near, length(vec2(max(max(((bits & 16) > 0 ? -.5 : -.34) - l.x, l.x - ((bits & 32) > 0 ? .5 : .34)), 0.), l.y - .03 - .06*sin(q.x*1.7 + floor(q.y)*2.) - .03*sin(q.x*4.3))));
  return near;
}
void main() {
  vec2 p = uCam.xy + turned(uTurn) * (gl_FragCoord.xy - uSize*.5 - vec2(uCam.w, 0.)) / uCam.z, q = place(p);
  px = 1./uCam.z;
  float t = uTime, at = mod(uFront, 52.);
  vec4 g1 = n4(p*.021), g2 = n4(p*.083+.3), g3 = n4(p*.37+.6), g4 = n4(p*1.3);
  // ---------- The front: d > 0 has burnt, in years
  float front = floor(uFront/52.) + q.x/52. + 1. - smoothstep(at-.35, at+.35, q.x);
  float d = front - q.y + (g2.r-.5)*.42 + (g3.g-.5)*.26 + (g4.b-.5)*.12*uNear;
  float burnt = smoothstep(-px, px, d*H);
  float alive = exp(-pow((q.x-at)/6., 2.)) * uLit; // where the fire eats, this week

  // ---------- The edges: the paper was cut, the ash is eaten away
  float eaten = burnt * smoothstep(0., 9., d);
  float side = min(p.x+2.3, 54.3-p.x) - .2*(g2.b-.5) - eaten*(1.9*g1.g + 2.2*(g2.g-.35) + .7*(g3.r-.5));
  float foot = (q.y - .35)*H + .9 - 2.4*(g2.a-.4) - .8*(g3.b-.5);
  float top = 92.4*H - p.y + .12*(g3.a-.5);
  float inside = min(min(side, foot), top), sheet = smoothstep(0., 1.5*px, inside);

  // ---------- The week here
  float line = q.y - q.x/52.;
  ivec2 c = ivec2(floor(q.x), floor(line));
  vec4 m = c.x >= 0 && c.x < 52 && c.y >= 0 && c.y < 90 ? texelFetch(uMarks, c, 0) : vec4(-1);
  int bits = m.r < 0. ? 0 : int(m.r*255.+.5); float g = m.a;
  vec2 l = vec2(q.x - float(c.x) - .5, (line - float(c.y) - .5)*H) + (g3.rg-.5)*.07;
  float dash = m.r < 0. ? 0. : ink(abs(l.y+.27), .013) * ink(max(abs(l.x)-.36, 0.), .01);
  bool isTarget = float(c.y*52 + c.x) == uTarget;
  float a = uBlowAge;
  if (isTarget && uBlow.z < 1.5 && a < .2 && (bits & 15) > 0) bits--; // the week as it was, until it catches
  float stroke = bits > 0 ? strokes(l, bits, g, q) : 9.;

  if (uPrint > .5) { // black ink on a white page: the ash prints, the paper does not
    float mark = ink(stroke, mix(.055, .035, uNear));
    float black = mix(max(dash*.45, mark*.95), mix(.66 + .3*fbm(p*.13+.2), 0., max(mark, dash*.35)), burnt);
    black = max(black*sheet, .55*(1.-smoothstep(.5*px, 1.7*px, abs(inside))));
    o = vec4(vec3(1.-black), 1.); return;
  }

  // ---------- Where the light comes from
  float breath = .84 + .16*sin(t*.9)*sin(t*.37+1.);
  float flicker = mix(.66 + .7*n4(vec2(q.x*.02, t*.11)).r, 1., uCalm);
  vec2 vh = (p - uHearth)*vec2(.8, 1.); float hearth = uLit/(1. + dot(vh,vh)*mix(.011, .030, uNear)), under = flicker*breath;
  float gasp = 0.;
  if (uBlow.z > 0.) { gasp = smoothstep(0.,.07,a)*(1.-smoothstep(.13,.22,a)); under *= 1. - .6*gasp + (uBlow.z < 1.5 ? .6 : .2)*step(.18,a)*exp(-max(a-.18,0.)*1.5); }
  float torch = 0., wave = 0.; vec2 v = p - uBlow.xy; float vd = length(v);
  if (uBlow.z > 0. && a < 6.) {
    float crackle = mix(.62 + .76*n4(vec2(t*1.7, .2)).g, .9, uCalm);
    torch = smoothstep(.12,.24,a) * (exp(-(a-.2)*1.35)*1.9 + .5*exp(-pow((a-.78)/.16,2.)) + .3*exp(-pow((a-1.25)/.12,2.))) * crackle * (uBlow.z > 1.5 ? .2 : 1.);
    float r = a*15. - 1.2;
    wave = (smoothstep(r-4.5, r, vd) - smoothstep(r, r+.9, vd)) * exp(-vd*.09) * exp(-a*.7) * step(.02, a);
  }
  float torchlight = torch * (2.2/(1.+vd*vd*.16) + .55*exp(-vd*.11));
  vec2 glow = texture(uGlow, vec2(q.x/52., line/90.)).rg * (.85 + .15*sin(t*1.3 + g1.r*30.));
  vec2 vc = (p - uCam.xy); float lamp = uNear * exp(-dot(vc,vc)/60.); // the chosen week is always seen
  vec3 col = vec3(0);

  // ---------- The paper, still whole
  {
    float laid = .5+.5*sin(p.y*30.6), chain = smoothstep(.93, 1., sin(p.x*1.33+.4)), pulp = fbm(p*.11);
    float relief = (n4(p*.013+vec2(0.,.006)).r - n4(p*.013-vec2(0.,.006)).r)*1.5 + (n4(p*vec2(.35,.8)+vec2(0.,.02)).g - n4(p*vec2(.35,.8)-vec2(0.,.02)).g)*.16;
    for (float k = 0.; k < 2.; k++) { float y = (p.y - (.36+.315*k)*75.8 - .25*sin(p.x*.11+k))/.34; relief += 1.1*y*exp(-y*y); } // folded in three, as a letter
    vec3 paper = vec3(.93,.895,.82) * (.93 + .12*pulp) * (1. - .05*smoothstep(.35,1.,laid)*smoothstep(24.,46.,uCam.z) - .05*chain*uNear);
    float h = max(0., -d)*H, scorch = exp(-h/(.55 + 1.1*g2.r));
    paper = mix(paper, paper*vec3(.76,.52,.30), exp(-h/3.2)*.7);
    paper = mix(paper, vec3(.05,.026,.014), smoothstep(.36, .96, scorch + (g3.g-.5)*.3));
    float light = (.55*under*(1.35/(1.+h*h*.10) + .10*exp(-h*.06)) + hearth*under*mix(1.3, .55, uNear)) * clamp(1. - relief*.9, .1, 2.);
    col = paper * (light*vec3(1.,.60,.31) + vec3(.52,.475,.415)*mix(1., .78, uNear)*(1.-relief*.5)*(.86+.24*g1.b));
    col += paper * (torchlight*vec3(.62,.36,.16) + lamp*vec3(.20,.18,.15)*(1.-relief*.6));
    col *= 1. - .62*dash*(.7+.5*g3.a);
    if (bits > 0) { // what is hoped for, in pencil
      float drawn = isTarget && ((bits & 15) < 2 || l.x > float(min(bits & 15, 4) - 2)*.095) ? smoothstep(-.5, .5, a*1.5 - .55 - l.x) : 1.;
      col = mix(col, col*.10 + .006, ink(stroke, mix(.055, .026, uNear)) * drawn * (.62 + .5*n4(p*2.1).r));
    }
  }

  // ---------- The ash
  if (burnt > 0.) {
    float h = d*H, cold = smoothstep(.15, 2.2, h + (g2.a-.5)*1.4);
    float crease = abs(n4(p*.17+.1).g*2.-1.), fine = n4(p*.9).r, grit = n4(p*2.7+.2).g;
    float crack = pow(1. - abs(n4(p*vec2(.21,.27)+.45).b*2.-1.), 14.) * smoothstep(.35,.7,n4(p*.09+.6).r); // the ash splits along its folds
    vec2 e1 = vec2(.012, 0.), e2 = e1.yx;
    vec2 slope = vec2(n4(p*.05+e1).r - n4(p*.05-e1).r, n4(p*.05+e2).r - n4(p*.05-e2).r)*5.
      + vec2(n4(p*.17+.1+e1).g - n4(p*.17+.1-e1).g, n4(p*.17+.1+e2).g - n4(p*.17+.1-e2).g)*mix(1.2, 2.3, uNear)
      + vec2(n4(p*.45+e1).b - n4(p*.45-e1).b, n4(p*.45+e2).b - n4(p*.45-e2).b)*1.3
      + vec2(n4(p*1.9+e1).a - n4(p*1.9-e1).a, n4(p*1.9+e2).a - n4(p*1.9-e2).a)*.9*uNear;
    vec3 ash = mix(vec3(.018,.015,.014), vec3(.205,.212,.235) * (.70 + .35*fbm(p*.13+.2)) * (.62 + .32*fine + .32*grit*uNear) * mix(.5 + .8*crease, .78 + .36*crease, uNear) * (1. - .8*crack*uNear), cold);
    float graze = clamp(.5 + slope.y*.9, 0., 1.8), sky = clamp(.55 - slope.x*.6 + slope.y*.35, .04, 1.6);
    vec3 light = vec3(1.,.57,.32) * (.55*under*(.8/(1.+h*h*.22) + .06*exp(-h*.09)) + hearth*under*mix(.42, .12, uNear)) * graze;
    light += vec3(1.,.40,.16) * (glow.x*.12 + glow.y*.17) * (.2+.9*graze);
    light += vec3(.17,.19,.235) * sky * (.6 + .4*smoothstep(0.,14.,h)) * mix(1.25, 1., uNear); // the night
    light += vec3(.50,.53,.60) * lamp * sky + vec3(1.,.56,.24) * torchlight * clamp(.55 - .9*dot(slope, normalize(v+1e-3)), .12, 1.6);
    vec3 k = ash*light;
    // What was ruled on the paper shines on the ash, as ink does on a burnt letter.
    k += vec3(.60,.63,.70) * dash * cold * (.25 + .9*g3.a) * (.10 + .5*dot(light, vec3(.33)));
    float heat = exp(-h/.16)*.8*(.4+g3.b) * uLit;
    heat += exp(-h/.5) * wave * .5;
    if (bits > 0) { // the moments: writing that never goes out
      float life = .88 + .12*sin(t*(1.1+g) + g*40.), wide = mix(.085, .040, uNear);
      float young = isTarget && a > .2 ? 1. + 2.6*exp((.2-a)*.9) : 1.;
      float crust = mix(1., .62 + .75*n4(p*.75 + vec2(0., t*.012)).r, uNear);
      k *= 1. - .55*exp(-stroke*stroke/.03)*young*uNear; // burnt deeper around
      heat += (exp(-pow(stroke/wide, 2.))*2.05*crust + exp(-stroke*stroke/.011)*.50) * life * (1. + wave*.9) * young;
    }
    k += hot(heat);
    col = mix(col, k, burnt);
  }

  // ---------- The thread of fire
  float thread = exp(-pow(abs(d)*H/max(.05*(1.+.7*alive), 1.0*px), 1.6)) * (.5 + .8*n4(vec2(q.x*.06, t*.07)).b + .8*alive) * uLit;
  col += hot(thread*1.35*breath) * sheet;
  col *= sheet;
  col += vec3(1.,.36,.09) * (.14*exp(-abs(d)*H/1.1) + .045*exp(-abs(d)*H/5.5)) * .55*under*uLit * smoothstep(-2.4, .6, inside);

  // ---------- The flames: tall where the fire eats, low elsewhere
  float hf = -d*H;
  if (hf > -.5 && hf < 9. && inside > -.5 && uLit > 0.) {
    float low = (.35 + 1.1*smoothstep(.52,.8,n4(vec2(q.x*.021, t*.035)).g)) * (.5 + n4(vec2(q.x*.05, t*.23)).r);
    vec2 f = vec2(q.x*.11, hf*.06 - t*.34);
    float body = smoothstep(0., .3, n4(f).r*.6 + n4(f*2.3+vec2(.3, -t*.21)).g*.4 - .2 - .62*hf/low) * smoothstep(-.05, .2, hf);
    col += hot(body*1.1) * body * .22;
    float high = mix(5.4, 3.3, uNear) * (1.-.75*gasp);
    vec2 e = turned(-uTurn) * (p - uHearth) + vec2(0., .35); // upright, whatever the slope of the front
    for (float k = 0.; k < 4.; k++) { // four tongues, each at its own pace
      float tall = high * (1. - .2*k) * (.62 + .7*n4(vec2(k*.23 + .1, t*(.16+.05*k))).r);
      float here = tongue(e - vec2(k == 0. ? .05 : (mod(k, 2.) - .5)*(.8 + .3*k), 0.), tall, k*.31 + .13) * smoothstep(-.06, .12, hf);
      col += hot(here*mix(2.5, 1.05, clamp(e.y/tall*1.25, 0., 1.))) * here * .55;
    }
  }
  // The breath: the week catches at once.
  if (torch > .005 && uBlow.z < 1.5) {
    vec2 w = vec2(v.x, v.y+.25); float up = max(w.y, 0.), wide = (.8*(1.-exp(-a*9.)) + .13*up) * mix(.55, 1., smoothstep(-.35, .6, w.y));
    float high = 7.2*smoothstep(.1,.4,a)*exp(-max(a-.45,0.)*.9) + .4;
    w.x += (n4(vec2(up*.03 - t*.42, .7)).r-.5)*up*.5;
    float lick = n4(vec2(w.x*.16, up*.075 - t*.62)).r*.6 + n4(vec2(w.x*.37+.4, up*.17 - t*1.1)).g*.4;
    float body = smoothstep(0.,.38, lick*1.25 - .05 - .62*up/high - .42*pow(abs(w.x)/max(wide,.05), 2.)) * smoothstep(-.4,.3,w.y) * (1. - smoothstep(.7, 1.05, up/high));
    col += hot(body*(1.1 + torch*.55)) * body * min(1., torch*1.4) + hot(1.3)*exp(-vd*vd/.16)*torch*.35;
    col += vec3(1.,.42,.13) * torch * (.30*exp(-vd*.50) + .06*exp(-vd*.15));
  }
  col *= lit(gl_FragCoord.xy/uDpr, n4(p*vec2(.03,.045)+.37).r);
  col = 1. - exp(-col*1.32);
  col = max(pow(col, vec3(1./1.55)), vec3(.0275, .0196, .0157)); // --night of ash.css
  col += (fract(52.98*fract(dot(gl_FragCoord.xy + 5.588*mod(floor(t*30.), 64.)*(1.-uCalm), vec2(.0671, .0058)))) - .5) * .014; // grain, and no bands in the dark
  o = vec4(col, 1.);
}`;

// Each spark is a function of time: nothing to keep from one picture to the next.
const SPARKS = 420;
const SPARK = `${SHARED}
uniform float uLit; out float vH;
float h(float n) { return fract(sin(n*91.345+3.1)*47453.5453); }
void main() {
  float i = float(gl_VertexID), a = h(i), b = h(i+.37), e = h(i+.71), g = h(i+.13), life; vec2 p;
  if (i < 110.) { // from the fire
    float lasts = 2.6 + 4.*b, t = fract(uTime/lasts + a); life = g < .6 ? (1.-t)*smoothstep(0.,.05,t)*uLit : 0.;
    p = uHearth + vec2((e-.5)*7. + sin(t*lasts*1.9+a*40.)*(.4+t*2.2) + t*3.*(b-.4), t*lasts*(2.2 + 3.*g));
  } else { // from the breath, in two flights
    float t = uBlowAge - .2 - (i < 310. ? 0. : .56) - .14*e, lasts = .7 + 2.3*b*b;
    life = uBlow.z > .5 && uBlow.z < 1.5 && t > 0. ? max(0., 1.-t/lasts) : 0.;
    float an = 1.57 + (a-.5)*2.7, v = 4. + 17.*g*g + 3.*b;
    p = uBlow.xy + vec2(cos(an), sin(an))*v*(1.-exp(-2.1*t))/2.1 + vec2(sin(t*5.+a*30.)*.35*t, 1.5*t*b - .25*t*t);
  }
  vec2 r = turned(-uTurn) * (p - uCam.xy)*uCam.z + vec2(uCam.w, 0.);
  vH = life *= lit((r + uSize*.5)/uDpr, .5);
  gl_Position = vec4(r/(uSize*.5), 0., 1.);
  gl_PointSize = life > 0. ? uDpr*(2.2 + (i < 110. ? 3.2 : 5.6)*e*e*life)*mix(.8, 1.5, smoothstep(8.,40.,uCam.z/uDpr)) : 0.;
}`;
const POINT = `#version 300 es
precision highp float; in float vH; out vec4 o;
void main() { float r = length(gl_PointCoord-.5)*2.; o = vec4(vec3(1., .42 + .45*vH, .12 + .55*vH*vH) * exp(-r*r*5.)*vH*1.5, 1.); }`;
const WHOLE = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

/** The same draw at each opening: a sheet does not change its creases. */
function dice(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Clouds that repeat without a seam, four at once. */
function clouds(size: number, next: () => number): Uint8Array {
  const pixels = new Uint8Array(size * size * 4);
  for (let channel = 0; channel < 4; channel++) {
    const sum = new Float32Array(size * size);
    for (let step = 32, force = 1; step >= 1; step /= 2, force *= 0.52) {
      const n = size / step;
      const grid = Float32Array.from({ length: n * n }, next);
      const ease = (s: number) => s * s * (3 - 2 * s);
      for (let y = 0; y < size; y++) {
        const [j, v] = [Math.floor(y / step), ease((y / step) % 1)];
        for (let x = 0; x < size; x++) {
          const [i, u] = [Math.floor(x / step), ease((x / step) % 1)];
          const value = (a: number, b: number) => grid[(b % n) * n + (a % n)];
          sum[y * size + x] += force * ((value(i, j) * (1 - u) + value(i + 1, j) * u) * (1 - v) + (value(i, j + 1) * (1 - u) + value(i + 1, j + 1) * u) * v);
        }
      }
    }
    let [low, high] = [Infinity, -Infinity];
    for (const value of sum) [low, high] = [Math.min(low, value), Math.max(high, value)];
    for (const [i, value] of sum.entries()) pixels[i * 4 + channel] = ((value - low) / (high - low)) * 255;
  }
  return pixels;
}

/** Throws when the browser cannot draw it. */
export function createFire(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!context) throw new Error("WebGL 2 is missing");
  const gl = context;

  function program(vertex: string, fragment: string) {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("WebGL 2 has no shader left");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      gl.attachShader(made, shader);
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? "shaders");
    return { made, at: (name: string) => gl.getUniformLocation(made, name) };
  }
  const sheet = program(WHOLE, SHEET);
  const sparks = program(SPARK, POINT);
  gl.bindVertexArray(gl.createVertexArray());

  function texture(unit: number, filter: number, wrap: number) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  }
  const next = dice(90);
  texture(0, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, clouds(256, next));
  gl.generateMipmap(gl.TEXTURE_2D);
  texture(1, gl.NEAREST, gl.CLAMP_TO_EDGE);
  texture(2, gl.LINEAR, gl.CLAMP_TO_EDGE);
  const marks = Uint8Array.from({ length: WEEKS * 4 }, () => next() * 255);

  let dpr = 1;
  return {
    resize(width: number, height: number, sharp: number) {
      dpr = sharp;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    },
    /** How many moments each week holds, what lasts, and the light they throw around. */
    write(life: Life | null, now: number) {
      const counts = new Uint8Array(WEEKS);
      for (let week = 0; week < WEEKS; week++) marks[week * 4] = 0;
      for (const moment of life?.moments ?? []) {
        const [first, last] = weeksOf(life!.birth, moment);
        if (first === last) counts[first]++;
        else for (let week = first; week <= last; week++) marks[week * 4] |= (week > first ? 16 : 0) | (week < last ? 32 : 0);
      }
      const glow = new Float32Array(WEEKS * 4);
      for (let week = 0; week < WEEKS; week++) {
        const force = Math.min(4, counts[week]) + (marks[week * 4] ? 0.6 : 0);
        marks[week * 4] |= Math.min(6, counts[week]); // five strokes at most: the sixth says that the fifth was there before
        if (!force || week > now) continue;
        const [column, line] = [week % ROW, Math.floor(week / ROW)];
        for (let j = Math.max(0, line - 7); j <= Math.min(YEARS - 1, line + 7); j++)
          for (let i = Math.max(0, column - 7); i <= Math.min(ROW - 1, column + 7); i++) {
            const [far, to] = [(i - column) ** 2 + (j - line) ** 2, (j * ROW + i) * 4];
            glow[to] += force * Math.exp(-far / 1.5);
            glow[to + 1] += force * 0.16 * Math.exp(-far / 14);
          }
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ROW, YEARS, 0, gl.RGBA, gl.UNSIGNED_BYTE, marks);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ROW, YEARS, 0, gl.RGBA, gl.FLOAT, glow);
    },
    render({ camera, front, near, text, time, blow, calm, printing }: Seen) {
      const hearth = pointAt(front - Math.floor(front / ROW) * ROW, 0.75 + front / ROW);
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (const { made, at } of calm || printing ? [sheet] : [sheet, sparks]) {
        gl.useProgram(made);
        gl.uniform2f(at("uSize"), canvas.width, canvas.height);
        gl.uniform4f(at("uCam"), camera.x, camera.y, camera.zoom * dpr, camera.shift * dpr);
        gl.uniform1f(at("uTurn"), camera.turn);
        gl.uniform1f(at("uTime"), time % 3600);
        gl.uniform1f(at("uFront"), front);
        gl.uniform1f(at("uLit"), front < WEEKS ? 1 : 0);
        gl.uniform1f(at("uShade"), camera.shade);
        gl.uniform1f(at("uDpr"), dpr);
        gl.uniform1f(at("uNear"), near);
        gl.uniform1f(at("uText"), text);
        gl.uniform2f(at("uHearth"), ...hearth);
        gl.uniform1f(at("uBlowAge"), blow?.age ?? 99);
        if (blow) gl.uniform3f(at("uBlow"), ...middleOf(blow.week), blow.week > front ? 2 : 1);
        else gl.uniform3f(at("uBlow"), 0, 0, 0);
        if (made === sheet.made) {
          gl.disable(gl.BLEND);
          for (const [unit, name] of ["uNoise", "uMarks", "uGlow"].entries()) gl.uniform1i(at(name), unit);
          gl.uniform1f(at("uCalm"), calm ? 1 : 0);
          gl.uniform1f(at("uPrint"), printing ? 1 : 0);
          gl.uniform1f(at("uTarget"), blow?.week ?? -1);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        } else {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.drawArrays(gl.POINTS, 0, SPARKS);
        }
      }
    },
  };
}
