//--//Config//--
const BRIDGE_URL = 'http://127.0.0.1:34872'

const ROBLOX_FONTS = ['BuilderSans', 'BuilderExtended', 'BuilderMono', 'GothamSSm', 'SourceSansPro', 'Montserrat', 'FredokaOne', 'LuckiestGuy', 'Bangers', 'Arimo', 'Roboto', 'RobotoCondensed', 'RobotoMono', 'Ubuntu', 'Oswald', 'Nunito', 'PressStart2P', 'TitilliumWeb', 'PermanentMarker', 'Merriweather', 'Inconsolata', 'Kalam', 'SpecialElite', 'Michroma', 'Amaranth', 'AmaticSC', 'Creepster', 'DenkOne', 'Fondamento', 'GrenzeGotisch', 'IndieFlower', 'JosefinSans', 'Jura', 'PatrickHand', 'Sarpanch', 'ComicNeueAngular', 'AccanthisADFStd', 'Guru', 'HighwayGothic', 'Zekton']

const WEB_FONTS = {
  BuilderSans: 'Inter', BuilderExtended: 'Inter', BuilderMono: 'JetBrains Mono', GothamSSm: 'Montserrat', SourceSansPro: 'Source Sans 3',
  Montserrat: 'Montserrat', FredokaOne: 'Fredoka', LuckiestGuy: 'Luckiest Guy', Bangers: 'Bangers', Arimo: 'Arimo', Roboto: 'Roboto',
  RobotoCondensed: 'Roboto Condensed', RobotoMono: 'Roboto Mono', Ubuntu: 'Ubuntu', Oswald: 'Oswald', Nunito: 'Nunito',
  PressStart2P: 'Press Start 2P', TitilliumWeb: 'Titillium Web', PermanentMarker: 'Permanent Marker', Merriweather: 'Merriweather',
  Inconsolata: 'Inconsolata', Kalam: 'Kalam', SpecialElite: 'Special Elite', Michroma: 'Michroma', Amaranth: 'Amaranth',
  AmaticSC: 'Amatic SC', Creepster: 'Creepster', DenkOne: 'Denk One', Fondamento: 'Fondamento', GrenzeGotisch: 'Grenze Gotisch',
  IndieFlower: 'Indie Flower', JosefinSans: 'Josefin Sans', Jura: 'Jura', PatrickHand: 'Patrick Hand', Sarpanch: 'Sarpanch',
  ComicNeueAngular: 'Comic Neue', AccanthisADFStd: 'Cormorant Garamond', Guru: 'Teko', HighwayGothic: 'Overpass', Zekton: 'Orbitron',
}

const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900]
const WEIGHT_NAMES = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Heavy' }

//--//State//--
const Nova = {
  doc: null,
  fileId: null,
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
  altDown: false,
  rulers: true,
  collapsed: new Set(),
  pixelGrid: true,
  anchor: null,
  lastSelKey: '',
  fonts: ROBLOX_FONTS.slice().sort(),
  rbxFonts: false,
  studio: { bridge: false, plugin: false },
  live: false,
  liveRoots: new Set(),
  els: new Map(),
  panelTab: 'design',
  leftTab: 'layers',
  layerFilter: '',
}

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function newDoc() {
  const page = { id: uid(), name: 'Page 1', roots: [] }
  return {
    version: 2,
    name: 'Untitled',
    nodes: {},
    pages: [page],
    pageId: page.id,
    roots: page.roots,
    assets: {},
    styles: [],
    comments: [],
    settings: { sizing: 'constraints', refW: 1920, refH: 1080, bg: '#0a0a0a' },
  }
}

function fontCss(family) {
  const web = WEB_FONTS[family] ? `"${WEB_FONTS[family]}", ` : ''
  const local = Nova.rbxFonts ? `"rbx-${family}", ` : ''
  return `${local}${web}"Inter", "Segoe UI", sans-serif`
}

function makeNode(type, extra) {
  const names = { frame: 'Frame', rect: 'Rectangle', ellipse: 'Ellipse', text: 'Text', image: 'Image', vector: 'Vector' }
  const count = Nova.doc ? Object.values(Nova.doc.nodes).filter(n => n.type === type).length + 1 : 1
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
    shadow: { enabled: false, color: '#000000', alpha: 0.35, x: 0, y: 6, blur: 16, spread: 0 },
    radius: 0,
    studs: { type: 'none', size: 32, opacity: 0.6 },
    clip: false,
    layout: { mode: 'none', gap: 10, padT: 0, padR: 0, padB: 0, padL: 0, alignMain: 'start', alignCross: 'start', wrap: false, hugW: false, hugH: false },
    fillW: false,
    fillH: false,
    component: false,
    instanceOf: null,
    master: null,
    ov: {},
    rb: { cls: 'auto', cx: 'left', cy: 'top', action: 'none', target: '', anim: 'pop', hover: false, hoverColor: '#e0e0e0', press: false, placeholder: '', scrollDir: 'Y', rootMode: 'auto', autoScale: true, startHidden: false },
  }
  if (type === 'frame') node.clip = true
  if (type === 'rect' || type === 'ellipse') node.fill.color = '#d9d9d9'
  if (type === 'text') {
    node.fill.type = 'none'
    node.text = { content: 'Text', font: 'BuilderSans', weight: 400, italic: false, size: 24, color: '#000000', alpha: 1, alignX: 'left', alignY: 'center', autoSize: 'width', lineHeight: 1, scaled: false, stroke: false, strokeColor: '#000000', strokeWidth: 2, case: 'none', truncate: false, rich: false }
  }
  if (type === 'image') {
    node.fill.type = 'none'
    node.image = { ref: '', assetId: '', fit: 'stretch', tint: '#ffffff' }
  }
  if (type === 'vector') {
    node.fill.color = '#d9d9d9'
    node.vector = { kind: 'path', d: '', vb: [100, 100], sides: 5, ratio: 0.45, rule: 'nonzero' }
  }
  return Object.assign(node, extra || {})
}

//--//Pages//--
function currentPage() {
  return Nova.doc.pages.find(p => p.id === Nova.doc.pageId) || Nova.doc.pages[0]
}

function linkPage(doc = Nova.doc) {
  const page = doc.pages.find(p => p.id === doc.pageId) || doc.pages[0]
  doc.pageId = page.id
  doc.roots = page.roots
}

function pageOf(id) {
  const root = rootOf(id)
  return Nova.doc.pages.find(p => p.roots.includes(root))
}

//--//Tree//--
function getNode(id) {
  return Nova.doc.nodes[id]
}

function siblingsOf(id) {
  const n = getNode(id)
  if (n.parent) return getNode(n.parent).children
  const page = Nova.doc.pages.find(p => p.roots.includes(id))
  return page ? page.roots : Nova.doc.roots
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
  return n && n.type === 'frame' && !n.instanceOf && !n.master
}

function hasLayout(n) {
  return n && n.type === 'frame' && n.layout.mode !== 'none'
}

function isInstancePart(n) {
  return !!(n && (n.instanceOf || n.master))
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
  const { assets, roots, ...rest } = Nova.doc
  return JSON.stringify(rest)
}

function resetHistory() {
  Nova.history = []
  Nova.future = []
  Nova.lastSnap = snapshot()
}

function commit() {
  if (Object.values(Nova.doc.nodes).some(n => n.instanceOf)) {
    trackOverrides()
    syncAllInstances()
    relayout()
  }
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
  linkPage()
  Nova.sel = Nova.sel.filter(id => getNode(id))
  Nova.lastSnap = snap
  refresh()
  renderPages()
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
