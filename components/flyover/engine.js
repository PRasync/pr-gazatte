/*
 * The PR Gazette — 3D flyover engine.
 *
 * Framework-free so the Next.js route and the standalone preview share it.
 * THREE is passed in (npm import in Next, CDN import in the preview).
 *
 * Layers:
 *  1. Works everywhere: the real newspaper DOM on a CSS 3D plate that tilts
 *     back as you scroll, flying over a blueprint table drawn by Three.js with
 *     a camera matched to the CSS perspective, so both line up pixel for
 *     pixel. Beside each section stands one outlined object (sketch.js has
 *     the drawings, blueprint.js the ink). It is inked in and put together as
 *     you arrive, in the section's colour. Section titles and side labels
 *     rise off the page into the air. Strings run from the object to the
 *     page; lifted titles and photos sit on a stage of their own above the
 *     strings, so a string never crosses them.
 *  2. Chrome lab ("Curl"): the sheet is drawn live into WebGL through the
 *     experimental HTML-in-Canvas API and bent up into a wall at the far end.
 *     Feature-detected; falls back to layer 1 on any error.
 */

import { createBlueprint } from './blueprint.js'

const CREAM = '#F4EFE6'
const SEPIA = '#8a7c6e'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smooth = (t) => {
  t = clamp(t, 0, 1)
  return t * t * (3 - 2 * t)
}
const lerp = (a, b, t) => a + (b - a) * t

function el(tag, cls, parent, html) {
  const n = document.createElement(tag)
  if (cls) n.className = cls
  if (html != null) n.innerHTML = html
  if (parent) parent.appendChild(n)
  return n
}

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** An element's words on one line, with a space where a line break stood. */
function wordsOf(n) {
  const read = (k) => (k.nodeName === 'BR' ? ' ' : k.childNodes?.length ? [...k.childNodes].map(read).join('') : k.nodeValue || '')
  return n ? read(n).replace(/\s+/g, ' ').trim() : ''
}

/** Offset of an element inside the sheet, via the offsetParent chain (ignores 3D transforms). */
function offsetIn(node, sheet) {
  let x = 0
  let y = 0
  let n = node
  while (n && n !== sheet) {
    x += n.offsetLeft || 0
    y += n.offsetTop || 0
    n = n.offsetParent
  }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight }
}

/** Detects the experimental HTML-in-Canvas API (old and new shapes). */
export function htmlInCanvasSupport() {
  if (typeof window === 'undefined' || !window.WebGL2RenderingContext) return null
  const p = window.WebGL2RenderingContext.prototype
  if ('texElementSubImage2D' in p) return 'v2'
  if ('texElementImage2D' in p) return 'v1'
  return null
}

/* ── Main ────────────────────────────────────────────────────── */

/**
 * @param {object} opts
 * @param {HTMLElement} opts.root   element with .fly-world canvas, .fly-stage > .fly-plate > (.fly-bed, .fly-sheet), .fly-stage-air > .fly-plate > .fly-type, .fly-spacer
 * @param {any} opts.THREE          three.js namespace
 * @param {string} [opts.homeHref]  link for "Read it flat"
 * @param {(name: string, data?: Record<string, string | number | boolean>, key?: string) => void} [opts.onEvent]
 *   analytics hook; the caller dedupes by key so each event counts once per visit
 */
export function createFlyover({ root, THREE, homeHref = '/', onEvent = () => {} }) {
  const stage = root.querySelector('.fly-stage')
  const stages = root.querySelectorAll('.fly-stage')
  const plate = root.querySelector('.fly-plate')
  const plates = root.querySelectorAll('.fly-plate')
  const sheet = root.querySelector('.fly-sheet')
  const bed = root.querySelector('.fly-bed')
  const typeLayer = root.querySelector('.fly-type')
  const spacer = root.querySelector('.fly-spacer')
  const worldCanvas = root.querySelector('.fly-world')

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const state = {
    s: window.scrollY,
    target: window.scrollY,
    vel: 0,
    vw: 0,
    vh: 0,
    W: 0,
    H: 0,
    P: 1200,
    tiltMax: 46,
    pullMax: 260,
    tiltF: 0,
    motion: 0,
    tilt: 0,
    calm: false,
    still: reduced.matches,
    enabled3d: !reduced.matches,
    curl: false,
    active: -1,
    pulse: 0,
    sections: [],
    raf: 0,
    t0: performance.now(),
    last: performance.now(),
    fps: 60,
    lastTilt: '',
    lastTf: '',
  }

  root.classList.add('fly-ready')
  // Shadow + chapter glow behind the sheet, on its own layer (opacity only)
  const glow = el('div', 'fly-glow')
  plate.insertBefore(glow, sheet)

  /* ── HUD ─────────────────────────────────────────────────── */
  const hud = el('div', 'fly-hud', root)
  hud.innerHTML = `
    <div class="fly-hud-row">
      <span class="fly-hud-brand">The PR Gazette · 3D paper</span>
      <span class="fly-hud-depth" aria-live="off"><b>P.1</b> <i>Headline</i></span>
    </div>
    <div class="fly-hud-row fly-hud-btns">
      <button type="button" data-act="3d" aria-pressed="true">3D on</button>
      <button type="button" data-act="curl" hidden aria-pressed="false" title="Chrome lab: bends the paper with HTML-in-Canvas">Curl · lab</button>
      <a href="${homeHref}" data-act="flat">Read it flat →</a>
    </div>
    <div class="fly-hud-note" hidden></div>`
  const hudDepth = hud.querySelector('.fly-hud-depth b')
  const hudSection = hud.querySelector('.fly-hud-depth i')
  const btn3d = hud.querySelector('[data-act="3d"]')
  const btnCurl = hud.querySelector('[data-act="curl"]')
  const hudNote = hud.querySelector('.fly-hud-note')
  const progress = el('div', 'fly-progress', root)
  const hicApi = htmlInCanvasSupport()
  // Curl lab stays hidden: it only works behind a Chrome flag and links break in it
  // if (hicApi) btnCurl.hidden = false

  const note = (msg) => {
    hudNote.textContent = msg
    hudNote.hidden = !msg
  }

  /** Where a string for this item ends. */
  function landing(side, r, W) {
    const near = side === 'left' ? r.x < W * 0.08 : r.x + r.w > W * 0.92
    return { x: side === 'left' ? (near ? r.x - 6 : 3) : near ? r.x + r.w + 6 : W - 3, y: r.y + Math.min(14, r.h / 2) }
  }

  /* ── Measure sections ────────────────────────────────────── */
  function measure() {
    state.vw = window.innerWidth
    state.vh = window.innerHeight
    state.calm = state.vw < 760
    // Desktop: a gentler tilt with the paper close to the camera, so it fills the view
    // and the top of the page doesn't shrink into empty corners
    state.tiltMax = state.calm ? 26 : 30
    state.pullMax = state.calm ? 110 : 140
    state.P = Math.max(state.calm ? 700 : 1000, state.vh * (state.calm ? 1.1 : 1.6))
    const W = state.calm ? Math.round(state.vw * 0.94) : Math.round(Math.min(1320, Math.max(1000, state.vw * 0.74)))
    root.style.setProperty('--fly-w', W + 'px')
    for (const n of stages) n.style.perspective = state.P + 'px'
    state.W = W
    // Free margin beside the paper, in paper px, at height z above it (at the middle of the view)
    state.margin = (z) => Math.max(120, (state.vw / 2) * (state.P + state.pullMax - z) / state.P - W / 2)
    state.H = sheet.offsetHeight
    // Phones have no margins, so the drawings show through gaps between the pages
    state.gaps = [...sheet.querySelectorAll('.fly-gap')].filter((n) => n.offsetHeight > 0).map((n) => ({ scene: n.dataset.scene, top: offsetIn(n, sheet).y, height: n.offsetHeight }))
    glow.style.height = state.H + 'px'
    spacer.style.height = state.H + 'px'
    const nums = sheet.querySelectorAll('[data-fly-section]').length
    state.sections = [...sheet.querySelectorAll('[data-fly-section]')].map((node, i) => {
      const kicker = node.dataset.kicker || ''
      const sec = {
        node,
        i,
        top: node.offsetTop,
        height: node.offsetHeight,
        title: node.dataset.title || '',
        kicker,
        dek: node.dataset.dek || '',
        scene: node.dataset.scene || '',
        ink: node.dataset.ink || SEPIA,
        table: node.dataset.table || '#14130f',
        side: i % 2 === 0 ? 'left' : 'right',
        page: (kicker.match(/P\.(\d+)/) || [, String(i + 1)])[1],
        lift: -1,
        items: [],
        targets: [],
        photos: [],
      }
      // Sub-items: the section's own headings and bold names (articles, projects, books, places)
      const seen = new Set()
      const cands = []
      for (const n of node.querySelectorAll('h1, h2, h3, h4, strong, b, [style*="font-weight:700"], [style*="font-weight:800"], [style*="font-weight:900"]')) {
        const text = wordsOf(n)
        if (text.length < 3 || text.length > 40 || seen.has(text.toLowerCase())) continue
        if (/·|page \d/i.test(text) || /^the$/i.test(text)) continue
        if (!n.offsetParent) continue
        const r = offsetIn(n, sheet)
        if (r.w < 12 || r.h < 6 || r.y > sec.top + sec.height - 20) continue
        seen.add(text.toLowerCase())
        cands.push({ ...r, text })
      }
      cands.sort((a, b) => a.y - b.y)
      const gap = state.calm ? 260 : 120
      for (const c of cands) {
        const last = sec.items[sec.items.length - 1]
        if (last && c.y - last.y < gap) continue
        sec.items.push(c)
        if (sec.items.length >= (state.calm ? 4 : 12)) break
      }
      if (!sec.items.length) sec.items.push({ x: W * 0.3, y: sec.top + 40, w: W * 0.4, h: 20, text: sec.title })
      // Strings land beside up to 4 of those items. In the column next to the margin they reach the item
      // itself; for anything further in they stop at the edge of the paper, so they never cross print.
      const maxT = 4
      const stepT = Math.max(1, sec.items.length / maxT)
      for (let k = 0; k < sec.items.length && sec.targets.length < maxT; k += stepT) sec.targets.push(landing(sec.side, sec.items[Math.floor(k)], W))
      sec.nums = nums
      return sec
    })
  }

  /* ── Bed (flat on the plate) and the air layer ───────────── */
  const LABEL_Z = 90
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  // Hover parallax on a lifted title or photo: it tilts toward the mouse and its contents drift.
  // CSS turns --hx/--hy (-1..1) and --hv (0/1) into the motion; @property eases them.
  function hoverReset(wrap) {
    wrap.style.setProperty('--hx', '0')
    wrap.style.setProperty('--hy', '0')
    wrap.style.setProperty('--hv', '0')
  }
  // A hover only counts after the mouse rests on the item, so passing over it doesn't count
  const HOVER_DWELL = 800
  function hoverTilt(wrap, item) {
    const target = wrap.querySelector('.fly-title-paper, .fly-feature-lift')
    let dwellT = 0
    target.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return
      clearTimeout(dwellT)
      dwellT = setTimeout(() => onEvent('flyover_hover', { item }, `flyover_hover:${item}`), HOVER_DWELL)
    })
    target.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || state.still) return
      const r = target.getBoundingClientRect()
      wrap.style.setProperty('--hx', clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1).toFixed(3))
      wrap.style.setProperty('--hy', clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1).toFixed(3))
      wrap.style.setProperty('--hv', '1')
    })
    target.addEventListener('pointerleave', () => {
      clearTimeout(dwellT)
      hoverReset(wrap)
    })
  }
  /** Only a lifted copy takes the mouse; flat on the page it lets clicks reach the paper. */
  function setUp(wrap, up) {
    if (wrap.classList.contains('fly-up') === up) return
    wrap.classList.toggle('fly-up', up)
    if (!up) hoverReset(wrap)
  }

  /** The print nearest to `box` on each side, so a raised copy knows how far it may grow. */
  function roomAround(box, node, sec) {
    const room = { t: 99, b: 99, l: 99, r: 99 }
    sec.print ??= [...sec.node.querySelectorAll('*')].filter((n) => n.matches('img, .chapter-flag') || [...n.childNodes].some((c) => c.nodeType === 3 && c.nodeValue.trim())).map((n) => ({ n, q: offsetIn(n, sheet) })).filter(({ q }) => q.w > 2 && q.h > 2)
    for (const { n, q } of sec.print) {
      if (node.contains(n) || n.contains(node)) continue
      const across = q.x < box.x + box.w && q.x + q.w > box.x
      const level = q.y < box.y + box.h && q.y + q.h > box.y
      const over = box.y - q.y - q.h
      const under = q.y - box.y - box.h
      if (across && over > -8) room.t = Math.min(room.t, over)
      else if (across && under > -8) room.b = Math.min(room.b, under)
      else if (level && q.x + q.w <= box.x + 4) room.l = Math.min(room.l, box.x - q.x - q.w)
      else if (level && q.x >= box.x + box.w - 4) room.r = Math.min(room.r, q.x - box.x - box.w)
    }
    for (const k in room) room[k] = clamp(room[k] - 3, 0, 40)
    return room
  }

  function buildBed() {
    const { W, H, sections, calm } = state
    bed.innerHTML = ''
    typeLayer.innerHTML = ''
    // Rulers on both edges; the numbers are the section's own contents (3.04 · Sapiens)
    const rulers = {}
    for (const side of ['left', 'right']) {
      const r = el('div', `fly-ruler fly-ruler-${side}`, bed)
      r.style.height = H + 'px'
      r.style.left = (side === 'left' ? -64 : W + 16) + 'px'
      rulers[side] = r
    }
    sections.forEach((sec) => {
      const left = sec.side === 'left'
      // Contents run down the ruler on the side away from the strings
      const idxSide = left ? 'right' : 'left'
      const secHead = el('span', 'fly-ruler-sec', rulers[idxSide], '')
      secHead.style.cssText = `top:${sec.top}px;--c:${sec.ink}`
      const headTxt = wordsOf(sec.node.querySelector('h2, h1')).toLowerCase()
      sec.items.filter((it) => !headTxt || !(headTxt.includes(it.text.toLowerCase()) || it.text.toLowerCase().includes(headTxt))).forEach((it, k) => {
        const n = el('span', 'fly-ruler-num', rulers[idxSide], `<i>${esc(sec.page)}.${String(k + 1).padStart(2, '0')}</i> ${esc(it.text)}`)
        n.style.top = it.y + Math.min(12, it.h / 2) + 'px'
      })
      // Floating label in the air beside the section; its leader string starts at the inner edge
      const labelW = calm ? 0 : Math.round(Math.max(130, Math.min(240, state.margin(LABEL_Z) * 0.9 - 30)))
      if (calm) {
        sec.anchor = { x: left ? -16 : W + 16, y: sec.top + 60 }
      } else {
        const lx = left ? -labelW - 16 : W + 16
        const ly = sec.top + 170
        const lab = el('div', 'fly-label', typeLayer)
        lab.style.cssText = `left:${lx}px;top:${ly}px;width:${labelW}px;--lt:${labelW >= 200 ? 34 : 26}px;--c:${sec.ink};--ox:${left ? '100%' : '0%'};text-align:${left ? 'right' : 'left'}`
        // The label names one item from the section (not the headline, which lifts on its own)
        const headText = wordsOf(sec.node.querySelector('h2, h1')).toLowerCase()
        const item = sec.items.find((it) => !headText.includes(it.text.toLowerCase()) && !it.text.toLowerCase().includes(headText || '\u0000'))
        if (item) sec.labelTarget = landing(sec.side, item, W)
        lab.innerHTML = `<span class="fly-label-k">${esc((sec.kicker.split('·')[1] || sec.kicker).trim())}</span>${item ? `<span class="fly-label-t">${esc(item.text)}</span>` : ''}<span class="fly-label-d">${esc(sec.dek)}</span>`
        sec.labelEl = lab
        sec.anchor = { x: left ? lx + labelW + 12 : lx - 12, y: ly }
      }
      // The section's own headline lifts off the page: a copy takes its exact place, the original
      // fades out underneath, and the copy stands up into the air. Only one headline shows at a time.
      const head = sec.i > 0 ? sec.node.querySelector('h2, h1') : null
      if (head && head.offsetParent) {
        const r = offsetIn(head, sheet)
        const pad = calm ? 8 : 14
        const t = el('div', 'fly-title', typeLayer)
        // Light headline type (set on a dark band) gets dark paper so it stays readable
        const rgb = (getComputedStyle(head).color.match(/\d+(\.\d+)?/g) || [0, 0, 0]).map(Number)
        const light = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 > 0.6
        const room = roomAround(r, head, sec)
        const edge = { t: Math.min(pad, room.t), b: Math.min(pad, room.b), l: Math.min(pad, room.l), r: Math.min(pad, room.r) }
        t.style.cssText = `left:${r.x - edge.l}px;top:${r.y - edge.t}px;width:${r.w + edge.l + edge.r}px;--pad:${edge.t}px ${edge.r}px ${edge.b}px ${edge.l}px;--c:${sec.ink};--lift:0${light ? ';--paper:#0e0e0c' : ''}`
        const layers = calm ? 2 : 4
        let edgesHtml = ''
        for (let k = layers; k >= 1; k--) edgesHtml += `<i class="fly-title-edge" style="--k:${k}"></i>`
        t.innerHTML = `<div class="fly-title-shadow"></div><div class="fly-title-lift">${edgesHtml}<div class="fly-title-paper"></div></div>`
        const copy = head.cloneNode(true)
        copy.removeAttribute('id')
        copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
        copy.style.margin = '0'
        // The original may already be faded from an earlier build: the copy must not inherit that
        copy.style.opacity = ''
        t.querySelector('.fly-title-paper').appendChild(copy)
        sec.titleEl = t
        sec.rise = { r, room, edge, far: calm ? 70 : 150, stand: 0.88 }
        sec.headEl = head
        hoverTilt(t, `${sectionName(sec)}:title`)
      }
      // Photo lift: the section's biggest photo rises off the paper (text blocks stay flat)
      // as each one reaches the middle of the view, then settle back.
      sec.features = []
      // Every picture on this part of the page, lifted or not: the strings are cut out around them
      sec.photos = calm ? [] : [...sec.node.querySelectorAll('img, .fc')].map((n) => offsetIn(n.closest('.fc-wrap, .photo-frame, figure, button') || n.parentElement, sheet)).filter((q) => q.w > 70 && q.h > 70 && q.w < W * 0.8)
      if (sec.i > 0) {
        const picked = []
        const imgs = [...sec.node.querySelectorAll('img')]
          .filter((img) => !img.closest('[data-fly-flat]'))
          .map((img) => {
            const box = img.closest('figure') || (img.parentElement && img.parentElement.offsetWidth <= img.offsetWidth + 24 ? img.parentElement : img)
            return { n: box, r: offsetIn(box, sheet) }
          })
          .filter((c) => c.r.w * c.r.h > 36000 && c.r.w < W * 0.7 && c.r.h < 700)
          .sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h)
        if (imgs[0]) picked.push({ ...imgs[0], kind: 'photo' })
        for (const f of picked) {
          const wrap = el('div', `fly-feature fly-feature-${f.kind}`, typeLayer)
          wrap.style.cssText = `left:${f.r.x}px;top:${f.r.y}px;width:${f.r.w}px;height:${f.r.h}px;--c:${sec.ink};--lift:0;--sx:${left ? -1 : 1}`
          wrap.innerHTML = '<div class="fly-feature-shadow"></div><div class="fly-feature-lift"></div>'
          const copy = f.n.cloneNode(true)
          copy.removeAttribute('id')
          copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
          copy.querySelectorAll('a, button, input, select, textarea, [tabindex]').forEach((n) => n.setAttribute('tabindex', '-1'))
          copy.style.margin = '0'
          copy.style.width = f.r.w + 'px'
          copy.style.height = f.r.h + 'px'
          copy.style.opacity = '1'
          wrap.lastChild.appendChild(copy)
          const rim = 6
          sec.features.push({ wrap, orig: f.n, y: f.r.y, h: f.r.h, r: f.r, sx: left ? -1 : 1, lift: -1, rise: { r: f.r, room: roomAround(f.r, f.n, sec), edge: { t: rim, b: rim, l: rim, r: rim }, far: 110, stand: 0.38, turn: ((left ? -1 : 1) * 6 * Math.PI) / 180 } })
          hoverTilt(wrap, `${sectionName(sec)}:${f.kind}`)
        }
      }
    })
  }

  /* ── Three.js world ──────────────────────────────────────── */
  // Wires cross the opaque sheet, so they draw on a clear canvas above the stage
  const wireCanvas = el('canvas', 'fly-wires')
  wireCanvas.setAttribute('aria-hidden', 'true')
  root.insertBefore(wireCanvas, stage.nextSibling)
  let wireRenderer = null
  let renderer, scene, camera, rollG, outer, mid, inner
  let blueprint = null // the grid and the outlined objects, see blueprint.js
  let props = []
  let strung = null
  let wires = []
  let wireMat = null
  const bg = new THREE.Color('#14130f') // behind the table, always the table's colour where you are
  const WIRE_PTS = 44

  function disposeTree(o) {
    o.traverse?.((c) => {
      c.geometry?.dispose()
    })
  }

  function buildWorld() {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ canvas: worldCanvas, antialias: window.devicePixelRatio < 2, alpha: false, powerPreference: 'high-performance' })
      scene = new THREE.Scene()
      camera = new THREE.PerspectiveCamera(50, 1, 10, 30000)
      rollG = new THREE.Group()
      outer = new THREE.Group()
      mid = new THREE.Group()
      inner = new THREE.Group()
      rollG.add(outer)
      outer.add(mid)
      mid.add(inner)
      scene.add(rollG)
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, state.calm ? 1.5 : 1.75))
    renderer.setSize(state.vw, state.vh, false)
    if (!wireRenderer) {
      try {
        wireRenderer = new THREE.WebGLRenderer({ canvas: wireCanvas, antialias: true, alpha: true, premultipliedAlpha: true })
        wireRenderer.setClearColor(0x000000, 0)
      } catch (err) {
        console.warn('[flyover] wire layer unavailable', err)
      }
    }
    wireRenderer?.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    wireRenderer?.setSize(state.vw, state.vh, false)
    camera.fov = (2 * Math.atan(state.vh / 2 / state.P) * 180) / Math.PI
    camera.aspect = state.vw / state.vh
    camera.position.set(0, 0, state.P)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    scene.background = bg

    const { calm } = state
    buildObjects()

    if (strung) {
      inner.remove(strung)
      disposeTree(strung)
    }
    strung = new THREE.Group()
    inner.add(strung)
    wires = []
    // On phones the paper fills the screen, so there is no room for strings beside it
    if (calm) return
    // Strings: one leader from the floating label, and a fan from the object's turntable, each to a page item.
    // They shoot out and catch when the item reaches the middle of the view, and let go as it leaves.
    wireMat = new THREE.LineBasicMaterial({ color: new THREE.Color(CREAM), transparent: true, opacity: 0.8 })
    const dotMat = new THREE.PointsMaterial({ color: new THREE.Color(CREAM), size: 7, sizeAttenuation: false, transparent: true, opacity: 0.95 })
    state.sections.forEach((sec) => {
      if (!sec.anchor || !sec.targets.length) return
      const group = new THREE.Group()
      const defs = [{ from: 'label', t: 0 }]
      if (sec.hub) sec.targets.forEach((_, k) => defs.push({ from: 'hub', t: k }))
      const strings = defs.map((d, i) => {
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WIRE_PTS * 3), 3))
        geo.setDrawRange(0, 0)
        const ln = new THREE.Line(geo, wireMat)
        ln.frustumCulled = false
        ln.layers.set(1)
        group.add(ln)
        return { ...d, ln, p: 0, v: 0, on: false, seed: i * 1.37 }
      })
      const dotGeo = new THREE.BufferGeometry()
      dotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(strings.length * 2 * 3), 3))
      const dots = new THREE.Points(dotGeo, dotMat)
      dots.frustumCulled = false
      dots.layers.set(1)
      group.add(dots)
      group.visible = false
      strung.add(group)
      wires.push({ sec, group, strings, dots })
    })
  }

  /** One outlined object for each part of the paper: beside it on a computer, in the gap above it on a phone. */
  function buildObjects() {
    const { W, H, vw, vh, P, calm, sections, gaps } = state
    const gapH = gaps[0]?.height || 250
    if (!blueprint) {
      blueprint = createBlueprint(THREE, { paper: new THREE.Color(CREAM) })
      inner.add(blueprint.grid)
    }
    blueprint.layout({
      W, H, vh, P,
      // Phones: one ink runs into the next inside the gap. Computers: around the line between two sections.
      inks: sections.map((q) => ({ ink: q.ink, table: q.table, from: calm && q.i ? q.top - gapH * 0.5 : q.top })),
      blend: calm ? gapH * 0.4 : vh * 0.3,
      width: vw, height: vh, pxRatio: renderer.getPixelRatio(),
    })
    for (const p of props) {
      inner.remove(p.obj.group)
      p.obj.free()
    }
    props = []
    const put = (kind, scale, rest) => {
      const obj = blueprint.place(kind, scale)
      inner.add(obj.group)
      props.push({ obj, scale, ...rest })
      return props[props.length - 1]
    }
    if (calm) {
      for (const g of gaps) if (g.scene) put(g.scene, Math.min(0.86, g.height / 318), { x: W / 2, y: g.top + g.height * 0.52, z: 0, gap: g })
      return
    }
    for (const sec of sections) {
      sec.hub = null
      if (!sec.scene) continue
      // It glides down beside its section while you read, and stops at the section's end
      const lo = sec.top + Math.min(vh * 0.52, sec.height * 0.6)
      sec.hub = put(sec.scene, clamp(state.margin(90) / 400, 0.34, 1), { x: 0, y: lo, z: 90, sec, lo, hi: Math.max(lo, sec.top + sec.height - vh * 0.16) })
    }
  }

  const INK_NOW = new THREE.Color()
  const PAPER = new THREE.Color(CREAM)
  function updateObjects(g, t, dt) {
    const { vw, vh, W, P, still, calm } = state
    const mid = state.s + vh * 0.5
    const lean = (state.tilt * Math.PI) / 180
    const arrive = still ? 1 : smooth(t / 1.6) // the first drawing is made while you watch
    for (const p of props) {
      let drawn, open, q, show
      let above = 0 // how far up the screen it stands, as an angle, so we always look down on it a little
      if (calm) {
        // Up from the bottom of the screen: drawn first, then put together by the time it is in the middle
        const rise = (state.s + vh - p.gap.top) / vh
        drawn = smooth((rise - 0.04) / 0.36)
        open = 1 - smooth((rise - 0.16) / 0.42)
        q = clamp(rise / 1.25, 0, 1)
        show = rise > -0.2 && rise < 1.6 ? 1 : 0
        // It starts in the ink of the page you are leaving and turns into the next one as it rises
        if (show) blueprint.inkAt(lerp(p.gap.top - 30, p.gap.top + p.gap.height + 30, smooth((rise - 0.24) / 0.3)), p.obj.colour)
        if (show) blueprint.tableAt(p.gap.top + p.gap.height / 2, p.obj.ground)
      } else {
        const { sec } = p
        const into = mid - sec.top
        const past = into - sec.height
        drawn = smooth((into + vh * 0.6) / (vh * 0.75)) * (1 - smooth((past - vh * 0.1) / (vh * 0.5)))
        open = 1 - smooth((into + vh * 0.4) / (vh * 0.85))
        q = clamp(into / Math.max(1, sec.height), 0, 1)
        show = smooth((into + vh * 2.4) / (vh * 0.9)) * (1 - smooth((past - vh * 1.1) / (vh * 0.4)))
        const want = clamp(mid, p.lo, p.hi)
        p.y = still ? want : lerp(p.y, want, 1 - Math.exp(-dt * 3))
        // Fill the margin that is really free at this depth: it widens toward the far end of the paper
        const far = P + g.pull - p.z * Math.cos(lean) + (mid - p.y) * Math.sin(lean)
        const free = (vw / 2) * (far / P) - W / 2 + (sec.side === 'left' ? g.dx : -g.dx)
        p.scale = clamp(free / 400, 0.34, 1)
        p.x = sec.side === 'left' ? -free * 0.46 : W + free * 0.46
        p.obj.group.scale.setScalar(p.scale)
        above = Math.atan2((mid - p.y) * Math.cos(lean), far)
        // Arrives in the last section's ink, then keeps its own
        if (show > 0.01) blueprint.inkAt(clamp(mid, sec.top - vh * 0.3, sec.top + Math.max(vh * 0.3, sec.height - vh * 0.3)), p.obj.colour)
        if (show > 0.01) blueprint.tableAt(p.y, p.obj.ground)
      }
      if (still) [drawn, open] = [1, 0]
      const bob = still ? 0 : Math.sin(t * 0.7 + p.z + p.obj.phase) * 3 * p.scale
      p.obj.group.position.set(p.x, -p.y + bob, p.z)
      p.obj.pose({
        drawn: drawn * arrive, open, show, q,
        // Stands up straight however far the paper leans, and turns a little as you scroll
        rx: lean + above,
        ry: (q - 0.5) * 0.7 + (still ? 0 : Math.sin(t * 0.4 + p.obj.phase) * 0.04),
        rz: 0,
      })
      if (!show) p.obj.group.visible = false
    }
    blueprint.inkAt(mid, INK_NOW)
    blueprint.tableAt(mid, bg)
    if (wireMat) wireMat.color.copy(PAPER).lerp(INK_NOW, 0.35)
    blueprint.light(mid, state.pulse)
  }

  /* ── Frame ───────────────────────────────────────────────── */
  function geometry() {
    const { s, vh, W, H } = state
    const intro = vh * 0.9
    const outro = vh * 0.9
    const maxS = Math.max(1, H - vh)
    const on = state.enabled3d && !state.still
    const f = on ? ease(clamp(s / intro, 0, 1)) * ease(clamp((maxS - s) / outro, 0, 1)) : 0
    state.tiltF = f
    // Speed adds lean and a little roll; the camera drifts side to side as it flies
    const v = state.vel
    const lean = clamp(v * 0.0035, -5, 7)
    // Phones: the paper lies flat at full size while you read, and leans back only while you scroll
    const m = state.calm ? state.motion : 1
    state.tilt = (state.tiltMax + lean) * f * m
    const pull = (state.pullMax + Math.min(160, Math.abs(v) * 0.08)) * f * m
    const roll = (Math.sin(s / 2600) * (state.calm ? 1 : 2.2) + clamp(v * 0.0007, -1.4, 1.4)) * f * m
    const dx = Math.sin(s / 3400 + 0.6) * W * (state.calm ? 0.04 : 0.035) * f * m
    const R = vh / 2
    return { tilt: state.tilt, pull, roll, dx, R, W }
  }

  function applyCss(g) {
    const { s } = state
    // First translate: from the plate's CSS box (left: 50% - W/2, top: 0) to the view centre
    const move = `translate3d(${g.W / 2}px,${state.vh / 2}px,0) rotateZ(${g.roll}deg) translate3d(${-g.W / 2 + g.dx}px,0,${-g.pull}px) rotateX(${g.tilt}deg) translate3d(0,${-(s + g.R)}px,0)`
    for (const n of plates) n.style.transform = move
    // Scope the per-frame vars to small layers so the big sheet never restyles
    const tilt = g.tilt.toFixed(2) + 'deg'
    const tf = state.tiltF.toFixed(3)
    if (tilt !== state.lastTilt) {
      typeLayer.style.setProperty('--tilt', tilt)
      state.lastTilt = tilt
    }
    if (tf !== state.lastTf) {
      for (const n of [bed, typeLayer, glow]) n.style.setProperty('--tf', tf)
      state.lastTf = tf
    }
  }

  /** How far a section's title and label have risen (0 on the page, 1 in the air). */
  function liftFor(sec) {
    const d = sec.top - (state.s + state.vh * 0.5)
    const vh = state.vh
    const rise = smooth((vh * 0.95 - d) / (vh * 0.6))
    const settle = smooth((-d - sec.height - vh * 0.4) / (vh * 0.9))
    return rise * (1 - settle)
  }

  /** Lift for one element: rises as it nears the middle of the view, settles after it passes. */
  function liftAt(y, h) {
    const d = y - (state.s + state.vh * 0.5)
    const vh = state.vh
    return smooth((vh * 0.55 - d) / (vh * 0.35)) * (1 - smooth((-d - h - vh * 0.15) / (vh * 0.4)))
  }

  /**
   * Where a raised copy goes. It comes straight toward the eye, so it stays over its own place on
   * the page, and it stands up a little. Both make it look bigger, so it only rises as far as the
   * free space around it allows: a raised title or photo never covers the print next to it.
   */
  function poseRaised(wrap, rise, lift, g) {
    const { r, room, edge, far, stand, turn = 0 } = rise
    const back = state.P + g.pull
    const lean = (g.tilt * Math.PI) / 180
    const ex = state.W / 2 - g.dx
    const ey = state.s + g.R + back * Math.sin(lean)
    const ez = back * Math.cos(lean)
    const hw = (r.w + edge.l + edge.r) / 2
    const hh = (r.h + edge.t + edge.b) / 2
    const mx = r.x + r.w / 2
    const my = r.y + r.h / 2
    // Raised by k, over the page point (cx, cy): its own centre, and how far its shadow from the eye reaches on the page
    const put = (k, cx, cy) => {
      const t = (far * k) / Math.hypot(ex - cx, ey - cy, ez)
      const at = [cx + (ex - cx) * t, cy + (ey - cy) * t, 1 + ez * t]
      const a = lean * stand * k
      const b = turn * k
      const reach = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 }
      for (const [sx, sy] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) {
        // The same turns as the CSS: rotateX(-a) rotateY(b)
        const z0 = -sx * Math.sin(b)
        const x = at[0] + sx * Math.cos(b)
        const y = at[1] + sy * Math.cos(a) + z0 * Math.sin(a)
        const z = at[2] - sy * Math.sin(a) + z0 * Math.cos(a)
        const q = ez / Math.max(1, ez - z)
        const px = ex + (x - ex) * q
        const py = ey + (y - ey) * q
        reach.l = Math.min(reach.l, px)
        reach.r = Math.max(reach.r, px)
        reach.t = Math.min(reach.t, py)
        reach.b = Math.max(reach.b, py)
      }
      return { at, l: r.x - reach.l, r: reach.r - r.x - r.w, t: r.y - reach.t, b: reach.b - r.y - r.h }
    }
    const fits = (k) => {
      const p = put(k, mx, my)
      return p.l + p.r <= room.l + room.r + 0.5 && p.t + p.b <= room.t + room.b + 0.5
    }
    let k = lift
    if (!fits(k)) {
      let [lo, hi] = [0, k]
      for (let i = 0; i < 9; i++) {
        const m = (lo + hi) / 2
        if (fits(m)) lo = m
        else hi = m
      }
      k = lo
    }
    // Slide it toward the freer side, so each side gets its fair share of the space
    const p0 = put(k, mx, my)
    const share = (one, other, free, freeOther) => (free + freeOther > 0 ? ((one + other) * free) / (free + freeOther) : one)
    const { at } = put(k, mx + p0.l - share(p0.l, p0.r, room.l, room.r), my + p0.t - share(p0.t, p0.b, room.t, room.b))
    rise.at = [at[0] - r.x - (r.w + edge.r - edge.l) / 2, at[1] - r.y - (r.h + edge.b - edge.t) / 2, at[2]]
    rise.up = g.tilt * stand * k
    rise.k = k
    wrap.style.setProperty('--at', rise.at.map((v) => v.toFixed(1) + 'px').join(','))
    wrap.style.setProperty('--up', -rise.up.toFixed(2) + 'deg')
    wrap.style.setProperty('--turn', k.toFixed(3))
  }

  function updateLifts(g) {
    // The original's fade also depends on tiltF, so a change in either one must update it
    const tf = state.tiltF
    for (const sec of state.sections) {
      for (const f of sec.features || []) {
        const l = tf > 0.001 ? liftAt(f.y, f.h) : 0
        if (l > 0.002) poseRaised(f.wrap, f.rise, l, g)
        if (Math.abs(l - f.lift) < 0.003 && Math.abs(tf - (f.tf ?? -1)) < 0.003) continue
        f.lift = l
        f.tf = tf
        f.wrap.style.setProperty('--lift', l.toFixed(3))
        setUp(f.wrap, l > 0.5)
        f.orig.style.opacity = l > 0.002 ? String(1 - Math.min(1, l * 4) * state.tiltF) : ''
      }
      const l = tf > 0.001 ? liftFor(sec) : 0
      sec.liftNow = l
      if (l > 0.002 && sec.rise) poseRaised(sec.titleEl, sec.rise, l, g)
      if (Math.abs(l - sec.lift) < 0.003 && Math.abs(tf - (sec.tf ?? -1)) < 0.003) continue
      sec.lift = l
      sec.tf = tf
      const v = l.toFixed(3)
      sec.titleEl?.style.setProperty('--lift', v)
      if (sec.titleEl) setUp(sec.titleEl, l > 0.5)
      if (sec.headEl) sec.headEl.style.opacity = l > 0.002 ? String(1 - Math.min(1, l * 4) * state.tiltF) : ''

      sec.labelEl?.style.setProperty('--lift', v)
    }
  }

  // Strings pass behind photos: cut each photo's on-screen shape out of the string layer
  const HV = new THREE.Vector3()
  let lastClip = ''
  function cutPhotoHoles() {
    const { vw, vh, s } = state
    inner.updateWorldMatrix(true, false)
    camera.updateMatrixWorld()
    const rad = Math.PI / 180
    let path = ''
    const hole = (pts, grow) => {
      const cx = pts.reduce((q, p) => q + p[0], 0) / 4
      const cy = pts.reduce((q, p) => q + p[1], 0) / 4
      if (Math.max(...pts.map((p) => p[0])) < 0 || Math.min(...pts.map((p) => p[0])) > vw || Math.max(...pts.map((p) => p[1])) < 0 || Math.min(...pts.map((p) => p[1])) > vh) return
      path += ' M' + pts.map((p) => {
        const d = Math.hypot(p[0] - cx, p[1] - cy) || 1
        return `${(p[0] + (p[0] - cx) / d * grow).toFixed(1)} ${(p[1] + (p[1] - cy) / d * grow).toFixed(1)}`
      }).join(' L') + 'Z'
    }
    const onScreen = (x, y, z) => {
      HV.set(x, -y, z).applyMatrix4(inner.matrixWorld).project(camera)
      return HV.z > 1 || HV.z < -1 ? null : [(HV.x + 1) / 2 * vw, (1 - HV.y) / 2 * vh]
    }
    for (const sec of state.sections) {
      // Pictures that stay flat on the paper, one hole each; holes must not overlap, so lifted ones are left out
      for (const q of sec.photos || []) {
        if (q.y > s + vh * 2 || q.y + q.h < s - vh * 1.5) continue
        if (sec.features.some((f) => f.r.x < q.x + q.w && q.x < f.r.x + f.r.w && f.r.y < q.y + q.h && q.y < f.r.y + f.r.h)) continue
        const pts = [onScreen(q.x, q.y, 1), onScreen(q.x + q.w, q.y, 1), onScreen(q.x + q.w, q.y + q.h, 1), onScreen(q.x, q.y + q.h, 1)]
        if (pts.every(Boolean)) hole(pts, 1)
      }
      if (!sec.features || sec.top > s + vh * 3 || sec.top + sec.height < s - vh * 2) continue
      for (const f of sec.features) {
        const r = f.r
        const up = f.lift > 0.002 && f.rise.at
        const [ax, ay, az] = up || [0, 0, 1]
        const a = up ? -f.rise.up * rad : 0
        const b = up ? f.sx * f.rise.k * 6 * rad : 0
        const pts = []
        let bad = false
        for (const [dx, dy] of [[-r.w / 2, -r.h / 2], [r.w / 2, -r.h / 2], [r.w / 2, r.h / 2], [-r.w / 2, r.h / 2]]) {
          const x1 = dx * Math.cos(b)
          const z1 = -dx * Math.sin(b)
          const y2 = dy * Math.cos(a) - z1 * Math.sin(a)
          const z2 = dy * Math.sin(a) + z1 * Math.cos(a) + az
          HV.set(r.x + r.w / 2 + ax + x1, -(r.y + r.h / 2 + ay + y2), z2).applyMatrix4(inner.matrixWorld).project(camera)
          if (HV.z > 1 || HV.z < -1) { bad = true; break }
          pts.push([(HV.x + 1) / 2 * vw, (1 - HV.y) / 2 * vh])
        }
        if (!bad) hole(pts, 10)
      }
    }
    const clip = path ? `path(evenodd, "M0 0H${vw}V${vh}H0Z${path}")` : 'none'
    if (clip !== lastClip) {
      wireCanvas.style.clipPath = clip
      lastClip = clip
    }
  }

  const PIN = new THREE.Vector3()
  const P0 = new THREE.Vector3()
  const P1 = new THREE.Vector3()
  const P2 = new THREE.Vector3()
  const P3 = new THREE.Vector3()
  // Spring for the strings: under-damped, so they overshoot and bounce when they catch or let go
  const SPRING_K = 70
  const SPRING_C = 7.5
  function updateWires(t, dt) {
    const v = state.vel
    const pivot = state.s + state.vh * 0.5
    const vh = state.vh
    const live = state.tiltF > 0.3
    for (const w of wires) {
      const sec = w.sec
      const lift = sec.liftNow || 0
      const near = Math.abs(sec.top - state.s) < vh * 4 + sec.height
      // Decide which strings hold on: an item catches while it sits in the main part of the view
      let any = false
      for (const st of w.strings) {
        const tg = st.from === 'label' && sec.labelTarget ? sec.labelTarget : sec.targets[st.t]
        const dy = tg.y - pivot
        const inside = st.on ? dy > -vh * 0.95 && dy < vh * 0.62 : dy > -vh * 0.78 && dy < vh * 0.5
        st.on = live && near && lift > 0.15 && inside
        // Integrate in small steps so the bounce is the same at any frame rate
        let rem = state.still ? 0 : dt
        if (state.still) {
          st.p = st.on ? 1 : 0
          st.v = 0
        }
        while (rem > 0) {
          const h = Math.min(rem, 1 / 120)
          const a = SPRING_K * ((st.on ? 1 : 0) - st.p) - SPRING_C * st.v
          st.v += a * h
          st.p += st.v * h
          rem -= h
        }
        if (st.p > 0.01 || st.on) any = true
      }
      w.group.visible = any
      if (!any) continue
      const left = sec.side === 'left'
      const dir = left ? 1 : -1
      const hub = sec.hub
      if (hub) {
        // All strings leave from one pin, where the turntable's centre line meets the margin
        hub.obj.group.updateMatrix()
        PIN.set(dir * (hub.obj.base === null ? 96 : 200), hub.obj.base ?? 0, 0).applyMatrix4(hub.obj.group.matrix)
      }
      const dpos = w.dots.geometry.attributes.position.array
      w.strings.forEach((st, i) => {
        const tg = st.from === 'label' && sec.labelTarget ? sec.labelTarget : sec.targets[st.t]
        if (st.from === 'label') {
          P0.set(sec.anchor.x, -sec.anchor.y, LABEL_Z * lift)
        } else if (hub) {
          P0.copy(PIN)
        } else {
          P0.set(sec.anchor.x, -sec.anchor.y, 120)
        }
        P3.set(tg.x, -tg.y, 1)
        const f = clamp(st.p, 0, 1)
        // Overshoot and speed bend the string, so it whips and settles
        const over = st.p - f
        const bend = clamp(st.v * 22 + over * 320, -220, 220)
        const sway = Math.sin(t * 0.9 + st.seed) * 10 + clamp(v * 0.04, -50, 50) * Math.sin(st.seed * 2.1 + 0.5)
        if (st.from === 'label') {
          // Leader: straight out of the label, then down onto the item like a callout
          P1.set(P0.x + dir * 160, P0.y + sway * 0.3, P0.z * 0.9 + bend * 0.3)
          P2.set(P3.x - dir * 50, P3.y + sway * 0.3, 40 + bend * 0.5)
        } else {
          const span = Math.abs(P3.x - P0.x)
          P1.set(P0.x + dir * span * 0.35, P0.y + (P3.y - P0.y) * 0.15 + sway, P0.z + 60 + bend)
          P2.set(P3.x - dir * Math.min(120, span * 0.25), P3.y + 20 - sway * 0.5 + bend * 0.4, 70 + bend * 0.6)
        }
        const pos = st.ln.geometry.attributes.position.array
        const n = Math.max(2, Math.ceil(f * WIRE_PTS))
        // The string grows from its origin: sample only the part that has shot out so far
        for (let k = 0; k < n; k++) {
          const u = (k / (n - 1)) * f
          const a = (1 - u) ** 3
          const b = 3 * (1 - u) ** 2 * u
          const c = 3 * (1 - u) * u * u
          const d = u * u * u
          pos[k * 3] = a * P0.x + b * P1.x + c * P2.x + d * P3.x
          pos[k * 3 + 1] = a * P0.y + b * P1.y + c * P2.y + d * P3.y
          pos[k * 3 + 2] = a * P0.z + b * P1.z + c * P2.z + d * P3.z
        }
        st.ln.geometry.attributes.position.needsUpdate = true
        st.ln.geometry.setDrawRange(0, f > 0.01 ? n : 0)
        // Dots: one where the string leaves, one where it lands (shown once it has caught)
        const j = i * 6
        dpos[j] = P0.x
        dpos[j + 1] = P0.y
        dpos[j + 2] = f > 0.01 ? P0.z : -1e5
        const caught = st.p > 0.9
        dpos[j + 3] = P3.x
        dpos[j + 4] = P3.y
        dpos[j + 5] = caught ? 2 : -1e5
      })
      w.dots.geometry.attributes.position.needsUpdate = true
    }
  }

  function applyThree(g, t, dt) {
    if (!renderer) return
    rollG.rotation.z = (-g.roll * Math.PI) / 180
    outer.position.set(-g.W / 2 + g.dx, 0, -g.pull)
    mid.rotation.x = (-g.tilt * Math.PI) / 180
    inner.position.y = state.s + g.R
    updateObjects(g, t, dt)
    updateWires(t, dt)
    if (wireRenderer) cutPhotoHoles()
    camera.layers.set(0)
    renderer.render(scene, camera)
    if (wireRenderer) {
      const sceneBg = scene.background
      scene.background = null
      camera.layers.set(1)
      wireRenderer.render(scene, camera)
      camera.layers.set(0)
      scene.background = sceneBg
    }
  }

  // A section counts as read only if it stays in view, so fast scrolling past it doesn't count
  const SECTION_DWELL = 2000
  let sectionT = 0
  function sectionName(sec) {
    return sec.title || sec.kicker || `p${sec.page}`
  }

  function updateSection() {
    const y = state.s + state.vh * 0.5
    let idx = 0
    for (const sec of state.sections) if (sec.top <= y) idx = sec.i
    if (idx !== state.active && state.sections[idx]) {
      if (state.active !== -1) state.pulse = 1
      state.active = idx
      const sec = state.sections[idx]
      // The tilted sheet breaks position checks from outside, so SectionTracker reads the section from here
      root.dataset.activeSection = sec.node.dataset.section || 'front-page'
      clearTimeout(sectionT)
      const name = sectionName(sec)
      sectionT = setTimeout(() => onEvent('flyover_section', { section: name }, `flyover_section:${name}`), SECTION_DWELL)
      // Page number and name, like a running head. The colophon has no page number.
      const total = new Set(state.sections.filter((x) => /P\.\d+/.test(x.kicker)).map((x) => x.page)).size
      hudDepth.textContent = /P\.\d+/.test(sec.kicker) ? `P.${sec.page} / ${total}` : ''
      hudSection.textContent = sec.title || sec.kicker || 'Front page'
      root.style.setProperty('--chapter', sec.ink)
      const [r, gg, b] = hexToRgb(sec.ink.startsWith('#') ? sec.ink : SEPIA)
      root.style.setProperty('--chapter-rgb', `${r},${gg},${b}`)
    }
  }

  function frame(now) {
    state.raf = requestAnimationFrame(frame)
    const dt = Math.min(0.1, (now - state.last) / 1000)
    state.last = now
    state.fps = lerp(state.fps, 1 / Math.max(dt, 1e-3), 0.05)
    state.target = window.scrollY
    const k = state.still ? 1 : 1 - Math.pow(0.0009, dt)
    const prev = state.s
    state.s = lerp(state.s, state.target, k)
    if (Math.abs(state.s - state.target) < 0.05) state.s = state.target
    state.vel = lerp(state.vel, (state.s - prev) / Math.max(dt, 1e-3), 0.12)
    state.motion = lerp(state.motion, smooth(Math.abs(state.vel) / 900), 1 - Math.exp(-dt * 5))
    const g = geometry()
    applyCss(g)
    updateSection()
    updateLifts(g)
    // A short brightening of the grid as each section starts; the colours themselves follow the scroll
    state.pulse = Math.max(0, state.pulse - dt * 1.1)
    applyThree(g, (now - state.t0) / 1000, dt)
    if (state.curl) curlFrame(g)
    progress.style.transform = `scaleX(${clamp(state.s / Math.max(1, state.H - state.vh), 0, 1)})`
  }

  /* ── Keyboard + anchors: keep focus in view ──────────────── */
  function scrollToSheetY(y, smoothScroll = true) {
    window.scrollTo({ top: clamp(y, 0, state.H), behavior: smoothScroll && !state.still ? 'smooth' : 'auto' })
  }
  function onFocusIn(e) {
    const t = e.target
    if (!sheet.contains(t)) return
    stage.scrollTop = 0
    stage.scrollLeft = 0
    const { y } = offsetIn(t, sheet)
    if (y < state.s + 80 || y > state.s + state.vh - 120) scrollToSheetY(y - state.vh * 0.4, false)
  }
  function onClick(e) {
    // Any "#section" link on the page (the sheet, the sticky header, the phone menu)
    const a = e.target.closest && e.target.closest('a[href^="#"]')
    if (!a) return
    let target = null
    try { target = sheet.querySelector(a.getAttribute('href')) } catch { return }
    if (!target) return
    e.preventDefault()
    scrollToSheetY(offsetIn(target, sheet).y - 40)
  }

  /* ── Curl (HTML-in-Canvas) ───────────────────────────────── */
  let curl = null

  function enableCurl() {
    try {
      const c = document.createElement('canvas')
      c.className = 'fly-curl'
      c.setAttribute('layoutsubtree', '')
      c.setAttribute('content', 'drawable')
      const win = document.createElement('div')
      win.className = 'fly-curl-win'
      win.setAttribute('drawable', '')
      c.appendChild(win)
      root.insertBefore(c, stage)
      const gl = c.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: true })
      if (!gl) throw new Error('No WebGL2')
      const vs = `#version 300 es
        in vec2 aUV;
        uniform float uW, uL, uTop, uPivot, uTilt, uBend, uRad, uMaxBend, uPull, uP, uVW, uVH, uDx, uRoll;
        out vec2 vUV; out float vShade;
        void main(){
          float x = aUV.x * uW;
          float y = uTop + aUV.y * uL;
          float t = y - uPivot;
          float ly = t; float lz = 0.0; float sh = 0.0;
          float a = -t - uBend;
          if (a > 0.0) {
            float ab = uRad * uMaxBend;
            if (a < ab) { float ph = a / uRad; ly = -uBend - uRad * sin(ph); lz = uRad * (1.0 - cos(ph)); sh = ph / max(uMaxBend, 1e-3); }
            else { float rem = a - ab; ly = -uBend - uRad * sin(uMaxBend) - rem * cos(uMaxBend); lz = uRad * (1.0 - cos(uMaxBend)) + rem * sin(uMaxBend); sh = 1.0; }
          }
          float c = cos(uTilt), s = sin(uTilt);
          float wy = ly * c - lz * s;
          float wz = ly * s + lz * c - uPull;
          float wx0 = x - uW * 0.5 + uDx;
          float rc = cos(uRoll), rs = sin(uRoll);
          float wx = wx0 * rc - wy * rs;
          wy = wx0 * rs + wy * rc;
          gl_Position = vec4(wx * uP / (uVW * 0.5), -wy * uP / (uVH * 0.5), 0.0, uP - wz);
          vUV = aUV; vShade = sh;
        }`
      const fs = `#version 300 es
        precision highp float;
        in vec2 vUV; in float vShade;
        uniform sampler2D uTex;
        out vec4 o;
        void main(){
          vec4 c = texture(uTex, vUV);
          float crease = sin(clamp(vShade, 0.0, 1.0) * 3.14159);
          c.rgb *= 1.0 - 0.18 * crease;
          o = c;
        }`
      const sh = (type, src) => {
        const s = gl.createShader(type)
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
        return s
      }
      const prog = gl.createProgram()
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs))
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
      // Strip mesh: 2 columns x N rows
      const N = 160
      const uv = []
      for (let i = 0; i <= N; i++) uv.push(0, i / N, 1, i / N)
      const buf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, 'aUV')
      const vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      const U = {}
      for (const n of ['uW', 'uL', 'uTop', 'uPivot', 'uTilt', 'uBend', 'uRad', 'uMaxBend', 'uPull', 'uP', 'uVW', 'uVH', 'uDx', 'uRoll', 'uTex'])
        U[n] = gl.getUniformLocation(prog, n)

      // Move the live sheet into the canvas (stays in the a11y tree)
      const home = { parent: sheet.parentNode, next: sheet.nextSibling }
      win.appendChild(sheet)
      curl = { c, win, gl, prog, vao, tex, U, home, N, alloc: [0, 0], g: null, painted: false }
      const onPaint = () => {
        curl.painted = true
        curlDraw(true)
      }
      c.addEventListener('paint', onPaint)
      curl.onPaint = onPaint
      state.curl = true
      root.classList.add('fly-curling')
      btnCurl.setAttribute('aria-pressed', 'true')
      note('Lab mode: the paper is drawn live by Chrome and bent in WebGL. Links are not clickable in this mode yet.')
    } catch (err) {
      console.warn('[flyover] curl unavailable', err)
      disableCurl()
      note('Curl could not start in this browser, so the flat 3D sheet stays on.')
    }
  }

  function disableCurl() {
    if (curl) {
      try {
        curl.c.removeEventListener('paint', curl.onPaint)
        sheet.style.transform = ''
        curl.home.parent.insertBefore(sheet, curl.home.next)
        curl.c.remove()
      } catch (e) {
        console.warn(e)
      }
    }
    curl = null
    state.curl = false
    root.classList.remove('fly-curling')
    btnCurl.setAttribute('aria-pressed', 'false')
  }

  function curlFrame(g) {
    if (!curl) return
    const dpr = Math.min(window.devicePixelRatio, 2)
    const { vw, vh, W, s } = state
    if (curl.c.width !== Math.round(vw * dpr)) {
      curl.c.width = Math.round(vw * dpr)
      curl.c.height = Math.round(vh * dpr)
    }
    const back = Math.min(2600, vh * 2.2)
    const front = vh * 0.75
    const L = Math.round(back + front)
    const top = s + g.R - back
    curl.win.style.width = W + 'px'
    curl.win.style.height = L + 'px'
    sheet.style.transform = `translateY(${-top}px)`
    curl.g = { ...g, L, top }
    if (curl.c.requestPaint) curl.c.requestPaint()
    if (!curl.painted) curlDraw(true) // older builds without a paint event
  }

  function curlDraw(upload) {
    if (!curl || !curl.g) return
    const { gl, prog, vao, tex, U, win, c } = curl
    const g = curl.g
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      if (upload) {
        if (hicApi === 'v2') {
          const img = c.captureElementImage ? c.captureElementImage(win) : null
          const w = Math.ceil(img ? img.width : win.offsetWidth * window.devicePixelRatio)
          const h = Math.ceil(img ? img.height : win.offsetHeight * window.devicePixelRatio)
          if (curl.alloc[0] !== w || curl.alloc[1] !== h) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
            curl.alloc = [w, h]
          }
          gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, win)
        } else {
          gl.texElementImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, win)
        }
      }
      gl.viewport(0, 0, c.width, c.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(prog)
      gl.bindVertexArray(vao)
      const tilt = (g.tilt * Math.PI) / 180
      gl.uniform1f(U.uW, g.W)
      gl.uniform1f(U.uL, g.L)
      gl.uniform1f(U.uTop, g.top)
      gl.uniform1f(U.uPivot, state.s + g.R)
      gl.uniform1f(U.uTilt, tilt)
      gl.uniform1f(U.uBend, state.vh * 0.55)
      gl.uniform1f(U.uRad, state.vh * 0.7)
      gl.uniform1f(U.uMaxBend, tilt)
      gl.uniform1f(U.uPull, g.pull)
      gl.uniform1f(U.uP, state.P)
      gl.uniform1f(U.uVW, state.vw)
      gl.uniform1f(U.uVH, state.vh)
      gl.uniform1f(U.uDx, g.dx)
      gl.uniform1f(U.uRoll, (g.roll * Math.PI) / 180)
      gl.uniform1i(U.uTex, 0)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (curl.N + 1) * 2)
    } catch (err) {
      console.warn('[flyover] curl draw failed', err)
      disableCurl()
      note('Curl stopped: this Chrome build has a different version of the API. Back to the flat 3D sheet.')
    }
  }


  /* ── Wiring ──────────────────────────────────────────────── */
  function rebuild() {
    measure()
    buildBed()
    try {
      buildWorld()
    } catch (err) {
      console.warn('[flyover] WebGL world unavailable', err)
      root.classList.add('fly-noworld')
    }
    updateSection()
  }

  btn3d.addEventListener('click', () => {
    state.enabled3d = !state.enabled3d
    btn3d.setAttribute('aria-pressed', String(state.enabled3d))
    btn3d.textContent = state.enabled3d ? '3D on' : '3D off'
    if (!state.enabled3d && state.curl) disableCurl()
    const to = state.enabled3d ? 'on' : 'off'
    onEvent('flyover_3d_toggle', { to }, `flyover_3d_toggle:${to}`)
  })
  const onFlat = () => onEvent('flyover_read_flat')
  hud.querySelector('[data-act="flat"]').addEventListener('click', onFlat)
  btnCurl.addEventListener('click', () => {
    if (state.curl) {
      disableCurl()
      note('')
    } else {
      if (!state.enabled3d) btn3d.click()
      enableCurl()
    }
    const to = state.curl ? 'on' : 'off'
    onEvent('flyover_curl_toggle', { to }, `flyover_curl_toggle:${to}`)
  })

  let resizeT
  const onResize = () => {
    clearTimeout(resizeT)
    resizeT = setTimeout(rebuild, 120)
  }
  const ro = new ResizeObserver(onResize)
  ro.observe(sheet)
  window.addEventListener('resize', onResize)
  root.addEventListener('focusin', onFocusIn)
  document.addEventListener('click', onClick)
  const onReduced = () => {
    state.still = reduced.matches
  }
  reduced.addEventListener?.('change', onReduced)

  rebuild()
  state.raf = requestAnimationFrame(frame)
  onEvent('flyover_view', {
    mode: root.classList.contains('fly-noworld') ? 'no_webgl' : state.still ? 'reduced_motion' : state.calm ? '3d_mobile' : '3d',
    curl_supported: !!hicApi,
  })

  return {
    destroy() {
      cancelAnimationFrame(state.raf)
      clearTimeout(sectionT)
      disableCurl()
      ro.disconnect()
      window.removeEventListener('resize', onResize)
      root.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('click', onClick)
      reduced.removeEventListener?.('change', onReduced)
      hud.remove()
      glow.remove()
      progress.remove()
      bed.innerHTML = ''
      for (const sec of state.sections) {
        if (sec.headEl) sec.headEl.style.opacity = ''
        for (const f of sec.features || []) f.orig.style.opacity = ''
      }
      typeLayer.innerHTML = ''
      for (const n of plates) n.style.transform = ''
      blueprint?.dispose()
      renderer?.dispose()
      wireRenderer?.dispose()
      wireCanvas.remove()
      root.classList.remove('fly-ready')
    },
    get fps() {
      return state.fps
    },
  }
}
