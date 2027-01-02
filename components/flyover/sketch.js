/**
 * The blueprint drawings beside the paper: ten objects, one for each part of the page.
 *
 * Everything here is plain arithmetic, with no three.js. Shapes go in as closed surfaces, and the kit
 * works out which lines a draughtsman would draw:
 *   - hard edges, where two faces meet at an angle
 *   - outlines of round things, which depend on where you stand. Those are stored with two side
 *     points, and the line shader in blueprint.js shows them only when they are on the outline.
 * The faces are kept too, so near things hide the lines behind them.
 *
 * An object is a list of parts. `at` is where a part sits, `off` is how far it moves out when the
 * drawing is pulled apart, and `turn(q)` moves it as the page scrolls (q runs 0 to 1).
 * Units are roughly paper pixels; x is right, y is up, z comes toward you.
 */

const TAU = Math.PI * 2
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

// Line weights, in screen pixels: outline, edge, detail
export const HEAVY = 2.1
export const EDGE = 1.45
export const FINE = 0.9

const CREASE = Math.cos((33 * Math.PI) / 180)

/** Collects the lines and faces of one part. */
class Part {
  constructor(opts = {}) {
    Object.assign(this, { at: [0, 0, 0], off: [0, 0, 0], turn: null }, opts)
    this.lines = [] // { a, b, w, c?, d? }
    this.tris = [] // flat xyz
    this.normals = []
    this.stack = []
  }

  /** Draws `fn` moved by p, turned by r (x, then y, then z) and scaled by s. */
  put({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }, fn) {
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(r[0]), Math.sin(r[0]), Math.cos(r[1]), Math.sin(r[1]), Math.cos(r[2]), Math.sin(r[2])]
    this.stack.push(([x, y, z]) => {
      ;[x, y, z] = [x * s, y * s, z * s]
      ;[y, z] = [y * cx - z * sx, y * sx + z * cx]
      ;[x, z] = [x * cy + z * sy, -x * sy + z * cy]
      ;[x, y] = [x * cz - y * sz, x * sz + y * cz]
      return [x + p[0], y + p[1], z + p[2]]
    })
    fn(this)
    this.stack.pop()
    return this
  }
  to(v) {
    for (let i = this.stack.length - 1; i >= 0; i--) v = this.stack[i](v)
    return v
  }

  /** A surface from corner points and faces (lists of corner numbers, outward side anticlockwise). */
  mesh(points, faces, { edge = EDGE, soft = HEAVY, hide = false } = {}) {
    const pts = points.map((v) => this.to(v))
    const ids = new Map()
    const weld = pts.map((v) => {
      const k = v.map((c) => Math.round(c * 50)).join()
      if (!ids.has(k)) ids.set(k, ids.size)
      return ids.get(k)
    })
    const polys = []
    for (const f of faces) {
      const q = f.filter((v, i) => weld[v] !== weld[f[(i + 1) % f.length]])
      if (q.length < 3) continue
      // Newell's method: a fair normal for any polygon
      let n = [0, 0, 0]
      q.forEach((v, i) => {
        const a = pts[v]
        const b = pts[q[(i + 1) % q.length]]
        n = add(n, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])])
      })
      polys.push({ q, n: unit(n) })
    }
    const around = new Map()
    const edges = new Map()
    polys.forEach((P) =>
      P.q.forEach((v, i) => {
        const [a, b] = [weld[v], weld[P.q[(i + 1) % P.q.length]]]
        if (!around.has(a)) around.set(a, [])
        around.get(a).push(P)
        const k = a < b ? a + '_' + b : b + '_' + a
        if (!edges.has(k)) edges.set(k, { a: pts[v], b: pts[P.q[(i + 1) % P.q.length]], sides: [] })
        // The face's corner furthest from this edge tells which side of it the face lies on
        const [A, B] = [pts[v], pts[P.q[(i + 1) % P.q.length]]]
        const u = unit(sub(B, A))
        let best = A
        let far = -1
        for (const o of P.q) {
          const l = Math.hypot(...cross(u, sub(pts[o], A)))
          if (l > far) [far, best] = [l, pts[o]]
        }
        edges.get(k).sides.push({ P, far: best })
      })
    )
    for (const P of polys) {
      const normal = (v) => {
        let n = [0, 0, 0]
        for (const o of around.get(weld[v])) if (dot(o.n, P.n) > CREASE) n = add(n, o.n)
        return unit(n)
      }
      for (const [a, b, c] of fan(P.q, pts, P.n)) {
        this.tris.push(...pts[a], ...pts[b], ...pts[c])
        this.normals.push(...normal(a), ...normal(b), ...normal(c))
      }
    }
    if (hide) return this
    for (const { a, b, sides } of edges.values()) {
      if (sides.length !== 2) this.lines.push({ a, b, w: edge })
      else {
        const c = dot(sides[0].P.n, sides[1].P.n)
        if (c < CREASE) this.lines.push({ a, b, w: edge })
        else if (c < 0.99995) this.lines.push({ a, b, w: soft, c: sides[0].far, d: sides[1].far })
      }
    }
    return this
  }

  /** A line through points. */
  line(points, w = FINE, closed = false) {
    const p = points.map((v) => this.to(v))
    for (let i = 0; i < p.length - (closed ? 0 : 1); i++) this.lines.push({ a: p[i], b: p[(i + 1) % p.length], w })
    return this
  }
  /** A long-dash, short-dash centre line. */
  axis(a, b, w = FINE) {
    const d = sub(b, a)
    const n = Math.max(1, Math.round(Math.hypot(...d) / 26))
    const at = (t) => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]
    for (let i = 0; i < n; i++) {
      this.line([at(i / n), at((i + 0.55) / n)], w)
      this.line([at((i + 0.72) / n), at((i + 0.83) / n)], w)
    }
    return this
  }
  ring(r, { p = [0, 0, 0], w = FINE, n = 48, from = 0, to = TAU, flat = 'y', dash = false } = {}) {
    const pt = (a) => {
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r]
      return add(p, flat === 'y' ? [c, 0, s] : flat === 'z' ? [c, s, 0] : [0, c, s])
    }
    const pts = Array.from({ length: n + 1 }, (_, i) => pt(from + ((to - from) * i) / n))
    if (!dash) return this.line(pts, w)
    for (let i = 0; i < n; i += 2) this.line([pts[i], pts[i + 1]], w)
    return this
  }

  box(w, h, d, { p = [0, 0, 0], ...o } = {}) {
    const [x, y, z] = [w / 2, h / 2, d / 2]
    const c = [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], [-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z]].map((v) => add(v, p))
    return this.mesh(c, [[0, 1, 2, 3], [5, 4, 7, 6], [3, 2, 6, 7], [4, 5, 1, 0], [1, 5, 6, 2], [4, 0, 3, 7]], o)
  }
  /** A flat outline (x, y; anticlockwise) given a thickness along z. */
  slab(outline, depth, o = {}) {
    const n = outline.length
    const pts = [...outline.map(([x, y]) => [x, y, depth / 2]), ...outline.map(([x, y]) => [x, y, -depth / 2])]
    const idx = outline.map((_, i) => i)
    return this.mesh(pts, [idx, idx.map((i) => 2 * n - 1 - i), ...idx.map((i) => [i, i + n, ((i + 1) % n) + n, (i + 1) % n])], o)
  }
  /** A profile [[radius, height], ...] spun round the y axis, from the bottom up. */
  spin(profile, { n = 30, open = false, ...o } = {}) {
    const m = profile.length
    const pts = []
    for (let i = 0; i < n; i++) for (const [r, y] of profile) pts.push([Math.cos((i / n) * TAU) * r, y, -Math.sin((i / n) * TAU) * r])
    const faces = []
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      for (let k = 0; k < m - 1; k++) faces.push([i * m + k, j * m + k, j * m + k + 1, i * m + k + 1])
    }
    // Flat ends are one face each, so no spokes are drawn on them
    if (!open && profile[0][0] > 0) faces.push(Array.from({ length: n }, (_, i) => (n - 1 - i) * m))
    if (!open && profile[m - 1][0] > 0) faces.push(Array.from({ length: n }, (_, i) => i * m + m - 1))
    return this.mesh(pts, faces, o)
  }
  drum(r, h, o = {}) {
    return this.spin([[r, -h / 2], [r, h / 2]], o)
  }
  ball(r, o = {}) {
    return this.spin(Array.from({ length: 13 }, (_, i) => [Math.sin((i / 12) * Math.PI) * r, -Math.cos((i / 12) * Math.PI) * r]), { n: 24, ...o })
  }
  /** A round bar bent along a path. */
  bar(path, r, { n = 10, ...o } = {}) {
    const pts = []
    let side = null
    path.forEach((p, i) => {
      const t = unit(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]))
      // Carry the side direction along, so the bar never twists
      side = unit(side ? sub(side, t.map((c) => c * dot(side, t))) : cross(t, Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
      const up = cross(t, side)
      for (let k = 0; k < n; k++) {
        const [c, s] = [Math.cos((k / n) * TAU) * r, Math.sin((k / n) * TAU) * r]
        pts.push([0, 1, 2].map((q) => p[q] + side[q] * c + up[q] * s))
      }
    })
    const faces = []
    for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < n; k++) faces.push([i * n + k, i * n + ((k + 1) % n), (i + 1) * n + ((k + 1) % n), (i + 1) * n + k])
    const e = (path.length - 1) * n
    faces.push(Array.from({ length: n }, (_, k) => n - 1 - k), Array.from({ length: n }, (_, k) => e + k))
    return this.mesh(pts, faces, o)
  }
  /** A sheet: a path of [y, z] points, `w` wide along x. */
  sheet(path, w, o = {}) {
    const pts = path.flatMap(([y, z]) => [[-w / 2, y, z], [w / 2, y, z]])
    return this.mesh(pts, path.slice(1).map((_, i) => [i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]), o)
  }
}

/** Cuts a polygon into triangles by clipping ears, so dented outlines work too. */
function fan(q, pts, n) {
  if (q.length === 3) return [q]
  const left = [...q]
  const out = []
  const turn = (a, b, c) => dot(cross(sub(pts[b], pts[a]), sub(pts[c], pts[b])), n)
  let guard = 0
  while (left.length > 3 && guard++ < 2000) {
    const i = left.findIndex((b, k) => {
      const [a, c] = [left[(k + left.length - 1) % left.length], left[(k + 1) % left.length]]
      if (turn(a, b, c) <= 1e-6) return false
      return !left.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0)
    })
    const k = i < 0 ? 0 : i
    out.push([left[(k + left.length - 1) % left.length], left[k], left[(k + 1) % left.length]])
    left.splice(k, 1)
  }
  out.push(left)
  return out
}

/* ── Outlines used more than once ──────────────────────────── */
const arc = (cx, cy, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(a0 + ((a1 - a0) * i) / n) * r, cy + Math.sin(a0 + ((a1 - a0) * i) / n) * r])
const round = (w, h, r, n = 5) => [
  ...arc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, n), ...arc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, n),
  ...arc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, n), ...arc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, n),
]
const cog = (r, teeth, depth = 7) => Array.from({ length: teeth * 4 }, (_, i) => {
  const a = ((i + 0.5) / (teeth * 4)) * TAU
  const q = i % 4 < 2 ? r : r - depth
  return [Math.cos(a) * q, Math.sin(a) * q]
})
// The sheet's cylinder, turned to lie along x or to face you along z
const ALONG_X = [0, 0, -Math.PI / 2]
const FACING = [Math.PI / 2, 0, 0]

/* ── The ten drawings ──────────────────────────────────────── */
const DRAWINGS = {
  /** Headline: the press that prints this paper. */
  press() {
    const roller = (r, y, z, speed, off) => {
      const p = new Part({ at: [0, y, z], off, turn: (q) => ({ r: [q * speed, 0, 0] }) })
      p.put({ r: ALONG_X }, () => {
        p.drum(r, 186, { n: 32 }).drum(r * 0.3, 232, { n: 12 })
        for (const s of [1, -1]) p.ring(r * 0.72, { p: [0, s * 93.5, 0], n: 28 })
        for (let k = 0; k < 6; k++) p.line([[Math.cos(k * TAU / 6) * r * 0.3, 93.6, Math.sin(k * TAU / 6) * r * 0.3], [Math.cos(k * TAU / 6) * r * 0.72, 93.6, Math.sin(k * TAU / 6) * r * 0.72]])
      })
      return p
    }
    const wall = (s) => {
      const p = new Part({ at: [s * 104, 0, 0], off: [s * 62, 0, 0] })
      p.put({ r: [0, Math.PI / 2, 0] }, () => p.slab([[-84, -132], [84, -132], [84, -112], [66, -96], [66, 92], ...arc(36, 92, 30, 0, Math.PI / 2, 5), ...arc(-36, 92, 30, Math.PI / 2, Math.PI, 5), [-66, -96], [-84, -112]], 12))
      for (const [y, z, r] of [[52, 8, 20], [-28, 8, 20], [-84, -30, 14]]) p.ring(r, { p: [s * 6.4, y, z], flat: 'x', n: 24 })
      return p
    }
    const web = new Part()
    web.sheet([[-120, -96], [-60, -92], [-8, -70], [12, -34], ...arc(8, 12, 40, Math.PI, Math.PI / 2 + 0.35, 6).map(([z, y]) => [y, z]), [14, 40], [-8, 72], [-58, 104], [-112, 120]].map(([y, z]) => [y, z]), 168, { edge: EDGE, soft: FINE })
    // The printed front page coming out
    web.put({ p: [0, -58, 105], r: [-0.3, 0, 0] }, () => {
      web.line([[-62, 30, 1], [62, 30, 1]], HEAVY).line([[-62, 22, 1], [62, 22, 1]])
      for (let k = 0; k < 5; k++) web.line([[-62, 12 - k * 8, 1], [-4, 12 - k * 8, 1]]).line([[40, 12 - k * 8, 1], [62, 12 - k * 8, 1]])
      web.line([[4, 13, 1], [32, 13, 1], [32, -20, 1], [4, -20, 1]], FINE, true)
    })
    const gear = new Part({ at: [122, 52, 8], off: [104, 0, 0], turn: (q) => ({ r: [q * 7, 0, 0] }) })
    gear.put({ r: [0, Math.PI / 2, 0] }, () => gear.slab(cog(44, 16), 10).ring(30, { p: [0, 0, 5.4], flat: 'z' }).ring(10, { p: [0, 0, 5.4], flat: 'z', n: 20 }))
    const gear2 = new Part({ at: [122, -26, 8], off: [104, 0, 0], turn: (q) => ({ r: [-q * 7 + 0.2, 0, 0] }) })
    gear2.put({ r: [0, Math.PI / 2, 0] }, () => gear2.slab(cog(40, 14), 10).ring(26, { p: [0, 0, 5.4], flat: 'z' }).ring(10, { p: [0, 0, 5.4], flat: 'z', n: 20 }))
    const bed = new Part()
    bed.box(250, 14, 210, { p: [0, -139, 10] })
    return { base: -146, view: [0.36, -0.62], parts: [bed, wall(-1), web, roller(40, 52, 8, 7, [0, 46, 0]), roller(36, -28, 8, -7.7, [0, 0, 0]), roller(15, 106, 22, -18, [0, 92, 0]), roller(13, 100, -18, 20, [0, 78, -26]), wall(1), gear, gear2] }
  },

  /** Headline, second part: pen and ink, for a page about the person. */
  pen() {
    const pen = []
    const tilt = [0, 0, -0.5]
    const along = (d) => [Math.sin(0.5) * d, Math.cos(0.5) * d, 0]
    const piece = (d, fn) => {
      const p = new Part({ at: add([-62, -96, 0], [0, 0, 0]), off: along(d) })
      p.put({ r: tilt }, fn)
      pen.push(p)
      return p
    }
    piece(-6, (p) => {
      // The nib: a folded leaf of metal with a slit and a breather hole
      const half = [[0, 0], [5, 16], [13, 44], [15, 62], [11, 78]]
      const pts = half.flatMap(([x, y]) => [[-x, y, -x * 0.5], [0, y, x * 0.34], [x, y, -x * 0.5]])
      p.mesh(pts, half.slice(1).flatMap((_, i) => [[i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3], [i * 3 + 1, i * 3 + 2, i * 3 + 5, i * 3 + 4]]), { soft: FINE })
      p.line([[0, 1, 1], [0, 44, 6]], EDGE).ring(4, { p: [0, 49, 7], flat: 'z', n: 16, w: EDGE })
    })
    piece(34, (p) => p.spin([[9, 70], [13, 74], [16, 96], [18, 116], [18, 120]], { n: 26 }))
    piece(78, (p) => {
      p.spin([[21, 121], [23, 124], [24, 190], [24, 246], [20, 286], [10, 300], [0, 303]], { n: 30 })
      p.spin([[25, 128], [25, 134]], { n: 30 }).spin([[25, 139], [25, 142]], { n: 30 })
      p.line([[0, 150, 24.6], [0, 250, 24.6]])
    })
    const pot = new Part({ at: [72, -96, 26] })
    pot.spin([[46, 0], [52, 6], [54, 20], [50, 52], [34, 68], [24, 74], [24, 88], [28, 90], [28, 96], [20, 96], [20, 78], [0, 70]], { n: 34 })
    pot.spin([[54.4, 18], [53.2, 44]], { n: 34, edge: FINE })
    const cap = new Part({ at: [72, 0, 26], off: [26, 74, 0], turn: (q) => ({ r: [0, q * 2.4, 0] }) })
    cap.spin([[31, 2], [31, 24], [27, 28], [0, 29]], { n: 30 })
    for (let k = 0; k < 30; k++) cap.line([[Math.cos(k * TAU / 30) * 31.3, 4, Math.sin(k * TAU / 30) * 31.3], [Math.cos(k * TAU / 30) * 31.3, 22, Math.sin(k * TAU / 30) * 31.3]])
    const note = new Part()
    // The line of writing the nib has just finished
    const pts = Array.from({ length: 90 }, (_, i) => {
      const t = i / 89
      return [-150 + t * 88 + Math.sin(t * 40) * 7, -96, 42 + Math.cos(t * 40) * 11 * (0.6 + 0.4 * Math.sin(t * 9)) - t * 42]
    })
    note.line(pts, EDGE)
    return { base: -98, view: [0.3, -0.34], parts: [note, pot, cap, ...pen] }
  },

  /** Timeline: a watch whose hands run through the years as you read. */
  watch() {
    const face = (p, fn) => p.put({ r: FACING }, fn)
    const back = new Part({ off: [0, 0, -118] })
    face(back, () => back.spin([[70, -20], [104, -15], [112, -6], [112, 6], [104, 6], [104, -2], [0, -2]], { n: 54 }))
    back.put({ p: [0, 124, 0] }, () => {
      back.drum(13, 22, { n: 18 }).spin([[17, 11], [19, 15], [19, 29], [16, 32], [0, 33]], { n: 20 })
      for (let k = 0; k < 20; k++) back.line([[Math.cos(k * TAU / 20) * 19.3, 15, Math.sin(k * TAU / 20) * 19.3], [Math.cos(k * TAU / 20) * 19.3, 29, Math.sin(k * TAU / 20) * 19.3]])
      back.bar(arc(0, 24, 30, -0.5, Math.PI + 0.5, 22).map(([x, y]) => [x, y, 0]), 3.6, { n: 8 })
    })
    const wheel = (r, teeth, x, y, z, speed, off) => {
      const p = new Part({ at: [x, y, z], off, turn: (q) => ({ r: [0, 0, q * speed] }) })
      p.slab(cog(r, teeth, 6), 5).ring(r * 0.66, { p: [0, 0, 2.8], flat: 'z', n: 30 }).ring(r * 0.2, { p: [0, 0, 2.8], flat: 'z', n: 14 })
      for (let k = 0; k < 5; k++) p.line([[Math.cos(k * TAU / 5) * r * 0.2, Math.sin(k * TAU / 5) * r * 0.2, 2.8], [Math.cos(k * TAU / 5) * r * 0.66, Math.sin(k * TAU / 5) * r * 0.66, 2.8]], EDGE)
      return p
    }
    const dial = new Part({ off: [0, 0, 18] })
    face(dial, () => dial.spin([[100, 2], [100, 6], [0, 6]], { n: 54 }))
    for (let k = 0; k < 60; k++) {
      const [c, s] = [Math.cos(k * TAU / 60), Math.sin(k * TAU / 60)]
      const r = k % 15 === 0 ? 72 : k % 5 === 0 ? 80 : 89
      dial.line([[c * r, s * r, 6.5], [c * 94, s * 94, 6.5]], k % 5 === 0 ? HEAVY : FINE)
    }
    dial.ring(95, { p: [0, 0, 6.5], flat: 'z', n: 60 }).ring(20, { p: [0, -42, 6.5], flat: 'z', n: 28 })
    for (let k = 0; k < 12; k++) dial.line([[Math.cos(k * TAU / 12) * 16, -42 + Math.sin(k * TAU / 12) * 16, 6.5], [Math.cos(k * TAU / 12) * 20, -42 + Math.sin(k * TAU / 12) * 20, 6.5]])
    const hand = (len, w, z, turns) => {
      const p = new Part({ at: [0, 0, z], off: [0, 0, 60], turn: (q) => ({ r: [0, 0, -(q * turns + 0.14) * TAU] }) })
      p.slab([[-w * 0.5, -14], [w * 0.5, -14], [w, len * 0.62], [0, len], [-w, len * 0.62]], 1.6, { edge: EDGE }).ring(6, { p: [0, 0, 1], flat: 'z', n: 16, w: EDGE })
      return p
    }
    const glass = new Part({ off: [0, 0, 118] })
    face(glass, () => glass.spin([[101, 8], [112, 8], [112, 15], [106, 20], [100, 20], [101, 8]], { n: 54, open: true }))
    return { base: -128, view: [0.16, -0.66], parts: [back, wheel(34, 18, -28, 20, -4, 5, [0, 0, -72]), wheel(26, 14, 28, 2, -4, -6.4, [0, 0, -62]), wheel(20, 12, 2, -42, -4, 8.3, [0, 0, -50]), dial, hand(56, 5, 9, 0.58), hand(84, 3.6, 12, 7), glass] }
  },

  /** Mainline: the stack, as a chip with its layers lifted apart. */
  chip() {
    const board = new Part({ off: [0, -54, 0] })
    board.put({ r: [-Math.PI / 2, 0, 0] }, () => {
      board.slab(round(262, 262, 16), 9)
      for (const [x, y] of [[-113, -113], [113, -113], [113, 113], [-113, 113]]) board.ring(8, { p: [x, y, 4.8], flat: 'z', n: 18, w: EDGE })
      // Tracks run out from the socket and end in a pad
      for (let side = 0; side < 4; side++) {
        const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][side]
        for (let k = -3; k <= 3; k++) {
          const at = (u, v) => [c * u - s * v, s * u + c * v, 4.8]
          const v = k * 17
          const out = 92 + ((k + 3 + side) % 3) * 12
          board.line([at(76, v), at(out - 8, v), at(out, v + Math.sign(k || 1) * 8), at(out + 10, v + Math.sign(k || 1) * 8)], FINE)
          board.ring(2.6, { p: at(out + 12.6, v + Math.sign(k || 1) * 8), flat: 'z', n: 8, w: EDGE })
        }
      }
    })
    const base = new Part({ at: [0, 13, 0], off: [0, -14, 0] })
    base.box(148, 10, 148)
    for (let side = 0; side < 4; side++) base.put({ r: [0, (side * Math.PI) / 2, 0] }, () => {
      for (let k = -4; k <= 4; k++) base.box(6, 3, 12, { p: [k * 15.4, 1, 79], edge: FINE }).box(6, 11, 3, { p: [k * 15.4, -4, 85], edge: FINE })
    })
    const die = new Part({ at: [0, 23, 0], off: [0, 34, 0] })
    die.box(84, 8, 84)
    for (let k = -2; k <= 2; k++) die.line([[k * 14, 4.4, -42], [k * 14, 4.4, 42]]).line([[-42, 4.4, k * 14], [42, 4.4, k * 14]])
    die.line([[-14, 4.5, -14], [14, 4.5, -14], [14, 4.5, 14], [-14, 4.5, 14]], HEAVY, true)
    const wires = new Part({ at: [0, 23, 0], off: [0, 10, 0] })
    for (let side = 0; side < 4; side++) wires.put({ r: [0, (side * Math.PI) / 2, 0] }, () => {
      for (let k = -4; k <= 4; k++) wires.line(Array.from({ length: 7 }, (_, i) => [k * (8.6 + i * 0.9), 4 + Math.sin((i / 6) * Math.PI) * 8 - i, 42 + i * 4.4]))
    })
    const lid = new Part({ at: [0, 36, 0], off: [0, 88, 0] })
    const s = (r, y) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]]
    lid.mesh([...s(72, -9), ...s(72, 3), ...s(63, 9)], [[3, 2, 1, 0], ...[0, 4].flatMap((b) => [0, 1, 2, 3].map((i) => [b + i, b + ((i + 1) % 4), b + 4 + ((i + 1) % 4), b + 4 + i])), [8, 9, 10, 11]])
    lid.ring(5, { p: [-48, 9.5, 48], n: 16, w: EDGE })
    lid.put({ p: [0, 9.6, 4], r: [-Math.PI / 2, 0, 0] }, () => {
      lid.line([[-30, -18, 0], [-30, 20, 0], [-10, 20, 0], [-4, 14, 0], [-4, 6, 0], [-10, 0, 0], [-30, 0, 0]], HEAVY)
      lid.line([[8, -18, 0], [8, 20, 0], [28, 20, 0], [34, 14, 0], [34, 6, 0], [28, 0, 0], [8, 0, 0]], HEAVY).line([[20, 0, 0], [34, -18, 0]], HEAVY)
    })
    const axes = new Part()
    for (const [x, z] of [[-72, 72], [72, 72], [72, -72]]) axes.axis([x, -40, z], [x, 126, z])
    return { base: -66, rest: 0.42, view: [0.58, -0.7], parts: [board, base, wires, die, lid], guide: axes }
  },

  /** Skyline, travel: the plane, climbing. */
  plane() {
    const body = new Part()
    body.put({ r: [0, 0, -Math.PI / 2] }, () => body.spin([[0, -168], [7, -164], [14, -140], [22, -96], [25, -56], [25, 84], [23, 112], [18, 134], [11, 150], [4, 158], [0, 159]], { n: 28 }))
    for (const s of [1, -1]) {
      for (let k = 0; k < 15; k++) {
        const x = -96 + k * 13
        const r = x < -60 ? 23.4 : 25.3
        const a = 0.34
        body.ring(2.5, { p: [x, Math.sin(a) * r, s * Math.cos(a) * r], flat: 'z', n: 8 })
      }
      body.line([[134, 12, s * 15], [146, 8, s * 9], [142, 14, s * 4], [131, 17, s * 9]], EDGE, true)
      body.line([[108, 14, s * 18.5], [108, -12, s * 20.5], [98, -12, s * 21.5], [98, 14, s * 20.5]], FINE, true)
    }
    const wing = (s) => {
      const p = new Part({ off: [-6, 0, s * 58] })
      const o = [[34, 18], [-14, 92], [-46, 176], [-64, 178], [-58, 96], [-52, 18]].map(([x, z]) => [x, z * s])
      const t = [6, 4, 1.4, 1.2, 1.6, 2.4]
      const y = ([, z]) => -9 + Math.abs(z) * 0.07
      const pts = [...o.map((q, i) => [q[0], y(q) + t[i], q[1]]), ...o.map((q, i) => [q[0], y(q) - t[i], q[1]])]
      const idx = [0, 1, 2, 3, 4, 5]
      const flip = (f) => (s > 0 ? [...f].reverse() : f)
      p.mesh(pts, [flip([0, 1, 4, 5]), flip([1, 2, 3, 4]), flip([11, 10, 7, 6]), flip([10, 9, 8, 7]), ...idx.map((i) => flip([i, i + 6, ((i + 1) % 6) + 6, (i + 1) % 6]))])
      const on = (x, z) => [x, -9 + z * 0.07 + 3.4, z * s]
      p.line([on(-40, 26), on(-47, 92), on(-53, 150)]).line([on(-52, 92), on(-44, 92)])
      p.mesh([[-46, 3.6, 176 * s], [-64, 3.8, 178 * s], [-72, 24, 184 * s], [-62, 24, 183 * s]], [[0, 1, 2, 3]])
      return p
    }
    const engine = (s) => {
      const p = new Part({ at: [18, -27, s * 64], off: [44, -22, s * 40] })
      p.put({ r: [0, 0, -Math.PI / 2] }, () => p.spin([[7, -34], [11, -30], [15, -8], [17, 14], [17, 28], [14.5, 31], [13, 28], [13, 18], [4, 20], [0, 26]], { n: 24 }))
      p.slab([[-26, 10], [14, 12], [0, 22], [-36, 20]], 3)
      return p
    }
    const tail = new Part({ off: [-54, 28, 0] })
    tail.slab([[-114, 18], [-160, 82], [-184, 82], [-166, 10]].reverse(), 5).line([[-150, 14, 2.8], [-172, 80, 2.8]])
    for (const s of [1, -1]) {
      const o = [[-132, 8], [-164, 64], [-182, 65], [-164, 6]]
      tail.mesh([...o.map(([x, z]) => [x, 8 + z * 0.06, z * s]), ...o.map(([x, z]) => [x, 4 + z * 0.06, z * s])], [s > 0 ? [3, 2, 1, 0] : [0, 1, 2, 3], s > 0 ? [4, 5, 6, 7] : [7, 6, 5, 4], ...[0, 1, 2, 3].map((i) => (s > 0 ? [i, (i + 1) % 4, ((i + 1) % 4) + 4, i + 4].reverse().reverse() : [i, i + 4, ((i + 1) % 4) + 4, (i + 1) % 4]))])
    }
    return { base: null, view: [0.95, -0.35, 0.78], parts: [body, tail, engine(1), engine(-1), wing(1), wing(-1)] }
  },

  /** Skyline, photos: a camera, its lens drawn out ring by ring. */
  camera() {
    const body = new Part({ off: [0, 0, -46] })
    body.slab(round(252, 138, 18), 62)
    body.slab([[-50, 68], [50, 68], [40, 92], [26, 104], [-26, 104], [-40, 92]], 54)
    body.line([[-126, 40, 31.5], [126, 40, 31.5]], EDGE).line([[-126, -44, 31.5], [126, -44, 31.5]], EDGE)
    for (const s of [1, -1]) for (let k = 0; k < 9; k++) body.line([[s * (78 + k * 5), -41, 31.5], [s * (78 + k * 5), 37, 31.5]])
    body.put({ p: [88, 78, 0] }, () => {
      body.drum(21, 18, { n: 28 })
      for (let k = 0; k < 28; k++) body.line([[Math.cos(k * TAU / 28) * 21.3, -6, Math.sin(k * TAU / 28) * 21.3], [Math.cos(k * TAU / 28) * 21.3, 7, Math.sin(k * TAU / 28) * 21.3]])
      body.ring(14, { p: [0, 9.4, 0], n: 24 })
    })
    body.put({ p: [-90, 74, 0] }, () => body.drum(17, 12, { n: 24 }).drum(8, 22, { n: 16 }))
    body.box(30, 5, 22, { p: [0, 107, 0] }).slab([[66, 48], [108, 48], [108, 62], [66, 62]], 64)
    const ring = (prof, off, marks = 0, speed = 0, open = false) => {
      const p = new Part({ off: [0, 0, off], turn: speed ? (q) => ({ r: [0, 0, q * speed] }) : null })
      p.put({ p: [0, -4, 0], r: FACING }, () => {
        p.spin(prof, { n: 46, open })
        const [r, y0] = prof.reduce((a, b) => (b[0] > a[0] ? b : a))
        const y1 = prof.filter((q) => q[0] === r).pop()[1]
        for (let k = 0; k < marks; k++) p.line([[Math.cos(k * TAU / marks) * (r + 0.4), y0 + 2, Math.sin(k * TAU / marks) * (r + 0.4)], [Math.cos(k * TAU / marks) * (r + 0.4), y1 - 2, Math.sin(k * TAU / marks) * (r + 0.4)]])
      })
      return p
    }
    const glass = ring([[40, 88], [40, 90], [34, 95], [22, 99], [10, 101], [0, 101.5]], 104)
    glass.ring(20, { p: [-4, 0, 99.5], flat: 'z', from: 1.9, to: 3.1, n: 10, w: HEAVY })
    return { base: -76, view: [0.24, -0.62], parts: [body, ring([[58, 31], [58, 46]], -14), ring([[54, 47], [54, 66]], 20, 40, 1.2), ring([[56, 67], [56, 82]], 56, 54, -1.6), ring([[46, 80], [50, 83], [50, 104], [44, 104], [43, 90], [46, 80]], 138, 0, 0, true), glass].filter(Boolean) }
  },

  /** Storyline: a stack of books with one lying open on top. */
  books() {
    const book = (w, h, d, y, turn, off, lines) => {
      const p = new Part({ at: [0, y, 0], off, turn: () => ({ r: [0, turn, 0] }) })
      p.box(w, 4, d, { p: [0, h / 2 - 2, 0] }).box(w, 4, d, { p: [0, -h / 2 + 2, 0] })
      // A round spine, and pages set back from the covers
      p.put({ p: [-w / 2, 0, 0] }, () => p.slab([...arc(0, 0, h / 2, Math.PI / 2, Math.PI * 1.5, 8).map(([x, yy]) => [x * 0.5, yy])], d))
      p.box(w - 10, h - 8, d - 12, { p: [0, 0, 0], edge: FINE })
      for (let k = 1; k < lines; k++) {
        const yy = -h / 2 + 4 + ((h - 8) * k) / lines
        p.line([[-w / 2, yy, d / 2 - 5.6], [w / 2 - 5, yy, d / 2 - 5.6], [w / 2 - 4.6, yy, -d / 2 + 6]])
      }
      for (const z of [-d * 0.34, d * 0.34]) p.line(arc(-w / 2, 0, h / 2 + 0.5, Math.PI / 2, Math.PI * 1.5, 8).map(([x, yy]) => [-w / 2 + (x + w / 2) * 0.52, yy, z]), EDGE)
      return p
    }
    const open = new Part({ at: [0, 32, 0], off: [0, 92, 0] })
    // One page seen from its edge: it leaves the spine, swells and falls to the cover
    const swell = (t) => 22 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) * (1 - t * 0.42)
    for (const s of [1, -1]) {
      const prof = Array.from({ length: 11 }, (_, i) => [s * (i / 10) * 122, swell(i / 10) + 6])
      const n = prof.length
      const pts = [...prof.map(([x, y]) => [x, y, 78]), ...prof.map(([x, y]) => [x, y, -78]), ...prof.map(([x]) => [x, 3, 78]), ...prof.map(([x]) => [x, 3, -78])]
      const faces = []
      const f = (q) => faces.push(s > 0 ? q : [...q].reverse())
      for (let i = 0; i < n - 1; i++) {
        f([i, i + 1, n + i + 1, n + i])
        f([2 * n + i, 2 * n + i + 1, i + 1, i])
        f([n + i, n + i + 1, 3 * n + i + 1, 3 * n + i])
      }
      f([n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1])
      open.mesh(pts, faces, { soft: FINE })
      for (let k = 0; k < 9; k++) {
        const z = -56 + k * 13
        const stop = k % 4 === 3 ? 0.6 : 0.88
        open.line(Array.from({ length: 7 }, (_, i) => 0.14 + ((stop - 0.14) * i) / 6).map((t) => [s * t * 122, swell(t) + 6.8, z]))
      }
      for (let k = 1; k < 4; k++) open.line(prof.map(([x, y]) => [x, 3 + ((y - 3) * k) / 4, 78.4]))
      open.box(128, 3, 166, { p: [s * 64, 1.5, 0] })
    }
    const mark = new Part({ at: [0, 32, 0], off: [0, 108, 0] })
    mark.sheet([[12, -78], [10, 20], [10, 79], [2, 92], [-30, 97], [-44, 92]], 9)
    return { base: -92, view: [0.5, -0.5], parts: [book(214, 42, 156, -70, 0.1, [0, -6, 0], 7), book(194, 34, 144, -32, -0.2, [0, 22, 0], 6), book(206, 46, 150, 8, 0.05, [0, 54, 0], 8), open, mark] }
  },

  /** Pipeline: the one server, its shelves sliding out, and the pipe that feeds it. */
  server() {
    const frame = new Part()
    for (const [x, z] of [[-92, 62], [92, 62], [-92, -62], [92, -62]]) frame.box(12, 264, 12, { p: [x, 0, z] })
    frame.box(200, 12, 140, { p: [0, 138, 0] }).box(200, 14, 140, { p: [0, -139, 0] }).box(172, 252, 3, { p: [0, 0, -62], edge: FINE })
    for (let k = -2; k <= 2; k++) frame.line([[k * 26, 144.4, -50], [k * 26, 144.4, 50]])
    const unit5 = [0, 1, 2, 3, 4].map((i) => {
      const p = new Part({ at: [0, 100 - i * 50, 0], off: [0, 0, [26, 84, 44, 112, 62][i]] })
      p.box(168, 42, 118, { p: [0, 0, 4] })
      const z = 63.6
      for (const s of [1, -1]) p.bar([[s * 74, -12, z], [s * 74, -12, z + 9], [s * 74, 12, z + 9], [s * 74, 12, z]], 2.2, { n: 6, edge: FINE, soft: EDGE })
      if (i % 2) for (let k = 0; k < 5; k++) p.line([[-60 + k * 19, -13, z], [-45 + k * 19, -13, z], [-45 + k * 19, 13, z], [-60 + k * 19, 13, z]], FINE, true)
      else for (let k = 0; k < 13; k++) p.line([[-60 + k * 7, -12, z], [-60 + k * 7, 12, z]])
      for (let k = 0; k < 3; k++) p.ring(3.1, { p: [44 + k * 10, 8, z], flat: 'z', n: 12, w: k === i % 3 ? HEAVY : FINE })
      p.line([[41, -9, z], [66, -9, z]], EDGE)
      return p
    })
    const pipe = new Part({ off: [34, 0, 0] })
    const bend = (cx, cy, a0, a1) => arc(cx, cy, 26, a0, a1, 7).map(([x, y]) => [x, y, -20])
    pipe.bar([[100, 92, -20], [112, 92, -20], ...bend(112, 66, Math.PI / 2, 0).slice(1), [138, 40, -20], [138, -60, -20], ...bend(112, -84, 0, -Math.PI / 2).slice(1, 7), [112, -110, -20], [100, -110, -20]], 10, { n: 14, soft: EDGE })
    for (const y of [44, -40]) pipe.put({ p: [138, y, -20] }, () => pipe.drum(16, 9, { n: 20 }))
    for (const y of [92, -110]) pipe.put({ p: [103, y, -20], r: ALONG_X }, () => pipe.drum(17, 8, { n: 20 }))
    const valve = new Part({ at: [138, 2, 6], off: [34, 0, 44], turn: (q) => ({ r: [0, 0, q * 5] }) })
    valve.put({ r: FACING }, () => valve.drum(4, 34, { n: 10 }))
    valve.bar(arc(0, 0, 25, 0, TAU, 28).map(([x, y]) => [x, y, 17]), 3.2, { n: 8 })
    for (let k = 0; k < 4; k++) valve.line([[Math.cos(k * TAU / 4) * 4, Math.sin(k * TAU / 4) * 4, 17], [Math.cos(k * TAU / 4) * 22, Math.sin(k * TAU / 4) * 22, 17]], HEAVY)
    return { base: -146, rest: 0.16, view: [0.26, -0.56], parts: [frame, ...unit5, pipe, valve] }
  },

  /** Sideline: the four hobbies. A hill trail, a perfume bottle, a mortar and the coins. */
  hobbies() {
    const hills = new Part({ at: [0, 0, -60], off: [0, 0, -40] })
    // Each hill is a fan of slopes off a broken ridge line
    const hill = (ridge, foot, z) => {
      const top = ridge.map(([x, y]) => [x, y - 96, z])
      const mid = ridge.map(([x, y], i) => [x + (i % 2 ? 13 : -9), (y - 96) * 0.52 - 44, z + 30 + (i % 3) * 7])
      const low = ridge.map(([x], i) => [x * 1.06 + (i % 2 ? -8 : 10), -96, z + foot + (i % 2) * 12])
      const m = ridge.length
      const faces = []
      for (let i = 0; i < m - 1; i++) faces.push([m + i, m + i + 1, i + 1], [m + i, i + 1, i], [2 * m + i, 2 * m + i + 1, m + i + 1], [2 * m + i, m + i + 1, m + i])
      hills.mesh([...top, ...mid, ...low], faces, { soft: FINE })
    }
    hill([[-10, 6], [24, 76], [52, 128], [74, 104], [104, 62], [146, 4]], 52, -34)
    hill([[-150, 4], [-118, 66], [-92, 104], [-49, 208], [-24, 158], [6, 112], [38, 52], [70, 2]], 62, 0)
    // The trail up, as it would be marked on a map
    for (let i = 0; i < 11; i++) {
      const at = (t) => [-36 + Math.sin(t * 9) * (26 - t * 20), -92 + t * 192, 64 - t * 62]
      hills.line([at(i / 11), at((i + 0.55) / 11)], HEAVY)
    }
    hills.line([[-49, 112, 2], [-49, 146, 2]], EDGE).line([[-49, 146, 2], [-22, 138, 2], [-49, 130, 2]], EDGE)
    const bottle = new Part({ at: [-78, -96, 42] })
    bottle.put({ p: [0, 41, 0] }, () => bottle.slab(round(68, 82, 8, 3), 34))
    bottle.line([[-24, 16, 17.4], [24, 16, 17.4], [24, 50, 17.4], [-24, 50, 17.4]], FINE, true).line([[-15, 38, 17.4], [15, 38, 17.4]], EDGE).line([[-10, 28, 17.4], [10, 28, 17.4]])
    bottle.put({ p: [0, 88, 0] }, () => bottle.drum(11, 12, { n: 20 }))
    const stopper = new Part({ at: [-78, 0, 42], off: [-6, 52, 0], turn: (q) => ({ r: [0, q * 2, 0] }) })
    stopper.spin([[15, 0], [18, 4], [18, 24], [13, 31], [0, 31]], { n: 8 })
    const bowl = new Part({ at: [84, -96, 34] })
    bowl.spin([[28, 0], [30, 5], [20, 13], [30, 24], [42, 42], [45, 62], [45, 66], [40, 66], [36, 46], [20, 32], [0, 28]], { n: 32 })
    bowl.ring(43.6, { p: [0, 52, 0], n: 44 }).ring(42, { p: [0, 45, 0], n: 44 })
    const pestle = new Part({ at: [84, -52, 34], off: [26, 62, 0], turn: (q) => ({ r: [0, Math.sin(q * 9) * 0.5, 0] }) })
    pestle.put({ r: [0.16, 0, -0.5] }, () => pestle.spin([[0, -16], [9, -13], [13, -4], [11, 8], [6, 24], [6, 66], [9, 74], [6, 82], [0, 84]], { n: 20 }))
    const coins = [0, 1, 2, 3, 4].map((k) => {
      const p = new Part({ at: [10 + (k % 2) * 3, -92 + k * 8, 74], off: [0, k * 11, 10] })
      p.drum(29, 7, { n: 34 })
      for (let i = 0; i < 34; i++) p.line([[Math.cos((i + 0.5) * TAU / 34) * 29.2, -3, Math.sin((i + 0.5) * TAU / 34) * 29.2], [Math.cos((i + 0.5) * TAU / 34) * 29.2, 3, Math.sin((i + 0.5) * TAU / 34) * 29.2]])
      return p
    })
    const five = new Part({ at: [10, -18, 78], off: [0, 84, 14], turn: (q) => ({ r: [0, 0.35 + q * 1.4, 0] }) })
    five.put({ r: FACING }, () => five.drum(33, 7, { n: 40 }))
    for (const s of [1, -1]) five.put({ r: [0, s > 0 ? 0 : Math.PI, 0] }, () => {
      five.ring(28, { p: [0, 0, 3.8], flat: 'z', n: 40 })
      // A five, for the five-rupee coins
      five.line([[9, 17, 3.9], [-8, 17, 3.9], [-10, 3, 3.9], ...arc(-1, -6, 11, 2.3, -2.5, 12).map(([x, y]) => [x, y, 3.9])], HEAVY)
    })
    return { base: -98, view: [0.3, -0.24], parts: [hills, bottle, stopper, bowl, pestle, ...coins, five] }
  },

  /** Hotline: the telephone. Its receiver lifts as you arrive. */
  phone() {
    const body = new Part()
    body.put({ r: [0, -Math.PI / 2, 0] }, () => body.slab([[-88, -92], [84, -92], [88, -84], [86, -70], [40, 20], [30, 34], [-34, 34], [-46, 24], [-78, -66], [-92, -84]], 176))
    body.box(196, 8, 188, { p: [0, -96, 0] })
    for (const s of [1, -1]) body.slab([[s * 64 - 16, 32], [s * 64 + 16, 32], [s * 64 + 13, 66], [s * 64 + 7, 66], [s * 64 + 4, 50], [s * 64 - 4, 50], [s * 64 - 7, 66], [s * 64 - 13, 66]], 40)
    // The dial lies on the sloping front
    const slope = Math.atan2(90, 46)
    const n = [0, Math.cos(slope), Math.sin(slope)]
    const tip = [Math.PI / 2 - (Math.PI / 2 - slope), 0, 0]
    const plate = new Part({ at: [0, -25, 63], off: n.map((c) => c * 30) })
    plate.put({ r: tip }, () => {
      plate.spin([[62, 0], [62, 5], [57, 8], [0, 8]], { n: 48 })
      for (let k = 0; k < 10; k++) {
        const a = 0.5 + k * 0.49
        plate.ring(2.4, { p: [Math.cos(a) * 41, 8.4, -Math.sin(a) * 41], n: 8, w: EDGE })
      }
    })
    const dial = new Part({ at: [0, -25, 63], off: n.map((c) => c * 76) })
    dial.turn = (q) => ({ spin: [tip[0], Math.sin(q * 8) * 0.9] })
    dial.spin([[53, 11], [53, 15], [0, 16]], { n: 48 }).spin([[19, 16], [19, 20], [15, 22], [0, 22]], { n: 28 })
    for (let k = 0; k < 10; k++) {
      const a = 0.5 + k * 0.49
      dial.ring(8.4, { p: [Math.cos(a) * 38, 16, -Math.sin(a) * 38], n: 20, w: EDGE })
    }
    const handset = new Part({ at: [0, 82, 0], off: [0, 74, 0] })
handset.bar(Array.from({ length: 21 }, (_, i) => i / 10 - 1).map((t) => [t * 94, 30 - 38 * Math.abs(t) ** 3.4, 0]), 13, { n: 18 })
    for (const s of [1, -1]) handset.put({ p: [s * 94, -8, 0], r: [0, 0, s * 0.3] }, () => {
      handset.spin([[20, -30], [30, -27], [32, -18], [26, -6], [14, 8], [0, 12]], { n: 28 })
      handset.ring(12, { p: [0, -30.4, 0], n: 20 })
    })
    const cord = new Part()
    const N = 190
    cord.line(Array.from({ length: N }, (_, i) => {
      const t = i / (N - 1)
      const a = t * TAU * 19
      return [-98 - Math.sin(t * Math.PI) * 42 + Math.cos(a) * 7, 46 - t * 132 + Math.sin(t * Math.PI) * -24, 12 + Math.sin(a) * 7 + Math.sin(t * Math.PI) * 26]
    }), EDGE)
    return { base: -101, view: [0.34, -0.5], parts: [cord, body, plate, dial, handset] }
  },
}

export const KINDS = Object.keys(DRAWINGS)

/**
 * One object, ready for the graphics card.
 * Each line becomes four corners; the shader pulls them apart to the line's width.
 */
export function drawing(kind) {
  const d = DRAWINGS[kind]()
  const parts = d.guide ? [...d.parts, d.guide] : d.parts
  if (d.base !== null) {
    // The turntable: a ring with a tick every ten degrees, and centre lines through it
    const t = new Part({ at: [0, d.base, 0] })
    const r = 176
    t.ring(r, { n: 96, w: EDGE }).ring(r - 16, { n: 96, dash: true })
    for (let k = 0; k < 36; k++) {
      const [c, s] = [Math.cos(k * TAU / 36), Math.sin(k * TAU / 36)]
      const q = k % 9 === 0 ? 14 : k % 3 === 0 ? 9 : 5
      t.line([[c * r, 0, s * r], [c * (r + q), 0, s * (r + q)]])
    }
    t.axis([-r - 26, 0, 0], [r + 26, 0, 0]).axis([0, 0, -r - 26], [0, 0, r + 26])
    parts.unshift(t)
  }
  let [lo, hi] = [Infinity, -Infinity]
  for (const p of parts) for (const l of p.lines) for (const q of [l.a, l.b]) {
    lo = Math.min(lo, q[1] + p.at[1])
    hi = Math.max(hi, q[1] + p.at[1])
  }
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return {
    rest: d.rest || 0,
    base: d.base,
    view: d.view,
    parts: parts.map((p) => {
      const n = p.lines.length
      const out = {
        at: p.at, off: p.off, turn: p.turn, guide: p === d.guide,
        a: new Float32Array(n * 12), b: new Float32Array(n * 12), c: new Float32Array(n * 12), d: new Float32Array(n * 12),
        info: new Float32Array(n * 16), when: new Float32Array(n * 8),
        index: new Uint32Array(n * 6), tris: new Float32Array(p.tris), normals: new Float32Array(p.normals), count: n,
      }
      p.lines.forEach((l, i) => {
        // The pen works from the bottom up, never quite in order
        const start = (((l.a[1] + l.b[1]) / 2 + p.at[1] - lo) / (hi - lo || 1)) * 0.62 + rnd() * 0.2
        for (let k = 0; k < 4; k++) {
          const v = i * 4 + k
          out.a.set(l.a, v * 3)
          out.b.set(l.b, v * 3)
          out.c.set(l.c || l.a, v * 3)
          out.d.set(l.d || l.a, v * 3)
          out.info.set([k >> 1, k % 2 ? 1 : -1, l.w, l.c ? 1 : 0], v * 4)
          out.when.set([start, start + 0.16], v * 2)
        }
        out.index.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6)
      })
      return out
    }),
  }
}
