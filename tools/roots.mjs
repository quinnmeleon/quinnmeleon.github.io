// Where the works at the top of the index hang. Two arrangements, for wide and for narrow screens, in hundredths of the width. The order is that of `front`
// in content/archive.json. Every place takes a work of any shape: it is made to fit into `w` by `h`. `y` moves it up or down a little from its row.

// a series: its first work large, the others small beside it (under it on a phone)
const SERIES = [
  {
    first: { x: 0, w: 43, h: 31 },
    rest: [
      { x: 49.5, y: 3, w: 13, h: 19 },
      { x: 67, y: -0.5, w: 12.5, h: 18 },
      { x: 84.5, y: 4.5, w: 14.5, h: 21 },
      { x: 54, y: 25.5, w: 25, h: 17 },
    ],
  },
  {
    first: { x: 0, w: 100, h: 100 },
    rest: [
      { x: 1, y: 3, w: 18, h: 27 },
      { x: 23.5, y: 0, w: 18, h: 27 },
      { x: 46, y: 4.5, w: 18, h: 27 },
      { x: 68.5, y: 2, w: 31, h: 27 },
    ],
  },
];
const ROWS = [
  [
    [
      { x: 4, w: 34, h: 25 },
      { x: 53, y: 5.5, w: 41, h: 25 },
    ],
    [{ x: 13, w: 68, h: 26 }],
    [
      { x: 1, w: 35, h: 26 },
      { x: 61, y: 6, w: 33, h: 22 },
    ],
    [
      { x: 10, w: 20, h: 24 },
      { x: 39, y: 5, w: 28, h: 20 },
      { x: 79, y: -3, w: 18, h: 22 },
    ],
  ],
  [
    [{ x: 0, w: 80, h: 64 }],
    [{ x: 12, w: 88, h: 64 }],
    [{ x: 0, w: 100, h: 64 }],
    [{ x: 5, w: 74, h: 60 }],
    [{ x: 28, w: 72, h: 56 }],
    [
      { x: 0, w: 41, h: 56 },
      { x: 50, y: 17, w: 50, h: 50 },
    ],
    [{ x: 11, w: 46, h: 60 }],
  ],
];
const GAP = [8.5, 23], // under a row: its words, and room for the roots
  TOP = [2, 4];

export function arrange(front) {
  const boxes = front.flatMap(({ series, works }) =>
      works.map((w, i) => ({ w, a: w.images[0].web.w / w.images[0].web.h, series: series && !i ? series : null, small: !!i, at: [] })),
    ),
    high = [0, 1].map(k => {
      let y = TOP[k],
        n = 0;
      const put = (b, p, top) => {
        const w = Math.min(p.w, p.h * b.a);
        b.at[k] = { x: p.x + (p.x > 45 ? p.w - w : 0), y: top + (p.y ?? 0), w };
        return top + (p.y ?? 0) + w / b.a;
      };
      for (let i = 0; i < boxes.length;) {
        if (boxes[i].series) {
          const { first, rest } = SERIES[k],
            few = boxes.slice(i + 1, i + 1 + boxes[i].series.works.length - 1);
          let end = put(boxes[i], first, y);
          if (k) y = end + GAP[k];
          few.forEach((b, j) => {
            const p = rest[j % rest.length],
              under = Math.floor(j / rest.length) * (k ? 34 : 47);
            end = Math.max(end, put(b, { ...p, y: p.y + under }, y));
          });
          y = end + (k && few.length ? 13 : GAP[k]); // no words under the small ones on a phone
          i += 1 + few.length;
        } else {
          const row = ROWS[k][n++ % ROWS[k].length];
          let end = y;
          for (const p of row) {
            if (!boxes[i] || boxes[i].series) break;
            end = Math.max(end, put(boxes[i++], p, y));
          }
          y = end + GAP[k];
        }
      }
      return y;
    });
  return { boxes, high };
}
