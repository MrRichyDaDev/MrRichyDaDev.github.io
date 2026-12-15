//--//Config//--
const BRIDGE_URL = 'http://127.0.0.1:34872'

const DEFAULT_FONTS = ['BuilderSans', 'GothamSSm', 'SourceSansPro', 'Montserrat', 'FredokaOne', 'LuckiestGuy', 'Bangers', 'Arimo', 'Roboto', 'RobotoMono', 'Ubuntu', 'Oswald', 'Nunito', 'PressStart2P', 'TitilliumWeb', 'PermanentMarker', 'Merriweather', 'Inconsolata', 'Kalam', 'SpecialElite', 'Michroma']

const FONT_FALLBACKS = {
  BuilderSans: '"Builder Sans", "Inter", "Segoe UI", sans-serif',
  GothamSSm: '"Gotham SSm", "Gotham", "Montserrat", "Segoe UI", sans-serif',
  SourceSansPro: '"Source Sans Pro", "Source Sans 3", "Segoe UI", sans-serif',
  FredokaOne: '"Fredoka One", "Fredoka", "Arial Rounded MT Bold", sans-serif',
  LuckiestGuy: '"Luckiest Guy", Impact, sans-serif',
  Bangers: 'Bangers, Impact, sans-serif',
  RobotoMono: '"Roboto Mono", Consolas, monospace',
  Inconsolata: 'Inconsolata, Consolas, monospace',
  PressStart2P: '"Press Start 2P", Consolas, monospace',
  Merriweather: 'Merriweather, Georgia, serif',
  PermanentMarker: '"Permanent Marker", "Comic Sans MS", cursive',
  Kalam: 'Kalam, "Comic Sans MS", cursive',
}

const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900]
const WEIGHT_NAMES = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Heavy' }

//--//State//--
const Nova = {
  doc: null,
  sel: [],
  tool: 'select',
  zoom: 1,
  panX: 0,
  panY: 0,
  history: [],
  future: [],
  lastSnap: '',
  clipboard: null,
  editingText: null,
  hover: null,
  collapsed: new Set(),
  fonts: DEFAULT_FONTS.slice(),
  rbxFonts: false,
  studio: { bridge: false, plugin: false },
  live: false,
  liveRoots: new Set(),
  els: new Map(),
}

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function newDoc() {
  return {
    version: 1,
    name: 'Untitled',
    nodes: {},
    roots: [],
    assets: {},
    settings: { sizing: 'constraints', refW: 1920, refH: 1080, bg: '#1b1b1f' },
  }
}

function fontCss(family) {
  const fallback = FONT_FALLBACKS[family] || `"${family}", "Segoe UI", sans-serif`
  return Nova.rbxFonts ? `"rbx-${family}", ${fallback}` : fallback
}

function makeNode(type, extra) {
  const names = { frame: 'Frame', rect: 'Rectangle', ellipse: 'Ellipse', text: 'Text', image: 'Image' }
  const count = Object.values(Nova.doc.nodes).filter(n => n.type === type).length + 1
  const node = {
    id: uid(),
    type,
    name: `${names[type]} ${count}`,
    parent: null,
    children: [],
    x: 0,
    y: 0,
    w: 100,
    h: 100,
    rotation: 0,
    visible: true,
    locked: false,
    opacity: 1,
    fill: { type: 'solid', color: '#ffffff', alpha: 1, angle: 90, stops: [{ pos: 0, color: '#ffffff', alpha: 1 }, { pos: 1, color: '#000000', alpha: 1 }] },
    stroke: { enabled: false, color: '#000000', alpha: 1, width: 1 },
    radius: 0,
    clip: false,
    layout: { mode: 'none', gap: 10, padT: 0, padR: 0, padB: 0, padL: 0, alignMain: 'start', alignCross: 'start', wrap: false, hugW: false, hugH: false },
    fillW: false,
    fillH: false,
    rb: { cls: 'auto', cx: 'left', cy: 'top', action: 'none', target: '', anim: 'pop', hover: false, hoverColor: '#e0e0e0', press: false, placeholder: '', scrollDir: 'Y', rootMode: 'auto', autoScale: true, startHidden: false },
  }
  if (type === 'frame') node.clip = true
  if (type === 'rect' || type === 'ellipse') node.fill.color = '#d9d9d9'
  if (type === 'text') {
    node.fill.type = 'none'
    node.text = { content: 'Text', font: 'BuilderSans', weight: 400, italic: false, size: 24, color: '#000000', alpha: 1, alignX: 'left', alignY: 'center', autoSize: 'width', lineHeight: 1, scaled: false, stroke: false, strokeColor: '#000000', strokeWidth: 2 }
  }
  if (type === 'image') {
    node.fill.type = 'none'
    node.image = { ref: '', assetId: '', fit: 'stretch', tint: '#ffffff' }
  }
  return Object.assign(node, extra || {})
}

//--//Tree//--
function getNode(id) {
  return Nova.doc.nodes[id]
}

function siblingsOf(id) {
  const n = getNode(id)
  return n.parent ? getNode(n.parent).children : Nova.doc.roots
}

function rootOf(id) {
  let n = getNode(id)
  while (n.parent) n = getNode(n.parent)
  return n.id
}

function ancestors(id) {
  const list = []
  let n = getNode(id)
  while (n) {
    list.unshift(n.id)
    n = n.parent ? getNode(n.parent) : null
  }
  return list
}

function isInside(id, maybeAncestor) {
  let n = getNode(id)
  while (n) {
    if (n.id === maybeAncestor) return true
    n = n.parent ? getNode(n.parent) : null
  }
  return false
}

function descendants(id, out = []) {
  for (const c of getNode(id).children) {
    out.push(c)
    descendants(c, out)
  }
  return out
}

function absPos(id) {
  let x = 0
  let y = 0
  let n = getNode(id)
  while (n) {
    x += n.x
    y += n.y
    n = n.parent ? getNode(n.parent) : null
  }
  return { x, y }
}

function absRect(id) {
  const n = getNode(id)
  const p = absPos(id)
  return { x: p.x, y: p.y, w: n.w, h: n.h }
}

function canHaveChildren(n) {
  return n && n.type === 'frame'
}

function hasLayout(n) {
  return n && n.type === 'frame' && n.layout.mode !== 'none'
}

function detach(id) {
  const list = siblingsOf(id)
  const i = list.indexOf(id)
  if (i >= 0) list.splice(i, 1)
  return i
}

function attach(id, parentId, index) {
  const n = getNode(id)
  n.parent = parentId || null
  const list = parentId ? getNode(parentId).children : Nova.doc.roots
  if (index == null || index < 0 || index > list.length) list.push(id)
  else list.splice(index, 0, id)
}

function reparent(id, parentId, index, keepAbs = true) {
  const n = getNode(id)
  const before = absPos(id)
  const oldParent = n.parent
  const oldIndex = detach(id)
  if (oldParent === (parentId || null) && index != null && oldIndex < index) index -= 1
  attach(id, parentId, index)
  if (keepAbs) {
    const pp = parentId ? absPos(parentId) : { x: 0, y: 0 }
    n.x = before.x - pp.x
    n.y = before.y - pp.y
  }
}

function addNode(node, parentId, index) {
  Nova.doc.nodes[node.id] = node
  attach(node.id, parentId, index)
  return node
}

function removeNode(id) {
  if (!getNode(id)) return
  for (const d of descendants(id)) delete Nova.doc.nodes[d]
  detach(id)
  delete Nova.doc.nodes[id]
}

function cloneSubtree(id, map = {}) {
  const src = getNode(id)
  const copy = JSON.parse(JSON.stringify(src))
  copy.id = uid()
  map[src.id] = copy.id
  const kids = []
  const out = [copy]
  for (const c of src.children) {
    const sub = cloneSubtree(c, map)
    sub[0].parent = copy.id
    kids.push(sub[0].id)
    out.push(...sub)
  }
  copy.children = kids
  return out
}

function remapTargets(nodes, map) {
  for (const n of nodes) if (n.rb.target && map[n.rb.target]) n.rb.target = map[n.rb.target]
}

//--//History//--
function snapshot() {
  const { assets, ...rest } = Nova.doc
  return JSON.stringify(rest)
}

function resetHistory() {
  Nova.history = []
  Nova.future = []
  Nova.lastSnap = snapshot()
}

function commit() {
  const s = snapshot()
  if (s === Nova.lastSnap) return false
  Nova.history.push(Nova.lastSnap)
  if (Nova.history.length > 200) Nova.history.shift()
  Nova.lastSnap = s
  Nova.future = []
  scheduleAutosave()
  scheduleLiveSync()
  return true
}

function restore(snap) {
  const assets = Nova.doc.assets
  Nova.doc = JSON.parse(snap)
  Nova.doc.assets = assets
  Nova.sel = Nova.sel.filter(id => getNode(id))
  Nova.lastSnap = snap
  refresh()
  scheduleAutosave()
  scheduleLiveSync()
}

function undo() {
  if (!Nova.history.length) return
  Nova.future.push(Nova.lastSnap)
  restore(Nova.history.pop())
}

function redo() {
  if (!Nova.future.length) return
  Nova.history.push(Nova.lastSnap)
  restore(Nova.future.pop())
}
