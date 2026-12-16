//--//Edit//--
function deleteSelection() {
  if (!Nova.sel.length) return
  for (const id of Nova.sel) removeNode(id)
  Nova.sel = []
  commit()
  refresh()
}

function topLevelSelection() {
  return Nova.sel.filter(id => !Nova.sel.some(o => o !== id && isInside(id, o)))
}

function copySelection(cut) {
  const ids = topLevelSelection()
  if (!ids.length) return
  const items = ids.map(id => {
    const map = {}
    const nodes = cloneSubtree(id, map)
    const a = absPos(id)
    return { nodes, parent: getNode(id).parent, abs: a, map }
  })
  const assets = {}
  for (const it of items) for (const n of it.nodes) if (n.image && n.image.ref) assets[n.image.ref] = Nova.doc.assets[n.image.ref]
  Nova.clipboard = { items, assets }
  try {
    navigator.clipboard.writeText('NOVA:' + JSON.stringify(Nova.clipboard))
  } catch (err) {}
  if (cut) deleteSelection()
}

function pasteData(data, inPlace = true) {
  if (!data || !data.items) return
  Object.assign(Nova.doc.assets, data.assets || {})
  const originals = data.items.map(it => Object.keys(it.map || {})[0])
  const chosen = Nova.sel.length === 1 ? getNode(Nova.sel[0]) : null
  const target = chosen && chosen.type === 'frame' && !originals.includes(chosen.id) ? chosen.id : null
  const created = []
  for (const it of data.items) {
    const map = {}
    const fresh = JSON.parse(JSON.stringify(it.nodes))
    for (const n of fresh) {
      map[n.id] = uid()
    }
    for (const n of fresh) {
      n.id = map[n.id]
      n.parent = n.parent && map[n.parent] ? map[n.parent] : n.parent
      n.children = n.children.map(c => map[c])
      Nova.doc.nodes[n.id] = n
    }
    remapTargets(fresh, map)
    const top = fresh[0]
    let parent = target || (it.parent && getNode(it.parent) ? it.parent : null)
    attach(top.id, parent, null)
    const pp = parent ? absPos(parent) : { x: 0, y: 0 }
    top.x = it.abs.x - pp.x + (inPlace ? 0 : 20)
    top.y = it.abs.y - pp.y + (inPlace ? 0 : 20)
    const tf = target && getNode(target)
    if (tf && (!inPlace || top.x < 0 || top.y < 0 || top.x + top.w > tf.w || top.y + top.h > tf.h)) {
      top.x = Math.round((getNode(target).w - top.w) / 2)
      top.y = Math.round((getNode(target).h - top.h) / 2)
    }
    const original = Object.keys(it.map || {})[0]
    if (top.component && original && getNode(original) && getNode(original).component) {
      const at = absPos(top.id)
      removeNode(top.id)
      const inst = createInstance(original, parent, null)
      const pp2 = parent ? absPos(parent) : { x: 0, y: 0 }
      inst.x = at.x - pp2.x
      inst.y = at.y - pp2.y
      created.push(inst.id)
      continue
    }
    created.push(top.id)
  }
  Nova.sel = created
  commit()
  refresh()
}

function duplicateSelection() {
  const ids = topLevelSelection()
  if (!ids.length) return
  const created = []
  for (const id of ids) {
    const src = getNode(id)
    if (src.component) {
      const inst = createInstance(id, src.parent, null)
      created.push(inst.id)
      continue
    }
    const map = {}
    const nodes = cloneSubtree(id, map)
    for (const n of nodes) Nova.doc.nodes[n.id] = n
    remapTargets(nodes, map)
    const list = siblingsOf(id)
    attach(nodes[0].id, src.parent, list.indexOf(id) + 1)
    if (!hasLayout(src.parent && getNode(src.parent))) {
      nodes[0].x += src.parent ? 10 : src.w + 40
      nodes[0].y += src.parent ? 10 : 0
    }
    created.push(nodes[0].id)
  }
  Nova.sel = created
  commit()
  refresh()
}

//--//Structure//--
function groupSelection(withLayout, asFrame) {
  const ids = topLevelSelection()
  if (!ids.length) return
  const parent = getNode(ids[0]).parent
  if (!ids.every(id => getNode(id).parent === parent)) return
  const b = (() => {
    const rects = ids.map(absRect)
    const x = Math.min(...rects.map(r => r.x))
    const y = Math.min(...rects.map(r => r.y))
    return { x, y, w: Math.max(...rects.map(r => r.x + r.w)) - x, h: Math.max(...rects.map(r => r.y + r.h)) - y }
  })()
  const list = parent ? getNode(parent).children : Nova.doc.roots
  const order = ids.slice().sort((a, c) => list.indexOf(a) - list.indexOf(c))
  const index = list.indexOf(order[order.length - 1])
  const g = makeNode('frame')
  g.name = withLayout ? 'Auto layout' : asFrame ? 'Frame' : 'Group'
  g.fill.type = asFrame ? 'solid' : 'none'
  g.clip = !!asFrame
  const pp = parent ? absPos(parent) : { x: 0, y: 0 }
  g.x = b.x - pp.x
  g.y = b.y - pp.y
  g.w = b.w
  g.h = b.h
  addNode(g, parent, index + 1)
  if (withLayout) {
    const spreadX = Math.max(...order.map(id => getNode(id).x)) - Math.min(...order.map(id => getNode(id).x))
    const spreadY = Math.max(...order.map(id => getNode(id).y)) - Math.min(...order.map(id => getNode(id).y))
    const vertical = spreadY >= spreadX
    order.sort((a, c) => (vertical ? getNode(a).y - getNode(c).y : getNode(a).x - getNode(c).x))
    Object.assign(g.layout, { mode: vertical ? 'vertical' : 'horizontal', hugW: true, hugH: true })
  }
  for (const id of order) reparent(id, g.id, null, true)
  Nova.sel = [g.id]
  commit()
  refresh()
}

function ungroupSelection() {
  const created = []
  for (const id of topLevelSelection()) {
    const g = getNode(id)
    if (g.type !== 'frame' || !g.children.length) continue
    const parent = g.parent
    let index = siblingsOf(id).indexOf(id)
    for (const c of g.children.slice()) {
      reparent(c, parent, index++, true)
      created.push(c)
    }
    removeNode(id)
  }
  if (!created.length) return
  Nova.sel = created
  commit()
  refresh()
}

function toggleAutoLayout() {
  if (Nova.sel.length === 1 && getNode(Nova.sel[0]).type === 'frame') {
    const f = getNode(Nova.sel[0])
    f.layout.mode = f.layout.mode === 'none' ? 'vertical' : 'none'
    commit()
    refresh()
    return
  }
  groupSelection(true)
}

function reorder(dir) {
  for (const id of topLevelSelection()) {
    const list = siblingsOf(id)
    const i = list.indexOf(id)
    list.splice(i, 1)
    let j = i
    if (dir === 'up') j = Math.min(list.length, i + 1)
    if (dir === 'down') j = Math.max(0, i - 1)
    if (dir === 'top') j = list.length
    if (dir === 'bottom') j = 0
    list.splice(j, 0, id)
  }
  commit()
  refresh()
}

function nudge(dx, dy) {
  for (const id of Nova.sel) {
    const n = getNode(id)
    if (n.locked) continue
    n.x += dx
    n.y += dy
  }
  commit()
  refresh()
}

function align(how) {
  const ids = topLevelSelection()
  if (!ids.length) return
  let ref
  if (ids.length === 1) {
    const n = getNode(ids[0])
    if (!n.parent) return
    ref = absRect(n.parent)
  } else {
    ref = selectionBounds()
  }
  for (const id of ids) {
    const n = getNode(id)
    const a = absRect(id)
    if (how === 'left') n.x += ref.x - a.x
    if (how === 'hcenter') n.x += ref.x + ref.w / 2 - (a.x + a.w / 2)
    if (how === 'right') n.x += ref.x + ref.w - (a.x + a.w)
    if (how === 'top') n.y += ref.y - a.y
    if (how === 'vcenter') n.y += ref.y + ref.h / 2 - (a.y + a.h / 2)
    if (how === 'bottom') n.y += ref.y + ref.h - (a.y + a.h)
    n.x = Math.round(n.x)
    n.y = Math.round(n.y)
  }
  commit()
  refresh()
}

function distribute(axis) {
  const ids = topLevelSelection()
  if (ids.length < 3) return
  const key = axis === 'h' ? 'x' : 'y'
  const size = axis === 'h' ? 'w' : 'h'
  const items = ids.map(id => ({ n: getNode(id), a: absRect(id) })).sort((p, q) => p.a[key] - q.a[key])
  const start = items[0].a[key]
  const end = items[items.length - 1].a[key] + items[items.length - 1].a[size]
  const total = items.reduce((s, it) => s + it.a[size], 0)
  const gap = (end - start - total) / (items.length - 1)
  let cursor = start
  for (const it of items) {
    it.n[key] = Math.round(it.n[key] + cursor - it.a[key])
    cursor += it.a[size] + gap
  }
  commit()
  refresh()
}

function toggleProp(prop) {
  if (!Nova.sel.length) return
  const value = !getNode(Nova.sel[0])[prop]
  for (const id of Nova.sel) getNode(id)[prop] = value
  if (prop === 'locked' && value) Nova.sel = []
  commit()
  refresh()
}

function selectAll() {
  const first = Nova.sel[0] && getNode(Nova.sel[0])
  select(first ? siblingsOf(first.id).slice() : Nova.doc.roots.slice())
}

//--//Images//--
function hashString(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i += Math.max(1, Math.floor(s.length / 4000))) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16) + s.length.toString(16)
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = reject
    r.readAsDataURL(file)
  })
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

async function importImageFile(file, world) {
  const src = await readFileAsDataUrl(file)
  const img = await loadImage(src)
  const ref = hashString(src)
  Nova.doc.assets[ref] = src
  const scale = Math.min(1, 800 / Math.max(img.width, img.height))
  const n = makeNode('image')
  n.name = file.name.replace(/\.[^.]+$/, '') || n.name
  n.image.ref = ref
  n.w = Math.round(img.width * scale)
  n.h = Math.round(img.height * scale)
  let parent = null
  if (Nova.sel.length === 1 && getNode(Nova.sel[0]).type === 'frame') parent = Nova.sel[0]
  const center = world || (() => {
    const vp = document.getElementById('viewport').getBoundingClientRect()
    return toWorld(vp.width / 2, vp.height / 2)
  })()
  const pp = parent ? absPos(parent) : { x: 0, y: 0 }
  n.x = Math.round(center.x - n.w / 2 - pp.x)
  n.y = Math.round(center.y - n.h / 2 - pp.y)
  if (parent) {
    const p = getNode(parent)
    n.x = Math.round((p.w - n.w) / 2)
    n.y = Math.round((p.h - n.h) / 2)
  }
  addNode(n, parent, null)
  Nova.sel = [n.id]
  commit()
  refresh()
}

async function rasterize(ref) {
  const src = Nova.doc.assets[ref]
  if (!src) return null
  const img = await loadImage(src)
  const scale = Math.min(1, 1024 / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * scale))
  const h = Math.max(1, Math.round(img.height * scale))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  ctx.drawImage(img, 0, 0, w, h)
  const bytes = ctx.getImageData(0, 0, w, h).data
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return { hash: ref, w, h, data: btoa(bin) }
}

//--//Keys//--
function onKeyDown(e) {
  const t = e.target
  if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable) return
  const mod = e.ctrlKey || e.metaKey
  const k = e.key.toLowerCase()
  if (e.key === 'Alt') {
    e.preventDefault()
    Nova.altDown = true
    renderOverlay()
    return
  }
  if (VEdit.id && (k === 'enter' || k === 'escape')) return e.preventDefault(), exitVectorEdit()
  if (VEdit.id && (k === 'delete' || k === 'backspace')) return e.preventDefault(), vectorEditDelete()
  if (Pen.active && (k === 'enter' || k === 'escape')) return e.preventDefault(), finishPen(false)
  if (document.getElementById('preview').classList.contains('open')) {
    if (k === 'escape') closePreview()
    return
  }
  if (mod && !e.altKey && k === 'f') return e.preventDefault(), openFind()
  if (mod && !e.altKey && k === 'r') return e.preventDefault(), openRename()
  if (mod && e.altKey && k === 'k') return e.preventDefault(), createComponent()
  if (mod && e.altKey && k === 'b') return e.preventDefault(), detachInstance()
  if (mod && e.altKey && k === 'g') return e.preventDefault(), groupSelection(false, true)
  if (mod && e.altKey && k === 'enter') return e.preventDefault(), openPreview()
  if (mod && (k === 'k' || k === '/')) return e.preventDefault(), openPalette()
  if (mod && k === '\\') return e.preventDefault(), document.body.classList.toggle('hide-ui')
  if (mod && e.shiftKey && (k === '?' || k === '/')) return e.preventDefault(), showShortcuts()
  if (k === ' ') {
    spaceDown = true
    document.getElementById('viewport').classList.add('space')
    e.preventDefault()
    return
  }
  if (mod && k === 'z') {
    e.preventDefault()
    e.shiftKey ? redo() : undo()
    return
  }
  if (mod && k === 'y') return e.preventDefault(), redo()
  if (mod && k === 'c') return copySelection(false)
  if (mod && k === 'x') return copySelection(true)
  if (mod && k === 'd') return e.preventDefault(), duplicateSelection()
  if (mod && k === 'g') return e.preventDefault(), e.shiftKey ? ungroupSelection() : groupSelection(false)
  if (mod && k === 'a') return e.preventDefault(), selectAll()
  if (mod && k === 's') return e.preventDefault(), saveFile()
  if (mod && k === 'o') return e.preventDefault(), openFile()
  if (mod && k === 'enter') return e.preventDefault(), sendToStudio(false)
  if (mod && e.shiftKey && k === 'h') return e.preventDefault(), toggleProp('visible')
  if (mod && e.shiftKey && k === 'l') return e.preventDefault(), toggleProp('locked')
  if (mod && (k === '=' || k === '+')) return e.preventDefault(), zoomAt(1.5, ...centerOfViewport(), true)
  if (mod && k === '-') return e.preventDefault(), zoomAt(1 / 1.5, ...centerOfViewport(), true)
  if (mod && k === '0') return e.preventDefault(), zoomAt(1 / Nova.zoom, ...centerOfViewport(), true)
  if (mod && k === ']') return reorder(e.altKey ? 'top' : 'up')
  if (mod && k === '[') return reorder(e.altKey ? 'bottom' : 'down')
  if (mod && k === 'e') return e.preventDefault(), flattenSelection()
  if (mod) return
  if (k === 'tab') return e.preventDefault(), selectSibling(e.shiftKey ? -1 : 1)
  if (e.shiftKey && k === 'a') return toggleAutoLayout()
  if (e.shiftKey && e.code === 'Digit1') return zoomToFit(true)
  if (e.shiftKey && e.code === 'Digit2') return zoomToRect(selectionBounds(), true)
  if (e.shiftKey && e.code === 'Digit0') return zoomAt(1 / Nova.zoom, ...centerOfViewport(), true)
  if (e.shiftKey && k === 'r') {
    Nova.rulers = !Nova.rulers
    return renderCanvas()
  }
  if (k === ']') return reorder('up')
  if (k === '[') return reorder('down')
  if (k === 'delete' || k === 'backspace') return e.preventDefault(), deleteSelection()
  if (k === 'escape') {
    const n = Nova.sel[0] && getNode(Nova.sel[0])
    if (Nova.tool !== 'select') return setTool('select')
    return select(n && n.parent ? [n.parent] : [])
  }
  if (k === 'enter') {
    const n = Nova.sel[0] && getNode(Nova.sel[0])
    if (n && n.type === 'text') return startTextEdit(n.id, false)
    if (n && n.children.length) return select(n.children.slice())
    return
  }
  if (k.startsWith('arrow')) {
    e.preventDefault()
    const step = e.shiftKey ? 10 : 1
    return nudge(k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0, k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0)
  }
  if (e.shiftKey && k === 'l') return setTool('arrow')
  const tools = { v: 'select', f: 'frame', a: 'frame', r: 'rect', o: 'ellipse', t: 'text', h: 'hand', l: 'line', p: 'pen', c: 'comment' }
  if (tools[k]) return setTool(tools[k])
  if (k === 'i' && e.shiftKey) return showLeftTab('icons')
  if (k === 'i') return pickImage()
}

function onKeyUp(e) {
  if (e.key === 'Alt') {
    Nova.altDown = false
    renderOverlay()
  }
  if (e.key === ' ') {
    spaceDown = false
    document.getElementById('viewport').classList.remove('space')
  }
}

function centerOfViewport() {
  const r = document.getElementById('viewport').getBoundingClientRect()
  return [r.width / 2, r.height / 2]
}

function onPaste(e) {
  const t = e.target
  if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) return
  const cd = e.clipboardData
  if (!cd) return
  for (const item of cd.items) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      e.preventDefault()
      importImageFile(item.getAsFile())
      return
    }
  }
  const text = cd.getData('text/plain')
  if (text && text.startsWith('NOVA:')) {
    e.preventDefault()
    try {
      pasteData(JSON.parse(text.slice(5)))
    } catch (err) {}
    return
  }
  if (Nova.clipboard && !text) return pasteData(Nova.clipboard)
  if (text) {
    e.preventDefault()
    const vp = document.getElementById('viewport').getBoundingClientRect()
    const c = toWorld(vp.width / 2, vp.height / 2)
    const parent = Nova.sel.length === 1 && getNode(Nova.sel[0]).type === 'frame' ? Nova.sel[0] : null
    const n = createAt('text', { x: Math.round(c.x), y: Math.round(c.y), w: 10, h: 10 }, parent, false)
    n.text.content = text
    n.name = text.split('\n')[0].slice(0, 40)
    Nova.sel = [n.id]
    commit()
    refresh()
  }
}
