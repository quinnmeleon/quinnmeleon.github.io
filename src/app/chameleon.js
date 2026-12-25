// The Chameleon let out of its picture. Quinn's own drawing, wearing the work it stands on. Still, only the eye can be seen. It stalks the pointer,
// and its tongue takes hold of the page and pulls the picture into its mouth.
import { W as word, calm, clamp, ease, el, stage } from './core.js';
import { context } from './gl.js';
const FS = `uniform vec2 res,sa,sb,P,M,Tip,eye,pup;uniform sampler2D A,B,cr;uniform float h,ang,flip,heat,sw,ton,time,wag,seen;
vec2 cover(vec2 p,vec2 s){float k=max(res.x/s.x,res.y/s.y);return .5+(p-.5*res)/(s*k);}
float seg(vec2 p,vec2 a,vec2 b,out float t){vec2 d=b-a;t=clamp(dot(p-a,d)/max(dot(d,d),1.),0.,1.);return distance(p,a+d*t);}
vec4 sheet(vec2 p){ // the present picture being pulled into the mouth, or nothing
 if(sw<=0.)return vec4(texture(A,cover(p,sa)).rgb,1);
 vec2 d=p-M;float L=length(res),r=length(d)/L,near=exp(-pow(distance(p,Tip)/(L*.22),2.));float e=clamp(sw*1.55-.55*(1.-near)*(.35+r),0.,1.);float k=1.-pow(e,1.7);if(k<.012)return vec4(0);
 float an=atan(d.y,d.x),pl=sin(an*9.+sin(an*4.)*2.)*.5+sin(an*21.+3.)*.25;vec2 q=M+d/k*(1.+pl*.05*e);
 if(q.x<0.||q.y<0.||q.x>res.x||q.y>res.y)return vec4(0);float ed=min(min(q.x,res.x-q.x),min(q.y,res.y-q.y))*k;return vec4(texture(A,cover(q,sa)).rgb*(1.+pl*.42*e),smoothstep(0.,2.5,ed));}
vec3 page(vec2 p){vec4 s=sheet(p);vec3 b=texture(B,cover(p,sb)).rgb;if(sw>0.){vec4 z=sheet(p-vec2(-8,-12)*(1.+sw));b*=1.-.4*z.a*(1.-s.a);}return mix(b,s.rgb,s.a);}
void main(){vec2 fp=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);vec3 c=page(fp);
 float cs=cos(ang),sn=sin(ang),asp=720./1298.;vec2 d=fp-P,l=vec2(cs*d.x+sn*d.y,-sn*d.x+cs*d.y)/h;l.x*=flip;l.x+=sin(l.y*5.2+wag)*.018*(.4-l.y)*heat;vec2 u=vec2(l.x/asp,l.y)+.5;
 if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){vec3 k=texture(cr,u).rgb;float m=k.g*smoothstep(0.,.01,u.x)*smoothstep(1.,.99,u.x);vec2 off=vec2(cos(time*1.3),sin(time*1.1))*6.*seen;
  vec3 skin=texture(B,cover(P+(fp-P)*.62+off,sb)).rgb;if(sw>0.)skin=mix(skin,texture(A,cover(P+(fp-P)*1.6,sa)).rgb,.7);
  c=mix(c,skin,m*heat);float ink=smoothstep(.10,.75,k.r);c=mix(c,vec3(.985),ink*heat*.96);}
 // the eye never hides
 {vec2 e=(fp-eye)/h;float r=length(e);c=mix(c,vec3(.03),smoothstep(.0225,.0205,r));c=mix(c,vec3(.97),smoothstep(.0190,.0172,r));c=mix(c,vec3(.02),smoothstep(.0092,.0080,length(e-pup*.0085)));}
 if(ton>0.){float t;vec2 b=mix(M,Tip,ton),dir=normalize(b-M+.01),nn=vec2(-dir.y,dir.x);float w=0.;for(int i=0;i<3;i++){float j=float(i)-1.;vec2 pa=M+nn*j*h*.006,pb=b+nn*j*h*.010;vec2 q=fp+nn*sin(dot(fp-M,dir)*.02+j*2.+time*3.)*h*.003;float ds=seg(q,pa,pb,t);w=max(w,smoothstep(h*.0036,h*.0018,ds));}
  float bl=distance(fp,b)/h;w=max(w,smoothstep(.030,.027,bl)*(1.-smoothstep(.0245,.0215,bl)*(1.-smoothstep(.012,.010,abs(bl-.009)))));c=mix(c,vec3(.985),w);}
 O=vec4(c,1);}`;

export default async function chameleon({ chameleon: PIC, creature }) {
  const canvas = el('canvas'),
    say = el('p', { textContent: word('still') }),
    box = el('dialog', { className: 'out' }, canvas, say, el('button', { type: 'button', textContent: word('close'), onclick: () => box.close() }));
  box.setAttribute('aria-label', word('letOut'));
  document.body.append(box);
  box.showModal();
  let st,
    G,
    open = true;
  box.addEventListener('close', () => {
    open = false;
    st?.stop();
    G?.drop();
    box.remove();
  });
  let p, T, cr;
  try {
    G = context(canvas);
    p = G.program(FS);
    [cr, ...T] = await Promise.all([creature, ...PIC].map(G.tex));
  } catch (e) {
    console.info(e.message);
    say.textContent = word('lost');
    return;
  }
  if (!open) return;
  const { gl } = G;
  let W = 1,
    H = 1,
    D = 1,
    n = 0,
    P = null,
    m = [0, 0],
    flip = 1,
    ang = 0.5,
    heat = 1,
    walk = 0,
    st8 = null,
    rest = 0,
    cool = 2.5,
    seen = 0,
    mv = 0,
    pl = [0, 0],
    shown = 0;
  const h = () => H * (W < H ? 0.62 : 0.92),
    loc = (u, v) => {
      const x = (((u - 0.5) * 720) / 1298) * h() * flip,
        y = (v - 0.5) * h(),
        c = Math.cos(ang),
        s = Math.sin(ang);
      return [P[0] + c * x - s * y, P[1] + s * x + c * y];
    };
  const strike = () => {
    st8 ??= { t: 0, to: [...m] };
  };
  const scene = {
    size(w, hh, d) {
      W = w;
      H = hh;
      D = d;
      gl.viewport(0, 0, w, hh);
      P ??= [W * 0.5, H * 0.62];
      if (!m[0]) m = [W * 0.7, H * 0.3];
    },
    move(x, y) {
      const q = [x * D, y * D],
        d = Math.hypot(q[0] - m[0], q[1] - m[1]);
      mv = Math.min(1, mv + d / (W * 0.05));
      if (d > 2 * D) rest = 0;
      m = q;
    },
    down(x, y) {
      m = [x * D, y * D];
      strike();
    },
    up() {},
    draw(dt, t) {
      const mo = loc(0.915, 0.055);
      rest += dt;
      cool -= dt;
      mv = ease(mv, 0, 1.3, dt);
      shown += dt;
      if (shown > 6) say.style.opacity = 0;
      const dx = m[0] - mo[0],
        dy = m[1] - mo[1],
        ds = Math.hypot(dx, dy),
        far = ds > H * 0.42,
        gait = Math.max(0, Math.sin(t * 4.2)) ** 2 * 1.7 - Math.max(0, -Math.sin(t * 4.2)) * 0.35;
      if (!st8 && far && !calm) {
        const v = H * 0.17 * gait * dt;
        P[0] += (dx / ds) * v;
        P[1] += (dy / ds) * v * 0.7;
      }
      P[0] = clamp(P[0], W * 0.12, W * 0.88);
      P[1] = clamp(P[1], H * 0.42, H * 0.86);
      if (!st8) {
        if (m[0] < P[0] - H * 0.12 && flip > 0) flip = -0.02;
        if (m[0] > P[0] + H * 0.12 && flip < 0) flip = 0.02;
        flip = flip < 0 ? Math.max(-1, flip - dt * 3.2) : Math.min(1, flip + dt * 3.2);
      }
      const aim = Math.atan2(dy, Math.abs(dx) + H * 0.2);
      ang = ease(ang, Math.sign(flip) * clamp(0.62 + aim * 0.75, -0.15, 1.25) + Math.sin(t * 2.1) * 0.02 * (far ? 1 : 0.2), 1.5, dt);
      heat = ease(heat, st8 ? 1 : clamp((far ? 0.55 : 0) * Math.max(0.25, gait) + mv * 1.25), st8 ? 14 : mv > 0.1 ? 7 : 1.1, dt);
      seen = heat;
      walk += dt * (far ? 5 : 1.2);
      if (rest > 2.2 && cool < 0 && !st8 && !calm) strike();
      let ton = 0,
        sw = 0;
      const tip = st8 ? st8.to : m;
      if (st8) {
        st8.t += dt;
        const a = st8.t;
        if (a < 0.13) ton = 1 - (1 - a / 0.13) ** 2;
        else if (a < 0.24) ton = 1;
        else {
          const b = clamp((a - 0.24) / 0.75);
          sw = b;
          ton = 1 - b ** 1.5;
        }
        if (a > 1.02) {
          n = (n + 1) % T.length;
          st8 = null;
          cool = 5;
          rest = 0;
          sw = 0;
          ton = 0;
        }
      }
      const A = T[n],
        B = T[(n + 1) % T.length],
        e = loc(0.712, 0.066),
        q = [m[0] - e[0], m[1] - e[1]],
        l = Math.hypot(...q) || 1;
      pl = pl.map((v, i) => ease(v, (q[i] / l) * Math.min(1, l / (H * 0.1)), 9, dt));
      p.use();
      p.f('res', W, H);
      p.f('sa', A.w, A.h);
      p.f('sb', B.w, B.h);
      p.f('P', ...P);
      p.f('M', ...loc(0.915, 0.058));
      p.f('Tip', ...tip);
      p.f('eye', ...e);
      p.f('pup', ...pl);
      p.f('h', h());
      p.f('ang', ang);
      p.f('flip', flip >= 0 ? Math.max(0.02, flip) ** -1 : -(Math.max(0.02, -flip) ** -1));
      p.f('heat', heat);
      p.f('sw', sw);
      p.f('ton', ton);
      p.f('time', t);
      p.f('wag', walk);
      p.f('seen', seen);
      G.bind(p, 'A', 0, A);
      G.bind(p, 'B', 1, B);
      G.bind(p, 'cr', 2, cr);
      G.draw();
    },
  };
  st = stage(canvas, scene, { max: 1.5 });
  canvas.addEventListener('webglcontextlost', () => box.close());
}
