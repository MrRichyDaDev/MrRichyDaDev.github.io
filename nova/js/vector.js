//--//Svg//--
const svgCache = new Map()

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

function lighten(hex, amt) {
  const c = rgb01(hex).map(v => Math.min(1, v + (1 - v) * amt))
  return '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}

function darken(hex, amt) {
  const c = rgb01(hex).map(v => v * (1 - amt))
  return '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}

function gradientDef(id, f) {
  const stops = f.stops.slice().sort((a, b) => a.pos - b.pos).map(s => `<stop offset="${s.pos}" stop-color="${s.color}" stop-opacity="${s.alpha}"/>`).join('')
  return `<linearGradient id="${id}" gradientUnits="objectBoundingBox" x1="0" y1="0.5" x2="1" y2="0.5" gradientTransform="rotate(${f.angle} 0.5 0.5)">${stops}</linearGradient>`
}

function gradientUrl(f) {
  const key = 'g' + JSON.stringify(f)
  if (svgCache.has(key)) return svgCache.get(key)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" preserveAspectRatio="none"><defs>${gradientDef('a', f)}</defs><rect width="1" height="1" fill="url(#a)"/></svg>`
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  svgCache.set(key, url)
  if (svgCache.size > 4000) svgCache.clear()
  return url
}

function iconBody(set, name) {
  const lib = window.NOVA_ICONS
  if (!lib || !lib[set]) return null
  const v = lib[set].icons[name]
  if (!v) return null
  return set === 'fluent' ? v[1] : v
}

function svgFor(n) {
  const v = n.vector
  if (v.kind === 'icon') {
    const body = iconBody(v.set, v.icon)
    if (!body) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="6" fill="#2a2a30"/><path d="M11 12a5 5 0 119 3c-1.5 1.2-3 2-3 4M16 23v.5" stroke="#777" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`
    if (v.set === 'fluent') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${body}</svg>`
    const clean = body.replace(/fill="[^"]*"/g, '')
    const c = v.tint || '#ffcc33'
    const outline = v.outline !== false ? `<g fill="${v.outlineColor || '#1d1630'}" stroke="${v.outlineColor || '#1d1630'}" stroke-width="${v.outlineWidth || 46}" stroke-linejoin="round">${clean}</g>` : ''
    const shine = v.shine !== false ? `<g fill="url(#s)" opacity=".55">${clean}</g>` : ''
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-36 -36 584 584"><defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lighten(c, 0.35)}"/><stop offset="1" stop-color="${darken(c, 0.12)}"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>${outline}<g fill="url(#c)">${clean}</g>${shine}</svg>`
  }
  const [vw, vh] = v.vb
  const f = n.fill
  let defs = ''
  let fill = 'none'
  if (f.type === 'solid') fill = `${f.color}" fill-opacity="${f.alpha}`
  if (f.type === 'gradient') {
    defs = gradientDef('f', f)
    fill = 'url(#f)'
  }
  const st = n.stroke
  const stroke = st.enabled && st.width > 0 ? ` stroke="${st.color}" stroke-opacity="${st.alpha}" stroke-width="${st.width}" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" preserveAspectRatio="none" overflow="visible"><defs>${defs}</defs><path d="${esc(v.d)}" fill="${fill}" fill-rule="${v.rule || 'nonzero'}"${stroke}/></svg>`
}

function svgUrl(n) {
  const svg = svgFor(n)
  const key = 's' + svg
  let url = svgCache.get(key)
  if (!url) {
    url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
    svgCache.set(key, url)
  }
  return url
}

//--//Shapes//--
function polygonPath(sides, w, h, star, ratio) {
  const pts = []
  const count = star ? sides * 2 : sides
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / count
    const r = star && i % 2 ? ratio : 1
    pts.push([w / 2 + Math.cos(a) * (w / 2) * r, h / 2 + Math.sin(a) * (h / 2) * r])
  }
  return 'M' + pts.map(p => p.map(v => Math.round(v * 100) / 100).join(' ')).join(' L') + ' Z'
}

function arrowPath(len, h, weight) {
  const mid = h / 2
  const head = Math.min(len * 0.45, Math.max(10, weight * 4))
  return `M0 ${mid} L${len} ${mid} M${len - head} ${mid - head * 0.6} L${len} ${mid} L${len - head} ${mid + head * 0.6}`
}

function makeVector(kind, extra) {
  const n = makeNode('vector', extra)
  n.vector = Object.assign({ kind, d: '', vb: [100, 100], sides: 5, ratio: 0.45, rule: 'nonzero' }, (extra && extra.vector) || {})
  return n
}

function refreshShapePath(n) {
  const v = n.vector
  if (v.shape === 'polygon') {
    v.vb = [100, 100]
    v.d = polygonPath(v.sides, 100, 100, false)
  }
  if (v.shape === 'star') {
    v.vb = [100, 100]
    v.d = polygonPath(v.sides, 100, 100, true, v.ratio)
  }
}

function createShapeAt(tool, rect, parentId) {
  const pp = parentId ? absPos(parentId) : { x: 0, y: 0 }
  if (tool === 'polygon' || tool === 'star') {
    const n = makeVector('path', { name: tool === 'star' ? 'Star' : 'Polygon' })
    n.vector.shape = tool
    n.vector.sides = tool === 'star' ? 5 : 3
    refreshShapePath(n)
    n.fill = { ...n.fill, type: 'solid', color: tool === 'star' ? '#ffcc33' : '#d9d9d9', alpha: 1 }
    Object.assign(n, { x: rect.x - pp.x, y: rect.y - pp.y, w: rect.w, h: rect.h })
    addNode(n, parentId, null)
    return n
  }
  return null
}

function createLine(p1, p2, parentId, arrow) {
  const len = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y))
  const angle = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI
  const cx = (p1.x + p2.x) / 2
  const cy = (p1.y + p2.y) / 2
  const pp = parentId ? absPos(parentId) : { x: 0, y: 0 }
  let n
  if (arrow) {
    const weight = 3
    const h = Math.max(16, weight * 6)
    n = makeVector('path', { name: 'Arrow' })
    n.vector.vb = [Math.round(len), h]
    n.vector.d = arrowPath(Math.round(len), h, weight)
    n.vector.shape = 'arrow'
    n.fill.type = 'none'
    n.stroke = { enabled: true, color: '#000000', alpha: 1, width: weight }
    Object.assign(n, { w: Math.round(len), h })
  } else {
    n = makeNode('rect', { name: 'Line' })
    n.fill.color = '#000000'
    Object.assign(n, { w: Math.round(len), h: 2 })
    n.line = true
  }
  n.x = Math.round(cx - n.w / 2 - pp.x)
  n.y = Math.round(cy - n.h / 2 - pp.y)
  n.rotation = Math.round(angle * 10) / 10
  addNode(n, parentId, null)
  return n
}

//--//Pen//--
const Pen = { active: null }

function penPointerDown(w, parentId) {
  if (!Pen.active) Pen.active = { points: [], parent: parentId, dragging: false }
  const P = Pen.active
  if (P.points.length > 2) {
    const first = P.points[0]
    if (Math.hypot(first.x - w.x, first.y - w.y) * Nova.zoom < 8) {
      finishPen(true)
      return
    }
  }
  P.points.push({ x: w.x, y: w.y, hin: null, hout: null })
  P.dragging = true
  renderOverlay()
}

function penPointerMove(w) {
  const P = Pen.active
  if (!P) return
  P.cursor = w
  if (P.dragging) {
    const pt = P.points[P.points.length - 1]
    if (Math.hypot(w.x - pt.x, w.y - pt.y) * Nova.zoom > 3) {
      pt.hout = { x: w.x, y: w.y }
      pt.hin = { x: 2 * pt.x - w.x, y: 2 * pt.y - w.y }
    }
  }
  renderOverlay()
}

function penPointerUp() {
  if (Pen.active) Pen.active.dragging = false
}

function penPathD(points, closed, ox = 0, oy = 0) {
  if (!points.length) return ''
  const f = v => Math.round(v * 100) / 100
  let d = `M${f(points[0].x - ox)} ${f(points[0].y - oy)}`
  const seg = (a, b) => {
    if (!a.hout && !b.hin) return ` L${f(b.x - ox)} ${f(b.y - oy)}`
    const c1 = a.hout || a
    const c2 = b.hin || b
    return ` C${f(c1.x - ox)} ${f(c1.y - oy)} ${f(c2.x - ox)} ${f(c2.y - oy)} ${f(b.x - ox)} ${f(b.y - oy)}`
  }
  for (let i = 1; i < points.length; i++) d += seg(points[i - 1], points[i])
  if (closed) d += seg(points[points.length - 1], points[0]) + ' Z'
  return d
}

function finishPen(closed) {
  const P = Pen.active
  Pen.active = null
  if (!P || P.points.length < 2) {
    renderOverlay()
    return
  }
  const xs = []
  const ys = []
  for (const p of P.points) {
    for (const q of [p, p.hin, p.hout]) {
      if (!q) continue
      xs.push(q.x)
      ys.push(q.y)
    }
  }
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const w = Math.max(1, Math.max(...xs) - minX)
  const h = Math.max(1, Math.max(...ys) - minY)
  const n = makeVector('path', { name: 'Vector' })
  n.vector.vb = [Math.round(w * 100) / 100, Math.round(h * 100) / 100]
  n.vector.d = penPathD(P.points, closed, minX, minY)
  const rel = q => q && { x: q.x - minX, y: q.y - minY }
  n.vector.points = P.points.map(p => ({ x: p.x - minX, y: p.y - minY, hin: rel(p.hin), hout: rel(p.hout) }))
  n.vector.closed = !!closed
  n.fill = closed ? { ...n.fill, type: 'solid', color: '#d9d9d9', alpha: 1 } : { ...n.fill, type: 'none' }
  n.stroke = { enabled: true, color: '#000000', alpha: 1, width: 2 }
  if (closed) n.stroke.enabled = false
  const pp = P.parent ? absPos(P.parent) : { x: 0, y: 0 }
  Object.assign(n, { x: Math.round(minX - pp.x), y: Math.round(minY - pp.y), w: Math.round(w), h: Math.round(h) })
  addNode(n, P.parent, null)
  Nova.sel = [n.id]
  setTool('select')
  commit()
  refresh()
}

function drawPenOverlay(ov) {
  const P = Pen.active
  if (!P || !P.points.length) return
  const r = document.getElementById('viewport').getBoundingClientRect()
  const pts = P.points.map(p => ({ x: p.x * Nova.zoom + Nova.panX, y: p.y * Nova.zoom + Nova.panY, hin: p.hin && { x: p.hin.x * Nova.zoom + Nova.panX, y: p.hin.y * Nova.zoom + Nova.panY }, hout: p.hout && { x: p.hout.x * Nova.zoom + Nova.panX, y: p.hout.y * Nova.zoom + Nova.panY } }))
  let d = penPathD(pts, false)
  if (P.cursor && !P.dragging) {
    const c = { x: P.cursor.x * Nova.zoom + Nova.panX, y: P.cursor.y * Nova.zoom + Nova.panY }
    const last = pts[pts.length - 1]
    d += last.hout ? ` C${last.hout.x} ${last.hout.y} ${c.x} ${c.y} ${c.x} ${c.y}` : ` L${c.x} ${c.y}`
  }
  let marks = ''
  pts.forEach((p, i) => {
    if (p.hin) marks += `<line x1="${p.x}" y1="${p.y}" x2="${p.hin.x}" y2="${p.hin.y}" stroke="#f2f2f2"/><circle cx="${p.hin.x}" cy="${p.hin.y}" r="3" fill="#fff" stroke="#f2f2f2"/>`
    if (p.hout) marks += `<line x1="${p.x}" y1="${p.y}" x2="${p.hout.x}" y2="${p.hout.y}" stroke="#f2f2f2"/><circle cx="${p.hout.x}" cy="${p.hout.y}" r="3" fill="#fff" stroke="#f2f2f2"/>`
    marks += `<rect x="${p.x - 4}" y="${p.y - 4}" width="8" height="8" fill="${i === 0 ? '#000' : '#fff'}" stroke="${i === 0 ? '#fff' : '#000'}"/>`
  })
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'pen-layer')
  svg.setAttribute('width', r.width)
  svg.setAttribute('height', r.height)
  svg.innerHTML = `<path d="${d}" fill="none" stroke="#f2f2f2" stroke-width="1.5"/>${marks}`
  ov.appendChild(svg)
}

//--//Edit//--
const VEdit = { id: null, sel: 0, drag: null }

function vectorEditable(n) {
  return !!(n && n.type === 'vector' && n.vector.kind === 'path' && Array.isArray(n.vector.points) && n.vector.points.length > 1)
}

function vecWorld(n, p) {
  const a = absPos(n.id)
  const sx = n.w / n.vector.vb[0]
  const sy = n.h / n.vector.vb[1]
  const r = ((n.rotation || 0) * Math.PI) / 180
  const lx = p.x * sx - n.w / 2
  const ly = p.y * sy - n.h / 2
  return { x: a.x + n.w / 2 + lx * Math.cos(r) - ly * Math.sin(r), y: a.y + n.h / 2 + lx * Math.sin(r) + ly * Math.cos(r) }
}

function vecLocal(n, w) {
  const a = absPos(n.id)
  const r = ((n.rotation || 0) * Math.PI) / 180
  const dx = w.x - a.x - n.w / 2
  const dy = w.y - a.y - n.h / 2
  return { x: (dx * Math.cos(r) + dy * Math.sin(r) + n.w / 2) / (n.w / n.vector.vb[0]), y: (-dx * Math.sin(r) + dy * Math.cos(r) + n.h / 2) / (n.h / n.vector.vb[1]) }
}

function startVectorEdit(id) {
  const n = getNode(id)
  if (!vectorEditable(n)) return
  VEdit.id = id
  VEdit.sel = 0
  Nova.sel = [id]
  renderOverlay()
  renderPanel()
  renderLayers()
}

function vecApply(n) {
  vecRefit(n)
  queueRender()
  renderOverlay()
}

function vecRefit(n) {
  const pts = n.vector.points
  const xs = []
  const ys = []
  for (const p of pts) {
    for (const q of [p, p.hin, p.hout]) {
      if (!q) continue
      xs.push(q.x)
      ys.push(q.y)
    }
  }
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const w = Math.max(1, Math.max(...xs) - minX)
  const h = Math.max(1, Math.max(...ys) - minY)
  const sx = n.w / n.vector.vb[0]
  const sy = n.h / n.vector.vb[1]
  const c = vecWorld(n, { x: minX + w / 2, y: minY + h / 2 })
  for (const p of pts) {
    p.x -= minX
    p.y -= minY
    if (p.hin) p.hin = { x: p.hin.x - minX, y: p.hin.y - minY }
    if (p.hout) p.hout = { x: p.hout.x - minX, y: p.hout.y - minY }
  }
  n.vector.vb = [Math.round(w * 100) / 100, Math.round(h * 100) / 100]
  n.vector.d = penPathD(pts, n.vector.closed)
  n.w = Math.max(1, w * sx)
  n.h = Math.max(1, h * sy)
  const pp = n.parent ? absPos(n.parent) : { x: 0, y: 0 }
  n.x = c.x - pp.x - n.w / 2
  n.y = c.y - pp.y - n.h / 2
}

function exitVectorEdit() {
  const n = VEdit.id && getNode(VEdit.id)
  VEdit.id = null
  VEdit.drag = null
  if (!vectorEditable(n)) return renderOverlay()
  vecRefit(n)
  n.x = Math.round(n.x)
  n.y = Math.round(n.y)
  n.w = Math.max(1, Math.round(n.w))
  n.h = Math.max(1, Math.round(n.h))
  commit()
  refresh()
}

function vecHits(n) {
  const out = []
  n.vector.points.forEach((p, i) => {
    for (const k of ['hin', 'hout']) if (p[k]) out.push({ kind: k, i, pos: vecWorld(n, p[k]) })
    out.push({ kind: 'anchor', i, pos: vecWorld(n, p) })
  })
  return out
}

function vectorEditDown(e, w) {
  const n = getNode(VEdit.id)
  if (!vectorEditable(n)) {
    VEdit.id = null
    return false
  }
  let best = null
  for (const h of vecHits(n)) {
    const dist = Math.hypot(h.pos.x - w.x, h.pos.y - w.y) * Nova.zoom
    if (dist <= 9 && (!best || dist < best.dist || (dist === best.dist && h.kind !== 'anchor'))) best = { ...h, dist }
  }
  if (best) {
    VEdit.sel = best.i
    VEdit.drag = { kind: best.kind, i: best.i }
    drag = { type: 'vedit' }
    renderOverlay()
    return true
  }
  const hit = hitTest(e)
  if (hit === n.id) return true
  exitVectorEdit()
  return false
}

function vectorEditMove(w, e) {
  const n = getNode(VEdit.id)
  const d = VEdit.drag
  if (!n || !d) return
  const pts = n.vector.points
  const p = pts[d.i]
  const l = vecLocal(n, w)
  if (d.kind === 'anchor') {
    const dx = l.x - p.x
    const dy = l.y - p.y
    p.x = l.x
    p.y = l.y
    for (const k of ['hin', 'hout']) if (p[k]) p[k] = { x: p[k].x + dx, y: p[k].y + dy }
  } else {
    p[d.kind] = { x: l.x, y: l.y }
    const other = d.kind === 'hin' ? 'hout' : 'hin'
    if (!e.altKey && p[other]) p[other] = { x: 2 * p.x - l.x, y: 2 * p.y - l.y }
  }
  vecApply(n)
}

function vectorEditUp() {
  VEdit.drag = null
  const n = getNode(VEdit.id)
  if (n) commit()
}

function vectorEditDouble(e, w) {
  const n = getNode(VEdit.id)
  if (!vectorEditable(n)) return exitVectorEdit()
  const h = vecHits(n).find(x => x.kind === 'anchor' && Math.hypot(x.pos.x - w.x, x.pos.y - w.y) * Nova.zoom <= 9)
  if (!h) return exitVectorEdit()
  const pts = n.vector.points
  const p = pts[h.i]
  if (p.hin || p.hout) {
    p.hin = null
    p.hout = null
  } else {
    const prev = pts[(h.i - 1 + pts.length) % pts.length]
    const next = pts[(h.i + 1) % pts.length]
    const vx = (next.x - prev.x) / 6
    const vy = (next.y - prev.y) / 6
    p.hin = { x: p.x - vx, y: p.y - vy }
    p.hout = { x: p.x + vx, y: p.y + vy }
  }
  vecApply(n)
  commit()
}

function vectorEditDelete() {
  const n = getNode(VEdit.id)
  if (!vectorEditable(n) || n.vector.points.length <= 2) return
  n.vector.points.splice(VEdit.sel, 1)
  VEdit.sel = Math.max(0, VEdit.sel - 1)
  vecApply(n)
  commit()
}

function drawVectorEditOverlay(ov) {
  const n = VEdit.id && getNode(VEdit.id)
  if (!vectorEditable(n)) return
  const r = document.getElementById('viewport').getBoundingClientRect()
  const sc = q => {
    const w = vecWorld(n, q)
    return toScreen(w.x, w.y)
  }
  const pts = n.vector.points.map(p => ({ ...sc(p), hin: p.hin && sc(p.hin), hout: p.hout && sc(p.hout) }))
  let marks = ''
  pts.forEach((p, i) => {
    for (const k of ['hin', 'hout']) if (p[k]) marks += `<line x1="${p.x}" y1="${p.y}" x2="${p[k].x}" y2="${p[k].y}" stroke="#f2f2f2"/><circle cx="${p[k].x}" cy="${p[k].y}" r="4" fill="#fff" stroke="#f2f2f2"/>`
    marks += `<rect x="${p.x - 4.5}" y="${p.y - 4.5}" width="9" height="9" fill="${i === VEdit.sel ? '#000' : '#fff'}" stroke="${i === VEdit.sel ? '#fff' : '#000'}"/>`
  })
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('class', 'pen-layer')
  svg.setAttribute('width', r.width)
  svg.setAttribute('height', r.height)
  svg.innerHTML = `<path d="${penPathD(pts, n.vector.closed)}" fill="none" stroke="#f2f2f2" stroke-width="1.5"/>${marks}`
  ov.appendChild(svg)
}

//--//Booleans//--
let paperReady = null

function loadPaper() {
  if (!paperReady) {
    paperReady = new Promise((resolve, reject) => {
      if (window.paper) return resolve()
      const s = document.createElement('script')
      s.src = 'vendor/paper-core.min.js'
      s.onload = () => {
        paper.setup(document.createElement('canvas'))
        resolve()
      }
      s.onerror = reject
      document.head.appendChild(s)
    })
  }
  return paperReady
}

function toPaperPath(n) {
  const a = absPos(n.id)
  let item
  if (n.type === 'ellipse') item = new paper.Path.Ellipse(new paper.Rectangle(a.x, a.y, n.w, n.h))
  else if (n.type === 'vector' && n.vector.kind === 'path') {
    item = new paper.CompoundPath(n.vector.d)
    item.scale(n.w / n.vector.vb[0], n.h / n.vector.vb[1], new paper.Point(0, 0))
    item.translate(new paper.Point(a.x, a.y))
  } else if (n.type === 'vector') {
    return null
  } else {
    item = new paper.Path.Rectangle(new paper.Rectangle(a.x, a.y, n.w, n.h), n.radius ? new paper.Size(n.radius, n.radius) : undefined)
  }
  if (n.rotation) item.rotate(n.rotation, new paper.Point(a.x + n.w / 2, a.y + n.h / 2))
  return item
}

async function booleanOp(op) {
  const ids = topLevelSelection()
  if (ids.length < 2) return toast('Select two or more shapes', true)
  const parent = getNode(ids[0]).parent
  if (!ids.every(id => getNode(id).parent === parent)) return toast('Shapes must share the same parent', true)
  await loadPaper()
  const list = parent ? getNode(parent).children : Nova.doc.roots
  const order = ids.slice().sort((a, b) => list.indexOf(a) - list.indexOf(b))
  const paths = order.map(id => toPaperPath(getNode(id)))
  if (paths.some(p => !p)) return toast('Icons cannot be combined, only shapes and vectors', true)
  let result = paths[0]
  for (const p of paths.slice(1)) {
    const next = op === 'union' ? result.unite(p) : op === 'subtract' ? result.subtract(p) : op === 'intersect' ? result.intersect(p) : result.exclude(p)
    result = next
  }
  const b = result.bounds
  if (!b.width || !b.height) return toast('Nothing left after that operation', true)
  result.translate(new paper.Point(-b.x, -b.y))
  const base = getNode(order[0])
  const n = makeVector('path', { name: { union: 'Union', subtract: 'Subtract', intersect: 'Intersect', exclude: 'Exclude' }[op] })
  n.vector.vb = [b.width, b.height]
  n.vector.d = result.pathData
  n.vector.rule = 'evenodd'
  n.fill = JSON.parse(JSON.stringify(base.fill.type === 'none' ? { ...base.fill, type: 'solid' } : base.fill))
  n.stroke = JSON.parse(JSON.stringify(base.stroke))
  const pp = parent ? absPos(parent) : { x: 0, y: 0 }
  Object.assign(n, { x: Math.round(b.x - pp.x), y: Math.round(b.y - pp.y), w: Math.round(b.width), h: Math.round(b.height) })
  const index = list.indexOf(order[order.length - 1])
  addNode(n, parent, index + 1)
  for (const id of order) removeNode(id)
  paper.project.clear()
  Nova.sel = [n.id]
  commit()
  refresh()
}

async function flattenSelection() {
  await loadPaper()
  const made = []
  for (const id of topLevelSelection()) {
    const src = getNode(id)
    if (!['rect', 'ellipse'].includes(src.type)) continue
    const p = toPaperPath(src)
    const b = p.bounds
    p.translate(new paper.Point(-b.x, -b.y))
    const n = makeVector('path', { name: src.name })
    n.vector.vb = [b.width, b.height]
    n.vector.d = p.pathData
    n.fill = JSON.parse(JSON.stringify(src.fill))
    n.stroke = JSON.parse(JSON.stringify(src.stroke))
    const pp = src.parent ? absPos(src.parent) : { x: 0, y: 0 }
    Object.assign(n, { x: Math.round(b.x - pp.x), y: Math.round(b.y - pp.y), w: Math.round(b.width), h: Math.round(b.height) })
    const list = siblingsOf(id)
    addNode(n, src.parent, list.indexOf(id) + 1)
    removeNode(id)
    made.push(n.id)
  }
  paper.project && paper.project.clear()
  if (!made.length) return toast('Select rectangles or ellipses to flatten', true)
  Nova.sel = made
  commit()
  refresh()
}

//--//Raster//--
async function rasterizeSvg(svg, w, h) {
  const scale = Math.min(4, 512 / Math.max(w, h, 1))
  const cw = Math.max(1, Math.round(w * Math.max(1, scale)))
  const ch = Math.max(1, Math.round(h * Math.max(1, scale)))
  const fw = Math.min(1024, cw)
  const fh = Math.min(1024, ch)
  const sized = svg.replace('<svg ', `<svg width="${fw}" height="${fh}" `)
  const img = await loadImage('data:image/svg+xml,' + encodeURIComponent(sized))
  const c = document.createElement('canvas')
  c.width = fw
  c.height = fh
  const ctx = c.getContext('2d')
  ctx.drawImage(img, 0, 0, fw, fh)
  const bytes = ctx.getImageData(0, 0, fw, fh).data
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return { hash: 'v' + hashString(svg + fw + 'x' + fh), w: fw, h: fh, data: btoa(bin) }
}
