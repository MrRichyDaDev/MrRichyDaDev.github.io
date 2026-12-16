//--//State//--
let drag = null
let spaceDown = false

function viewportPoint(e) {
  const r = document.getElementById('viewport').getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

const SHAPE_TOOLS = ['rect', 'line', 'arrow', 'ellipse', 'polygon', 'star']

function setTool(t) {
  if (VEdit.id) exitVectorEdit()
  if (Pen.active && t !== 'pen') finishPen(false)
  const prev = Nova.tool
  Nova.tool = t
  const shapeBtn = document.getElementById('shape-btn')
  if (shapeBtn && SHAPE_TOOLS.includes(t)) {
    shapeBtn.dataset.tool = t
    shapeBtn.innerHTML = TOOL_ICONS[t]
  }
  document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === t))
  document.getElementById('viewport').dataset.mode = SHAPE_TOOLS.includes(t) || t === 'pen' ? 'draw' : t
  if ((prev === 'frame') !== (t === 'frame') && document.getElementById('app').classList.contains('open')) renderPanel(true)
}

function select(ids) {
  if (VEdit.id && ids[0] !== VEdit.id) exitVectorEdit()
  Nova.sel = ids.filter(id => getNode(id))
  for (const id of Nova.sel) {
    let p = getNode(id).parent
    while (p) {
      Nova.collapsed.delete(p)
      p = getNode(p).parent
    }
  }
  renderOverlay()
  renderPanel()
  renderLayers()
}

function hitTest(e) {
  for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
    if (!el.classList.contains('node')) continue
    const n = getNode(el.dataset.id)
    if (n && !n.locked && n.visible) return n.id
  }
  return null
}

function pickTarget(hitId) {
  const chain = ancestors(hitId)
  for (let i = chain.length - 1; i >= 0; i--) {
    const id = chain[i]
    for (const s of Nova.sel) {
      if (s === id) return id
      const sn = getNode(s)
      if (sn && sn.parent === getNode(id).parent && i > 0) return id
    }
  }
  if (chain.length > 1 && getNode(chain[0]).type === 'frame') return chain[1]
  return chain[0]
}

function frameAt(e, exclude = []) {
  for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
    if (!el.classList.contains('node')) continue
    const n = getNode(el.dataset.id)
    if (!n || !canHaveChildren(n) || n.locked || !n.visible) continue
    if (exclude.some(x => isInside(n.id, x))) continue
    return n.id
  }
  return null
}

//--//Snapping//--
function spacingSnap(r, sibs, ax, threshold) {
  const q = ax === 'x' ? 'y' : 'x'
  const s = ax === 'x' ? 'w' : 'h'
  const t = ax === 'x' ? 'h' : 'w'
  const row = sibs.filter(o => o[q] < r[q] + r[t] && o[q] + o[t] > r[q])
  const end = o => o[ax] + o[s]
  const before = row.filter(o => end(o) <= r[ax]).sort((a, b) => end(b) - end(a))
  const after = row.filter(o => o[ax] >= end(r)).sort((a, b) => a[ax] - b[ax])
  const A = before[0]
  const B = after[0]
  const cross = o => Math.max(o[q], r[q]) + (Math.min(o[q] + o[t], r[q] + r[t]) - Math.max(o[q], r[q])) / 2
  const gap = (o1, o2, d) => ({ type: 'gap', ax, from: end(o1) + d, to: o2[ax] + d, cross: cross(o1) })
  if (A && B) {
    const ga = r[ax] - end(A)
    const gb = B[ax] - end(r)
    if (Math.abs(ga - gb) < threshold * 2) {
      const d = (gb - ga) / 2
      return { d, gaps: [{ type: 'gap', ax, from: end(A), to: r[ax] + d, cross: cross(A) }, { type: 'gap', ax, from: end(r) + d, to: B[ax], cross: cross(B) }] }
    }
  }
  if (A) {
    const AA = row.filter(o => end(o) <= A[ax]).sort((a, b) => end(b) - end(a))[0]
    if (AA) {
      const g1 = A[ax] - end(AA)
      const g2 = r[ax] - end(A)
      if (Math.abs(g1 - g2) < threshold) return { d: g1 - g2, gaps: [gap(AA, A, 0), { type: 'gap', ax, from: end(A), to: end(A) + g1, cross: cross(A) }] }
    }
  }
  if (B) {
    const BB = row.filter(o => o[ax] >= end(B)).sort((a, b) => a[ax] - b[ax])[0]
    if (BB) {
      const g1 = BB[ax] - end(B)
      const g2 = B[ax] - end(r)
      if (Math.abs(g1 - g2) < threshold) return { d: g2 - g1, gaps: [{ type: 'gap', ax, from: B[ax] - g1, to: B[ax], cross: cross(B) }, gap(B, BB, 0)] }
    }
  }
  return null
}

function snapMove(rect, ids) {
  const threshold = 6 / Nova.zoom
  const first = getNode(ids[0])
  const sibs = (first.parent ? getNode(first.parent).children : Nova.doc.roots).filter(id => !ids.includes(id)).map(absRect)
  const others = first.parent ? [...sibs, absRect(first.parent)] : sibs
  const xs = [rect.x, rect.x + rect.w / 2, rect.x + rect.w]
  const ys = [rect.y, rect.y + rect.h / 2, rect.y + rect.h]
  let bestX = null
  let bestY = null
  for (const o of others) {
    for (const t of [o.x, o.x + o.w / 2, o.x + o.w]) {
      for (const s of xs) {
        const d = t - s
        if (Math.abs(d) < threshold && (!bestX || Math.abs(d) < Math.abs(bestX.d))) bestX = { d, at: t, o }
      }
    }
    for (const t of [o.y, o.y + o.h / 2, o.y + o.h]) {
      for (const s of ys) {
        const d = t - s
        if (Math.abs(d) < threshold && (!bestY || Math.abs(d) < Math.abs(bestY.d))) bestY = { d, at: t, o }
      }
    }
  }
  Guides.lines = []
  const out = { dx: 0, dy: 0 }
  const r2 = { ...rect }
  if (bestX) out.dx = bestX.d
  if (bestY) out.dy = bestY.d
  r2.x += out.dx
  r2.y += out.dy
  if (!bestX) {
    const sp = spacingSnap(r2, sibs, 'x', threshold)
    if (sp) {
      out.dx = sp.d
      r2.x += sp.d
      Guides.lines.push(...sp.gaps)
    }
  }
  if (!bestY) {
    const sp = spacingSnap(r2, sibs, 'y', threshold)
    if (sp) {
      out.dy = sp.d
      r2.y += sp.d
      Guides.lines.push(...sp.gaps)
    }
  }
  if (bestX) {
    Guides.lines.push({ axis: 'x', at: bestX.at, from: Math.min(r2.y, bestX.o.y), to: Math.max(r2.y + r2.h, bestX.o.y + bestX.o.h) })
    const o = bestX.o
    if (o.y >= r2.y + r2.h) Guides.lines.push({ type: 'gap', ax: 'y', from: r2.y + r2.h, to: o.y, cross: bestX.at })
    else if (o.y + o.h <= r2.y) Guides.lines.push({ type: 'gap', ax: 'y', from: o.y + o.h, to: r2.y, cross: bestX.at })
  }
  if (bestY) {
    Guides.lines.push({ axis: 'y', at: bestY.at, from: Math.min(r2.x, bestY.o.x), to: Math.max(r2.x + r2.w, bestY.o.x + bestY.o.w) })
    const o = bestY.o
    if (o.x >= r2.x + r2.w) Guides.lines.push({ type: 'gap', ax: 'x', from: r2.x + r2.w, to: o.x, cross: bestY.at })
    else if (o.x + o.w <= r2.x) Guides.lines.push({ type: 'gap', ax: 'x', from: o.x + o.w, to: r2.x, cross: bestY.at })
  }
  return out
}

function dropIndex(frameId, world) {
  const f = getNode(frameId)
  const vertical = f.layout.mode === 'vertical'
  const base = absPos(frameId)
  const kids = f.children.filter(id => !Nova.sel.includes(id)).map(getNode).filter(k => k.visible)
  let index = kids.length
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i]
    const mid = vertical ? base.y + k.y + k.h / 2 : base.x + k.x + k.w / 2
    if ((vertical ? world.y : world.x) < mid) {
      index = i
      break
    }
  }
  const ref = kids[index] || kids[kids.length - 1]
  let line = null
  if (ref) {
    const after = !kids[index]
    line = vertical
      ? { vertical: true, x: base.x + f.layout.padL, y: base.y + ref.y + (after ? ref.h + f.layout.gap / 2 : -f.layout.gap / 2), len: f.w - f.layout.padL - f.layout.padR }
      : { vertical: false, x: base.x + ref.x + (after ? ref.w + f.layout.gap / 2 : -f.layout.gap / 2), y: base.y + f.layout.padT, len: f.h - f.layout.padT - f.layout.padB }
  }
  const realIndex = index < kids.length ? f.children.indexOf(kids[index].id) : f.children.length
  return { index: realIndex, line }
}

//--//Pointer//--
function onPointerDown(e) {
  if (Nova.editingText && !e.target.closest('.node-text[contenteditable="true"]')) finishTextEdit()
  if (e.target.closest('.node-text[contenteditable="true"]')) return
  const vp = document.getElementById('viewport')
  vp.setPointerCapture(e.pointerId)
  const p = viewportPoint(e)
  const w = toWorld(p.x, p.y)

  if (e.button === 1 || spaceDown || Nova.tool === 'hand') {
    drag = { type: 'pan', sx: p.x, sy: p.y, px: Nova.panX, py: Nova.panY }
    vp.classList.add('panning')
    return
  }
  if (e.button !== 0) return
  if (Nova.tool === 'comment') {
    closeCommentPop()
    setTool('select')
    addComment(w)
    return
  }
  if (VEdit.id && vectorEditDown(e, w)) return

  const handle = e.target.dataset && e.target.dataset.handle
  if (handle && Nova.sel.length) {
    const b = selectionBounds()
    drag = { type: handle === 'rotate' ? 'rotate' : 'resize', dir: handle, start: w, bounds: b, items: Nova.sel.map(id => ({ id, rect: absRect(id), rot: getNode(id).rotation, kids: snapshotKids(id) })) }
    return
  }

  if (e.target.classList.contains('frame-label')) {
    const id = e.target.dataset.id
    if (!(e.shiftKey && Nova.sel.includes(id))) select(e.shiftKey ? [...Nova.sel, id] : Nova.sel.includes(id) ? Nova.sel : [id])
    startMove(w)
    return
  }

  if (Nova.tool === 'pen') {
    penPointerDown(w, Pen.active ? Pen.active.parent : frameAt(e))
    drag = { type: 'pen' }
    return
  }
  if (Nova.tool === 'line' || Nova.tool === 'arrow') {
    drag = { type: 'line', tool: Nova.tool, start: w, parent: frameAt(e), node: null }
    return
  }
  if (['frame', 'rect', 'ellipse', 'text', 'polygon', 'star'].includes(Nova.tool)) {
    const parent = frameAt(e)
    drag = { type: 'create', tool: Nova.tool, start: w, parent, node: null }
    return
  }

  const hit = hitTest(e)
  if (!hit) {
    if (!e.shiftKey) select([])
    drag = { type: 'marquee', start: w, container: null, base: e.shiftKey ? Nova.sel.slice() : [] }
    return
  }
  const target = e.ctrlKey || e.metaKey ? hit : pickTarget(hit)
  const tn = getNode(target)
  if (!tn.parent && tn.type === 'frame' && hit === target && !Nova.sel.includes(target) && !e.shiftKey && tn.children.length) {
    drag = { type: 'marquee', start: w, container: target, base: [], clickSelect: target }
    return
  }
  if (e.shiftKey) {
    select(Nova.sel.includes(target) ? Nova.sel.filter(s => s !== target) : [...Nova.sel, target])
    if (!Nova.sel.includes(target)) return
  } else if (!Nova.sel.includes(target)) {
    select([target])
  }
  startMove(w)
}

function snapshotKids(id) {
  const n = getNode(id)
  return n.type === 'frame' ? { w: n.w, h: n.h, data: JSON.stringify(descendants(id).map(d => [d, getNode(d).x, getNode(d).y, getNode(d).w, getNode(d).h])) } : null
}

function startMove(w) {
  const movable = Nova.sel.filter(id => !getNode(id).locked)
  if (!movable.length) return
  drag = { type: 'move', start: w, moved: false, items: movable.map(id => ({ id, x: getNode(id).x, y: getNode(id).y })) }
}

function onPointerMove(e) {
  const p = viewportPoint(e)
  const w = toWorld(p.x, p.y)
  if (!drag && Pen.active) return penPointerMove(w)
  if (!drag) {
    const hit = e.target.closest && e.target.closest('#viewport') ? hitTest(e) : null
    const target = hit ? (e.ctrlKey || e.metaKey ? hit : pickTarget(hit)) : null
    if (target !== Nova.hover) {
      Nova.hover = target
      renderOverlay()
    }
    return
  }
  if (drag.type === 'pan') {
    Nova.panX = drag.px + p.x - drag.sx
    Nova.panY = drag.py + p.y - drag.sy
    queueRender()
    return
  }
  if (drag.type === 'pen') return penPointerMove(w)
  if (drag.type === 'vedit') return vectorEditMove(w, e)
  if (drag.type === 'line') {
    let end = w
    if (e.shiftKey) {
      const a = Math.round(Math.atan2(w.y - drag.start.y, w.x - drag.start.x) / (Math.PI / 4)) * (Math.PI / 4)
      const len = Math.hypot(w.x - drag.start.x, w.y - drag.start.y)
      end = { x: drag.start.x + Math.cos(a) * len, y: drag.start.y + Math.sin(a) * len }
    }
    if (!drag.node && Math.hypot(end.x - drag.start.x, end.y - drag.start.y) * Nova.zoom < 4) return
    if (drag.node) removeNode(drag.node.id)
    drag.node = createLine(drag.start, end, drag.parent, drag.tool === 'arrow')
    Nova.sel = [drag.node.id]
    queueRender(true)
    return
  }
  if (drag.type === 'move') {
    let dx = w.x - drag.start.x
    let dy = w.y - drag.start.y
    if (!drag.moved && Math.hypot(dx, dy) * Nova.zoom < 3) return
    drag.moved = true
    if (e.shiftKey) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0
      else dx = 0
    }
    for (const it of drag.items) {
      const n = getNode(it.id)
      n.x = Math.round(it.x + dx)
      n.y = Math.round(it.y + dy)
    }
    const ids = drag.items.map(i => i.id)
    const parent = getNode(ids[0]).parent
    const container = frameAt(e, ids)
    Guides.drop = null
    if (container && hasLayout(getNode(container)) && getNode(container).layout.mode !== 'grid') {
      Guides.lines = []
      Guides.drop = dropIndex(container, w).line
    } else if (!e.altKey) {
      const snap = snapMove(selectionBounds(), ids)
      for (const it of drag.items) {
        const n = getNode(it.id)
        n.x = Math.round(n.x + snap.dx)
        n.y = Math.round(n.y + snap.dy)
      }
    }
    drag.container = container
    drag.parent = parent
    queueRender(true)
    return
  }
  if (drag.type === 'resize') return doResize(w, e)
  if (drag.type === 'rotate') {
    const b = drag.bounds
    const cx = b.x + b.w / 2
    const cy = b.y + b.h / 2
    const a0 = Math.atan2(drag.start.y - cy, drag.start.x - cx)
    const a1 = Math.atan2(w.y - cy, w.x - cx)
    let delta = ((a1 - a0) * 180) / Math.PI
    for (const it of drag.items) {
      let r = it.rot + delta
      if (e.shiftKey) r = Math.round(r / 15) * 15
      r = ((r % 360) + 540) % 360 - 180
      getNode(it.id).rotation = Math.round(r * 10) / 10
    }
    queueRender()
    return
  }
  if (drag.type === 'create') {
    let x0 = drag.start.x
    let y0 = drag.start.y
    let ww = w.x - x0
    let hh = w.y - y0
    if (!drag.node && Math.hypot(ww, hh) * Nova.zoom < 4) return
    if (e.shiftKey) {
      const m = Math.max(Math.abs(ww), Math.abs(hh))
      ww = Math.sign(ww || 1) * m
      hh = Math.sign(hh || 1) * m
    }
    const rect = { x: Math.round(Math.min(x0, x0 + ww)), y: Math.round(Math.min(y0, y0 + hh)), w: Math.max(1, Math.round(Math.abs(ww))), h: Math.max(1, Math.round(Math.abs(hh))) }
    if (!drag.node) drag.node = createAt(drag.tool, rect, drag.parent, true)
    const n = drag.node
    const pp = n.parent ? absPos(n.parent) : { x: 0, y: 0 }
    n.x = rect.x - pp.x
    n.y = rect.y - pp.y
    n.w = rect.w
    n.h = rect.h
    if (n.type === 'text') n.text.autoSize = 'fixed'
    queueRender(true)
    return
  }
  if (drag.type === 'marquee') {
    const r = { x: Math.min(drag.start.x, w.x), y: Math.min(drag.start.y, w.y), w: Math.abs(w.x - drag.start.x), h: Math.abs(w.y - drag.start.y) }
    if (r.w * Nova.zoom < 3 && r.h * Nova.zoom < 3) return
    drag.dragged = true
    Guides.marquee = r
    const pool = drag.container ? getNode(drag.container).children : Nova.doc.roots
    const hits = pool.filter(id => {
      const n = getNode(id)
      if (!n.visible || n.locked) return false
      const a = absRect(id)
      return a.x < r.x + r.w && a.x + a.w > r.x && a.y < r.y + r.h && a.y + a.h > r.y
    })
    Nova.sel = [...new Set([...drag.base, ...hits])]
    renderOverlay()
  }
}

function doResize(w, e) {
  const b = drag.bounds
  const dir = drag.dir
  let x1 = b.x
  let y1 = b.y
  let x2 = b.x + b.w
  let y2 = b.y + b.h
  const dx = w.x - drag.start.x
  const dy = w.y - drag.start.y
  if (dir.includes('w')) x1 += dx
  if (dir.includes('e')) x2 += dx
  if (dir.includes('n')) y1 += dy
  if (dir.includes('s')) y2 += dy
  if (e.shiftKey && b.w && b.h) {
    const ratio = b.w / b.h
    let nw = Math.abs(x2 - x1)
    let nh = Math.abs(y2 - y1)
    if (dir === 'n' || dir === 's') nw = nh * ratio
    else if (dir === 'e' || dir === 'w') nh = nw / ratio
    else if (nw / nh > ratio) nh = nw / ratio
    else nw = nh * ratio
    if (dir.includes('w')) x1 = x2 - nw
    else x2 = x1 + nw
    if (dir.includes('n')) y1 = y2 - nh
    else y2 = y1 + nh
  }
  if (e.altKey) {
    const cx = b.x + b.w / 2
    const cy = b.y + b.h / 2
    if (dir.includes('e') || dir.includes('w')) {
      const half = Math.abs((dir.includes('e') ? x2 : x1) - cx)
      x1 = cx - half
      x2 = cx + half
    }
    if (dir.includes('n') || dir.includes('s')) {
      const half = Math.abs((dir.includes('s') ? y2 : y1) - cy)
      y1 = cy - half
      y2 = cy + half
    }
  }
  const nb = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.max(1, Math.abs(x2 - x1)), h: Math.max(1, Math.abs(y2 - y1)) }
  const sx = b.w ? nb.w / b.w : 1
  const sy = b.h ? nb.h / b.h : 1
  for (const it of drag.items) {
    const n = getNode(it.id)
    const pp = n.parent ? absPos(n.parent) : { x: 0, y: 0 }
    const ax = nb.x + (it.rect.x - b.x) * sx
    const ay = nb.y + (it.rect.y - b.y) * sy
    n.x = Math.round(ax - pp.x)
    n.y = Math.round(ay - pp.y)
    n.w = Math.max(1, Math.round(it.rect.w * sx))
    n.h = Math.max(1, Math.round(it.rect.h * sy))
    if (n.type === 'text' && n.text.autoSize !== 'fixed') n.text.autoSize = dir === 'e' || dir === 'w' ? 'height' : 'fixed'
    if (n.type === 'frame') {
      if (dir.includes('e') || dir.includes('w')) n.layout.hugW = false
      if (dir.includes('n') || dir.includes('s')) n.layout.hugH = false
      if (it.kids) {
        for (const [id, x, y, ww, hh] of JSON.parse(it.kids.data)) Object.assign(getNode(id), { x, y, w: ww, h: hh })
        applyConstraints(n, it.kids.w, it.kids.h)
      }
    }
  }
  queueRender(true)
}

function onPointerUp(e) {
  const vp = document.getElementById('viewport')
  vp.classList.remove('panning')
  if (!drag) return
  const d = drag
  drag = null
  Guides.lines = []
  Guides.marquee = null
  Guides.drop = null
  if (d.type === 'pen') return penPointerUp()
  if (d.type === 'vedit') return vectorEditUp()
  if (d.type === 'line') {
    if (d.node) {
      select([d.node.id])
      setTool('select')
      commit()
      refresh()
    }
    return
  }
  if (d.type === 'move' && d.moved) finishMove(d, e)
  if (d.type === 'create') {
    let n = d.node
    if (!n) {
      const size = d.tool === 'text' ? { w: 10, h: 10 } : { w: 100, h: 100 }
      n = createAt(d.tool, { x: Math.round(d.start.x), y: Math.round(d.start.y), ...size }, d.parent, false)
    }
    select([n.id])
    setTool('select')
    refresh()
    if (n.type === 'text') {
      startTextEdit(n.id, true)
      return
    }
  }
  if (d.type === 'marquee' && !d.dragged && d.clickSelect) select([d.clickSelect])
  if (d.type === 'marquee' && d.dragged) select(Nova.sel)
  if (commit()) refresh()
  else renderOverlay()
}

function finishMove(d, e) {
  const ids = d.items.map(i => i.id)
  const container = d.container
  const p = viewportPoint(e)
  const w = toWorld(p.x, p.y)
  const sameParent = ids.every(id => getNode(id).parent === (container || null))
  if (container && hasLayout(getNode(container)) && getNode(container).layout.mode !== 'grid') {
    let { index } = dropIndex(container, w)
    for (const id of ids) {
      reparent(id, container, index, false)
      index = getNode(container).children.indexOf(id) + 1
    }
  } else if (!sameParent) {
    for (const id of ids) {
      const n = getNode(id)
      if (container && isInside(container, id)) continue
      if (n.parent && hasLayout(getNode(n.parent)) && !container) {
        const a = absPos(id)
        reparent(id, null, null, false)
        n.x = a.x
        n.y = a.y
      } else {
        reparent(id, container, null, true)
      }
    }
  }
}

function createAt(tool, rect, parentId, dragging) {
  if (tool === 'polygon' || tool === 'star') return createShapeAt(tool, rect, parentId)
  const n = makeNode(tool)
  const pp = parentId ? absPos(parentId) : { x: 0, y: 0 }
  n.x = rect.x - pp.x
  n.y = rect.y - pp.y
  n.w = rect.w
  n.h = rect.h
  if (tool === 'text') {
    n.text.content = dragging ? '' : 'Text'
    n.name = 'Text'
    n.text.autoSize = dragging ? 'fixed' : 'width'
  }
  if (tool === 'frame' && !parentId) n.fill.color = '#ffffff'
  addNode(n, parentId, null)
  return n
}

function onDoubleClick(e) {
  if (Pen.active) return finishPen(false)
  if (VEdit.id) {
    const p = viewportPoint(e)
    return vectorEditDouble(e, toWorld(p.x, p.y))
  }
  if (e.target.classList.contains('frame-label')) {
    renameInline(e.target.dataset.id, e.target)
    return
  }
  const hit = hitTest(e)
  if (!hit) return
  const sel = Nova.sel[0]
  const hn = getNode(hit)
  if (vectorEditable(hn)) return startVectorEdit(hit)
  if (hn.type === 'text' && (sel === hit || pickTarget(hit) === hit || (sel && getNode(sel).id === hn.parent))) {
    select([hit])
    startTextEdit(hit, false)
    return
  }
  const chain = ancestors(hit)
  const idx = sel ? chain.indexOf(sel) : -1
  const next = chain[Math.min(chain.length - 1, idx + 1)]
  if (next) select([next])
  if (getNode(next).type === 'text' && next === hit && idx >= 0) startTextEdit(next, false)
}

function renameInline(id, el) {
  const input = document.createElement('input')
  input.className = 'rename-input'
  input.value = getNode(id).name
  input.style.left = el.style.left
  input.style.top = el.style.top
  document.getElementById('overlay').appendChild(input)
  input.focus()
  input.select()
  const done = ok => {
    if (ok && input.value.trim()) getNode(id).name = input.value.trim()
    input.remove()
    commit()
    refresh()
  }
  input.addEventListener('keydown', ev => {
    ev.stopPropagation()
    if (ev.key === 'Enter') done(true)
    if (ev.key === 'Escape') done(false)
  })
  input.addEventListener('blur', () => done(true))
}

//--//Text//--
function startTextEdit(id, fresh) {
  const n = getNode(id)
  const el = Nova.els.get(id)
  if (!el) return
  Nova.editingText = id
  const span = el.firstChild
  span.contentEditable = 'true'
  span.textContent = n.text.content
  span.focus()
  const range = document.createRange()
  range.selectNodeContents(span)
  const s = window.getSelection()
  s.removeAllRanges()
  s.addRange(range)
  span.oninput = () => {
    n.text.content = span.innerText.replace(/\n$/, '')
    relayout()
    const keep = Nova.editingText
    Nova.editingText = null
    renderCanvas()
    Nova.editingText = keep
  }
  span.onkeydown = ev => {
    ev.stopPropagation()
    if (ev.key === 'Escape') finishTextEdit()
  }
  span.onblur = () => finishTextEdit()
  drag = null
  renderOverlay()
}

function finishTextEdit() {
  const id = Nova.editingText
  if (!id) return
  Nova.editingText = null
  const n = getNode(id)
  const el = Nova.els.get(id)
  if (el) {
    el.firstChild.contentEditable = 'false'
    el.firstChild.oninput = null
    el.firstChild.onblur = null
  }
  if (n) {
    if (!n.text.content.trim()) {
      removeNode(id)
      Nova.sel = []
    } else if (/^Text( \d+)?$/.test(n.name)) {
      n.name = n.text.content.split('\n')[0].slice(0, 40)
    }
  }
  window.getSelection().removeAllRanges()
  commit()
  refresh()
}

//--//Wheel//--
function zoomAt(factor, sx, sy, animate) {
  const before = toWorld(sx, sy)
  const zoom = Math.min(64, Math.max(0.02, Nova.zoom * factor))
  const target = { zoom, panX: sx - before.x * zoom, panY: sy - before.y * zoom }
  if (animate) return animateView(target)
  Object.assign(Nova, target)
  renderCanvas()
}

let viewAnim = null

function animateView(target) {
  cancelAnimationFrame(viewAnim)
  const from = { zoom: Nova.zoom, panX: Nova.panX, panY: Nova.panY }
  const start = performance.now()
  const step = now => {
    const t = Math.min(1, (now - start) / 260)
    const e = 1 - Math.pow(1 - t, 3)
    Nova.zoom = from.zoom + (target.zoom - from.zoom) * e
    Nova.panX = from.panX + (target.panX - from.panX) * e
    Nova.panY = from.panY + (target.panY - from.panY) * e
    renderCanvas()
    if (t < 1) viewAnim = requestAnimationFrame(step)
  }
  viewAnim = requestAnimationFrame(step)
}

function onWheel(e) {
  e.preventDefault()
  const p = viewportPoint(e)
  if (e.ctrlKey || e.metaKey) {
    zoomAt(Math.exp(-e.deltaY * 0.0025), p.x, p.y)
    return
  }
  if (e.shiftKey && !e.deltaX) Nova.panX -= e.deltaY
  else {
    Nova.panX -= e.deltaX
    Nova.panY -= e.deltaY
  }
  renderCanvas()
}

function zoomToRect(r, animate) {
  if (!r || !r.w || !r.h) return
  const vp = document.getElementById('viewport').getBoundingClientRect()
  const zoom = Math.min(8, Math.max(0.02, Math.min((vp.width - 160) / r.w, (vp.height - 200) / r.h)))
  const target = { zoom, panX: vp.width / 2 - (r.x + r.w / 2) * zoom, panY: vp.height / 2 - 20 - (r.y + r.h / 2) * zoom }
  if (animate) return animateView(target)
  Object.assign(Nova, target)
  renderCanvas()
}

function zoomToFit(animate) {
  const rects = Nova.doc.roots.map(absRect)
  if (!rects.length) {
    Nova.zoom = 1
    Nova.panX = 200
    Nova.panY = 120
    return renderCanvas()
  }
  const x = Math.min(...rects.map(r => r.x))
  const y = Math.min(...rects.map(r => r.y))
  zoomToRect({ x, y, w: Math.max(...rects.map(r => r.x + r.w)) - x, h: Math.max(...rects.map(r => r.y + r.h)) - y }, animate)
}

function onContextMenu(e) {
  e.preventDefault()
  if (Nova.editingText) finishTextEdit()
  const hit = hitTest(e)
  if (hit) {
    const target = pickTarget(hit)
    if (!Nova.sel.includes(target)) select([target])
  } else if (!e.target.classList.contains('frame-label')) {
    select([])
  } else if (!Nova.sel.includes(e.target.dataset.id)) {
    select([e.target.dataset.id])
  }
  const p = viewportPoint(e)
  Nova.contextPoint = toWorld(p.x, p.y)
  openMenu(canvasMenuItems(), e.clientX, e.clientY)
}
