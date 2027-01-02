/**
 * How the blueprint is drawn: the grid under the paper, and the ten objects from sketch.js.
 *
 * Three small shaders, all sharing one rule for colour. Every height on the page has its own ink
 * and its own table, the tones of the section it belongs to (lib/chapters.ts), and neighbours run
 * into each other over half a screen. So the colour changes because you scroll, never on a timer.
 */
import { drawing } from './sketch.js'

export const MAX_INKS = 12

const COLOUR = /* glsl */ `
  #define INKS ${MAX_INKS}
  uniform vec3 uInk[INKS];
  uniform vec3 uGround[INKS];
  uniform float uFrom[INKS];
  uniform float uBlend;
  void tonesAt(float y, out vec3 ink, out vec3 ground) {
    ink = uInk[0];
    ground = uGround[0];
    for (int i = 1; i < INKS; i++) {
      float t = smoothstep(uFrom[i] - uBlend, uFrom[i] + uBlend, y);
      ink = mix(ink, uInk[i], t);
      ground = mix(ground, uGround[i], t);
    }
  }
`

/* Lines are flat ribbons that always face the screen, so they can have a true width on every display. */
const LINE_VERT = /* glsl */ `
  attribute vec3 aB, aC, aD;
  attribute vec4 aInfo;
  attribute vec2 aWhen;
  uniform vec2 uScreen;
  uniform float uPx, uShrink;
  varying float vSide, vHalf, vWhen, vFog;
  void main() {
    vec4 a = modelViewMatrix * vec4(position, 1.0);
    vec4 b = modelViewMatrix * vec4(aB, 1.0);
    vFog = -mix(a.z, b.z, aInfo.x);
    // A hair closer to the eye, so a line never sinks into its own surface
    a.xyz *= 1.0 - 1.6 / max(-a.z, 1.0);
    b.xyz *= 1.0 - 1.6 / max(-b.z, 1.0);
    vec4 ca = projectionMatrix * a;
    vec4 cb = projectionMatrix * b;
    vec2 sa = ca.xy / ca.w * uScreen * 0.5;
    vec2 sb = cb.xy / cb.w * uScreen * 0.5;
    vec2 dir = sb - sa;
    float len = length(dir);
    dir = len > 0.0001 ? dir / len : vec2(1.0, 0.0);
    vec2 up = vec2(-dir.y, dir.x);
    float keep = 1.0;
    if (aInfo.w > 0.5) {
      // Round things: this line is on the outline only if both neighbouring faces lie to one side of it
      vec4 c = projectionMatrix * modelViewMatrix * vec4(aC, 1.0);
      vec4 d = projectionMatrix * modelViewMatrix * vec4(aD, 1.0);
      float sc = dot(up, c.xy / c.w * uScreen * 0.5 - sa);
      float sd = dot(up, d.xy / d.w * uScreen * 0.5 - sa);
      keep = step(0.0, sc * sd);
    }
    vHalf = aInfo.z * uPx * uShrink * 0.5;
    vSide = aInfo.y * (vHalf + 0.75);
    vWhen = mix(aWhen.x, aWhen.y, aInfo.x);
    vec4 p = mix(ca, cb, aInfo.x);
    p.xy += (up * vSide + dir * (aInfo.x * 2.0 - 1.0) * vHalf * 0.6) * 2.0 / uScreen * p.w;
    gl_Position = keep > 0.5 ? p : vec4(2.0, 2.0, 2.0, 1.0);
  }
`
const LINE_FRAG = /* glsl */ `
  uniform vec3 uColour, uPencil;
  uniform float uDrawn, uShow, uPencilled;
  uniform vec2 uHaze;
  varying float vSide, vHalf, vWhen, vFog;
  void main() {
    float edge = clamp(vHalf + 0.5 - abs(vSide), 0.0, 1.0);
    // First a pencil line, then the pen comes along; its tip is still wet and bright
    float inked = smoothstep(0.0, 0.02, uDrawn - vWhen);
    float tip = inked * (1.0 - smoothstep(0.0, 0.16, uDrawn - vWhen)) * step(uDrawn, 1.15);
    vec3 c = mix(uPencil, uColour, inked);
    c = mix(c, vec3(1.0, 0.95, 0.86), tip * 0.9);
    float a = mix(uPencilled, 1.0, inked) * edge * uShow * (1.0 - smoothstep(uHaze.x, uHaze.y, vFog));
    if (a < 0.004) discard;
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }
`

/* Faces are almost the colour of the table. They hide what is behind them, and the side away
   from the light gets engraver's hatching, the way a banknote or an old newspaper cut is shaded. */
const FILL_VERT = /* glsl */ `
  varying vec3 vN, vP;
  void main() {
    vN = normalMatrix * normal;
    vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const FILL_FRAG = /* glsl */ `
  uniform vec3 uTable, uColour;
  uniform float uDrawn, uShow, uHatch;
  varying vec3 vN, vP;
  float hatch(float q, float width) {
    float w = fwidth(q);
    float d = abs(fract(q) - 0.5);
    return (1.0 - smoothstep(width, width + w, d)) * (1.0 - smoothstep(0.28, 0.6, w));
  }
  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    if (n.z < 0.0) n = -n;
    float light = dot(n, normalize(vec3(-0.5, 0.72, 0.6)));
    float shade = 1.0 - smoothstep(0.1, 0.62, light);
    float deep = 1.0 - smoothstep(-0.35, 0.2, light);
    float inked = smoothstep(0.25, 1.0, uDrawn);
    float h = hatch(dot(vP, vec3(0.1, 0.16, 0.1)) * uHatch, 0.09 + 0.1 * shade) * shade;
    h = max(h, hatch(dot(vP, vec3(-0.1, 0.15, 0.1)) * uHatch, 0.1) * deep);
    vec3 c = uTable * (0.75 + 0.35 * max(light, 0.0)) + uColour * (0.006 + 0.024 * max(light, 0.0)) * inked;
    c = mix(c, uColour, h * 0.34 * inked);
    gl_FragColor = vec4(c, uShow * mix(0.55, 0.96, inked));
    #include <colorspace_fragment>
  }
`

/* The drafting table: one big sheet whose lines are worked out per pixel, so they stay hairline sharp. */
const GRID_VERT = /* glsl */ `
  ${COLOUR}
  varying vec3 vInk, vTable;
  varying vec2 vPage;
  varying float vFar;
  void main() {
    vPage = vec2(position.x, -position.y);
    tonesAt(vPage.y, vInk, vTable);
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    vFar = -p.z;
    gl_Position = projectionMatrix * p;
  }
`
const GRID_FRAG = /* glsl */ `
  precision highp float;
  uniform float uHere, uReach, uWidth, uPx, uGlow;
  uniform vec2 uHaze;
  varying vec3 vInk, vTable;
  varying vec2 vPage;
  varying float vFar;
  float rule(vec2 p, float step_, float px) {
    vec2 q = p / step_;
    vec2 w = fwidth(q);
    vec2 d = abs(fract(q - 0.5) - 0.5) / max(w, vec2(1e-6));
    vec2 l = (1.0 - smoothstep(px * 0.5, px * 0.5 + 1.0, d)) * (1.0 - smoothstep(0.18, 0.5, w));
    return max(l.x, l.y);
  }
  float cross_(vec2 p, float step_, float arm) {
    vec2 q = abs(fract(p / step_ - 0.5) - 0.5) * step_;
    vec2 w = fwidth(p);
    vec2 l = 1.0 - smoothstep(uPx * 0.6, uPx * 0.6 + 1.0, q / max(w, vec2(1e-6)));
    return max(l.x * step(q.y, arm), l.y * step(q.x, arm));
  }
  void main() {
    vec3 ink = vInk;
    float fade = 1.0 - smoothstep(uHaze.x, uHaze.y, vFar);
    // A pool of light follows the line you are reading
    float d = (vPage.y - uHere) / uReach;
    float pool = exp(-d * d * 1.3);
    float side = max(0.0, max(-vPage.x, vPage.x - uWidth)) / uWidth;
    float lamp = pool * exp(-side * 1.7);
    float fine = rule(vPage, 25.0, uPx * 0.7) * 0.05;
    float main_ = rule(vPage, 125.0, uPx) * 0.17;
    float plus = cross_(vPage, 625.0, 15.0);
    float a = max(fine, main_) * (0.5 + 0.8 * lamp + uGlow * 0.5 * pool);
    a = max(a, plus * (0.45 + 0.5 * lamp));
    vec3 c = vTable * (0.62 + 0.55 * lamp) + ink * (0.005 + 0.021 * lamp + 0.014 * uGlow * pool);
    c += ink * a * fade;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`

export function createBlueprint(THREE, { paper }) {
  const shared = {
    uPencil: { value: paper.clone() },
    uScreen: { value: new THREE.Vector2(1, 1) },
    uPx: { value: 1 },
    uHaze: { value: new THREE.Vector2(1e5, 2e5) },
    uInk: { value: Array.from({ length: MAX_INKS }, () => new THREE.Color()) },
    uGround: { value: Array.from({ length: MAX_INKS }, () => new THREE.Color()) },
    uFrom: { value: new Array(MAX_INKS).fill(1e9) },
    uBlend: { value: 300 },
  }
  const geos = new Map() // the drawings are the same at every screen size, so they are built once

  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader: GRID_VERT, fragmentShader: GRID_FRAG, depthTest: false, depthWrite: false,
      uniforms: { ...shared, uHere: { value: 0 }, uReach: { value: 600 }, uWidth: { value: 1000 }, uGlow: { value: 0 } },
    })
  )
  grid.frustumCulled = false
  grid.renderOrder = -1

  /** Sections change size when fonts and photos arrive: lay the inks and the grid out again. */
  function layout({ W, H, vh, inks, blend, pxRatio, width, height, P }) {
    const list = inks.slice(0, MAX_INKS)
    for (let i = 0; i < MAX_INKS; i++) {
      const s = list[Math.min(i, list.length - 1)]
      if (s) {
        shared.uInk.value[i].set(s.ink)
        shared.uGround.value[i].set(s.table)
      }
      shared.uFrom.value[i] = i < list.length ? s.from : 1e9
    }
    shared.uBlend.value = blend
    shared.uScreen.value.set(width * pxRatio, height * pxRatio)
    shared.uPx.value = pxRatio
    shared.uHaze.value.set(P * 1.3, P * 2.7)
    grid.material.uniforms.uWidth.value = W
    grid.material.uniforms.uReach.value = vh * 0.75
    const [x0, x1, y0, y1] = [-W * 3, W * 4, 2600, -H - 2600]
    grid.geometry.dispose()
    // Rows close enough together that the ink can be worked out per row, not per pixel
    grid.geometry = new THREE.PlaneGeometry(x1 - x0, y0 - y1, 1, Math.ceil((y0 - y1) / 90))
    grid.geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, 0)
  }

  /** The ink or the table at one height of the page, the same sum the shaders do. */
  const step = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  function toneAt(list, y, out) {
    out.copy(list[0])
    const b = shared.uBlend.value
    for (let i = 1; i < MAX_INKS; i++) out.lerp(list[i], step(shared.uFrom.value[i] - b, shared.uFrom.value[i] + b, y))
    return out
  }

  function shapes(kind) {
    if (geos.has(kind)) return geos.get(kind)
    const d = drawing(kind)
    const parts = d.parts.map((p) => {
      const lines = new THREE.BufferGeometry()
      const put = (name, arr, n) => lines.setAttribute(name, new THREE.BufferAttribute(arr, n))
      put('position', p.a, 3)
      put('aB', p.b, 3)
      put('aC', p.c, 3)
      put('aD', p.d, 3)
      put('aInfo', p.info, 4)
      put('aWhen', p.when, 2)
      lines.setIndex(new THREE.BufferAttribute(p.index, 1))
      let faces = null
      if (p.tris.length) {
        faces = new THREE.BufferGeometry()
        faces.setAttribute('position', new THREE.BufferAttribute(p.tris, 3))
        faces.setAttribute('normal', new THREE.BufferAttribute(p.normals, 3))
      }
      return { ...p, lines, faces }
    })
    geos.set(kind, { ...d, parts })
    return geos.get(kind)
  }

  /** Puts one object in the scene. Move it with `pose`. */
  function place(kind, scale) {
    const d = shapes(kind)
    const own = { uColour: { value: new THREE.Color() }, uTable: { value: new THREE.Color() }, uDrawn: { value: 0 }, uShow: { value: 1 }, uPencilled: { value: 0.2 }, uShrink: { value: 1 }, uHatch: { value: 1 } }
    const mat = (v, f, more) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { ...shared, ...own }, transparent: true, side: THREE.DoubleSide, ...more })
    const lineMat = mat(LINE_VERT, LINE_FRAG, { depthWrite: false })
    const fillMat = mat(FILL_VERT, FILL_FRAG, {})
    // Hatching keeps about the same gap on screen, whatever the size of the drawing
    own.uHatch.value = Math.max(0.55, Math.min(1.6, scale * 1.5))
    own.uShrink.value = scale < 0.5 ? 0.8 : 1
    const group = new THREE.Group()
    group.scale.setScalar(scale)
    const parts = d.parts.map((p) => {
      const g = new THREE.Group()
      g.rotation.order = 'XYZ'
      if (p.faces) {
        const m = new THREE.Mesh(p.faces, fillMat)
        m.frustumCulled = false
        m.renderOrder = 1
        g.add(m)
      }
      const l = new THREE.Mesh(p.lines, lineMat)
      l.frustumCulled = false
      l.renderOrder = 2
      g.add(l)
      group.add(g)
      return { p, g }
    })
    return {
      kind, group, base: d.base, phase: kind.length * 1.7 + kind.charCodeAt(0), colour: own.uColour.value, ground: own.uTable.value,
      /**
       * open: 0 put together, 1 pulled apart. drawn: 0 pencil, 1 fully inked. show: overall strength.
       * q: how far through its section the reader is; it drives the moving parts.
       */
      pose({ open, drawn, show, q, rx, ry, rz }) {
        const o = d.rest + (1 - d.rest) * open
        for (const { p, g } of parts) {
          g.position.set(p.at[0] + p.off[0] * o, p.at[1] + p.off[1] * o, p.at[2] + p.off[2] * o)
          const t = p.turn?.(q)
          if (t?.r) g.rotation.set(t.r[0], t.r[1], t.r[2])
          // A dial on a slope: lean it first, then spin it on its own axle
          if (t?.spin) g.rotation.set(t.spin[0], t.spin[1], 0)
        }
        own.uDrawn.value = drawn * 1.35
        own.uShow.value = show
        group.rotation.set(d.view[0] + rx, d.view[1] + ry, (d.view[2] || 0) + rz)
        group.visible = show > 0.01
      },
      free() {
        lineMat.dispose()
        fillMat.dispose()
      },
    }
  }

  return {
    grid, layout, place,
    inkAt: (y, out) => toneAt(shared.uInk.value, y, out),
    tableAt: (y, out) => toneAt(shared.uGround.value, y, out),
    light(here, glow) {
      grid.material.uniforms.uHere.value = here
      grid.material.uniforms.uGlow.value = glow
    },
    dispose() {
      grid.geometry.dispose()
      grid.material.dispose()
      for (const d of geos.values()) for (const p of d.parts) {
        p.lines.dispose()
        p.faces?.dispose()
      }
    },
  }
}
