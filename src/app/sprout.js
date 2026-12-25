// What grows out of the word "Listen" when it is pressed: the toothed pod from Quinn's drawing The Sun Scorches My Eyes, about a hundred pixels high. It pops up,
// chews three times and spits out three small eyes on legs, the ones the pointer is made of. They land on the box
// with the buttons, run along its upper edge, jump off its end and out of the window, and the pod goes back into the word. Pressing the word again sends it back at once. It takes no clicks. Never with reduced motion.
import { art, clamp, el, img } from './core.js';
import { coat } from './skin.js';

const TAU = Math.PI * 2,
  INK = '#141414',
  // the pen strokes of the drawing: x, y, half of the width, x, y, half of the width ...
  LINES = [
    [76, 640, 3.0, 74, 550, 4.0, 66, 492, 4.6],
    [81, 324, 5.5, 73, 324, 4.2],
    [81, 324, 6.3, 79, 329, 4.4, 75, 333, 4.0],
    [81, 324, 5.6, 83, 321, 5.2, 83, 315, 5.2],
    [75, 238, 4.0, 68, 252, 4.1],
    [75, 238, 3.4, 68, 237, 3.2, 66, 235, 3.8],
    [75, 238, 3.4, 83, 237, 4.1],
    [74, 351, 6.8, 82, 349, 4.5, 86, 346, 5.0, 99, 333, 5.5, 101, 329, 5.2],
    [74, 351, 6.2, 71, 363, 4.8, 71, 371, 4.0, 66, 387, 3.4, 59, 427, 4.0, 60, 462, 4.8],
    [74, 351, 6.3, 73, 348, 5.8],
    [71, 309, 5.2, 71, 314, 5.2],
    [71, 309, 4.4, 68, 306, 3.2, 68, 299, 3.7],
    [71, 309, 4.2, 74, 304, 2.6, 74, 299, 3.7],
    [100, 266, 4.2, 109, 266, 3.7],
    [100, 266, 4.2, 101, 274, 3.6, 99, 282, 6.0],
    [
      115, 319, 1.8, 132, 288, 2.1, 136, 276, 2.3, 141, 258, 2.6, 149, 217, 3.0, 148, 197, 2.8, 145, 191, 2.9, 140, 187, 2.5, 133, 185, 2.8, 127, 186,
      3.4, 125, 189, 3.7,
    ],
    [115, 319, 1.0, 114, 321, 1.4],
    [115, 319, 1.0, 116, 320, 1.0, 114, 321, 1.4],
    [109, 266, 3.7, 101, 245, 4.1],
    [109, 266, 4.1, 117, 268, 2.1],
    [99, 282, 5.2, 96, 285, 3.2, 95, 294, 3.2, 89, 299, 5.9],
    [99, 282, 5.4, 105, 287, 3.2],
    [80, 199, 2.0, 77, 198, 3.2, 72, 200, 3.5],
    [60, 462, 4.2, 58, 466, 3.0, 58, 473, 3.0],
    [60, 462, 3.5, 64, 467, 1.9, 64, 473, 2.1],
    [105, 227, 3.3, 109, 228, 3.8],
    [101, 329, 4.6, 113, 293, 2.3, 117, 268, 2.5],
    [101, 329, 4.4, 106, 328, 2.3, 110, 323, 2.2, 114, 321, 1.9],
    [56, 203, 4.0, 58, 214, 3.0, 60, 218, 3.5],
    [56, 203, 3.6, 46, 198, 2.9, 34, 196, 3.9],
    [56, 203, 3.4, 72, 200, 3.1],
    [63, 268, 4.3, 62, 263, 4.0],
    [63, 268, 3.7, 62, 268, 3.6, 62, 276, 2.8, 65, 286, 2.4],
    [63, 268, 3.8, 76, 272, 3.4],
    [70, 252, 3.6, 68, 252, 3.6],
    [70, 252, 3.3, 79, 252, 3.1],
    [70, 252, 3.9, 69, 257, 2.4, 62, 263, 3.8],
    [66, 235, 3.7, 68, 226, 4.6],
    [66, 235, 4.1, 59, 235, 3.7],
    [72, 200, 3.6, 71, 205, 2.3, 65, 215, 2.2, 60, 218, 3.1],
    [79, 252, 3.6, 78, 268, 3.0, 76, 272, 3.7],
    [79, 252, 2.8, 82, 244, 2.4, 83, 237, 4.0],
    [101, 245, 4.4, 96, 245, 4.6],
    [101, 245, 3.7, 117, 248, 3.8],
    [110, 190, 3.0, 102, 190, 4.2],
    [110, 190, 2.8, 125, 189, 3.7],
    [110, 190, 3.6, 119, 210, 3.0, 119, 214, 3.1],
    [76, 272, 4.1, 76, 278, 4.1],
    [96, 245, 4.1, 95, 232, 3.0, 97, 211, 3.1, 98, 211, 3.1],
    [96, 245, 3.7, 93, 252, 3.0, 88, 271, 3.0, 87, 295, 3.6, 89, 299, 5.2],
    [109, 228, 3.3, 115, 227, 3.1],
    [109, 228, 3.9, 110, 233, 3.4, 117, 244, 3.0, 117, 248, 3.8],
    [83, 315, 5.5, 89, 305, 6.9, 89, 299, 6.3],
    [83, 315, 4.6, 82, 314, 4.5, 71, 314, 5.5],
    [119, 214, 3.6, 126, 215, 2.4],
    [119, 214, 2.8, 112, 216, 3.4],
    [60, 226, 4.2, 60, 218, 3.9],
    [60, 226, 4.2, 68, 226, 4.4],
    [60, 226, 4.2, 59, 235, 3.3],
    [76, 278, 3.1, 65, 286, 2.8],
    [76, 278, 3.5, 77, 286, 3.0, 74, 299, 3.3],
    [85, 223, 2.4, 78, 222, 3.0, 68, 226, 4.4],
    [85, 223, 3.0, 85, 232, 3.0, 83, 237, 3.8],
    [
      85, 223, 3.0, 86, 222, 3.0, 86, 206, 3.4, 90, 182, 3.0, 87, 167, 3.2, 74, 142, 2.8, 67, 124, 2.9, 62, 97, 3.0, 62, 83, 3.0, 69, 56, 2.5, 71, 53,
      2.8, 76, 51, 4.6,
    ],
    [65, 286, 2.4, 64, 295, 4.0],
    [59, 235, 2.9, 58, 239, 2.8, 59, 252, 3.0],
    [76, 51, 5.5, 78, 44, 5.3, 81, 38, 4.3, 99, 21, 2.5],
    [76, 51, 4.4, 74, 67, 3.0, 75, 79, 3.4, 78, 93, 3.5, 92, 128, 3.5, 97, 146, 3.2, 101, 164, 3.6, 102, 190, 4.0],
    [68, 299, 3.7, 74, 299, 3.3],
    [68, 299, 3.8, 64, 295, 3.9],
    [117, 268, 2.2, 120, 260, 2.2, 121, 249, 4.0],
    [75, 333, 4.0, 75, 343, 4.0, 73, 348, 5.5],
    [75, 333, 3.5, 72, 330, 2.8, 73, 324, 3.9],
    [73, 324, 5.1, 71, 314, 5.6],
    [
      34, 196, 3.7, 34, 202, 2.4, 39, 211, 2.1, 34, 221, 3.0, 34, 237, 2.6, 39, 267, 2.0, 40, 289, 2.0, 45, 311, 2.4, 53, 329, 2.7, 67, 345, 3.1, 73,
      348, 5.3,
    ],
    [66, 492, 4.1, 62, 489, 3.5, 58, 473, 3.0],
    [66, 492, 3.4, 68, 487, 2.3, 64, 473, 2.1],
    [117, 248, 4.3, 121, 249, 4.1],
    [98, 211, 3.5, 102, 190, 3.4],
    [98, 211, 2.4, 103, 212, 1.9, 112, 216, 4.2],
    [126, 215, 2.4, 126, 190, 3.3, 125, 189, 3.4],
    [126, 215, 2.9, 127, 216, 2.7, 125, 229, 2.4],
    [64, 295, 4.3, 59, 296, 2.9],
    [59, 252, 3.5, 68, 252, 3.3],
    [59, 252, 3.2, 60, 259, 3.1, 62, 263, 3.7],
    [125, 229, 2.4, 115, 227, 3.9],
    [125, 229, 2.7, 124, 245, 2.0, 121, 249, 3.2],
    [58, 473, 2.9, 64, 473, 1.7],
    [112, 216, 4.1, 115, 227, 3.9],
  ],
  // the paper inside it, so that nothing shows through
  SKIN = [
    [38, 205],
    [44, 290],
    [75, 348],
    [120, 312],
    [146, 230],
    [140, 190],
    [105, 262],
    [70, 262],
  ],
  FOOT = [76, 642],
  NECK = [75, 350],
  STEM = 0,
  LEFT = 1,
  RIGHT = 2,
  TONGUE = 3;
const part = (x, y) => (y > 352 ? STEM : y < 186 ? TONGUE : x < 83 - (y - 190) * 0.075 ? LEFT : x > 111 - (y - 190) * 0.11 ? RIGHT : TONGUE),
  POD = LINES.map(s => Array.from({ length: s.length / 3 }, (_, i) => [s[i * 3], s[i * 3 + 1], s[i * 3 + 2], part(s[i * 3], s[i * 3 + 1])])),
  PAPER = SKIN.map((p, i) => [...p, 0, i < 3 ? LEFT : i < 6 ? RIGHT : TONGUE]);

/** A value on a spring: it goes too far and comes back. */
class Spring {
  constructor(k, c) {
    Object.assign(this, { v: 0, to: 0, s: 0, k, c });
  }
  step(dt) {
    for (let i = 0; i < 2; i++) {
      this.s += (((this.to - this.v) * this.k - this.s * this.c) * dt) / 2;
      this.v += (this.s * dt) / 2;
    }
  }
}

class Pod {
  constructor(size) {
    this.size = size;
    this.grow = new Spring(210, 13);
    this.head = new Spring(230, 12);
    this.open = new Spring(260, 13);
    this.bend = new Spring(120, 7);
    this.fat = new Spring(330, 14);
    this.seed = Math.random() * 9;
  }
  step(dt) {
    for (const s of [this.grow, this.head, this.open, this.bend, this.fat]) s.step(dt);
  }
  get gone() {
    return !this.grow.to && this.grow.v < 0.02 && Math.abs(this.grow.s) < 0.4;
  }
  back() {
    this.fat.s -= 5;
    this.head.to = 0.5;
    this.grow.to = this.open.to = this.bend.to = 0;
  }
  /** From a place in the drawing to a place beside the foot of the plant; y goes up. */
  at([x, y, , p], t) {
    const grow = Math.max(0, this.grow.v),
      head = Math.max(0.02, this.head.v),
      open = this.open.v,
      side = 0.35 + 0.65 * Math.min(1, grow),
      k = this.size / 640;
    let u, v;
    if (p === STEM) {
      u = (x - FOOT[0]) * side;
      v = (FOOT[1] - y) * grow;
    } else {
      let dx = x - NECK[0],
        dy = NECK[1] - y;
      if (p === TONGUE) {
        const m = clamp(dy / 330);
        dx += Math.sin(t * 5 + m * 4 + this.seed) * 16 * m * m;
        dy *= 0.55 + 0.45 * Math.min(1.1, open);
      } else {
        const a = (p === LEFT ? -1 : 1) * (open * 0.62 - 0.2),
          c = Math.cos(a),
          s = Math.sin(a);
        [dx, dy] = [dx * c + dy * s, dy * c - dx * s];
      }
      u = (NECK[0] - FOOT[0]) * side + dx * head;
      v = (FOOT[1] - NECK[1]) * grow + dy * head;
    }
    u *= k * (1 + this.fat.v * 0.55);
    v *= k * (1 - this.fat.v * 0.5);
    const a = this.bend.v * clamp(v / this.size, 0, 1.4);
    return [u * Math.cos(a) + v * Math.sin(a * 0.8), v * Math.cos(a * 0.8) - u * Math.sin(a)];
  }
  draw(g, x, y, t, paper) {
    if (this.grow.v < 0.015) return;
    const k = this.size / 640,
      thin = Math.min(1, this.grow.v * 1.6),
      to = p => {
        const [u, v] = this.at(p, t);
        return [x + u, y - v];
      };
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = paper;
    g.beginPath();
    for (const p of PAPER) g.lineTo(...to(p));
    g.fill();
    g.strokeStyle = INK;
    for (const s of POD) {
      let a = to(s[0]);
      for (let i = 1; i < s.length; i++) {
        const b = to(s[i]);
        g.lineWidth = Math.max(0.75, (s[i][2] + s[i - 1][2]) * k * 1.12) * thin;
        g.beginPath();
        g.moveTo(...a);
        g.lineTo(...b);
        g.stroke();
        a = b;
      }
    }
  }
}

const AIR = 0,
  LAND = 1,
  OFF = 2,
  FALL = 760;
class Bug {
  /** `away` is where it hops out of the window. All heights are counted from the lower edge of the window. */
  constructor(x, y, dir, away, skin) {
    Object.assign(this, { x, y, dir, away, skin });
    this.vx = dir * (34 + Math.random() * 30);
    this.vy = 190 + Math.random() * 50;
    this.r = 5.2 + Math.random() * 1.2;
    this.pace = 84 + Math.random() * 44;
    this.fat = new Spring(420, 15);
    this.feet = [-2.6, -1.9, -1.2, 1.2, 1.9, 2.6].map(a => ({ a, x: 0, from: 0, p: 1 }));
    this.state = AIR;
    this.size = this.t = this.roll = this.went = this.ground = 0;
    this.box = null; // the box it stands on
    this.stop = 0.45 + Math.random() * 0.3;
    this.next = 26 + Math.random() * 30;
  }
  get low() {
    return this.r + 3;
  }
  /** It jumps so that it comes down at `x`, on something `h` high. */
  aim(x, h) {
    const t = (this.vy + Math.sqrt(this.vy ** 2 + 2 * FALL * Math.max(0, this.y - this.low - h))) / FALL;
    this.vx = (x - this.x) / t;
  }
  /** What is under it: the box if it is over it, or the edge of the window. */
  under(box) {
    return box && this.x > box.left - 5 && this.x < box.right + 5 && this.y - this.low > box.top - 7 ? box : null;
  }
  step(dt, box) {
    this.t += dt;
    this.size = Math.min(1, this.size + dt * 5);
    this.fat.step(dt);
    if (this.state !== LAND) {
      const on = this.state === AIR ? this.under(box) : null,
        ground = on ? on.top : 0;
      this.vy -= FALL * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.state === AIR && this.vy < 0 && this.y < ground + this.low) {
        this.state = LAND;
        this.box = on;
        this.ground = ground;
        this.y = ground + this.low;
        this.fat.s += 9;
        for (const f of this.feet) f.x = this.x + Math.sin(f.a) * this.r * 1.9;
      }
      return;
    }
    if (this.box) {
      // the box can be dragged away with it
      if (box) {
        const dx = box.left - this.box.left;
        this.x += dx;
        for (const f of this.feet) {
          f.x += dx;
          f.from += dx;
        }
        this.ground = box.top;
        this.y = box.top + this.low;
      }
      this.box = this.under(box);
      if (!this.box) {
        this.state = AIR;
        this.vx = this.dir * (box ? 74 : 20);
        this.vy = box ? 120 : 30;
        this.stop = 0.12;
        return;
      }
    }
    this.stop -= dt;
    const v = this.stop > 0 ? 0 : this.pace * this.dir;
    this.x += v * dt;
    this.went += Math.abs(v) * dt;
    this.roll += (v * dt) / this.r;
    if (this.went > this.next) {
      this.next = this.went + 60 + Math.random() * 120;
      this.stop = 0.16 + Math.random() * 0.4;
    }
    for (const f of this.feet) {
      const home = this.x + Math.sin(f.a) * this.r * 1.9 + v * 0.05;
      if (f.p >= 1 && Math.abs(home - f.x) > 5 + (f.a % 1) * 2) {
        f.p = 0;
        f.from = f.x;
      }
      if (f.p < 1) {
        f.p = Math.min(1, f.p + dt / 0.06);
        f.x = f.from + (home - f.from) * f.p;
      }
    }
    if (!this.box && (this.x - this.away) * this.dir > 0) {
      this.state = OFF;
      this.vx = this.dir * 60;
      this.vy = 150;
    }
  }
  draw(g, edge, iris) {
    const { r, x, size } = this,
      on = this.state === LAND,
      ground = edge - this.ground,
      y = edge - this.y - (on ? 2 : 0),
      fat = this.fat.v * 0.5;
    g.strokeStyle = INK;
    g.lineCap = 'round';
    for (const f of this.feet) {
      const side = Math.sign(f.a),
        ax = x + Math.sin(f.a) * r * 0.8,
        ay = y - Math.cos(f.a) * r * 0.5,
        fx = on ? f.x : x + Math.sin(f.a) * r * 2.1 * size,
        fy = on ? ground - Math.sin(f.p * Math.PI) * 3 : y + r * 1.3 + Math.sin(this.t * 30 + f.a) * 2,
        kx = (ax + fx) / 2 + side * 3,
        ky = Math.min(ay, fy) - 4;
      g.lineWidth = 0.95 * size;
      g.beginPath();
      g.moveTo(ax, ay);
      g.quadraticCurveTo(kx, ky, fx, fy);
      g.lineTo(fx + side * 1.8, fy);
      g.stroke();
      g.lineWidth = 0.5;
      g.beginPath();
      for (const u of [0.4, 0.6, 0.8]) {
        const m = 1 - u,
          hx = m * m * ax + 2 * m * u * kx + u * u * fx,
          hy = m * m * ay + 2 * m * u * ky + u * u * fy;
        g.moveTo(hx, hy);
        g.lineTo(hx + side * 1.7, hy - 1.3);
      }
      g.stroke();
    }
    g.save();
    g.translate(x, y);
    g.scale(size * (1 + fat), size * (1 - fat));
    const round = () => {
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
      },
      look = on && this.stop > 0.22 ? Math.sin(this.t * 9) * r * 0.3 : this.dir * r * 0.28;
    if (this.t % 1.7 < 0.09) {
      g.fillStyle = '#d9d9d8';
      round();
      g.fill();
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(-r, 0);
      g.quadraticCurveTo(0, r * 0.5, r, 0);
      g.stroke();
    } else {
      const c = g.createRadialGradient(0, 0, 1, 0, 0, r);
      c.addColorStop(0, '#dfe9e6');
      c.addColorStop(0.5, this.skin[1]);
      c.addColorStop(1, this.skin[0]);
      g.fillStyle = c;
      round();
      g.fill();
      if (iris) {
        g.save();
        g.clip();
        g.rotate(this.roll);
        g.globalAlpha = 0.7;
        g.drawImage(iris, -r, -r, 2 * r, 2 * r);
        g.restore();
      }
      for (const [w, h, ink] of [
        [0.42, 0.62, '#e6efec'],
        [0.27, 0.5, '#0c0c0c'],
      ]) {
        g.fillStyle = ink;
        g.beginPath();
        g.ellipse(look, 0, r * w, r * h, 0, 0, TAU);
        g.fill();
      }
    }
    g.lineWidth = 1;
    round();
    g.stroke();
    g.restore();
  }
}

export const HEIGHT = 124; // how much room it needs above the word
let now = null; // the one that is out

/** `word` is the link that was pressed, `box()` the box that opened beside it, if any; `done()` is called when the pod is back in the word. */
export function sprout(word, { box, done } = {}) {
  now?.end();
  const wide = innerWidth,
    H = Math.min(innerHeight, 360), // the lower part of the window is all it needs
    D = Math.min(2, devicePixelRatio || 1),
    c = el('canvas', { className: 'sprout', width: wide * D, height: H * D }),
    g = c.getContext('2d'),
    pod = new Pod(108 * Math.min(1, wide / 560 + 0.25)),
    knock = new Spring(380, 13),
    bugs = [],
    letters = parseFloat(getComputedStyle(word).fontSize),
    paper = getComputedStyle(document.body).backgroundColor,
    floor = H - 3;
  let iris = null,
    t = 0,
    last = 0,
    raf = 0,
    left = false; // the pod is on its way back
  c.style.cssText = `width:${wide}px;height:${H}px`;
  c.setAttribute('aria-hidden', 'true');
  img(art('pet-ink.webp')).then(
    i => (iris = i),
    () => {},
  );
  /** Where the plant stands: on the letters. */
  const foot = () => {
      const r = word.getBoundingClientRect();
      return [(r.left + r.right) / 2, r.top + (r.height - letters) / 2 - (innerHeight - H)];
    },
    more = Math.sign(wide / 2 - foot()[0]) || 1; // the side with more room
  /** The box, with its upper edge counted from the lower edge of the window. */
  const ledge = () => {
    const b = box?.()?.getBoundingClientRect();
    return b?.width ? { left: b.left, right: b.right, top: innerHeight - 3 - b.top } : null;
  };
  const spit = i => {
    const [u, v] = pod.at([90, 250, 0, TONGUE], t),
      [x, y] = foot(),
      dir = i === 1 ? -more : more,
      s = coat();
    const b = ledge(),
      near = b && (dir > 0 ? b.left : b.right),
      far = b && (dir > 0 ? b.right : b.left),
      over = b && (near - x) * dir > 0 && Math.abs(near - x) < 90 && b.top < floor - y + v - 12, // it stands beside the plant and is lower
      bug = new Bug(x + u, floor - y + v, dir, (over ? far : x) + dir * (over ? 60 + Math.random() * 300 : 180 + Math.random() * 460), [
        s[i % 3],
        s[(i + 2) % 3],
      ]);
    if (over) bug.aim(near + dir * (12 + Math.random() * 40), b.top);
    bugs.push(bug);
  };
  const back = () => {
    if (left) return;
    left = true;
    plan.length = 0;
    pod.back();
    knock.s += 3;
  };
  const plan = [
    [0.09, () => ((pod.grow.to = 1), (pod.grow.s += 3))],
    [0.2, () => (pod.head.to = 1)],
    ...[0.75, 1.25, 1.75].flatMap((at, i) => [
      [at, () => ((pod.fat.s += 5), (pod.bend.to = [-0.25, 0.3, 0.05][i] * more), (pod.open.to = 0))],
      [at + 0.22, () => ((pod.fat.s -= 7), (pod.open.to = 1.15), (pod.open.s += 9), spit(i))],
    ]),
    [2.5, () => ((pod.open.to = 0.1), (pod.bend.to = 0))],
    [2.85, () => (pod.open.to = 0.8)],
    [3.05, () => (pod.open.to = 0)],
    [3.35, back],
  ];
  const end = () => {
    cancelAnimationFrame(raf);
    c.remove();
    word.style.transform = word.style.transformOrigin = '';
    if (now?.end === end) now = null;
  };
  const frame = ms => {
    if (!word.isConnected) return end(); // another page
    const dt = Math.min(0.034, (ms - last) / 1000 || 0.016);
    last = ms;
    t += dt;
    while (plan[0]?.[0] <= t) plan.shift()[1]();
    pod.step(dt);
    knock.step(dt);
    const f = knock.v;
    word.style.transform = Math.abs(f) + Math.abs(knock.s) > 0.004 ? `scale(${1 + f * 0.5},${1 - f * 0.55})` : '';
    g.setTransform(D, 0, 0, D, 0, 0);
    g.clearRect(0, 0, wide, H);
    pod.draw(g, ...foot(), t, paper);
    const under = bugs.length ? ledge() : null;
    for (let i = bugs.length; i--;) {
      const b = bugs[i];
      b.step(dt, under);
      if (b.x < -30 || b.x > wide + 30 || b.y < -20) bugs.splice(i, 1);
      else b.draw(g, floor, iris);
    }
    if (left && pod.gone && done) {
      done();
      done = null;
    }
    if (left && pod.gone && !bugs.length) return end();
    raf = requestAnimationFrame(frame);
  };
  word.style.transformOrigin = '50% 100%';
  knock.s = 9;
  document.body.append(c);
  raf = requestAnimationFrame(frame);
  now = { end, back };
}
/** Back into the word at once. */
export const back = () => now?.back();
