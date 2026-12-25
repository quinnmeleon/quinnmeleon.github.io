// WebGL2, made only when a page needs it. If the browser has none, the page keeps its still picture.
import { img, tries } from './core.js';
const VS = '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}';
export function context(canvas, { alpha = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha, powerPreference: 'high-performance' });
  if (!gl) throw Error('No WebGL2');
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const plain = () => {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  };
  const smooth = kind => {
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  // a picture no larger than this graphics card can hold
  const picture = async src => {
    const i = await tries(() => img(src)),
      z = max / Math.max(i.width, i.height);
    if (z >= 1) return i;
    const c = document.createElement('canvas');
    c.width = i.width * z;
    c.height = i.height * z;
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    return c;
  };
  return {
    gl,
    program(fs) {
      const sh = (t, c) => {
          const o = gl.createShader(t);
          gl.shaderSource(o, c);
          gl.compileShader(o);
          if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(o));
          return o;
        },
        p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;out vec4 O;\n' + fs));
      gl.bindAttribLocation(p, 0, 'a');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p));
      const u = {},
        loc = n => u[n] ?? (u[n] = gl.getUniformLocation(p, n));
      return {
        use() {
          gl.useProgram(p);
        },
        f(n, ...v) {
          gl['uniform' + v.length + 'f'](loc(n), ...v);
        },
        i(n, v) {
          gl.uniform1i(loc(n), v);
        },
        v4(n, a) {
          gl.uniform4fv(loc(n), a);
        },
      };
    },
    async tex(src) {
      const i = await picture(src),
        t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      plain();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
      gl.generateMipmap(gl.TEXTURE_2D);
      smooth(gl.TEXTURE_2D);
      return { t, kind: gl.TEXTURE_2D, w: i.width, h: i.height };
    },
    // one grey dot, to stand in for a picture that is still on its way
    blank() {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([14, 14, 13, 255]));
      smooth(gl.TEXTURE_2D);
      return { t, kind: gl.TEXTURE_2D, w: 1, h: 1 };
    },
    // a small square of chance, repeated without end: one look at it gives a soft random value, instead of working out four for every dot
    chance(n = 256) {
      const t = gl.createTexture(),
        a = new Uint8Array(n * n);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 256;
      gl.bindTexture(gl.TEXTURE_2D, t);
      plain();
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, a);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return { t, kind: gl.TEXTURE_2D, w: n, h: n };
    },
    // several pictures of the same size in one texture; put() adds one, has[] says which are here
    stack(n) {
      const o = { t: gl.createTexture(), kind: gl.TEXTURE_2D_ARRAY, w: 0, h: 0, has: Array(n).fill(false) };
      o.put = async (k, src) => {
        const i = await picture(src);
        if (gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, o.t);
        if (!o.w) {
          o.w = i.width;
          o.h = i.height;
          gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1 + Math.floor(Math.log2(Math.max(o.w, o.h))), gl.RGBA8, o.w, o.h, n);
          smooth(gl.TEXTURE_2D_ARRAY);
        }
        plain();
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, o.w, o.h, 1, gl.RGBA, gl.UNSIGNED_BYTE, i);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        o.has[k] = true;
      };
      return o;
    },
    bind(p, n, u, t) {
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(t.kind, t.t);
      p.i(n, u);
    },
    draw() {
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    drop() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
// Two ways to a soft random value between 0 and 1. NOISE works it out; SOFT reads it from chance() (bound as `dice`), which is much lighter.
export const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
`;
export const SOFT = `uniform highp sampler2D dice;
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(dice,(i+f+.5)/256.,0.).r;}
`;
