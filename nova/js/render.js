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

function toScreen(x, y) {
  return { x: x * Nova.zoom + Nova.panX, y: y * Nova.zoom + Nova.panY }
}

function toWorld(sx, sy) {
  return { x: (sx - Nova.panX) / Nova.zoom, y: (sy - Nova.panY) / Nova.zoom }
}

//--//Canvas//--
function elFor(n) {
  let el = Nova.els.get(n.id)
  if (!el) {
    el = document.createElement('div')
    el.className = 'node'
    el.dataset.id = n.id
    if (n.type === 'text') {
      const span = document.createElement('div')
      span.className = 'node-text'
      el.appendChild(span)
    }
    Nova.els.set(n.id, el)
  }
  return el
}

function styleNode(n, el) {
  const s = el.style
  s.left = n.x + 'px'
  s.top = n.y + 'px'
  s.width = Math.max(0, n.w) + 'px'
  s.height = Math.max(0, n.h) + 'px'
  s.transform = n.rotation ? `rotate(${n.rotation}deg)` : ''
  s.opacity = n.opacity
  s.display = n.visible ? '' : 'none'
  s.overflow = n.type === 'frame' && n.clip ? 'hidden' : 'visible'
  s.background = fillCss(n.fill)
  s.borderRadius = n.type === 'ellipse' ? '50%' : n.radius ? n.radius + 'px' : ''
  s.boxShadow = n.stroke.enabled && n.stroke.width > 0 && n.type !== 'text' ? `0 0 0 ${n.stroke.width}px ${rgba(n.stroke.color, n.stroke.alpha)}` : ''
  if (n.type === 'image') {
    const src = Nova.doc.assets[n.image.ref]
    s.backgroundImage = src ? `url(${src})` : ''
    s.backgroundSize = { stretch: '100% 100%', fit: 'contain', crop: 'cover' }[n.image.fit]
    s.backgroundPosition = 'center'
    s.backgroundRepeat = 'no-repeat'
    if (!src) s.background = 'repeating-conic-gradient(#3a3a40 0 25%, #2c2c31 0 50%) 0 0/16px 16px'
  }
  if (n.type === 'text') {
    const t = n.text
    const span = el.firstChild
    if (Nova.editingText !== n.id && span.textContent !== t.content) span.textContent = t.content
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
    el.style.alignItems = { top: 'flex-start', center: 'center', bottom: 'flex-end' }[t.alignY]
  }
  el.classList.toggle('is-frame', n.type === 'frame')
  s.outline = n.type === 'frame' && !n.parent && n.fill.type === 'none' ? `${1 / Nova.zoom}px dashed rgba(255,255,255,.18)` : ''
}

function syncChildren(container, ids) {
  ids.forEach((id, i) => {
    const n = getNode(id)
    const el = elFor(n)
    styleNode(n, el)
    const kids = container.querySelectorAll(':scope > .node')
    if (kids[i] !== el) container.insertBefore(el, kids[i] || null)
    if (n.children.length || el.querySelector(':scope > .node')) syncChildren(el, n.children)
  })
  const kids = container.querySelectorAll(':scope > .node')
  for (let i = ids.length; i < kids.length; i++) kids[i].remove()
}

function renderCanvas() {
  const world = document.getElementById('world')
  world.style.transform = `translate(${Nova.panX}px, ${Nova.panY}px) scale(${Nova.zoom})`
  document.getElementById('viewport').style.background = Nova.doc.settings.bg
  for (const [id, el] of Nova.els) {
    if (!getNode(id)) {
      el.remove()
      Nova.els.delete(id)
    }
  }
  syncChildren(world, Nova.doc.roots)
  renderOverlay()
  updateZoomLabel()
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
  const rects = Nova.sel.map(absRect)
  if (!rects.length) return null
  const x = Math.min(...rects.map(r => r.x))
  const y = Math.min(...rects.map(r => r.y))
  return { x, y, w: Math.max(...rects.map(r => r.x + r.w)) - x, h: Math.max(...rects.map(r => r.y + r.h)) - y }
}

function renderOverlay() {
  const ov = document.getElementById('overlay')
  ov.innerHTML = ''
  for (const id of Nova.doc.roots) {
    const n = getNode(id)
    if (n.type !== 'frame' || !n.visible) continue
    const p = toScreen(n.x, n.y)
    const label = document.createElement('div')
    label.className = 'frame-label' + (Nova.sel.includes(id) ? ' active' : '')
    label.textContent = n.name
    label.dataset.id = id
    label.style.left = p.x + 'px'
    label.style.top = p.y - 20 + 'px'
    label.style.maxWidth = Math.max(40, n.w * Nova.zoom) + 'px'
    ov.appendChild(label)
  }
  if (Nova.hover && getNode(Nova.hover) && !Nova.sel.includes(Nova.hover)) {
    const n = getNode(Nova.hover)
    ov.appendChild(box('hover-box', rectToScreen(absRect(n.id)), n.rotation))
  }
  for (const id of Nova.sel) {
    const n = getNode(id)
    if (!n) continue
    ov.appendChild(box('sel-box', rectToScreen(absRect(id)), n.rotation))
    if (hasLayout(n) && Nova.sel.length === 1) drawPadding(ov, n)
  }
  const b = selectionBounds()
  if (b && !Nova.editingText) {
    const single = Nova.sel.length === 1 ? getNode(Nova.sel[0]) : null
    const r = rectToScreen(b)
    const frame = box('handles', r, single ? single.rotation : 0)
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
  for (const g of Guides.lines) {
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
  const z = document.getElementById('zoom-label')
  if (z) z.textContent = Math.round(Nova.zoom * 100) + '%'
}

function refresh(opts = {}) {
  relayout()
  renderCanvas()
  if (opts.panel !== false) renderPanel()
  if (opts.layers !== false) renderLayers()
}
