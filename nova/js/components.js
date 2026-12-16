//--//Config//--
const SYNC_SKIP = new Set(['id', 'parent', 'children', 'master', 'ov', 'instanceOf', 'component', 'locked'])
const ROOT_OWN = new Set(['name', 'x', 'y', 'w', 'h', 'rb', 'fillW', 'fillH', 'visible', 'rotation'])

//--//Overrides//--
function trackOverrides() {
  let prev
  try {
    prev = JSON.parse(Nova.lastSnap).nodes
  } catch (err) {
    return
  }
  for (const n of Object.values(Nova.doc.nodes)) {
    if (!n.master && !n.instanceOf) continue
    const p = prev[n.id]
    if (!p) continue
    n.ov = n.ov || {}
    for (const key of Object.keys(n)) {
      if (SYNC_SKIP.has(key)) continue
      const v = n[key]
      if (v && typeof v === 'object' && !Array.isArray(v) && p[key] && typeof p[key] === 'object') {
        for (const sub of Object.keys(v)) if (JSON.stringify(v[sub]) !== JSON.stringify(p[key][sub])) n.ov[`${key}.${sub}`] = true
      } else if (JSON.stringify(v) !== JSON.stringify(p[key])) {
        n.ov[key] = true
      }
    }
  }
}

//--//Sync//--
function syncAllInstances() {
  for (let pass = 0; pass < 2; pass++) {
    for (const n of Object.values(Nova.doc.nodes)) {
      if (!n.instanceOf || !getNode(n.id)) continue
      const main = getNode(n.instanceOf)
      if (!main || !main.component) {
        n.instanceOf = null
        continue
      }
      syncNode(n, main, true)
      if (!hasLayout(n) && (n.w !== main.w || n.h !== main.h)) applyConstraints(n, main.w, main.h)
    }
  }
}

function syncNode(d, m, isRoot) {
  d.ov = d.ov || {}
  for (const key of Object.keys(m)) {
    if (SYNC_SKIP.has(key)) continue
    if (isRoot && ROOT_OWN.has(key)) continue
    if (d.ov[key]) continue
    const mv = m[key]
    if (mv && typeof mv === 'object' && !Array.isArray(mv) && d[key] && typeof d[key] === 'object') {
      for (const sub of Object.keys(mv)) {
        if (d.ov[`${key}.${sub}`]) continue
        d[key][sub] = JSON.parse(JSON.stringify(mv[sub]))
      }
      continue
    }
    d[key] = JSON.parse(JSON.stringify(mv))
  }
  const existing = {}
  for (const c of d.children) {
    const cn = getNode(c)
    if (cn && cn.master) existing[cn.master] = c
  }
  const next = []
  for (const mc of m.children) {
    let cid = existing[mc]
    if (!cid) {
      const nodes = cloneForInstance(mc)
      nodes[0].parent = d.id
      cid = nodes[0].id
    }
    delete existing[mc]
    next.push(cid)
  }
  for (const leftover of Object.values(existing)) {
    for (const x of descendants(leftover)) delete Nova.doc.nodes[x]
    delete Nova.doc.nodes[leftover]
  }
  d.children = next
  m.children.forEach((mc, i) => {
    const child = getNode(next[i])
    child.parent = d.id
    syncNode(child, getNode(mc), false)
  })
}

function cloneForInstance(mainId) {
  const map = {}
  const nodes = cloneSubtree(mainId, map)
  const back = {}
  for (const [src, copy] of Object.entries(map)) back[copy] = src
  for (const n of nodes) {
    n.master = back[n.id]
    n.component = false
    n.instanceOf = null
    n.ov = {}
    Nova.doc.nodes[n.id] = n
  }
  return nodes
}

//--//Actions//--
function createComponent() {
  const ids = topLevelSelection()
  if (!ids.length) return
  if (ids.length > 1 || getNode(ids[0]).type !== 'frame') {
    groupSelection(false)
    const g = getNode(Nova.sel[0])
    g.name = 'Component'
  }
  const n = getNode(Nova.sel[0])
  if (n.instanceOf || n.master) return toast('Detach the instance first (Ctrl+Alt+B)', true)
  n.component = true
  commit()
  refresh()
  toast(`${n.name} is now a component`)
}

function createInstance(mainId, parentId, at) {
  const main = getNode(mainId)
  const nodes = cloneForInstance(mainId)
  const inst = nodes[0]
  inst.master = null
  inst.instanceOf = mainId
  inst.name = main.name
  delete Nova.doc.nodes[inst.id]
  Nova.doc.nodes[inst.id] = inst
  attach(inst.id, parentId || null, null)
  const pp = parentId ? absPos(parentId) : { x: 0, y: 0 }
  if (at) {
    inst.x = Math.round(at.x - inst.w / 2 - pp.x)
    inst.y = Math.round(at.y - inst.h / 2 - pp.y)
  } else {
    const a = absPos(mainId)
    inst.x = a.x + main.w + 40 - pp.x
    inst.y = a.y - pp.y
  }
  return inst
}

function insertInstance(mainId) {
  const vp = document.getElementById('viewport').getBoundingClientRect()
  const center = toWorld(vp.width / 2, vp.height / 2)
  const target = Nova.sel.length === 1 && canHaveChildren(getNode(Nova.sel[0])) && !isInside(Nova.sel[0], mainId) ? Nova.sel[0] : null
  const inst = createInstance(mainId, target, center)
  if (target) {
    const t = getNode(target)
    inst.x = Math.round((t.w - inst.w) / 2)
    inst.y = Math.round((t.h - inst.h) / 2)
  }
  Nova.sel = [inst.id]
  commit()
  refresh()
}

function detachInstance() {
  let any = false
  for (const id of topLevelSelection()) {
    const n = getNode(id)
    if (!n.instanceOf) continue
    for (const d of [id, ...descendants(id)]) {
      const x = getNode(d)
      x.instanceOf = null
      x.master = null
      x.ov = {}
    }
    any = true
  }
  if (!any) return
  commit()
  refresh()
  toast('Detached from component')
}

function resetOverrides() {
  for (const id of topLevelSelection()) {
    const n = getNode(id)
    if (!n.instanceOf && !n.master) continue
    for (const d of [id, ...descendants(id)]) getNode(d).ov = {}
  }
  commit()
  refresh()
}

function goToMain() {
  const n = Nova.sel[0] && getNode(Nova.sel[0])
  if (!n) return
  let inst = n
  while (inst && !inst.instanceOf) inst = inst.parent ? getNode(inst.parent) : null
  if (!inst) return
  const main = getNode(inst.instanceOf)
  const page = pageOf(main.id)
  if (page && page.id !== Nova.doc.pageId) switchPage(page.id)
  select([main.id])
  zoomToRect(absRect(main.id), true)
}

function componentsList() {
  return Object.values(Nova.doc.nodes).filter(n => n.component)
}
