/*
 * The town under the paper.
 *
 * One miniature town lies below the newspaper, with a district for each page. It is plain
 * geometry with the sunlight already painted into the colours, so it needs no lights, no
 * textures and no shadow maps, and a phone can draw it. Nothing here imports three.js.
 *
 * Units are page pixels: x runs right, y runs DOWN the page, z rises from the ground.
 * Every district has two models (a left and a right one, 320 x 330 each) and may have
 * a road, a track, a runway or a pipe that runs under the paper and joins them.
 */

const L = norm([-0.34, 0.44, 0.83]) // towards the sun: low in the south-west, so front walls catch light
const C = {
  ground: '#453e32', plot: '#574f3f', pave: '#7d725c', road: '#2d2821', grass: '#5d6036', water: '#3f6a72',
  cream: '#f4ecdb', news: '#e6d8bd', sepia: '#c2ac86', stone: '#d8ccb4', brick: '#a8523c', ink: '#2b2722', coal: '#45403a',
  red: '#c1272d', rust: '#9c3a2e', ochre: '#d9a62a', gold: '#e8b93a', teal: '#4f8f96', slate: '#59626a', blue: '#35708f',
  leaf: '#7d8446', leaf2: '#636b38', leaf3: '#959a55', wood: '#8a6540', glass: '#8fb6b8', lit: '#ffd98a', white: '#fffaf0', rose: '#b4476d',
}

function norm(v) {
  const l = Math.hypot(...v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const rgbCache = {}
function rgb(hex) {
  return (rgbCache[hex] ||= [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255))
}
function random(seed) {
  let n = (seed * 7919 + 13) % 2147483647
  return () => ((n = (n * 16807) % 2147483647) / 2147483647)
}

// A 5 x 7 letter set for the signs, one number per row
const FONT = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], '#': [10, 10, 31, 10, 31, 10, 10], '.': [0, 0, 0, 0, 0, 12, 12], 5: [31, 16, 30, 1, 1, 17, 14],
}

/** One mesh worth of triangles: solid faces, the flat ground pieces, and the shadows they throw. */
export class Chunk {
  solid = { p: [], c: [] }
  flat = { p: [], c: [] }
  shade = []
}

/** Draws models into a chunk. Each pen has its own place, size and quarter turn. */
class Pen {
  constructor(chunk, x = 0, y = 0, s = 1, turn = 0) {
    Object.assign(this, { chunk, x, y, s, turn })
  }
  at(x, y, turn = 0) {
    const [ax, ay] = this.to(x, y, 0)
    return new Pen(this.chunk, ax, ay, this.s, (this.turn + turn) % 4)
  }
  to(x, y, z) {
    const [rx, ry] = [[x, y], [-y, x], [-x, -y], [y, -x]][this.turn]
    return [this.x + rx * this.s, this.y + ry * this.s, z * this.s]
  }
  /** A flat-shaded polygon. `up` points out of the solid so the light knows the right side. */
  face(pts, color, { shadow = true, out = null, glow = false } = {}) {
    const q = pts.map((p) => this.to(...p))
    const [a, b, c] = q
    let n = norm(cross(sub(b, a), sub(c, a)))
    if (out) {
      const [ox, oy] = [[out[0], out[1]], [-out[1], out[0]], [-out[0], -out[1]], [out[1], -out[0]]][this.turn]
      if (n[0] * ox + n[1] * oy + n[2] * out[2] < 0) n = n.map((v) => -v)
    }
    const light = glow ? 1 : 0.58 + 0.55 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2])
    const wall = Math.abs(n[2]) < 0.5 && !glow
    const [cr, cg, cb] = rgb(color)
    const { p, c: col } = this.chunk.solid
    const shade = this.chunk.shade
    for (let i = 1; i < q.length - 1; i++) {
      for (let j = 0; j < 3; j++) {
        const v = q[j ? i + j - 1 : 0]
        // Walls darken towards the ground, the soft contact shade a real model has
        const ao = wall ? 0.74 + 0.26 * Math.min(1, v[2] / (46 * this.s)) : 1
        const k = light * ao
        p.push(v[0], v[1], v[2])
        col.push(Math.min(1, cr * k), Math.min(1, cg * k), Math.min(1, cb * k))
        if (shadow) {
          const d = v[2] / L[2]
          shade.push(v[0] - L[0] * d, v[1] - L[1] * d, 0)
        }
      }
    }
  }
  /** Paint on the ground. */
  flat(pts, color) {
    const q = pts.map(([x, y]) => this.to(x, y, 0))
    for (let i = 1; i < q.length - 1; i++) {
      for (const k of [0, i, i + 1]) {
        this.chunk.flat.p.push(...q[k])
        this.chunk.flat.c.push(...rgb(color))
      }
    }
  }
  rect(x, y, w, d, color) {
    this.flat([[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]], color)
  }
  disc(x, y, r, color, sy = 1) {
    this.flat(ring(x, y, r, 20, sy), color)
  }
  box(x, y, w, d, h, color, { z = 0, top = color, shadow = true, glow = false } = {}) {
    const [x0, x1, y0, y1, z1] = [x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + h]
    const o = { shadow, glow }
    this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top, { ...o, out: [0, 0, 1] })
    this.face([[x0, y1, z], [x1, y1, z], [x1, y1, z1], [x0, y1, z1]], color, { ...o, out: [0, 1, 0] })
    this.face([[x0, y0, z], [x1, y0, z], [x1, y0, z1], [x0, y0, z1]], color, { ...o, out: [0, -1, 0] })
    this.face([[x0, y0, z], [x0, y1, z], [x0, y1, z1], [x0, y0, z1]], color, { ...o, out: [-1, 0, 0] })
    this.face([[x1, y0, z], [x1, y1, z], [x1, y1, z1], [x1, y0, z1]], color, { ...o, out: [1, 0, 0] })
  }
  /** A flat roof with a raised edge, which reads better from above than a bare lid. */
  parapet(x, y, w, d, z, color, lid) {
    const t = 4
    this.box(x, y, w, d, 1, lid, { z, shadow: false })
    for (const [px, py, pw, pd] of [[x, y - d / 2 + t / 2, w, t], [x, y + d / 2 - t / 2, w, t], [x - w / 2 + t / 2, y, t, d], [x + w / 2 - t / 2, y, t, d]]) this.box(px, py, pw, pd, 6, color, { z, shadow: false })
  }
  /** A pitched roof; the ridge runs along x. */
  gable(x, y, w, d, z, h, roof, wall = roof, over = 4) {
    const [x0, x1, y0, y1] = [x - w / 2 - over, x + w / 2 + over, y - d / 2 - over, y + d / 2 + over]
    this.face([[x0, y1, z], [x1, y1, z], [x1, y, z + h], [x0, y, z + h]], roof, { out: [0, 1, 1] })
    this.face([[x0, y0, z], [x1, y0, z], [x1, y, z + h], [x0, y, z + h]], roof, { out: [0, -1, 1] })
    for (const k of [-1, 1]) this.face([[x + (k * w) / 2, y0 + over, z], [x + (k * w) / 2, y1 - over, z], [x + (k * w) / 2, y, z + h - 2]], wall, { out: [k, 0, 0], shadow: false })
  }
  /** A round tower, tank or (with two radii) a cone. */
  cyl(x, y, r, h, color, { z = 0, r2 = r, seg = 18, top = color, shadow = true } = {}) {
    const a = ring(x, y, r, seg)
    const b = ring(x, y, r2, seg)
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg
      const m = ((i + 0.5) / seg) * Math.PI * 2
      const side = [[...a[i], z], [...a[j], z], [...b[j], z + h], [...b[i], z + h]]
      this.face(r2 > 0.01 ? side : side.slice(0, 3), color, { shadow, out: [Math.cos(m), Math.sin(m), (r - r2) / h] })
    }
    if (r2 > 0.01) this.face(b.map((p) => [...p, z + h]), top, { shadow, out: [0, 0, 1] })
  }
  /** A cylinder lying on its side, along x or y. */
  roll(x, y, z, r, len, color, { axis = 'x', seg = 12, cap = color, shadow = true } = {}) {
    const put = (u, a) => (axis === 'x' ? [x + u, y + Math.cos(a) * r, z + Math.sin(a) * r] : [x + Math.cos(a) * r, y + u, z + Math.sin(a) * r])
    const dir = (a) => (axis === 'x' ? [0, Math.cos(a), Math.sin(a)] : [Math.cos(a), 0, Math.sin(a)])
    for (let i = 0; i < seg; i++) {
      const [a, b] = [(i / seg) * Math.PI * 2, ((i + 1) / seg) * Math.PI * 2]
      this.face([put(-len / 2, a), put(len / 2, a), put(len / 2, b), put(-len / 2, b)], color, { shadow, out: dir((a + b) / 2) })
    }
    for (const k of [-1, 1]) {
      const pts = []
      for (let i = 0; i < seg; i++) pts.push(put((k * len) / 2, (i / seg) * Math.PI * 2))
      this.face(pts, cap, { shadow: false, out: axis === 'x' ? [k, 0, 0] : [0, k, 0] })
    }
  }
  /** Rows of windows on the front wall (side 's') or a side wall ('e' or 'w'). */
  windows(x, y, w, d, z0, h, { side = 's', cols = 4, rows = 3, color = C.coal, lit = 0, seed = 1, fill = 0.55 } = {}) {
    const r = random(seed)
    const span = side === 's' ? w : d
    const cw = span / cols
    const rh = h / rows
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const u = -span / 2 + cw * (i + 0.5)
        const [a, b] = [u - (cw * fill) / 2, u + (cw * fill) / 2]
        const [c, e] = [z0 + rh * (j + 0.24), z0 + rh * (j + 0.84)]
        const on = r() < lit
        const k = side === 'w' ? -1 : 1
        const p = side === 's' ? (s, z) => [x + s, y + d / 2 + 0.6, z] : (s, z) => [x + k * (w / 2 + 0.6), y + s, z]
        this.face([p(a, c), p(b, c), p(b, e), p(a, e)], on ? C.lit : color, { shadow: false, glow: on, out: side === 's' ? [0, 1, 0] : [k, 0, 0] })
      }
    }
  }
  /** A sign. `on` is 'top' (lies flat, reads from above) or 'front' (stands, reads from the south). */
  text(str, x, y, z, size, color, on = 'front') {
    const px = size / 7
    const total = str.length * 6 * px - px
    ;[...str].forEach((ch, i) => {
      const rows = FONT[ch]
      if (!rows) return
      const gx = x - total / 2 + i * 6 * px
      rows.forEach((bits, j) => {
        for (let k = 0; k < 5; k++) {
          if (!((bits >> (4 - k)) & 1)) continue
          let n = 1
          while (k + n < 5 && (bits >> (4 - k - n)) & 1) n++
          const [a, b] = [gx + k * px, gx + (k + n) * px]
          const [t, u] = [(j - 3.5) * px, (j - 2.5) * px + 0.1]
          const pts = on === 'top' ? [[a, y + t, z], [b, y + t, z], [b, y + u, z], [a, y + u, z]] : [[a, y, z - t], [b, y, z - t], [b, y, z - u], [a, y, z - u]]
          this.face(pts, color, { shadow: false, glow: true })
          k += n - 1
        }
      })
    })
  }
  /** A name board standing on a roof. */
  board(str, x, y, z, size, color = C.ink, ink = C.cream) {
    const w = str.length * (size / 7) * 6 + size * 0.9
    for (const k of [-0.35, 0.35]) this.box(x + w * k, y, 3, 3, 8, C.coal, { z })
    this.box(x, y, w, 5, size * 1.7, color, { z: z + 6 })
    this.text(str, x, y + 3.2, z + 6 + size * 0.85, size, ink)
  }
  tree(x, y, k = 1, tone = C.leaf) {
    this.cyl(x, y, 2.4 * k, 9 * k, C.wood, { seg: 5, shadow: false })
    this.cyl(x, y, 11 * k, 16 * k, tone, { z: 7 * k, r2: 6 * k, seg: 8 })
    this.cyl(x, y, 8 * k, 16 * k, tone, { z: 20 * k, r2: 0, seg: 8 })
  }
  bush(x, y, k = 1, tone = C.leaf2) {
    this.cyl(x, y, 8 * k, 9 * k, tone, { r2: 5 * k, seg: 7 })
  }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
function ring(x, y, r, seg, sy = 1) {
  return Array.from({ length: seg }, (_, i) => [x + Math.cos((i / seg) * Math.PI * 2) * r, y + Math.sin((i / seg) * Math.PI * 2) * r * sy])
}

/* ── Small things ────────────────────────────────────────────── */

function van(p, body, mark = C.cream) {
  for (const x of [-15, 15]) for (const y of [-10, 10]) p.roll(x, y, 5, 5, 4, C.ink, { axis: 'y', seg: 8, shadow: false })
  p.box(-6, 0, 40, 22, 24, body, { z: 5 })
  p.box(20, 0, 13, 20, 14, body, { z: 5 })
  p.face([[14, -10, 29], [14, 10, 29], [26.6, 10, 19], [26.6, -10, 19]], C.glass, { out: [1, 0, 1] })
  for (const k of [-1, 1]) {
    p.box(-6, k * 11.2, 32, 0.6, 5, mark, { z: 15, shadow: false })
    p.box(20, k * 10.2, 8, 0.6, 6, C.glass, { z: 12, shadow: false })
  }
  p.box(-6, 0, 26, 12, 1, mark, { z: 29, shadow: false })
}
function car(p, body) {
  p.box(0, 0, 32, 16, 8, body, { z: 3 })
  p.box(-2, 0, 18, 14, 7, C.coal, { z: 11, top: body })
}
function bundle(p, x, y, n = 3) {
  for (let i = 0; i < n; i++) p.box(x + (i % 2), y, 20, 15, 6, i % 2 ? C.news : C.cream, { z: i * 6.4 })
  p.box(x, y, 3, 15.6, n * 6.4 + 0.4, C.red, { shadow: false })
}
function jet(p, stripe) {
  p.roll(0, 0, 20, 10, 104, C.white, { seg: 14 })
  p.roll(58, 0, 19, 7, 14, C.white, { seg: 12 })
  p.roll(66, 0, 18.5, 4, 6, C.coal, { seg: 10 })
  p.roll(-60, 0, 22, 6.5, 18, C.white, { seg: 12 })
  for (const k of [-1, 1]) {
    p.face([[16, k * 8, 17], [-14, k * 8, 17], [-34, k * 66, 20], [-22, k * 66, 20]], C.stone, { out: [0, 0, 1] })
    p.face([[-22, k * 66, 20], [-34, k * 66, 20], [-36, k * 69, 29], [-30, k * 69, 29]], stripe, { out: [0, k, 0.4] })
    p.roll(2, k * 30, 12, 5.5, 20, C.slate, { seg: 10 })
    p.face([[-52, k * 4, 24], [-64, k * 4, 24], [-74, k * 24, 26], [-67, k * 24, 26]], C.stone, { out: [0, 0, 1] })
    p.box(0, k * 9.7, 90, 0.6, 2.6, stripe, { z: 20, shadow: false })
  }
  p.face([[-46, 0, 29], [-66, 0, 27], [-76, 0, 56], [-67, 0, 56]], stripe, { out: [0, 1, 0] })
  p.face([[50, -5, 27.4], [50, 5, 27.4], [60, 4, 23.5], [60, -4, 23.5]], C.ink, { shadow: false, out: [1, 0, 1] })
}
function suitcase(p, color) {
  p.box(0, 0, 22, 12, 17, color)
  p.box(0, 0, 8, 2.5, 4, C.ink, { z: 17 })
  for (const x of [-6, 6]) p.box(x, 0, 2.5, 12.8, 17.4, C.sepia, { shadow: false })
}
function coach(p, color, name) {
  for (const x of [-46, -32, 32, 46]) p.roll(x, 0, 6, 6, 30, C.ink, { axis: 'y', seg: 8, shadow: false })
  p.box(0, 0, 122, 34, 30, color, { z: 8 })
  p.box(0, 0, 124, 30, 4, C.news, { z: 38 })
  p.windows(0, 0, 118, 34, 15, 20, { cols: 7, rows: 1, color: C.lit, fill: 0.6 })
  p.box(0, 17.6, 122, 0.5, 3, C.cream, { z: 12, shadow: false })
  p.text(name, 0, 0, 42.6, Math.min(19, 780 / (name.length * 6)), C.ink, 'top')
}
function engine(p) {
  for (const x of [-38, -20, 0, 20, 38]) p.roll(x, 0, 8, 8, 32, C.ink, { axis: 'y', seg: 10, shadow: false })
  p.box(0, 0, 112, 30, 8, C.red, { z: 10 })
  p.roll(16, 0, 32, 14, 74, C.coal, { seg: 14, cap: C.red })
  p.box(-36, 0, 36, 34, 36, C.red, { z: 16 })
  p.box(-36, 0, 42, 38, 4, C.ink, { z: 52 })
  p.windows(-36, 0, 36, 34, 30, 18, { cols: 2, rows: 1, color: C.lit })
  p.cyl(40, 0, 5, 16, C.ink, { z: 44, r2: 7 })
  p.cyl(18, 0, 5, 9, C.ochre, { z: 44, seg: 10 })
  p.cyl(0, 0, 4, 7, C.ochre, { z: 44, seg: 10 })
}
function stall(p, color, sign) {
  p.box(0, 0, 76, 40, 18, C.wood)
  for (const x of [-36, 36]) for (const y of [-18, 20]) p.box(x, y, 3, 3, 46, C.news)
  const n = 8
  for (let i = 0; i < n; i++) {
    const [a, b] = [-44 + (i * 88) / n, -44 + ((i + 1) * 88) / n]
    p.face([[a, 30, 38], [b, 30, 38], [b, -24, 54], [a, -24, 54]], i % 2 ? C.cream : color, { out: [0, 1, 1] })
    p.face([[a, 30, 38], [b, 30, 38], [b, 30, 32], [a, 30, 32]], i % 2 ? C.news : color, { shadow: false, out: [0, 1, 0] })
  }
  p.board(sign, 0, -24, 50, 11, C.ink)
}
function jetty(p, x, y, n) {
  for (let i = 0; i < n; i++) p.tree(x + (i % 3) * 16 - 16, y + Math.floor(i / 3) * 18, 0.8 + (i % 2) * 0.25, [C.leaf, C.leaf2, C.leaf3][i % 3])
}
function house(p, r) {
  // Quiet newsprint tones, so the page's own models stand out from the town around them
  const wall = [C.cream, C.news, C.stone, C.sepia, C.news][Math.floor(r() * 5)]
  const roof = ['#96503f', '#7f4a38', '#6b645a', '#a8836a', '#85735a', '#8d3b31', '#5f6e70'][Math.floor(r() * 7)]
  const [w, d] = [48 + r() * 22, 40 + r() * 14]
  if (r() < 0.66) {
    const h = 24 + Math.floor(r() * 2) * 20
    p.box(0, 0, w, d, h, wall)
    p.gable(0, 0, w, d, h, 18 + r() * 8, roof, wall)
    p.windows(0, 0, w, d, 4, h - 4, { cols: 3, rows: h > 30 ? 2 : 1, lit: 0.25, seed: r() * 99 })
    p.box(w * 0.26, -d * 0.18, 7, 7, 20, C.brick, { z: h + 6 })
  } else {
    const h = 56 + r() * 60
    p.box(0, 0, w, d, h, wall)
    p.parapet(0, 0, w, d, h, wall, C.coal)
    for (const side of ['s', 'e', 'w']) p.windows(0, 0, w, d, 8, h - 10, { side, cols: 3, rows: Math.round(h / 20), lit: 0.3, seed: r() * 99 })
    p.box(-8, -4, 14, 12, 9, C.slate, { z: h + 1 })
  }
}

/* ── The districts ───────────────────────────────────────────── */

// Each has a left and a right model, an optional `cross` (something that runs under the paper,
// from edge to edge) and the things that move along it.
const DISTRICTS = {
  // Headline: the printing works, and the vans that leave with the papers
  press: {
    left(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.box(-10, -70, 250, 110, 62, C.brick)
      p.windows(-10, -70, 250, 110, 10, 34, { cols: 9, rows: 1, color: C.glass, lit: 0.3, fill: 0.66 })
      p.windows(-10, -70, 250, 110, 10, 34, { side: 'e', cols: 4, rows: 1, color: C.glass })
      for (let i = 0; i < 5; i++) {
        // Saw-tooth roof: a glass face to the light and a slope behind it
        const x0 = -135 + i * 50
        p.face([[x0, -125, 62], [x0, -15, 62], [x0, -15, 92], [x0, -125, 92]], C.glass, { out: [-1, 0, 0] })
        p.face([[x0, -125, 92], [x0, -15, 92], [x0 + 50, -15, 62], [x0 + 50, -125, 62]], C.slate, { out: [1, 0, 1] })
        p.face([[x0, -15, 62], [x0, -15, 92], [x0 + 50, -15, 62]], C.brick, { shadow: false, out: [0, 1, 0] })
      }
      p.cyl(134, -98, 13, 150, C.brick, { r2: 9 })
      p.cyl(134, -98, 11, 10, C.cream, { z: 126, seg: 18 })
      p.board('PRESS', -10, -10, 54, 24, C.ink)
      // The web: a ribbon of fresh paper running out over the rollers
      const path = [[-15, 30], [10, 46], [34, 30], [58, 46], [82, 28], [106, 42], [130, 20]]
      path.slice(0, -1).forEach(([y, z], i) => {
        const [y2, z2] = path[i + 1]
        p.face([[-62, y, z], [14, y, z], [14, y2, z2], [-62, y2, z2]], C.white, { out: [0, 0, 1] })
        for (let k = 0; k < 3; k++) for (const x of [-46, -24, -2]) {
          const t = 0.18 + k * 0.27
          const [my, mz] = [y + (y2 - y) * t, z + (z2 - z) * t + 0.7]
          p.face([[x - 8, my, mz], [x + 8, my, mz], [x + 8, my + 2.6, mz + ((z2 - z) / 24) * 2.6], [x - 8, my + 2.6, mz + ((z2 - z) / 24) * 2.6]], k || x + 46 ? C.slate : C.red, { shadow: false, out: [0, 0, 1] })
        }
        p.roll(-24, y2, z2 - 5, 4, 88, C.coal)
        for (const x of [-68, 20]) p.box(x, y2, 4, 4, z2, C.coal)
      })
      for (const [x, y, z] of [[64, 30, 15], [64, 62, 15], [64, 46, 42], [108, 30, 15]]) p.roll(x, y, z, 15, 38, C.cream, { cap: C.sepia, seg: 16 })
      bundle(p, 70, 110, 5)
      bundle(p, 98, 112, 3)
      bundle(p, 122, 108, 4)
      jetty(p, -116, 62, 6)
    },
    right(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.rect(10, 60, 250, 130, C.pave)
      p.box(0, -84, 230, 96, 74, C.news)
      p.parapet(0, -84, 230, 96, 74, C.news, C.coal)
      p.board('NEWS DESK', 0, -42, 74, 18, C.red)
      for (const x of [-76, 0, 76]) {
        p.box(x, -35, 50, 3, 42, C.coal, { shadow: false })
        for (let k = 0; k < 4; k++) p.box(x, -33, 46, 1, 2, C.slate, { z: 8 + k * 9, shadow: false })
        p.box(x, -26, 58, 20, 3, C.red, { z: 48 })
        p.box(x, -24, 54, 18, 9, C.stone)
      }
      van(p.at(-76, 22, 1), C.red)
      van(p.at(76, 20, 1), C.cream, C.red)
      bundle(p, 0, 2, 4)
      bundle(p, 24, 6, 2)
      bundle(p, -22, 10, 3)
      for (const x of [-30, -6, 18]) bundle(p, x, 58, 3 + ((x + 30) / 24) % 2)
      van(p.at(4, 96), C.ochre, C.ink)
      for (const y of [-120, -60, 0, 60, 112]) p.tree(142, y, 1, y % 40 ? C.leaf : C.leaf3)
    },
    cross: 'road',
  },
  // Timeline: a bank street whose buildings grow with each of the five titles
  bank: {
    left(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.rect(0, 62, 300, 60, C.pave)
      const hs = [34, 62, 96, 134, 178]
      hs.forEach((h, i) => {
        const x = -124 + i * 62
        const wall = [C.sepia, C.news, C.brick, C.stone, C.cream][i]
        p.box(x, -30, 52, 62 + i * 4, h, wall)
        p.parapet(x, -30, 52, 62 + i * 4, h, wall, C.coal)
        for (const side of ['s', 'e', 'w']) p.windows(x, -30, 52, 62 + i * 4, 18, h - 22, { side, cols: 3, rows: Math.max(1, Math.round(h / 19) - 1), lit: 0.35, seed: i * 7 + side.charCodeAt(0) })
        p.box(x, 4 + i * 2, 30, 8, 3, C.red, { z: 15 })
        p.box(x, 1.6 + i * 2, 12, 1.4, 13, C.ink, { shadow: false })
      })
      p.box(124, -30, 26, 26, 16, C.stone, { z: 178 })
      p.cyl(124, -30, 1.6, 46, C.coal, { z: 194, seg: 6 })
      p.face([[125, -30, 238], [154, -30, 232], [125, -30, 222]], C.red, { out: [0, 1, 0] })
      for (const x of [-130, -78, -26, 26, 78, 130]) p.tree(x, 74, 0.85, x % 4 ? C.leaf3 : C.leaf)
      car(p.at(-60, 108), C.ochre)
      car(p.at(50, 108), C.teal)
    },
    right(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.rect(0, 52, 210, 130, C.pave)
      for (let i = 0; i < 4; i++) p.box(0, -42 + 2, 220 - i * 10, 150 - i * 12, 5, C.stone, { z: i * 5 })
      p.box(0, -58, 168, 86, 66, C.news, { z: 20 })
      p.windows(0, -58, 168, 86, 34, 40, { side: 'w', cols: 4, rows: 1, lit: 0.5, seed: 4 })
      for (let i = 0; i < 6; i++) {
        p.cyl(-70 + i * 28, 10, 7, 62, C.cream, { z: 20, r2: 6, seg: 12 })
        p.box(-70 + i * 28, 10, 17, 17, 4, C.stone, { z: 82 })
      }
      p.box(0, -25, 176, 96, 11, C.cream, { z: 86 })
      p.board('BANK', 0, 30, 96, 20, C.ink, C.gold)
      // The pediment faces the street
      p.face([[-88, 23, 97], [88, 23, 97], [0, 23, 130]], C.cream, { out: [0, 1, 0] })
      p.face([[-92, 27, 97], [0, 27, 132], [0, -76, 132], [-92, -76, 97]], C.teal, { out: [-1, 0, 1] })
      p.face([[92, 27, 97], [0, 27, 132], [0, -76, 132], [92, -76, 97]], C.teal, { out: [1, 0, 1] })
      for (const x of [-96, 96]) for (let k = 0; k < 5; k++) p.cyl(x, 62, 15, 5, k % 2 ? C.ochre : C.gold, { z: k * 5.3, seg: 18 })
      jetty(p, -128, -80, 6)
      jetty(p, 128, -80, 6)
      for (const x of [-50, 50]) p.bush(x, 76, 1.2)
    },
    cross: 'road',
  },
  // Mainline: a railway, and every coach carries a skill
  railway: {
    left(p) {
      p.rect(0, -30, 312, 260, C.plot)
      p.box(0, 16, 300, 46, 12, C.stone, { top: C.pave })
      p.box(0, 37, 300, 3, 0.8, C.ochre, { z: 12, shadow: false })
      p.box(-20, -66, 200, 70, 50, C.brick)
      p.gable(-20, -66, 200, 70, 50, 30, C.slate, C.brick)
      p.windows(-20, -66, 200, 70, 8, 38, { cols: 8, rows: 1, lit: 0.6, seed: 3 })
      for (let i = 0; i < 7; i++) p.box(-132 + i * 44, 20, 4, 4, 36, C.red, { z: 12 })
      p.face([[-148, 44, 46], [148, 44, 46], [148, -8, 58], [-148, -8, 58]], C.teal, { out: [0, 1, 1] })
      for (let i = 0; i < 7; i++) p.face([[-148 + i * 44, 44, 46.8], [-144 + i * 44, 44, 46.8], [-144 + i * 44, -8, 58.8], [-148 + i * 44, -8, 58.8]], C.cream, { shadow: false, out: [0, 1, 1] })
      p.board('MAIN LINE', -20, -28, 62, 18, C.ink)
      p.box(118, -66, 36, 36, 104, C.news)
      p.cyl(118, -66, 26, 30, C.slate, { z: 104, r2: 0, seg: 4 })
      p.roll(118, -47, 84, 12, 2, C.white, { axis: 'y', seg: 18 })
      p.box(118, -45.6, 1.8, 0.6, 9, C.ink, { z: 84, shadow: false })
      p.box(121, -45.6, 7, 0.6, 1.8, C.ink, { z: 83, shadow: false })
    },
    right(p) {
      p.rect(0, -30, 312, 260, C.plot)
      // Engine shed, signal box, water tower
      p.box(-60, -66, 150, 92, 46, C.news)
      p.gable(-60, -66, 150, 92, 46, 34, C.rust, C.news)
      for (const x of [-96, -26]) p.box(x, -19, 44, 2, 38, C.ink, { shadow: false })
      p.board('STACK YARD', -60, -16, 42, 13, C.ink)
      p.box(66, 2, 46, 40, 34, C.brick)
      p.box(66, 2, 54, 46, 24, C.cream, { z: 34 })
      p.windows(66, 2, 54, 46, 38, 18, { cols: 5, rows: 1, color: C.glass, fill: 0.8 })
      p.windows(66, 2, 54, 46, 38, 18, { side: 'w', cols: 4, rows: 1, color: C.glass, fill: 0.8 })
      p.gable(66, 2, 54, 46, 58, 16, C.slate, C.cream)
      for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) p.box(120 + x, -84 + y, 4, 4, 56, C.coal)
      p.cyl(120, -84, 27, 36, C.red, { z: 56, top: C.rust })
      p.cyl(120, -84, 29, 12, C.slate, { z: 92, r2: 0 })
      for (const x of [-128, -104, -80]) p.cyl(x, 26, 10, 9, C.coal, { r2: 0, seg: 7 })
      p.box(128, 18, 4, 4, 74, C.cream)
      p.box(118, 18, 22, 2, 6, C.red, { z: 64 })
      p.cyl(128, 20, 3.6, 4, C.gold, { z: 52, seg: 8 })
      jetty(p, 20, -110, 3)
    },
    cross: 'rail',
  },
  // Skyline: the airport, with a runway under the paper and suitcases on the belt
  airport: {
    left(p) {
      p.rect(0, -30, 312, 250, C.plot)
      p.rect(0, 22, 312, 90, C.pave)
      p.box(-34, -92, 228, 62, 40, C.cream)
      p.windows(-34, -92, 228, 62, 6, 32, { cols: 14, rows: 2, color: C.glass, fill: 0.84, lit: 0.12, seed: 9 })
      p.windows(-34, -92, 228, 62, 6, 32, { side: 'e', cols: 4, rows: 2, color: C.glass, fill: 0.84 })
      // A roof in waves, like a folded sheet
      for (let i = 0; i < 6; i++) {
        const x0 = -152 + i * 39.4
        p.face([[x0, -130, 40], [x0, -52, 40], [x0 + 19.7, -52, 56], [x0 + 19.7, -130, 56]], C.white, { out: [-1, 0, 1] })
        p.face([[x0 + 39.4, -130, 40], [x0 + 39.4, -52, 40], [x0 + 19.7, -52, 56], [x0 + 19.7, -130, 56]], C.white, { out: [1, 0, 1] })
      }
      p.board('AIRPORT', -34, -50, 46, 20, C.blue)
      p.cyl(118, -84, 12, 128, C.stone, { r2: 10 })
      p.cyl(118, -84, 14, 10, C.red, { z: 104, r2: 22 })
      p.cyl(118, -84, 24, 20, C.glass, { z: 128, r2: 28 })
      p.cyl(118, -84, 30, 8, C.cream, { z: 148, r2: 22 })
      p.cyl(118, -84, 1.5, 34, C.red, { z: 156, seg: 6 })
      p.box(-84, -44, 12, 40, 10, C.slate, { z: 16 })
      p.box(26, -44, 12, 40, 10, C.slate, { z: 16 })
      jet(p.at(-84, 18, 3), C.red)
      jet(p.at(40, 18, 3), C.blue)
      for (const [x, y, c] of [[102, 8, C.ochre], [126, 8, C.ochre], [102, 38, C.red]]) car(p.at(x, y), c)
    },
    right(p) {
      p.rect(0, -30, 312, 250, C.plot)
      p.rect(0, 0, 290, 130, C.pave)
      p.box(0, -106, 250, 46, 52, C.teal)
      p.gable(0, -106, 250, 46, 52, 20, C.news, C.teal)
      p.board('BAGGAGE', 0, -78, 46, 18, C.ink)
      // The belt: a long loop with a dark top and bright edges
      for (const y of [-34, 30]) {
        p.box(0, y, 230, 24, 12, C.slate, { top: C.ink })
        p.box(0, y - 12, 230, 2.5, 15, C.cream)
        p.box(0, y + 12, 230, 2.5, 15, C.cream)
        for (let i = 0; i < 12; i++) p.box(-106 + i * 19, y, 2, 20, 0.5, C.coal, { z: 12, shadow: false })
      }
      for (const x of [-114, 114]) {
        p.box(x, -2, 24, 88, 12, C.slate, { top: C.ink })
        p.box(x * 1.105, -2, 2.5, 88, 15, C.cream)
      }
      for (const x of [-56, 56]) p.box(x, -74, 40, 20, 34, C.ink, { shadow: false })
      for (const [x, c] of [[-60, C.red], [-34, C.ochre], [30, C.teal], [58, C.rust]]) suitcase(p.at(x, 0, 0), c)
      p.box(0, -2, 20, 10, 11, C.brick)
    },
    cross: 'runway',
    move(p, add) {
      const colors = [C.red, C.ochre, C.teal, C.cream, C.rust, C.blue, C.rose]
      colors.forEach((c, i) => add((q) => suitcase(q, c), { kind: 'belt', i, n: colors.length, w: 114, y0: -34, y1: 30, z: 12 }, p))
    },
  },
  // Storyline: the library and a bookshop, with books as tall as the houses
  library: {
    left(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.rect(0, 70, 130, 120, C.pave)
      for (let i = 0; i < 3; i++) p.box(0, -44, 276 - i * 10, 130 - i * 10, 5, C.stone, { z: i * 5 })
      for (const x of [-92, 92]) {
        p.box(x, -50, 80, 92, 56, C.cream, { z: 15 })
        p.parapet(x, -50, 80, 92, 71, C.cream, C.coal)
        p.windows(x, -50, 80, 92, 22, 42, { cols: 4, rows: 1, lit: 0.6, seed: x + 200, fill: 0.5 })
      }
      p.box(0, -50, 104, 104, 70, C.news, { z: 15 })
      for (let i = 0; i < 4; i++) p.cyl(-39 + i * 26, 10, 5.5, 54, C.white, { z: 15, seg: 12 })
      p.box(0, 4, 108, 22, 10, C.cream, { z: 69 })
      p.board('LIBRARY', 0, 12, 76, 16, C.ink)
      p.cyl(0, -56, 40, 14, C.cream, { z: 85, seg: 22 })
      // Dome
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * (Math.PI / 2)
        const b = ((i + 1) / 5) * (Math.PI / 2)
        p.cyl(0, -56, 38 * Math.cos(a), 34 * (Math.sin(b) - Math.sin(a)), C.teal, { z: 99 + 34 * Math.sin(a), r2: Math.max(0.02, 38 * Math.cos(b)), seg: 22 })
      }
      p.cyl(0, -56, 3, 18, C.gold, { z: 132, r2: 0, seg: 8 })
      for (const x of [-120, -84, 84, 120]) p.tree(x, 62, 1, x % 5 ? C.leaf : C.leaf3)
      for (const x of [-48, 48]) p.bush(x, 104, 1.2)
    },
    right(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.rect(0, 56, 290, 70, C.pave)
      // A shelf of giant books
      const books = [[C.red, 112, 24], [C.cream, 96, 30], [C.teal, 124, 20], [C.ochre, 104, 26], [C.ink, 118, 22], [C.rust, 90, 30], [C.news, 110, 24]]
      let x = -142
      books.forEach(([c, h, w]) => {
        p.box(x + w / 2, -72, w - 2, 78, h, c, { top: C.white })
        p.box(x + w / 2, -32.4, w - 2, 1, 4, C.gold, { z: h * 0.78, shadow: false })
        p.box(x + w / 2, -32.4, w - 2, 1, 4, C.gold, { z: h * 0.18, shadow: false })
        p.box(x + w / 2, -32.4, w - 11, 1, h * 0.28, c === C.cream || c === C.news ? C.red : C.cream, { z: h * 0.36, shadow: false })
        x += w
      })
      p.box(92, -58, 88, 62, 46, C.brick)
      p.gable(92, -58, 88, 62, 46, 24, C.slate, C.brick)
      p.windows(92, -58, 88, 62, 4, 24, { cols: 2, rows: 1, lit: 1, fill: 0.74 })
      for (let i = 0; i < 8; i++) p.face([[48 + i * 11, -26, 36], [59 + i * 11, -26, 36], [59 + i * 11, -6, 27], [48 + i * 11, -6, 27]], i % 2 ? C.cream : C.red, { out: [0, 1, 1] })
      p.board('BOOKS', 92, -26, 46, 15, C.ink)
      // An open book on the square
      p.face([[-96, 38, 4], [-96, 92, 4], [-52, 92, 15], [-52, 38, 15]], C.white, { out: [0, 0, 1] })
      p.face([[-8, 38, 4], [-8, 92, 4], [-52, 92, 15], [-52, 38, 15]], C.cream, { out: [0, 0, 1] })
      for (let i = 0; i < 6; i++) {
        const y = 46 + i * 7
        p.face([[-90, y, 6.2], [-90, y + 2.4, 6.2], [-59, y + 2.4, 14], [-59, y, 14]], C.slate, { shadow: false, out: [0, 0, 1] })
        p.face([[-14, y, 6.2], [-14, y + 2.4, 6.2], [-45, y + 2.4, 14], [-45, y, 14]], C.slate, { shadow: false, out: [0, 0, 1] })
      }
      for (const [bx, by, c] of [[44, 54, C.ochre], [44, 54, C.teal], [44, 54, C.red]].map((b, i) => [b[0] + i * 2, b[1], b[2], i])) p.box(bx, by, 36, 26, 7, c, { z: 7 * [C.ochre, C.teal, C.red].indexOf(c) })
      for (const bx of [92, 126]) p.tree(bx, 62, 1)
    },
    cross: 'road',
  },
  // Pipeline: the server building, tanks and the pipes between them
  works: {
    left(p) {
      p.rect(0, -10, 312, 300, C.plot)
      for (const [x, h, k] of [[-96, 120, 1], [-30, 152, 2], [36, 104, 3]]) {
        // Server racks as tower blocks, with rows of lights
        p.box(x, -62, 56, 72, h, C.ink, { top: C.coal })
        for (let z = 10; z < h - 10; z += 12) {
          p.box(x, -25.6, 48, 1, 8, C.coal, { z, shadow: false })
          const r = random(z * k)
          for (let i = 0; i < 5; i++) p.face([[x - 20 + i * 6, -24.6, z + 2.4], [x - 17 + i * 6, -24.6, z + 2.4], [x - 17 + i * 6, -24.6, z + 5.6], [x - 20 + i * 6, -24.6, z + 5.6]], ['#7be08f', '#7be08f', C.gold, '#ff6a5e'][Math.floor(r() * 4)], { shadow: false, glow: true })
          p.box(x + 15, -24.8, 14, 0.6, 2, C.sepia, { z: z + 3, shadow: false })
        }
        p.cyl(x, -62, 15, 8, C.slate, { z: h, seg: 14 })
        p.cyl(x, -62, 11, 1, C.ink, { z: h + 8, seg: 14 })
      }
      p.box(108, -58, 72, 80, 56, C.news)
      p.parapet(108, -58, 72, 80, 56, C.news, C.coal)
      p.windows(108, -58, 72, 80, 8, 42, { cols: 4, rows: 2, lit: 0.7, seed: 8 })
      p.board('THE LAB', 92, -18, 56, 15, C.red)
      for (const x of [-96, -30, 36]) {
        p.roll(x, 20, 16, 7, 90, C.ochre, { axis: 'y' })
        p.cyl(x, 64, 11, 26, C.red, { seg: 14 })
      }
      p.cyl(108, 40, 26, 44, C.teal, { top: C.glass })
      p.cyl(108, 40, 28, 4, C.cream, { z: 30 })
      for (const x of [-132, 150]) p.bush(x, 104, 1.2)
    },
    right(p) {
      p.rect(0, -10, 312, 300, C.plot)
      for (const [x, y, r, h, c] of [[-104, -84, 36, 74, C.cream], [-104, -2, 28, 54, C.news]]) {
        p.cyl(x, y, r, h, c, { seg: 24, top: C.stone })
        p.cyl(x, y, r + 1.4, 5, C.red, { z: h * 0.72, seg: 24 })
        p.cyl(x, y, r, 8, C.stone, { z: h, r2: r * 0.4, seg: 24 })
      }
      // A flask the size of a house
      p.cyl(8, -62, 52, 14, C.teal, { seg: 26 })
      p.cyl(8, -62, 52, 34, C.teal, { z: 14, r2: 32, seg: 26 })
      p.cyl(8, -62, 32, 32, C.glass, { z: 48, r2: 13, seg: 26 })
      p.cyl(8, -62, 13, 30, C.glass, { z: 80, seg: 20 })
      p.cyl(8, -62, 17, 5, C.cream, { z: 110, seg: 20, top: C.ink })
      for (const [x, y, k] of [[-14, -38, 7], [14, -30, 5], [30, -46, 6]]) p.cyl(x, y, k, 3, C.white, { z: 30, seg: 10, shadow: false })
      p.box(106, -72, 64, 96, 48, C.brick)
      p.gable(106, -72, 64, 96, 48, 26, C.slate, C.brick)
      p.windows(106, -72, 64, 96, 6, 36, { cols: 3, rows: 1, lit: 0.7, seed: 2 })
      p.cyl(130, -100, 7, 120, C.cream, { r2: 5, seg: 12 })
      p.cyl(130, -100, 6.4, 8, C.red, { z: 100, seg: 12 })
      for (const x of [-60, 60]) {
        p.roll(x, 26, 30, 6, 70, C.red, { axis: 'y' })
        p.cyl(x, 60, 10, 36, C.ochre, { seg: 14 })
        p.cyl(x, -8, 9, 32, C.ochre, { seg: 14 })
      }
      p.roll(0, 2, 30, 6, 120, C.ochre)
      p.roll(0, 2, 30, 13, 4, C.ink, { seg: 14 })
    },
    cross: 'pipes',
  },
  // Sideline: a hill trail, and the food and coin stalls
  hills: {
    left(p) {
      p.rect(0, -10, 312, 300, C.grass)
      // Hills cut from card, one contour on top of another
      const hill = (cx, cy, r, n, step, seed) => {
        const q = random(seed)
        const wob = Array.from({ length: 18 }, () => 0.86 + q() * 0.28)
        const tones = ['#565f31', C.leaf2, '#707a3e', C.leaf, '#8b9149', C.leaf3]
        for (let i = 0; i < n; i++) {
          const k = 1 - i / (n + 0.4)
          const pts = wob.map((w, j) => [cx + Math.cos((j / 18) * Math.PI * 2) * r * w * k + i * 2, cy + Math.sin((j / 18) * Math.PI * 2) * r * 0.74 * w * k - i * 3])
          const [z0, z1] = [i * step, (i + 1) * step]
          const tone = tones[Math.min(tones.length - 1, Math.floor((i / n) * 6))]
          pts.forEach((a, j) => {
            const b = pts[(j + 1) % 18]
            p.face([[...a, z0], [...b, z0], [...b, z1], [...a, z1]], tone, { out: [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy, 0] })
          })
          p.face(pts.map((a) => [...a, z1]), tone, { out: [0, 0, 1] })
        }
      }
      hill(36, -66, 118, 9, 17, 5)
      hill(-86, -24, 82, 6, 14, 11)
      // The trail, one red dash at a time, to a flag at the top
      const trail = [[30, 84, 0], [52, 58, 0], [38, 32, 0], [70, 12, 17], [54, -8, 34], [72, -24, 51], [56, -36, 68], [66, -46, 85], [54, -56, 102], [58, -66, 119], [52, -74, 136], [52, -84, 153]]
      trail.forEach(([x, y, z]) => p.box(x, y, 9, 5, 1.6, C.red, { z, shadow: false }))
      p.box(53, -90, 2, 2, 34, C.ink, { z: 153 })
      p.face([[54, -90, 187], [78, -90, 180], [54, -90, 172]], C.red, { out: [0, 1, 0] })
      for (const [x, y] of [[-128, 62], [-104, 76], [-80, 64], [-54, 80], [-24, 66], [96, 62], [120, 50], [138, 74], [104, 92], [-140, 92], [0, 94]]) p.tree(x, y, 1, x % 3 ? C.leaf : C.leaf3)
      p.box(118, 104, 34, 26, 16, C.wood)
      p.gable(118, 104, 34, 26, 16, 15, C.red, C.wood)
    },
    right(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.rect(0, 10, 290, 220, C.pave)
      const a = p.at(-80, -66)
      stall(a, C.red, 'KITCHEN')
      const b = p.at(76, -66)
      stall(b, C.teal, 'COINS')
      // Pots and spice bowls in front of the kitchen
      p.cyl(-112, 8, 19, 22, C.slate, { seg: 20, top: C.ochre })
      p.cyl(-112, 8, 21, 3, C.coal, { z: 20, seg: 20, top: C.ochre })
      ;[C.red, C.ochre, C.leaf, C.rust, C.cream].forEach((c, i) => p.cyl(-76 + (i % 3) * 26, 2 + Math.floor(i / 3) * 24, 11, 8, C.wood, { seg: 14, r2: 12, top: c }))
      // Five-rupee coins, stacked and one on show
      ;[[44, 4, 6], [72, 10, 9], [102, 2, 4]].forEach(([x, y, n]) => {
        for (let k = 0; k < n; k++) p.cyl(x + (k % 2), y, 14, 4.4, k % 2 ? C.gold : C.ochre, { z: k * 4.7, seg: 20 })
      })
      p.roll(122, 46, 24, 23, 6, C.ochre, { axis: 'y', seg: 26, cap: C.gold })
      p.text('5', 122, 50, 24, 24, C.ink)
      // Perfume bottles, from the nose
      for (const [x, y, h, c] of [[-22, 74, 30, C.rose], [6, 80, 40, C.teal], [32, 74, 26, C.ochre]]) {
        p.box(x, y, 20, 15, h, c)
        p.cyl(x, y, 4, 6, C.gold, { z: h, seg: 10 })
        p.cyl(x, y, 6, 8, C.ink, { z: h + 6, seg: 10 })
        p.box(x, y + 7.8, 12, 0.5, h * 0.4, C.cream, { z: h * 0.25, shadow: false })
      }
      for (const x of [-136, -110, 86]) p.tree(x, 84, 1)
    },
    cross: 'path',
  },
  // Hotline: the post office and the telephone box
  post: {
    left(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.rect(0, 62, 290, 110, C.pave)
      p.box(-16, -64, 220, 92, 64, C.brick)
      p.parapet(-16, -64, 220, 92, 64, C.cream, C.coal)
      p.windows(-16, -64, 220, 92, 8, 50, { cols: 7, rows: 2, color: C.cream, lit: 0.5, seed: 6 })
      p.windows(-16, -64, 220, 92, 8, 50, { side: 'e', cols: 3, rows: 2, color: C.cream, lit: 0.4, seed: 12 })
      p.box(-16, -14, 56, 14, 46, C.cream)
      p.box(-16, -6.6, 24, 1, 32, C.ink, { shadow: false })
      p.board('POST OFFICE', -16, -16, 62, 17, C.red)
      p.box(124, -70, 40, 40, 118, C.brick)
      p.box(124, -70, 46, 46, 6, C.cream, { z: 118 })
      p.cyl(124, -70, 30, 34, C.slate, { z: 124, r2: 0, seg: 4 })
      p.roll(124, -49, 94, 14, 2, C.white, { axis: 'y', seg: 20 })
      p.box(124, -47.6, 2, 0.6, 11, C.ink, { z: 94, shadow: false })
      p.box(128, -47.6, 9, 0.6, 2, C.ink, { z: 93, shadow: false })
      van(p.at(-96, 44), C.red)
      van(p.at(-26, 44), C.red)
      // A letter waiting to go
      p.box(78, 52, 68, 44, 3, C.white)
      p.face([[44, 30, 3.6], [112, 30, 3.6], [78, 56, 4.4]], C.news, { shadow: false, out: [0, 0, 1] })
      p.cyl(78, 55, 6, 2, C.red, { z: 4, seg: 14, shadow: false })
      for (const x of [-132, -90, -48]) p.tree(x, 92, 0.9)
    },
    right(p) {
      p.rect(0, -10, 312, 300, C.plot)
      p.rect(0, 20, 290, 200, C.pave)
      // The telephone box
      p.box(-66, -30, 66, 60, 8, C.stone)
      p.box(-66, -30, 56, 50, 118, C.red, { z: 8 })
      for (const side of ['s', 'e', 'w']) p.windows(-66, -30, 56, 50, 16, 90, { side, cols: 3, rows: 6, color: C.lit, lit: 1, fill: 0.72 })
      p.box(-66, -30, 62, 56, 15, C.red, { z: 126 })
      p.box(-66, -1.4, 46, 1, 10, C.cream, { z: 128.5, shadow: false })
      p.text('HOTLINE', -66, -0.4, 133.5, 6.4, C.ink)
      p.cyl(-66, -30, 34, 12, C.red, { z: 141, r2: 12, seg: 4 })
      // The post box
      p.cyl(28, -24, 25, 8, C.ink, { seg: 20 })
      p.cyl(28, -24, 21, 74, C.red, { z: 8, seg: 20 })
      p.cyl(28, -24, 25, 6, C.red, { z: 82, seg: 20 })
      p.cyl(28, -24, 25, 12, C.red, { z: 88, r2: 6, seg: 20 })
      p.box(28, -2.6, 24, 1.6, 4, C.ink, { z: 68, shadow: false })
      p.box(28, -2.6, 18, 1.6, 16, C.cream, { z: 42, shadow: false })
      p.box(112, -70, 62, 70, 44, C.news)
      p.gable(112, -70, 62, 70, 44, 24, C.teal, C.news)
      p.windows(112, -70, 62, 70, 6, 32, { cols: 3, rows: 1, lit: 0.8, seed: 4 })
      for (const [x, y, c] of [[84, 22, C.white], [108, 44, C.cream], [70, 58, C.news], [-4, 64, C.white]]) {
        p.box(x, y, 30, 20, 2, c)
        p.face([[x - 15, y - 10, 2.4], [x + 15, y - 10, 2.4], [x, y + 2, 3]], C.sepia, { shadow: false, out: [0, 0, 1] })
      }
      for (const x of [-120, -92, 136]) p.tree(x, 84, 1)
    },
    cross: 'road',
  },
}

/* ── Things that run under the paper ─────────────────────────── */

export const DEPTH = { calm: 120, full: 250 } // how far the ground lies below the paper
const POLE = 228 // the strings leave from just under the paper's edge
const CROSS_Y = 152 // where a road or track runs, measured from the middle of a district

function crossing(kind, p, x0, x1, add, signs, s) {
  const w = (x1 - x0) / s
  const mid = (x0 + x1) / 2
  const q = new Pen(p.chunk, mid, p.y + CROSS_Y * s, s)
  const dash = (y, gap, len, h, color) => {
    for (let x = -w / 2; x < w / 2; x += gap) q.rect(x, y, len, h, color)
  }
  const run = (draw, o) => add(draw, { kind: 'x', w, ...o }, q)
  if (kind === 'road') {
    q.rect(0, 0, w, 62, C.pave)
    q.rect(0, 0, w, 48, C.road)
    dash(0, 46, 22, 2.6, C.sepia)
    run((k) => van(k, C.red), { y: 12, speed: 62, at: 0.1 })
    run((k) => van(k, C.ochre, C.ink), { y: 12, speed: 62, at: 0.55 })
    run((k) => car(k.at(0, 0, 2), C.teal), { y: -12, speed: -74, at: 0.3 })
    run((k) => van(k.at(0, 0, 2), C.cream, C.red), { y: -12, speed: -74, at: 0.8 })
  } else if (kind === 'rail') {
    q.rect(0, 0, w, 84, '#5a5143')
    for (const y of [-20, 20]) {
      dash(y, 15, 5, 34, C.wood)
      for (const k of [-10, 10]) q.box(0, y + k, w, 2.4, 2.4, C.stone, { shadow: false })
    }
    const colors = [C.teal, C.ochre, C.rust, C.blue, C.brick, C.sepia]
    const gap = 130
    const train = (names, y, speed, at) => {
      const dir = Math.sign(speed)
      run((k) => engine(dir > 0 ? k : k.at(0, 0, 2)), { y, speed, at, lap: (names.length + 1) * gap })
      names.forEach((n, i) => run((k) => coach(k, colors[i % 6], n), { y, speed, at, off: -dir * (i + 1) * gap, lap: (names.length + 1) * gap }))
    }
    const half = Math.ceil(signs.length / 2)
    train(signs.slice(0, half), 20, 70, 0.35)
    train(signs.slice(half), -20, -52, 0.7)
  } else if (kind === 'runway') {
    q.rect(0, 4, w, 96, C.grass)
    q.rect(0, 4, w, 74, C.road)
    dash(4, 64, 34, 4, C.cream)
    for (const y of [-29, 37]) q.rect(0, y, w, 2.4, C.cream)
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) q.rect(k * (w / 2 - 330), -20 + i * 9.6, 60, 5, C.cream)
    for (let x = -w / 2; x < w / 2; x += 58) for (const y of [-36, 44]) q.box(x, y, 3.4, 3.4, 4, C.lit, { shadow: false, glow: true })
    run((k) => jet(k, C.red), { kind: 'fly', y: 4, speed: 190, at: 0.05 })
  } else if (kind === 'pipes') {
    q.rect(0, 0, w, 70, C.plot)
    const lines = [[-22, C.ochre, 9], [0, C.red, 12], [24, C.teal, 9]]
    lines.forEach(([y, c, r]) => {
      q.roll(0, y, 18, r, w, c)
      for (let x = -w / 2; x < w / 2; x += 88) {
        q.roll(x, y, 18, r + 3.4, 6, C.cream)
        q.box(x + 30, y, 5, r * 2, 18, C.coal)
      }
      // What flows: bright bands sliding along the pipe
      for (let i = 0; i < 5; i++) run((k) => k.roll(0, 0, 18, r + 1.2, 26, C.white, { shadow: false }), { y, speed: (y ? 90 : -120) + y, at: i / 5 + 0.03 * y })
    })
  } else if (kind === 'path') {
    q.rect(0, 0, w, 60, C.grass)
    q.rect(0, 0, w, 20, C.sepia)
    for (let x = -w / 2; x < w / 2; x += 74) {
      q.tree(x, -28, 0.9, C.leaf3)
      q.tree(x + 36, 28, 1, C.leaf)
    }
  }
}

/* ── The town ────────────────────────────────────────────────── */

/**
 * Lays out the whole town.
 * @param {{scene: string, top: number, height: number, side: string, signs?: string[]}[]} sections
 *   parts of the paper in order; parts that share a scene sit next to each other
 * @param {{W: number, H: number, calm: boolean, inner?: number, outer?: number, gaps?: {top: number, height: number}[]}} dims
 *   `inner` and `outer` are how far from the paper the ground shows beside it;
 *   on phones (`calm`) the models stand in the gaps between the pages, side by side
 * @returns {{chunks: Chunk[], movers: {chunk: Chunk, place: (t: number) => number[], y: number}[], poles: {x: number, y: number, z: number, side: string}[]}}
 */
export function buildTown(sections, { W, H, calm, inner = 84, outer = 382, gaps = [] }) {
  const chunks = []
  const movers = []
  const poles = []
  const reach = calm ? W * 1.2 : 1500
  const [x0, x1] = [-reach, W + reach]

  const addMover = (draw, o, p) => {
    const chunk = new Chunk()
    draw(new Pen(chunk, 0, 0, p.s))
    movers.push({ chunk, y: p.y, place: mover(o, p) })
  }
  const base = (chunk, y0, y1) => new Pen(chunk).rect(W / 2, (y0 + y1) / 2, W + 7000, y1 - y0 + 2, C.ground)
  const district = (chunk, d, signs, yc, s, xl, xr) => {
    const [a, b] = [new Pen(chunk, xl, yc, s), new Pen(chunk, xr, yc, s)]
    if (d.cross) crossing(d.cross, a, x0, x1, addMover, signs, s)
    d.left(a)
    d.right(b)
    d.move?.(b, addMover)
  }

  if (calm) {
    const chunk = new Chunk()
    base(chunk, -3000, H + 3000)
    chunks.push(chunk)
    const s = W / 650
    for (const g of gaps) {
      const c = new Chunk()
      district(c, DISTRICTS[g.scene], g.signs || [], g.top + g.height * 0.5 - 10 * s, s, W / 2 - 163 * s, W / 2 + 163 * s)
      chunks.push(c)
    }
    return { chunks, movers, poles }
  }

  // Desktop: the models stand in the margins on both sides, and streets of houses fill in between
  const s = Math.min(1.3, Math.max(0.72, (outer - inner) / 326))
  const slot = inner + 158 * s
  const street = slot + 162 * s + 38
  const first = new Chunk()
  base(first, -5000, H + 3000)
  for (const x of [-street, W + street]) {
    // The high street runs the whole length and ties the districts together
    const p = new Pen(first, x, 0)
    p.rect(0, H / 2, 60, H + 5000, C.pave)
    p.rect(0, H / 2, 46, H + 5000, C.road)
    for (let y = -2400; y < H + 2400; y += 46) p.rect(0, y, 2.6, 22, C.sepia)
    const len = H + 2400
    for (let i = 0; i < Math.round(H / 900); i++) {
      const down = i % 2 === 0
      addMover((q) => (i % 3 ? van(q.at(0, 0, down ? 1 : 3), i % 2 ? C.red : C.cream, i % 2 ? C.cream : C.red) : car(q.at(0, 0, down ? 1 : 3), C.ochre)), { kind: 'y', x: down ? -11 : 11, len, from: -1200, speed: down ? 64 : -64, at: i / Math.round(H / 900) }, p)
    }
  }
  chunks.push(first)

  // Parts of the same page share a district, so join their lengths
  const runs = []
  for (const sec of sections) {
    const last = runs[runs.length - 1]
    if (!sec.scene) continue
    if (last && last.scene === sec.scene) last.end = sec.top + sec.height
    else runs.push({ scene: sec.scene, top: sec.top, end: sec.top + sec.height, signs: sec.signs || [] })
  }
  const EVERY = 980
  runs.forEach((run, ri) => {
    const n = Math.max(1, Math.round((run.end - run.top) / EVERY))
    const step = (run.end - run.top) / n
    const d = DISTRICTS[run.scene]
    for (let i = 0; i < n; i++) {
      const chunk = new Chunk()
      // Seen from above at a slant, the ground below a page shows a little higher up, hence the offset
      const yc = run.top + step * (i + 0.5) - 40
      const flip = i % 2 === 1
      const [xl, xr] = [-slot, W + slot]
      district(chunk, d, run.signs, yc, s, flip ? xr : xl, flip ? xl : xr)
      chunks.push(chunk)
      const r = random(ri * 31 + i * 7 + 3)
      const fill = new Chunk()
      const houses = (x, y) => {
        const p = new Pen(fill, x, y)
        p.rect(0, 0, 92, 84, r() < 0.3 ? C.grass : C.plot)
        if (r() < 0.16) jetty(p, 0, -18, 7)
        else {
          house(p.at(-6 + r() * 8, -6), r)
          if (r() < 0.6) p.tree(38, 30, 0.9, C.leaf3)
          if (r() < 0.4) p.bush(-38, 32)
        }
      }
      // Near the paper: houses only between two models
      for (let y = i || ri ? yc + 200 * s + 50 : -900; y < yc + step - 162 * s - 46; y += 100) if (y < yc - 162 * s - 40 || y > yc + 200 * s + 40) for (let u = street - 84; u > inner - 20; u -= 102) for (const x of [-u, W + u]) houses(x, y)
      // Beyond the high street: the rest of the town
      for (let y = i || ri ? yc - step / 2 + 50 : -900; y < yc + step / 2 + (run === runs[runs.length - 1] && i === n - 1 ? 1100 : 0); y += 104) {
        if (Math.abs(y - yc - CROSS_Y * s) < 50 + 46 * s) continue
        for (const u of [88, 192, 296, 428, 532].map((v) => street + v)) for (const x of [-u, W + u]) houses(x, y + (Math.round(u) % 7) * 3)
      }
      chunks.push(fill)
    }
  })
  // Telegraph poles along the paper's edge: the strings to the page start at their tops
  for (let y = 300; y < H; y += 210) {
    for (const side of ['left', 'right']) {
      const x = side === 'left' ? -inner * 0.4 - 24 : W + inner * 0.4 + 24
      const p = new Pen(first, x, y)
      const z = POLE
      p.box(0, 0, 4.5, 4.5, z, C.wood)
      p.box(0, 0, 30, 3, 3.4, C.wood, { z: z - 12 })
      p.box(0, 0, 22, 3, 3, C.wood, { z: z - 26 })
      for (const k of [-12, 12]) p.cyl(k, 0, 2, 5, C.cream, { z: z - 8, seg: 6, shadow: false })
      poles.push({ x, y, z, side })
    }
  }
  return { chunks, movers, poles }
}

/** Where a moving thing is at time t (seconds), in page pixels. */
function mover(o, p) {
  const wrap = (v, n) => ((v % n) + n) % n
  if (o.kind === 'x') {
    const lap = o.w + (o.lap || 120) * 2
    return (t) => [...p.to(wrap(o.at * lap + t * o.speed + (o.off || 0), lap) - lap / 2, o.y, 0)]
  }
  if (o.kind === 'y') return (t) => [p.x + o.x, o.from + wrap(o.at * o.len + t * o.speed, o.len), 0]
  if (o.kind === 'fly') {
    // Rolls along the runway, lifts off for the last stretch, then comes round again
    const lap = o.w + 900
    return (t) => {
      const u = wrap(o.at * lap + t * o.speed, lap)
      const k = Math.max(0, (u - lap * 0.62) / (lap * 0.38))
      return p.to(u - lap / 2, o.y - k * 30, k * k * 190)
    }
  }
  // Round the baggage belt
  const [w, h] = [o.w * 2, o.y1 - o.y0]
  const len = 2 * (w + h)
  return (t) => {
    let u = wrap((o.i / o.n) * len + t * 26, len)
    if (u < w) return p.to(-o.w + u, o.y0, o.z)
    if ((u -= w) < h) return p.to(o.w, o.y0 + u, o.z)
    if ((u -= h) < w) return p.to(o.w - u, o.y1, o.z)
    return p.to(-o.w, o.y1 - (u - w), o.z)
  }
}

export const SUN = L
