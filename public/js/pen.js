// Draws the cord and the voice line on the graphics card. A normal canvas needs about 10 ms for a long coiled
// cord, which is most of a frame. This needs about 2. Without WebGL, pen() returns null and Stage uses a normal canvas.

const COIL_VERT = `
  attribute vec4 p; attribute vec3 k;                    // x, y, cos, sin; then the normal and which side of it
  uniform vec2 view; uniform float wide, gap, px;
  varying vec2 turn; varying vec3 across;
  void main() {
    float edge = wide + gap * smoothstep(.2, .75, p.z), d = k.z * (edge + px);
    turn = p.zw; across = vec3(d, edge, dot(k.xy, vec2(-.28, -.36)) * wide);
    gl_Position = vec4((p.xy + k.xy * d) * view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  }`;
const COIL_FRAG = `
  precision highp float;
  uniform float wide, gap, px; uniform vec3 ink, back;
  varying vec2 turn; varying vec3 across;
  void main() {
    float a = clamp((across.y - abs(across.x)) / px + .5, 0., 1.), near = smoothstep(-.12, .3, turn.x);
    float lit = clamp((wide * .24 - abs(across.x - across.z)) / px + .5, 0., 1.) * near * smoothstep(-.9, -.6, turn.y) * smoothstep(.5, .15, turn.y);
    gl_FragColor = vec4(gap > 0. ? vec3(0.) : mix(mix(back, ink, near), vec3(1.), lit * .42) * a, a);
  }`;
const LINE_VERT = `
  attribute vec4 p; attribute vec2 k;                    // both ends of one short piece, and which corner this is
  uniform vec2 view; uniform float wide, px;
  varying vec2 at; varying vec4 ends;
  void main() {
    vec2 d = p.zw - p.xy, u = length(d) > .001 ? normalize(d) : vec2(1., 0.);
    at = mix(p.xy, p.zw, k.x * .5 + .5) + (u * k.x + vec2(-u.y, u.x) * k.y) * (wide + px); ends = p;
    gl_Position = vec4(at * view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  }`;
const LINE_FRAG = `
  precision highp float;
  uniform float wide, px; uniform vec3 ink;
  varying vec2 at; varying vec4 ends;
  void main() {
    vec2 d = ends.zw - ends.xy, q = at - ends.xy;
    float far = length(q - d * clamp(dot(q, d) / max(dot(d, d), .0001), 0., 1.)), a = clamp((wide - far) / px + .5, 0., 1.);
    gl_FragColor = vec4(ink * a, a);
  }`;

const known = {}, rgb = h => known[h] ??= [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

export function pen(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) return null;
  const MAX = gl.getExtension('EXT_blend_minmax')?.MAX_EXT ?? gl.FUNC_ADD;
  let nibs = {}, size = [1, 1, 1], store = new Float32Array(0), list = new Uint16Array(0), verts, order;

  /** A compiled program with its buffers, made the first time it is needed. */
  const nib = (name, vert, frag, inputs) => nibs[name] ??= (() => {
    const id = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s);
    }
    gl.linkProgram(id); gl.enable(gl.BLEND);
    const at = Object.fromEntries(['view', 'px', 'wide', 'gap', 'ink', 'back'].map(n => [n, gl.getUniformLocation(id, n)]));
    const slots = inputs.map(([n, count]) => [gl.getAttribLocation(id, n), count]), stride = inputs.reduce((n, i) => n + i[1], 0) * 4;
    const buffers = [gl.createBuffer(), gl.createBuffer()];
    return {
      at,
      load() {
        gl.useProgram(id);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0]); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.DYNAMIC_DRAW);
        let skip = 0;
        for (const [l, count] of slots) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, count, gl.FLOAT, false, stride, skip); skip += count * 4; }
        gl.uniform2f(at.view, 1 / size[0], 1 / size[1]); gl.uniform1f(at.px, 1 / size[2]);
      },
    };
  })();
  const room = (v, o) => {
    if (store.length < v) store = new Float32Array(v);
    if (list.length < o) list = new Uint16Array(o);
    verts = store.subarray(0, v); order = list.subarray(0, o);
  };
  canvas.addEventListener('webglcontextlost', e => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { nibs = {}; });

  return {
    clear(w, h, r) {
      size = [w, h, r];
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clear(gl.COLOR_BUFFER_BIT);
    },
    /** p: x, y, cos, sin for each point of a coil (see coil() in cord.js) */
    coil(p, { width, ink, back }) {
      const n = p.length / 4, { at, load } = nib('coil', COIL_VERT, COIL_FRAG, [['p', 4], ['k', 3]]);
      room(n * 14, (n - 1) * 6);
      let v = 0, rear = 0, near = order.length;            // backs fill the list from the start, fronts from the end
      for (let i = 0; i < n; i++) {
        const a = 4 * Math.max(0, i - 1), b = 4 * Math.min(n - 1, i + 1), dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], d = Math.hypot(dx, dy) || 1;
        for (let side = -1; side < 2; side += 2) {
          verts[v++] = p[4 * i]; verts[v++] = p[4 * i + 1]; verts[v++] = p[4 * i + 2]; verts[v++] = p[4 * i + 3];
          verts[v++] = -dy / d; verts[v++] = dx / d; verts[v++] = side;
        }
        if (i === n - 1) break;
        const j = 2 * i, front = p[4 * i + 2] > 0 || p[4 * i + 6] > 0, to = front ? near -= 6 : (rear += 6) - 6;
        order[to] = j; order[to + 1] = order[to + 4] = j + 1; order[to + 2] = order[to + 3] = j + 2; order[to + 5] = j + 3;
      }
      load();
      gl.uniform3fv(at.ink, rgb(ink)); gl.uniform3fv(at.back, rgb(back)); gl.uniform1f(at.wide, width / 2);
      gl.blendEquation(gl.FUNC_ADD);
      const fronts = () => gl.drawElements(gl.TRIANGLES, order.length - near, gl.UNSIGNED_SHORT, near * 2);
      gl.uniform1f(at.gap, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawElements(gl.TRIANGLES, rear, gl.UNSIGNED_SHORT, 0);
      gl.uniform1f(at.gap, 1.75); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); fronts();      // a gap where a front passes over a back
      gl.uniform1f(at.gap, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); fronts();
    },
    /** p: x, y for each point of a plain line with round corners */
    line(p, width, colour) {
      const n = p.length / 2 - 1, { at, load } = nib('line', LINE_VERT, LINE_FRAG, [['p', 4], ['k', 2]]);
      room(n * 24, n * 6);
      for (let i = 0, v = 0; i < n; i++) {
        for (let c = 0; c < 4; c++) {
          verts[v++] = p[2 * i]; verts[v++] = p[2 * i + 1]; verts[v++] = p[2 * i + 2]; verts[v++] = p[2 * i + 3];
          verts[v++] = c & 1 ? 1 : -1; verts[v++] = c & 2 ? 1 : -1;
        }
        const j = 4 * i, to = 6 * i;
        order[to] = j; order[to + 1] = order[to + 4] = j + 1; order[to + 2] = order[to + 3] = j + 2; order[to + 5] = j + 3;
      }
      load();
      gl.uniform3fv(at.ink, rgb(colour)); gl.uniform1f(at.wide, width / 2);
      gl.blendEquation(MAX); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);                      // MAX joins the pieces without darker seams
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
    },
  };
}
