// The way in. The first time somebody comes to the front page or to About, Quinn's own drawing (Hyde Park: A Sketch of My State) comes to life while the
// pictures arrive: a tree grows from its roots, a man pushes out of the trunk and retches, and then the face from the same drawing brings everything up.
// What comes up is the site. A press, a key or a turn of the wheel goes straight in. Once per visit, never with reduced motion.
//
// Nothing is redrawn: src/art/arrive-tree.webp and arrive-face.webp hold Quinn's ink, cut into the parts that move. They store the distance to the edge of
// the ink instead of black and white, so that a line stays sharp at any size and can swell from a hair to its full weight.
// All places below are measured in the original drawing, 4032 by 2855.
import { HTML, art, clamp, el, share } from './core.js';
import { NOISE, context } from './gl.js';
import { coat } from './skin.js';

const TICK = 83, // twelve pictures a second, like something moved by hand
  SCALE = 0.42, // of the original size, in the two pictures
  MOUTH = [1941, 1600];

const LIB = `${NOISE}
uniform sampler2D A;uniform vec2 R;uniform vec3 V;uniform float Seed;uniform vec3 Ca,Cb;
const vec3 GROUND=vec3(${(0xe9 / 255).toFixed(4)}),INK=vec3(.055);
vec2 Z;float lod;
// one part of the picture: where it lies in the file, and the place looked at, in its own pixels
float part(vec4 T,vec2 q){vec2 e=step(vec2(.5),q)*step(q,T.zw-.5);return e.x*e.y>0.?textureLod(A,(T.xy+q)/Z,lod).r:0.;}
float line(float d,float thick){float w=.6/(22.*V.z);return smoothstep(thick-w,thick+w,d);}
vec2 boil(vec2 p){return (vec2(ns(p/52.+Seed*7.3),ns(p/52.+31.+Seed*5.1))-.5)*7.;}
// an eye: shut it, or let it look somewhere
vec2 lid(vec2 p,vec3 e,float open){vec2 d=p-e.xy;float f=smoothstep(e.z,e.z*.5,length(d));return e.xy+d*vec2(1.,mix(1.,1./max(open,.45),f));}
`;

const TREE = `${LIB}
uniform float Grow,Rise,Run,Sway;uniform vec2 Out;uniform float Nod;uniform vec4 Lids;uniform float Look;
void main(){
  Z=vec2(textureSize(A,0));lod=max(0.,log2(${SCALE}/V.z));
  vec2 p=(vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)-V.xy)/V.z;
  p+=boil(p);
  float up=clamp((1880.-p.y)/1880.,0.,1.);
  p.x-=Sway*up*up*(1.+.5*sin(p.y*.004));
  vec2 t=p;
  t.y=1880.+(t.y-1880.)/(t.y<1880.?Rise:mix(1.,Rise,.4));
  t.x=2230.+(t.x-2230.)/mix(1.,Rise,.55);
  vec2 k=t;
  k=lid(k,vec3(2066.,410.,185.),Lids.x);k=lid(k,vec3(2216.,1206.,112.),Lids.y);k=lid(k,vec3(2362.,1320.,140.),Lids.z);k=lid(k,vec3(2362.,1590.,128.),Lids.w);
  k.x+=Look*smoothstep(80.,30.,length(k-vec2(2355.,1322.)))+Look*smoothstep(70.,26.,length(k-vec2(2362.,1592.)));
  // the ink arrives along the wood, first as a hair, then swelling past its weight and back
  float age=(Grow-part(vec4(1264,466,315,300),(t-vec2(600.,0.))*${SCALE}/4.))*6.;
  float thick=mix(1.02,.5,smoothstep(0.,.8,age))-.1*smoothstep(.3,.8,age)*smoothstep(1.9,.9,age);
  float ink=age>0.?line(part(vec4(0,0,1260,1199),(k-vec2(600.,0.))*${SCALE}),thick):0.;
  // the man: out from behind the edge of the trunk, head first
  if(Out.x<1.){
    float behind=part(vec4(1373,770,160,231),clamp((p-vec2(1420.,440.))*${SCALE}/2.,vec2(1.),vec2(159.,230.)));
    vec2 m=p;
    float head=smoothstep(1040.,860.,m.y);
    m.x-=600.*mix(Out.y,Out.x,head);
    vec2 n=m-vec2(1880.,960.);float a=Nod*head;
    m=vec2(1880.,960.)+mat2(cos(a),-sin(a),sin(a),cos(a))*n;
    if(p.x<1900.||p.y>830.)ink=max(ink,line(part(vec4(1264,0,319,462),(m-vec2(1420.,440.))*${SCALE}),.5)*step(.5,p.x<1420.?1.:behind));
    // and what runs out of his mouth
    if(Run>0.){
      vec2 d=m+vec2(sin(p.y*.018+Seed*9.)*9.*smoothstep(1000.,1400.,p.y),0.);
      float end=1000.+640.*Run-70.*ns(vec2(p.x*.05,Seed));
      ink=max(ink,line(part(vec4(1264,770,105,260),(d-vec2(1580.,990.))*${SCALE}),.5)*step(p.y,end));
    }
  }
  O=vec4(mix(GROUND,INK,ink),1.);
}`;

const FACE = `${LIB}
uniform float Shake,Run,Down,Wide,Clear,Gag,Thin;uniform vec2 Look;
float face(vec2 p){
  // the cheeks fill
  for(int i=0;i<2;i++){vec2 c=i<1?vec2(1520.,1500.):vec2(2370.,1500.),d=p-c;p=c+d*(1.-.2*Gag*smoothstep(420.,0.,length(d)));}
  // both eyes look at the pointer
  vec2 l=p-vec2(1637.,769.),r=p-vec2(2328.,757.);
  p-=Look*(smoothstep(190.,95.,length(l))+smoothstep(190.,95.,length(r)));
  return line(part(vec4(0,0,945,1071),(p-vec2(960.,90.))*${SCALE}),.5);
}
void main(){
  Z=vec2(textureSize(A,0));lod=max(0.,log2(${SCALE}/V.z));
  vec2 p=(vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)-V.xy)/V.z;
  p+=boil(p)*.8;
  // trembling: the whole head, and more in the lips and cheeks than in the skull
  float soft=mix(.35,1.,smoothstep(500.,1500.,p.y));
  vec2 q=Shake*soft*vec2(sin(Seed*61.+p.y*.011)+.6*sin(Seed*23.+p.y*.031),.5*sin(Seed*47.+p.x*.013));
  float ink=face(p+q);
  vec3 c=mix(GROUND,INK,ink);
  // it moves too fast to be seen once: the colours of the name stay behind for a moment
  if(Shake>1.){c=min(c,mix(GROUND,Ca,.75*face(p-q*1.5+vec2(Shake,0.))));c=min(c,mix(GROUND,Cb,.75*face(p+q*2.4-vec2(Shake,0.))));}
  float seen=1.;
  // what comes up: the column of eyes from the drawing, running, wider the nearer it gets, and open to what is behind
  float y=(p.y-1600.)/1000.;
  if(y>-.055&&Down>0.){
    float yy=max(y,0.),half_=(305.-3.*min(yy,1.))*(1.+Wide*yy)+10.*sin(y*7.+Seed*4.)*min(1.,yy*3.),x=(p.x-1941.-24.*min(yy,1.))/half_;
    float s=Wide>.01&&y>0.?log(1.+Wide*y)/Wide:y,end=Down-.16*ns(vec2(x*4.+9.,Seed*.7))-.1*x*x;
    if(abs(x)<1.&&y<end){
      float d=part(vec4(949,0,382,620),vec2((x*.5+.5)*382.,clamp(fract(s-Run)*620.,.6,619.4)));
      float w=.6/(22.*V.z*(1.+Wide*yy));
      float a=smoothstep(Thin-w,Thin+w,d);
      // the lip lies over it
      float in_=smoothstep(1.,.94,abs(x))*smoothstep(0.,.05,end-y);
      a=max(a,ink*smoothstep(.12,.02,y));
      c=mix(mix(c,GROUND,in_),INK,a);
      seen=max(a,1.-Clear*in_*smoothstep(-.02,.05,y));
    }
  }
  O=vec4(c*seen,seen);
}`;

const out3 = v => 1 - (1 - clamp(v)) ** 3;
const spring = v => (v >= 1 ? 1 : 1 - Math.exp(-5.2 * v) * Math.cos(v * 7.2)); // there, a little too far, and back

export default async function arrive(ready) {
  const c = el('canvas', { className: 'way-in' });
  c.setAttribute('aria-hidden', 'true');
  let here = false, // the page behind is ready
    left = 0, // somebody does not want to wait
    over = false;
  const leave = () => (left ||= performance.now()),
    skip = ['pointerdown', 'keydown', 'wheel', 'touchmove'],
    done = () => {
      if (over) return;
      over = true;
      HTML.classList.remove('opening');
      for (const t of skip) removeEventListener(t, leave, { capture: true });
      removeEventListener('pointermove', see);
      removeEventListener('resize', size);
      g?.drop();
      c.remove();
    };
  ready.finally(() => (here = true));
  let g, tree, face, first, second, W, H, D;
  let look = [0, 0];
  const see = e => (look = [clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1) * 34, clamp((e.clientY / innerHeight - 0.45) * 2, -1, 1) * 26]);
  const size = () => {
    W = innerWidth;
    H = innerHeight;
    D = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (W * H)));
    c.width = Math.round(W * D);
    c.height = Math.round(H * D);
    g?.gl.viewport(0, 0, c.width, c.height);
  };
  for (const t of skip) addEventListener(t, leave, { passive: true, capture: true });
  addEventListener('pointermove', see, { passive: true });
  try {
    g = context(c, { alpha: true });
    size();
    addEventListener('resize', size);
    tree = g.program(TREE);
    face = g.program(FACE);
    first = await Promise.race([g.tex(art('arrive-tree.webp')), new Promise((_, no) => setTimeout(no, 3500))]);
    second = null;
    g.tex(art('arrive-face.webp'))
      .then(t => (second = t))
      .catch(() => (second = false));
  } catch {
    return done(); // without the drawing there is nothing to wait for
  }
  document.body.append(c);

  // where the drawing lies in the window: [left, top, size], all in canvas pixels
  const treeAt = (zoom = 1, on = null) => {
    const z = Math.min((H * 1.05) / 2855, (W * 2) / 2990);
    let x = W / 2 - 2150 * z,
      y = (H - 2855 * z) / 2;
    if (on) {
      const k = out3((zoom - 1) / 2.4);
      x = W / 2 - (2150 + (on[0] - 2150) * k) * z * zoom;
      y = H / 2 - ((H / 2 - y) / z + (on[1] - (H / 2 - y) / z) * k) * z * zoom;
    }
    return [x * D, y * D, z * zoom * D];
  };
  const faceAt = (zoom = 1) => {
    const z = Math.min((H * 1.1) / 2480, (W * 1.28) / 1700),
      x = W / 2 - MOUTH[0] * z,
      y = Math.max(H * 0.035 - 107 * z, H * 1.02 - 2640 * z),
      my = MOUTH[1] + 150, // it opens just under the lip
      at = y + my * z,
      to = at + (H * 0.42 - at) * clamp((zoom - 1) / 3);
    return [(W / 2 - (W / 2 - x) * zoom) * D, (to - my * z * zoom) * D, z * zoom * D];
  };
  const lids = [0.45, 0.45, 0.45, 0.45],
    opens = [9, 6, 8, 4]; // the tick each eye in the trunk opens at
  let n = -1, // ticks shown
    hold = 0, // ticks spent waiting for the page behind
    grown = 0,
    cut = -1, // the tick the face comes at
    gush = 0;
  const start = performance.now();

  const drawTree = () => {
    const k = n - hold;
    // the tree grows as fast as the pictures arrive, and never stands still
    grown = Math.min(grown + 0.092, 0.3 + 0.85 * Math.max(share(), here ? 1 : 0), 1.25);
    const ripe = grown >= 1.02,
      m = k - 13;
    lids.forEach((v, i) => {
      const shut = (n * 7 + i * 13) % 41 === 0;
      lids[i] = shut ? 0.45 : clamp(v + (n > opens[i] ? 0.3 : 0));
    });
    const out = m < 0 ? 1 : 1 - spring(m / 9),
      late = m < 1 ? 1 : 1 - spring((m - 1) / 9),
      // back, forward, and forward again
      nod = [0, 0.06, 0.13, 0.17, -0.1, -0.24, -0.2, -0.24, -0.22][clamp(m - 7, 0, 8)],
      near = [1, 1, 1.35, 2.1, 3.4][clamp(m - 13, 0, 4)];
    g.gl.useProgram(null);
    tree.use();
    g.bind(tree, 'A', 0, first);
    tree.f('R', c.width, c.height);
    tree.f('V', ...treeAt(near, near > 1 ? [1690, 830] : null));
    tree.f('Seed', Math.floor(n / 2) % 7);
    tree.f('Grow', grown);
    tree.f('Rise', 0.74 + 0.26 * spring(n / 15));
    tree.f('Sway', Math.sin(n * 0.42) * 7);
    tree.f('Out', out, late);
    tree.f('Nod', nod);
    tree.f('Run', 0.13 + clamp((m - 10) / 3.2, 0, 1.1));
    tree.f('Lids', ...lids);
    tree.f('Look', m > 6 ? 16 : 0);
    g.draw();
    // it goes on only when the page behind is there, and the face too
    if (m >= -1 && (!ripe || !here || second === null) && performance.now() - start < 9000) hold++;
    return m >= 17;
  };
  const drawFace = (k, u) => {
    const [a, , b] = coat().map(v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16) / 255)),
      run = k < 6 ? 0 : (k - 6) / 11 + (k > 6 ? ((k - 6) / 11) ** 1.7 * 0.8 : 0);
    face.use();
    g.gl.clearColor(0, 0, 0, 0);
    g.gl.clear(g.gl.COLOR_BUFFER_BIT);
    g.bind(face, 'A', 0, second);
    face.f('R', c.width, c.height);
    face.f('V', ...faceAt(1 + 10 * clamp(u) ** 2.6));
    face.f('Seed', Math.floor(k) % 7);
    face.f('Ca', ...a);
    face.f('Cb', ...b);
    face.f('Shake', k < 6 ? [3, 7, 11, 13, 16, 9][Math.floor(k)] : Math.max(0, 8 - (k - 6) * 1.2));
    face.f('Gag', k < 6 ? [0, 0.3, 0.7, 1, 1.15, 0.5][Math.floor(k)] : 0);
    face.f('Look', ...(k < 5 ? look : [look[0] * 0.3, -40]));
    face.f('Run', run);
    face.f('Down', k < 6 ? [0.07, 0.09, 0.08, 0.12, 0.17, 0.14][Math.floor(k)] : 0.2 + run * 2.4);
    face.f('Thin', 0.5 + 0.55 * clamp((u - 0.5) / 0.42)); // at the end the eyes in it wear away to nothing
    face.f('Wide', 2.2 * clamp(u * 1.4) ** 1.6);
    face.f('Clear', clamp((k - 9) / 3)); // the paper in it goes, and there is the site
    g.draw();
  };

  await new Promise(end => {
    const tick = t => {
      if (over) return end();
      if (left) {
        c.style.opacity = 0;
        HTML.classList.remove('opening');
        return setTimeout(end, 240);
      }
      const k = Math.floor((t - start) / TICK);
      if (cut < 0) {
        if (k > n) {
          n++;
          if (drawTree()) {
            if (!second) return end();
            cut = t;
            for (let i = 0; i < 1; i++) drawFace(0, 0);
          }
          HTML.classList.remove('opening');
        }
      } else {
        const f = (t - cut) / TICK;
        gush = clamp((f - 9.5) / 9.5);
        if (gush >= 1) return end();
        // the face moves in twelfths of a second too; only the way through is smooth
        drawFace(f < 9.5 ? Math.floor(f) : f, gush);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  done();
}
