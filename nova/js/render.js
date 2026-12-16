//--//Helpers//--
function rgba(hex, a) {
  const [r, g, b] = rgb01(hex).map(v => Math.round(v * 255))
  return `rgba(${r},${g},${b},${a})`
}

function fillCss(f) {
  if (f.type === 'none') return 'transparent'
  if (f.type === 'solid') return rgba(f.color, f.alpha)
  const stops = f.stops.slice().sort((a, b) => a.pos - b.pos).map(s => `${rgba(s.color, s.alpha)} ${Math.round(s.pos * 100)}%`)
  return `linear-gradient(${f.angle + 90}deg, ${stops.join(', ')})`
}

function caseText(t) {
  const s = t.content
  if (t.case === 'upper') return s.toUpperCase()
  if (t.case === 'lower') return s.toLowerCase()
  if (t.case === 'title') return s.replace(/\b\w/g, c => c.toUpperCase())
  return s
}

function toScreen(x, y) {
  return { x: x * Nova.zoom + Nova.panX, y: y * Nova.zoom + Nova.panY }
}

function toWorld(sx, sy) {
  return { x: (sx - Nova.panX) / Nova.zoom, y: (sy - Nova.panY) / Nova.zoom }
}

//--//Nodes//--
function createNodeEl(n) {
  const el = document.createElement('div')
  el.className = 'node'
  el.dataset.id = n.id
  if (n.type === 'text') {
    const span = document.createElement('div')
    span.className = 'node-text'
    el.appendChild(span)
  }
  return el
}

function elFor(n) {
  let el = Nova.els.get(n.id)
  const hasText = !!(el && el.firstChild && el.firstChild.classList && el.firstChild.classList.contains('node-text'))
  if (!el || (n.type === 'text') !== hasText) {
    if (el) el.remove()
    el = createNodeEl(n)
    Nova.els.set(n.id, el)
  }
  return el
}

function styleNode(n, el, inWorld) {
  const s = el.style
  s.left = n.x + 'px'
  s.top = n.y + 'px'
  s.width = Math.max(0, n.w) + 'px'
  s.height = Math.max(0, n.h) + 'px'
  s.transform = n.rotation ? `rotate(${n.rotation}deg)` : ''
  s.opacity = n.opacity
  s.display = n.visible ? '' : 'none'
  s.overflow = n.type === 'frame' && n.clip ? 'hidden' : 'visible'
  const sh = n.shadow
  if (n.type === 'vector') {
    s.background = `${svgUrl(n)} center/100% 100% no-repeat`
    s.borderRadius = ''
    s.boxShadow = ''
    s.filter = sh && sh.enabled ? `drop-shadow(${sh.x}px ${sh.y}px ${sh.blur / 2}px ${rgba(sh.color, sh.alpha)})` : ''
  } else {
    const fillBg = n.fill.type === 'gradient' ? `${gradientUrl(n.fill)} center/100% 100% no-repeat` : fillCss(n.fill)
    const stud = studLayer(n)
    s.background = stud ? `${stud}, ${fillBg}` : fillBg
    s.borderRadius = n.type === 'ellipse' ? '50%' : n.radius ? n.radius + 'px' : ''
    const shadows = []
    if (sh && sh.enabled && n.type !== 'text') shadows.push(`${sh.x}px ${sh.y}px ${sh.blur}px ${sh.spread}px ${rgba(sh.color, sh.alpha)}`)
    if (n.stroke.enabled && n.stroke.width > 0 && n.type !== 'text') shadows.unshift(`0 0 0 ${n.stroke.width}px ${rgba(n.stroke.color, n.stroke.alpha)}`)
    s.boxShadow = shadows.join(', ')
    s.filter = ''
  }
  if (n.type === 'image') {
    const src = Nova.doc.assets[n.image.ref]
    s.backgroundImage = src ? `url(${src})` : ''
    s.backgroundSize = { stretch: '100% 100%', fit: 'contain', crop: 'cover' }[n.image.fit]
    s.backgroundPosition = 'center'
    s.backgroundRepeat = 'no-repeat'
    if (!src) s.background = 'repeating-conic-gradient(#2a2a2a 0 25%, #1d1d1d 0 50%) 0 0/16px 16px'
  }
  if (n.type === 'text') {
    const t = n.text
    const span = el.firstChild
    const shown = Nova.editingText === n.id ? t.content : caseText(t)
    if (Nova.editingText !== n.id && span.textContent !== shown) span.textContent = shown
    const ts = span.style
    ts.fontFamily = fontCss(t.font)
    ts.fontWeight = t.weight
    ts.fontStyle = t.italic ? 'italic' : 'normal'
    ts.fontSize = t.size + 'px'
    ts.lineHeight = t.lineHeight
    ts.color = rgba(t.color, t.alpha)
    ts.textAlign = t.alignX
    ts.justifyContent = { left: 'flex-start', center: 'center', right: 'flex-end' }[t.alignX]
    ts.whiteSpace = t.autoSize === 'width' ? 'pre' : 'pre-wrap'
    ts.webkitTextStroke = t.stroke ? `${t.strokeWidth * 2}px ${rgba(t.strokeColor, 1)}` : ''
    ts.textShadow = sh && sh.enabled ? `${sh.x}px ${sh.y}px ${sh.blur / 2}px ${rgba(sh.color, sh.alpha)}` : ''
    ts.overflow = t.truncate ? 'hidden' : ''
    ts.textOverflow = t.truncate ? 'ellipsis' : ''
    el.style.alignItems = { top: 'flex-start', center: 'center', bottom: 'flex-end' }[t.alignY]
  }
  s.outline = inWorld && n.type === 'frame' && !n.parent && n.fill.type === 'none' ? `${1 / Nova.zoom}px dashed rgba(255,255,255,.18)` : ''
}

function buildStatic(id, opts = {}) {
  const n = getNode(id)
  const el = createNodeEl(n)
  styleNode(n, el, false)
  if (opts.preview && n.rb.startHidden) el.style.display = 'none'
  for (const c of n.children) el.appendChild(buildStatic(c, opts))
  if (!n.parent) {
    el.style.left = '0px'
    el.style.top = '0px'
  }
  return el
}

//--//Canvas//--
function nodeSig(n) {
  const { children, parent, ...rest } = n
  return JSON.stringify(rest) + (n.type === 'frame' && !n.parent ? Nova.zoom : '') + (Nova.editingText === n.id ? 'e' : '')
}

function syncChildren(container, ids) {
  const kids = []
  for (const c of container.children) if (c.classList.contains('node')) kids.push(c)
  ids.forEach((id, i) => {
    const n = getNode(id)
    const el = elFor(n)
    const sig = nodeSig(n)
    if (el._sig !== sig) {
      styleNode(n, el, true)
      el._sig = sig
    }
    if (kids[i] !== el) {
      container.insertBefore(el, kids[i] || null)
      const old = kids.indexOf(el)
      if (old >= 0) kids.splice(old, 1)
      kids.splice(i, 0, el)
    }
    if (n.children.length || el.lastElementChild && el.lastElementChild.classList.contains('node')) syncChildren(el, n.children)
  })
  for (let i = ids.length; i < kids.length; i++) kids[i].remove()
}

let renderQueued = null

function queueRender(withLayout) {
  if (renderQueued) {
    renderQueued.layout = renderQueued.layout || withLayout
    return
  }
  renderQueued = { layout: withLayout }
  requestAnimationFrame(() => {
    const q = renderQueued
    renderQueued = null
    if (q.layout) relayout()
    renderCanvas()
  })
}

function renderCanvas() {
  const world = document.getElementById('world')
  world.style.transform = `translate(${Nova.panX}px, ${Nova.panY}px) scale(${Nova.zoom})`
  const vp = document.getElementById('viewport')
  vp.style.backgroundColor = Nova.doc.settings.bg
  for (const [id, el] of Nova.els) {
    if (!getNode(id)) {
      el.remove()
      Nova.els.delete(id)
    }
  }
  syncChildren(world, Nova.doc.roots)
  renderOverlay()
  renderPins()
  renderRulers()
  updateZoomLabel()
}

//--//Rulers//--
function renderRulers() {
  const vp = document.getElementById('viewport')
  vp.classList.toggle('with-rulers', Nova.rulers)
  if (!Nova.rulers) return
  const b = Nova.sel.length ? selectionBounds() : null
  drawRuler(document.getElementById('ruler-x'), 'x', b)
  drawRuler(document.getElementById('ruler-y'), 'y', b)
}

function drawRuler(canvas, axis, sel) {
  const dpr = window.devicePixelRatio || 1
  const rect = canvas.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  canvas.width = rect.width * dpr
  canvas.height = rect.height * dpr
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)
  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, rect.width, rect.height)
  const len = axis === 'x' ? rect.width : rect.height
  const pan = axis === 'x' ? Nova.panX - rect.left + canvas.parentElement.getBoundingClientRect().left : Nova.panY - rect.top + canvas.parentElement.getBoundingClientRect().top
  const steps = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000]
  const step = steps.find(s => s * Nova.zoom >= 60) || 5000
  if (sel) {
    const start = (axis === 'x' ? sel.x : sel.y) * Nova.zoom + pan
    const size = (axis === 'x' ? sel.w : sel.h) * Nova.zoom
    ctx.fillStyle = 'rgba(255,255,255,.14)'
    if (axis === 'x') ctx.fillRect(start, 0, size, rect.height)
    else ctx.fillRect(0, start, rect.width, size)
  }
  const label = (v, p, color) => {
    ctx.fillStyle = color
    if (axis === 'x') ctx.fillText(String(v), p + 3, 10)
    else {
      ctx.save()
      ctx.translate(11, p - 3)
      ctx.rotate(-Math.PI / 2)
      ctx.fillText(String(v), 0, 0)
      ctx.restore()
    }
  }
  ctx.strokeStyle = '#2e2e2e'
  ctx.font = '9px Inter, sans-serif'
  const first = Math.floor(-pan / Nova.zoom / step) * step
  for (let v = first; v * Nova.zoom + pan < len; v += step) {
    const p = Math.round(v * Nova.zoom + pan) + 0.5
    ctx.beginPath()
    if (axis === 'x') {
      ctx.moveTo(p, 13)
      ctx.lineTo(p, 20)
    } else {
      ctx.moveTo(13, p)
      ctx.lineTo(20, p)
    }
    ctx.stroke()
    label(v, p, '#666')
  }
  if (sel) {
    const a = axis === 'x' ? sel.x : sel.y
    const z = a + (axis === 'x' ? sel.w : sel.h)
    for (const v of [a, z]) label(Math.round(v), v * Nova.zoom + pan, '#f2f2f2')
  }
}

//--//Overlay//--
const Guides = { lines: [], marquee: null, drop: null }

function rectToScreen(r) {
  const a = toScreen(r.x, r.y)
  return { x: a.x, y: a.y, w: r.w * Nova.zoom, h: r.h * Nova.zoom }
}

function box(cls, r, rotation) {
  const d = document.createElement('div')
  d.className = cls
  d.style.left = r.x + 'px'
  d.style.top = r.y + 'px'
  d.style.width = r.w + 'px'
  d.style.height = r.h + 'px'
  if (rotation) d.style.transform = `rotate(${rotation}deg)`
  return d
}

function selectionBounds() {
  const rects = Nova.sel.filter(id => getNode(id)).map(absRect)
  if (!rects.length) return null
  const x = Math.min(...rects.map(r => r.x))
  const y = Math.min(...rects.map(r => r.y))
  return { x, y, w: Math.max(...rects.map(r => r.x + r.w)) - x, h: Math.max(...rects.map(r => r.y + r.h)) - y }
}

function isPurple(id) {
  let n = getNode(id)
  while (n) {
    if (n.component || n.instanceOf) return true
    n = n.parent ? getNode(n.parent) : null
  }
  return false
}

function renderOverlay() {
  const ov = document.getElementById('overlay')
  ov.innerHTML = ''
  if (Nova.pixelGrid && Nova.zoom >= 8) {
    ov.style.backgroundImage = 'linear-gradient(rgba(255,255,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.07) 1px, transparent 1px)'
    ov.style.backgroundSize = `${Nova.zoom}px ${Nova.zoom}px`
    ov.style.backgroundPosition = `${Nova.panX % Nova.zoom}px ${Nova.panY % Nova.zoom}px`
  } else if (ov.style.backgroundImage) {
    ov.style.backgroundImage = ''
  }
  for (const id of Nova.doc.roots) {
    const n = getNode(id)
    if (n.type !== 'frame' || !n.visible) continue
    const p = toScreen(n.x, n.y)
    const label = document.createElement('div')
    label.className = 'frame-label' + (Nova.sel.includes(id) ? ' active' : '') + (n.component || n.instanceOf ? ' purple' : '')
    label.textContent = (n.component ? '❖ ' : n.instanceOf ? '◇ ' : '') + n.name
    label.dataset.id = id
    label.style.left = p.x + 'px'
    label.style.top = p.y - 20 + 'px'
    label.style.maxWidth = Math.max(40, n.w * Nova.zoom) + 'px'
    ov.appendChild(label)
  }
  if (Nova.hover && getNode(Nova.hover) && !Nova.sel.includes(Nova.hover)) {
    const n = getNode(Nova.hover)
    ov.appendChild(box('hover-box' + (isPurple(n.id) ? ' purple' : ''), rectToScreen(absRect(n.id)), n.rotation))
  }
  for (const id of Nova.sel) {
    const n = getNode(id)
    if (!n) continue
    ov.appendChild(box('sel-box' + (isPurple(id) ? ' purple' : ''), rectToScreen(absRect(id)), n.rotation))
    if (hasLayout(n) && Nova.sel.length === 1) drawPadding(ov, n)
  }
  const b = selectionBounds()
  if (b && !Nova.editingText) {
    const single = Nova.sel.length === 1 ? getNode(Nova.sel[0]) : null
    const frame = box('handles' + (single && isPurple(single.id) ? ' purple' : ''), rectToScreen(b), single ? single.rotation : 0)
    if (Nova.sel.length > 1) frame.classList.add('multi')
    for (const dir of ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']) {
      const h = document.createElement('div')
      h.className = 'handle h-' + dir
      h.dataset.handle = dir
      frame.appendChild(h)
    }
    const rot = document.createElement('div')
    rot.className = 'rotate-handle'
    rot.dataset.handle = 'rotate'
    frame.appendChild(rot)
    const size = document.createElement('div')
    size.className = 'size-badge'
    size.textContent = `${Math.round(b.w)} × ${Math.round(b.h)}`
    frame.appendChild(size)
    ov.appendChild(frame)
  }
  if (Nova.altDown && b && Nova.hover && getNode(Nova.hover) && !Nova.sel.includes(Nova.hover)) drawMeasure(ov, b, absRect(Nova.hover))
  for (const g of Guides.lines) {
    if (g.type === 'gap') {
      drawGap(ov, g)
      continue
    }
    const line = document.createElement('div')
    line.className = 'guide'
    if (g.axis === 'x') {
      const a = toScreen(g.at, g.from)
      line.style.cssText = `left:${a.x}px;top:${a.y}px;width:1px;height:${(g.to - g.from) * Nova.zoom}px`
    } else {
      const a = toScreen(g.from, g.at)
      line.style.cssText = `left:${a.x}px;top:${a.y}px;height:1px;width:${(g.to - g.from) * Nova.zoom}px`
    }
    ov.appendChild(line)
  }
  if (Guides.drop) {
    const d = Guides.drop
    const line = document.createElement('div')
    line.className = 'drop-line'
    const a = toScreen(d.x, d.y)
    line.style.cssText = d.vertical ? `left:${a.x}px;top:${a.y - 1}px;width:${d.len * Nova.zoom}px;height:2px` : `left:${a.x - 1}px;top:${a.y}px;height:${d.len * Nova.zoom}px;width:2px`
    ov.appendChild(line)
  }
  if (Guides.marquee) ov.appendChild(box('marquee', rectToScreen(Guides.marquee)))
  drawPenOverlay(ov)
  drawVectorEditOverlay(ov)
}

function drawGap(ov, g) {
  const horizontal = g.ax === 'x'
  const p1 = horizontal ? toScreen(g.from, g.cross) : toScreen(g.cross, g.from)
  const p2 = horizontal ? toScreen(g.to, g.cross) : toScreen(g.cross, g.to)
  const line = document.createElement('div')
  line.className = 'gap-line' + (horizontal ? ' h' : ' v')
  line.style.cssText = `left:${Math.min(p1.x, p2.x)}px;top:${Math.min(p1.y, p2.y)}px;width:${horizontal ? Math.abs(p2.x - p1.x) : 1}px;height:${horizontal ? 1 : Math.abs(p2.y - p1.y)}px`
  const tag = document.createElement('span')
  tag.textContent = Math.round(g.to - g.from)
  line.appendChild(tag)
  ov.appendChild(line)
}

function drawMeasure(ov, a, b) {
  const lines = []
  const inside = b.x <= a.x && b.y <= a.y && b.x + b.w >= a.x + a.w && b.y + b.h >= a.y + a.h
  const cy = a.y + a.h / 2
  const cx = a.x + a.w / 2
  if (inside) {
    lines.push({ x1: b.x, y1: cy, x2: a.x, y2: cy })
    lines.push({ x1: a.x + a.w, y1: cy, x2: b.x + b.w, y2: cy })
    lines.push({ x1: cx, y1: b.y, x2: cx, y2: a.y })
    lines.push({ x1: cx, y1: a.y + a.h, x2: cx, y2: b.y + b.h })
  } else {
    if (b.x >= a.x + a.w) lines.push({ x1: a.x + a.w, y1: cy, x2: b.x, y2: cy })
    if (b.x + b.w <= a.x) lines.push({ x1: b.x + b.w, y1: cy, x2: a.x, y2: cy })
    if (b.y >= a.y + a.h) lines.push({ x1: cx, y1: a.y + a.h, x2: cx, y2: b.y })
    if (b.y + b.h <= a.y) lines.push({ x1: cx, y1: b.y + b.h, x2: cx, y2: a.y })
  }
  ov.appendChild(box('measure-box', rectToScreen(b)))
  for (const l of lines) {
    const dist = Math.round(Math.abs(l.x2 - l.x1) + Math.abs(l.y2 - l.y1))
    if (!dist) continue
    const p1 = toScreen(l.x1, l.y1)
    const p2 = toScreen(l.x2, l.y2)
    const line = document.createElement('div')
    line.className = 'measure'
    line.style.cssText = `left:${Math.min(p1.x, p2.x)}px;top:${Math.min(p1.y, p2.y)}px;width:${Math.max(1, Math.abs(p2.x - p1.x))}px;height:${Math.max(1, Math.abs(p2.y - p1.y))}px`
    const tag = document.createElement('span')
    tag.textContent = dist
    line.appendChild(tag)
    ov.appendChild(line)
  }
}

function drawPadding(ov, n) {
  const L = n.layout
  const a = absPos(n.id)
  const parts = [
    { x: a.x, y: a.y, w: n.w, h: L.padT },
    { x: a.x, y: a.y + n.h - L.padB, w: n.w, h: L.padB },
    { x: a.x, y: a.y, w: L.padL, h: n.h },
    { x: a.x + n.w - L.padR, y: a.y, w: L.padR, h: n.h },
  ]
  for (const p of parts) if (p.w > 0 && p.h > 0) ov.appendChild(box('pad-box', rectToScreen(p)))
}

function updateZoomLabel() {
    const t = document.getElementById('zoom-text')
  if (t) t.textContent = Math.round(Nova.zoom * 100) + '%'
}

function refresh(opts = {}) {
  relayout()
  renderCanvas()
  if (opts.panel !== false) renderPanel()
  if (opts.layers !== false) renderLayers()
}
