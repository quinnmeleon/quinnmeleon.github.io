// About.
//
// The page opens on the moth in its palest colours. Going down, the feelers on its chest come loose and part, layer behind
// layer, and the colours keep changing on the way in: pale, then violet and mint, then the doubled mirrored one, then almost
// black, which is the ground of "Clues to Myself". The visitor then goes down the whole of that drawing to the portrait and
// the texts, which are ordinary HTML. All the way down the drawn lines are alive: feelers, branches and hair bend a little, each only
// across itself (the maps come from tools/squirm.mjs). The page scrolls normally; the scroll position is the clock (0 at the top, DIVE at the
// end of the way in).
import { $, HTML, calm, clamp, data, ease, el, stage } from './core.js';
import { SOFT, context } from './gl.js';

const W = 1600,
  H = 1116; // the painting, in its own units
const CX = 400,
  CY = 560,
  CW = 900,
  CH = 556; // the chest inside it
const DIVE = 3.1; // the clock when the last layer has opened
const DOWN = 2.8; // how many screens of scrolling that takes

// The colour versions, in the order they are loaded (see `versions` in tools/pages.mjs).
const PALE = 0,
  MINT = 1,
  DOUBLE = 2,
  DARK = 3;

// The layers, front to back:
//   open    the clock when it starts to part          flip   1, or -1 for mirrored
//   at      the point it opens from (share of chest)  turn   radians
//   lit     how light it lies while it is still under the others
//   from/to its two colours, and `change` = [start, end] on the clock of the change between them
const LAYERS = [
  { open: 0, flip: 1, at: [0.482, 0.54], turn: 0, lit: 1, from: PALE, to: MINT, change: [0.06, 0.95] },
  { open: 0.62, flip: -1, at: [0.482, 0.47], turn: 0.05, lit: 0.86, from: MINT, to: DOUBLE, change: [0.45, 1.5] },
  { open: 1.2, flip: 1, at: [0.482, 0.54], turn: -0.06, lit: 0.74, from: DOUBLE, to: DARK, change: [1.25, 2.2] },
  { open: 1.74, flip: -1, at: [0.482, 0.5], turn: 0.04, lit: 0.62, from: DARK, to: DARK, change: [0, 1] },
];
const N = LAYERS.length;

const SHADER =
  SOFT +
  `
precision highp sampler2DArray;
uniform vec2 res, vp, ptr, vh;
uniform float time, push, dim;
uniform sampler2DArray whole, chest;
uniform sampler2D feel, clues, bendMoth, bendClues;
uniform vec2 alive;
uniform vec2 fine;
uniform vec4 A[${N}], B[${N}], C[${N}], E[${N}], R;   // A: opening, size, mirrored, light. B: centre, turn. C: colour from, colour to, change
// E and fine: how far each picture is scaled down (the mipmap to read): chest, whole, feel, bend; clues, bend
const vec2 PAINT = vec2(${W}., ${H}.), AT = vec2(${CX}., ${CY}.), CHEST = vec2(${CW}., ${CH}.);

// a slow wave runs through one place, then through another; near the pointer it is stronger
vec2 squirm(sampler2D map, float lod, vec2 u, float tall, float many, float near) {
  vec3 t = textureLod(map, u, lod).rgb * 2. - 1.;
  vec2 p = u * vec2(1., tall);
  vec2 v = 2. * vec2(ns(p * many + vec2(time * .55, 4.)), ns(p * many + vec2(31., -time * .47))) - 1.;
  float g = .4 + 1.1 * smoothstep(.38, .7, ns(p * 3.4 + vec2(-time * .16, time * .11) + 9.)) + 1.3 * near;
  return vec2(t.x * v.x + t.y * v.y, t.y * v.x + t.z * v.y) * g / vec2(1., tall);
}

vec3 coat(vec2 q, vec4 c, float lod, float soak) {
  vec3 a = textureLod(chest, vec3(q, c.x), lod).rgb;
  return soak > 0. ? mix(a, textureLod(chest, vec3(q, c.y), lod).rgb, soak) : a;
}

void main() {
  vec2 fp = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), tp = fp - ptr;
  vec3 col = vec3(0);
  float left = 1., shade = 0., near = exp(-dot(tp, tp) / (res.y * res.y) * 26.) * push;
  for (int i = 0; i < ${N}; i++) {
    if (left < .004) break; // front to back: what is covered is not worked out
    if (A[i].y <= 0.) continue;
    float th = A[i].x, s = A[i].y, c = cos(B[i].z), n = sin(B[i].z);
    vec2 d = (fp - (i == 0 ? vh : vp)) / s;
    d = vec2(c * d.x + n * d.y, -n * d.x + c * d.y);
    // loose ends move, and lean away from the pointer
    float go = smoothstep(0., .3, th), arm = smoothstep(330., 20., abs(d.x));
    d += go * vec2(3. * sin(time * .6 + d.y * .018 + float(i) * 2.), 7. * sin(time * .75 + d.x * .009 + float(i) * 1.7)) * (.35 + arm);
    d -= go * near * normalize(tp + vec2(.01)) * min(length(tp) / s, 60.) * .9;
    d.x *= A[i].z;
    vec2 q = d / CHEST + B[i].xy;
    if (i == 0 && q.y > 1.) q.y = 2. - q.y;
    bool inside = q.x > 0. && q.y > 0. && q.x < 1. && q.y < 1.;
    if (i > 0) { q = 1. - abs(1. - abs(q)); inside = true; }
    q += squirm(bendMoth, E[i].w, (q * CHEST + AT) / PAINT, PAINT.y / PAINT.x, 15., near) * alive.x * PAINT / CHEST;
    vec2 fg = inside ? textureLod(feel, q, E[i].z).rg : vec2(1, 0);
    // the new colour comes from the middle and runs along the feelers first
    float vein = inside ? fg.r : .5, far = length(d / vec2(620., 520.));
    float soak = C[i].z <= 0. ? 0. : smoothstep(0., .42, C[i].z * 1.75 - .62 * far - .42 * (1. - vein) - .16 * ns(d * .03 + float(i) * 7.));
    vec3 l;
    if (i == 0) {
      vec2 u = (q * CHEST + AT) / PAINT;
      l = mix(textureLod(whole, vec3(u, 0), E[i].y).rgb, textureLod(whole, vec3(u, 1), E[i].y).rgb, soak);
      if (inside) {
        float e = smoothstep(0., .05, min(min(q.x, 1. - q.x), min(q.y, 1. - q.y)));
        l = mix(l, coat(q, C[i], E[i].x, soak), e);
      }
    } else l = coat(q, C[i], E[i].x, soak);
    float f = fg.r;
    if (i == 0) f = mix(1., f, (inside ? smoothstep(0., .05, min(q.x, 1. - q.x)) : 0.) * fg.g);
    float w = .028, m = th <= 0. ? 1. : smoothstep(th - w, th + w, f);
    // everything under a layer lies in its shadow, and thin ends darken towards the root
    l *= A[i].w * (1. - .72 * shade) * (1. - .30 * go * (1. - smoothstep(th, th + .16, f)));
    col += left * m * l;
    left *= 1. - m;
    float b = inside ? textureLod(feel, q + vec2(0., -.018), 3.6).r : 1.;
    shade = max(shade * .75, go * smoothstep(th - .16, th + .10, b));
  }
  vec3 g = vec3(.9137);
  vec2 w = (fp - R.xy) / R.zw;
  if (left > .004 && w.y < 1.) {
    vec2 v = vec2(1. - abs(1. - abs(w.x)), abs(w.y));
    v = vec2(.004, .002) + v * vec2(.992, .996);
    g = textureLod(clues, v + squirm(bendClues, fine.y, v, R.w / R.z, 17., near) * alive.y, fine.x).rgb;
  }
  col += left * g * mix(.18, 1., dim) * (1. - .6 * shade * (1. - smoothstep(.96, 1., dim)));
  O = vec4(col, 1);
}`;

export default async function about(root) {
  const D0 = data(root),
    wrap = $('.dive', root),
    inner = $('.dive-in', root),
    hint = $('.hint', inner),
    cap = $('.dive-cap', root),
    canvas = el('canvas');
  const small = innerWidth < 760;
  let live = true,
    st,
    G,
    p,
    whole,
    chest,
    feel,
    clues,
    bends,
    dice;
  canvas.setAttribute('aria-hidden', 'true');
  const give = () => {
    HTML.classList.add('no-dive');
    HTML.classList.remove('dark');
    canvas.remove();
  };
  HTML.classList.remove('no-dive');
  const file = f => f[small ? 1 : 0];
  try {
    G = context(canvas);
    p = G.program(SHADER);
    whole = G.stack(2);
    chest = G.stack(D0.chest.length);
    clues = G.blank();
    bends = [G.blank(), G.blank()];
    dice = G.chance();
    [feel] = await Promise.all([G.tex(D0.feel), whole.put(0, file(D0.whole[0])), chest.put(0, file(D0.chest[0]))]);
  } catch (e) {
    console.info('About is shown without its moving part:', e.message);
    give();
    return {
      leave() {
        live = false;
      },
    };
  }
  if (!live) return { leave() {} };
  $('picture', inner).after(canvas);
  // the other colours arrive while the first is being looked at; until then a layer keeps the last colour that is here
  (async () => {
    try {
      await Promise.all([whole.put(1, file(D0.whole[1])), chest.put(1, file(D0.chest[1]))]);
      const drawing = G.tex(file(D0.clues)).then(t => {
        clues = t;
      });
      for (let i = 2; i < D0.chest.length; i++) if (live) await chest.put(i, file(D0.chest[i]));
      await drawing;
      if (!calm)
        D0.bends.forEach((f, i) =>
          G.tex(f).then(t => {
            bends[i] = t;
            woken[i] = 1;
          }, console.info),
        );
    } catch (e) {
      if (live) {
        console.info('About is shown without its moving part:', e.message);
        st?.stop();
        give();
      }
    }
  })();
  const { gl } = G,
    ratio = D0.ratio,
    here = v => {
      while (v && !chest.has[v]) v--;
      return v;
    },
    come = [1, 0, 0, 0],
    woken = [0, 0], // which of the two drawings may move yet
    alive = [0, 0];
  let res = [1, 1],
    D = 1,
    pos = 0,
    ptr = [0, 0],
    pt = [0, 0],
    push = 0,
    pw = 0,
    full = 0,
    shown = null,
    vh = innerHeight,
    waited = 0, // time that has passed since the last drawing
    was = [];
  const scrolled = () => scrollY - wrap.offsetTop - root.offsetTop;
  const to = () => {
    const y = Math.max(0, scrolled()),
      a = vh * DOWN;
    return y < a ? (y / a) * DIVE : DIVE + (y - a) / vh;
  };
  const scene = {
    size(w, h, d) {
      res = [w, h];
      D = d;
      vh = h / d;
      full = Math.max(w / d, vh * 0.62) * ratio;
      wrap.style.height = Math.round(vh * DOWN + full) + 'px';
      gl.viewport(0, 0, w, h);
    },
    move(x, y) {
      pt = [x * D, y * D];
      pw = 1;
    },
    down() {},
    up() {},
    holds: () => false,
    draw(dt, tm) {
      const goal = to();
      // on a phone, while nobody scrolls or touches, half the drawings are enough for lines that only stir
      const now = [goal, pos, D, push < 0.01];
      waited += dt;
      if (small && waited < 0.03 && now.every((v, i) => v === was[i])) return;
      was = now;
      dt = Math.min(0.05, waited);
      waited = 0;
      pos = calm || Math.abs(goal - pos) > 4 ? goal : ease(pos, goal, 9, dt);
      if ((goal > DIVE && pos > DIVE) || Math.abs(goal - pos) < 0.0004) pos = goal;
      push = ease(push, pw * (calm ? 0 : 1), 2.5, dt);
      ptr = ptr.map((v, i) => ease(v, pt[i], 5, dt));
      const w = res[0],
        h = res[1],
        c = Math.min(pos, DIVE),
        K = Math.max(w / W, h / H),
        narrow = w / D < 760;
      // the first layer drifts from where it hangs in the painting to the middle of the screen
      const q = clamp(c / 1.1),
        m = q * q * (3 - 2 * q),
        px = CX + LAYERS[0].at[0] * CW,
        py = CY + LAYERS[0].at[1] * CH;
      const x0 = w / 2 + (px - (narrow ? px : W / 2)) * K,
        y0 = (py - (H - h / K) * 0.7) * K,
        home = [x0 + (w / 2 - x0) * m, y0 + (h * 0.5 - y0) * m];
      const A = [],
        B = [],
        C = [],
        E = [],
        less = (texels, size) => Math.max(0, Math.log2(texels / size)),
        KC = Math.max(w / CW, h / CH) * 1.24;
      LAYERS.forEach((L, i) => {
        const u = c - L.open,
          th = clamp((u - (i ? 0 : 0.06)) / 1.12),
          from = here(L.from),
          next = here(L.to);
        come[i] = next === from ? 0 : ease(come[i], 1, 4, dt);
        const size = th >= 0.999 || u < -1.3 ? 0 : (i ? KC : K) * Math.exp(Math.max(u, -0.12) * (i ? 0.62 : 0.8)),
          s = size || 1;
        E.push(less(chest.w, CW * s), less(whole.w, W * s), less(feel.w, CW * s), less(bends[0].w, W * s));
        A.push(th > 0 ? 0.1 + th * 1.02 : 0, size, L.flip, L.lit + (1 - L.lit) * clamp(u / 0.7 + 0.4));
        B.push(...L.at, L.turn, 0);
        C.push(from, next, clamp((c - L.change[0]) / (L.change[1] - L.change[0])) * come[i], 0);
      });
      const off = Math.min(Math.max(0, pos - DIVE) * h, (full - vh) * D), // at its end the drawing stays put and leaves with the page
        a = clamp((c - 0.9) / (DIVE - 0.9)),
        e = 1 - (1 - a) ** 2,
        sc = 0.9 + 0.1 * e,
        ww = (full / ratio) * D * sc,
        wh = full * D * sc;
      p.use();
      p.f('res', w, h);
      p.f('vp', w / 2, h / 2);
      p.f('vh', ...home);
      p.f('ptr', ...ptr);
      p.f('time', tm % 600);
      p.f('push', push);
      p.f('dim', e);
      p.f('R', (w - ww) / 2, h * 0.5 - h * 0.5 * sc - off, ww, wh);
      G.bind(p, 'whole', 0, whole);
      G.bind(p, 'chest', 1, chest);
      G.bind(p, 'feel', 2, feel);
      G.bind(p, 'clues', 3, clues);
      woken.forEach((v, i) => (alive[i] = ease(alive[i], v, 0.9, dt)));
      p.f('alive', alive[0] * 0.0062, alive[1] * 0.0062);
      G.bind(p, 'bendMoth', 4, bends[0]);
      G.bind(p, 'bendClues', 5, bends[1]);
      p.v4('A', A);
      p.v4('B', B);
      p.v4('C', C);
      p.v4('E', E);
      p.f('fine', less(clues.w, ww), less(bends[1].w, ww));
      G.bind(p, 'dice', 6, dice);
      G.draw();
      const say = (pos < 0.25) + '|' + (pos > DIVE - 0.3);
      if (say !== shown) {
        shown = say;
        hint.style.opacity = pos < 0.25 ? 1 : 0;
        inner.classList.toggle('deep', pos >= 0.25);
        cap.style.visibility = pos > DIVE - 0.3 ? 'visible' : 'hidden';
      }
    },
    fail: give,
  };
  // the header is dark on the pale opening, white over the deeper colours, and dark again on the page below
  const dark = () => {
    const rest = wrap.offsetHeight - scrolled();
    HTML.classList.toggle('dark', !HTML.classList.contains('no-dive') && to() > 0.42 && rest > 40);
    // its words go before they would pass under the header
    inner.classList.toggle('left', rest < 190);
  };
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    st?.stop();
    give();
  });
  st = stage(canvas, scene, { max: small ? 1.5 : 1.35, least: 0.45 });
  addEventListener('scroll', dark, { passive: true });
  dark();
  pos = to();
  return {
    scene,
    leave() {
      live = false;
      st.stop();
      G.drop();
      removeEventListener('scroll', dark);
      HTML.classList.remove('dark', 'no-dive');
    },
  };
}
