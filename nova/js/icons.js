//--//Config//--
const GAME_GROUPS = {
  Weapons: ['sword', 'axe', 'bow', 'dagger', 'katana', 'mace', 'spear', 'trident', 'scythe', 'whip', 'hammer', 'gun', 'pistol', 'rifle', 'cannon', 'bomb', 'grenade', 'crossbow', 'arrow', 'bullet'],
  Armor: ['shield', 'helmet', 'armor', 'boot', 'glove', 'ring', 'amulet', 'necklace'],
  Treasure: ['coin', 'gem', 'crystal', 'diamond', 'crown', 'chest', 'treasure', 'gold', 'money', 'cash', 'trophy', 'medal', 'ribbon', 'laurel', 'key', 'gift', 'present'],
  Magic: ['potion', 'flask', 'cauldron', 'wand', 'staff', 'spell', 'rune', 'orb', 'magic', 'sparkle', 'scroll', 'book', 'mana'],
  Creatures: ['dragon', 'wolf', 'bear', 'lion', 'fox', 'owl', 'eagle', 'bat', 'spider', 'snake', 'ghost', 'zombie', 'skeleton', 'vampire', 'alien', 'monster', 'slime', 'chicken', 'cow', 'pig', 'sheep', 'horse', 'unicorn', 'phoenix', 'shark', 'whale', 'octopus', 'crab', 'turtle', 'frog', 'butterfly', 'bee', 'cat', 'dog', 'paw', 'skull'],
  Elements: ['fire', 'flame', 'lightning', 'bolt', 'ice', 'snowflake', 'water', 'drop', 'leaf', 'tree', 'sun', 'moon', 'star', 'cloud', 'tornado', 'planet'],
}
const ICON_TINTS = ['#ffcc33', '#ff6b4a', '#ff4d8d', '#b26bff', '#4d8dff', '#3fd2ff', '#3ee07a', '#ffffff']

const IconLib = { set: 'fluent', cat: 'All', query: '', tint: '#ffcc33', loaded: null }

//--//Load//--
function loadIcons() {
  if (!IconLib.loaded) {
    IconLib.loaded = new Promise((resolve, reject) => {
      if (window.NOVA_ICONS) return resolve()
      const s = document.createElement('script')
      s.src = 'vendor/icons.js'
      s.onload = () => {
        for (const el of Nova.els.values()) el._sig = null
        resolve()
      }
      s.onerror = reject
      document.head.appendChild(s)
    })
  }
  return IconLib.loaded
}

function iconNames(set) {
  const lib = window.NOVA_ICONS
  return lib ? Object.keys(lib[set].icons) : []
}

function iconCategory(set, name) {
  if (set === 'fluent') return window.NOVA_ICONS.fluent.icons[name][0]
  for (const [g, words] of Object.entries(GAME_GROUPS)) if (words.some(w => name.split('-').includes(w))) return g
  return 'Other'
}

function prettyIcon(name) {
  return name.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

function iconPreviewUrl(set, name, tint) {
  const fake = { vector: { kind: 'icon', set, icon: name, tint: tint || IconLib.tint } }
  return svgUrl(fake)
}

function findIcon(query) {
  if (!window.NOVA_ICONS || !query) return null
  const q = String(query).toLowerCase().trim().replace(/\s+/g, '-')
  for (const set of ['fluent', 'game']) if (window.NOVA_ICONS[set].icons[q]) return { set, name: q }
  const words = q.split('-')
  let best = null
  for (const set of ['fluent', 'game']) {
    for (const name of iconNames(set)) {
      const parts = name.split('-')
      const score = words.filter(w => parts.includes(w)).length * 10 - parts.length + (set === 'fluent' ? 3 : 0)
      if (words.some(w => parts.includes(w)) && (!best || score > best.score)) best = { set, name, score }
    }
  }
  return best
}

//--//Insert//--
function makeIconNode(set, name) {
  const n = makeNode('vector', { name: prettyIcon(name) })
  n.vector = { kind: 'icon', set, icon: name, tint: IconLib.tint, outline: true, outlineColor: '#1d1630', shine: true, vb: [100, 100], d: '' }
  n.fill.type = 'none'
  n.w = 64
  n.h = 64
  return n
}

function insertIcon(set, name, at) {
  const sel = Nova.sel.length === 1 ? getNode(Nova.sel[0]) : null
  if (sel && sel.type === 'vector' && sel.vector.kind === 'icon' && IconLib.replace) {
    sel.vector.set = set
    sel.vector.icon = name
    sel.name = prettyIcon(name)
    commit()
    refresh()
    return
  }
  const n = makeIconNode(set, name)
  const parent = !at && sel && canHaveChildren(sel) ? sel.id : at ? frameAtPoint(at) : null
  const pp = parent ? absPos(parent) : { x: 0, y: 0 }
  let c = at
  if (!c) {
    const vp = document.getElementById('viewport').getBoundingClientRect()
    c = toWorld(vp.width / 2, vp.height / 2)
  }
  n.x = Math.round(c.x - n.w / 2 - pp.x)
  n.y = Math.round(c.y - n.h / 2 - pp.y)
  if (parent && !at) {
    const p = getNode(parent)
    n.x = Math.round((p.w - n.w) / 2)
    n.y = Math.round((p.h - n.h) / 2)
  }
  addNode(n, parent, null)
  Nova.sel = [n.id]
  commit()
  refresh()
}

function frameAtPoint(w) {
  const s = toScreen(w.x, w.y)
  const r = document.getElementById('viewport').getBoundingClientRect()
  return frameAt({ clientX: s.x + r.left, clientY: s.y + r.top })
}

//--//Panel//--
function renderIconPanel(list) {
  list.innerHTML = ''
  const wrap = ui.el('div', 'icon-panel')
  list.appendChild(wrap)
  if (!window.NOVA_ICONS) {
    wrap.appendChild(ui.el('div', 'empty', 'Loading icons…'))
    loadIcons().then(() => renderLayers())
    return
  }
  const sel = Nova.sel.length === 1 ? getNode(Nova.sel[0]) : null
  IconLib.replace = !!(sel && sel.type === 'vector' && sel.vector.kind === 'icon')
  if (IconLib.replace) wrap.appendChild(ui.el('div', 'icon-banner', 'Click an icon to swap the selected one'))
  const top = ui.el('div', 'icon-top')
  top.appendChild(ui.seg(IconLib.set, [['fluent', 'Cartoon'], ['game', 'Game']], v => {
    IconLib.set = v
    IconLib.cat = 'All'
    renderIconPanel(list)
  }))
  wrap.appendChild(top)
  if (IconLib.set === 'game') {
    const tints = ui.el('div', 'icon-tints')
    for (const c of ICON_TINTS) {
      const b = ui.el('button', 'tint' + (c === IconLib.tint ? ' on' : ''))
      b.style.background = c
      b.addEventListener('click', () => {
        IconLib.tint = c
        renderIconPanel(list)
      })
      tints.appendChild(b)
    }
    wrap.appendChild(tints)
  }
  const names = iconNames(IconLib.set)
  const cats = ['All', ...new Set(names.map(n => iconCategory(IconLib.set, n)))]
  const chips = ui.el('div', 'icon-cats')
  for (const c of cats) {
    const b = ui.el('button', c === IconLib.cat ? 'on' : '', c)
    b.addEventListener('click', () => {
      IconLib.cat = c
      renderIconPanel(list)
    })
    chips.appendChild(b)
  }
  wrap.appendChild(chips)
  const q = Nova.layerFilter.trim().toLowerCase().replace(/\s+/g, '-')
  const shown = names.filter(n => (IconLib.cat === 'All' || iconCategory(IconLib.set, n) === IconLib.cat) && (!q || n.includes(q)))
  const grid = ui.el('div', 'icon-grid')
  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue
      const b = en.target
      b.style.backgroundImage = iconPreviewUrl(IconLib.set, b.dataset.name)
      io.unobserve(b)
    }
  }, { root: list, rootMargin: '200px' })
  for (const name of shown) {
    const b = ui.el('button', 'icon-cell')
    b.dataset.name = name
    b.dataset.tip = prettyIcon(name)
    b.draggable = true
    b.addEventListener('click', () => insertIcon(IconLib.set, name))
    b.addEventListener('dragstart', e => e.dataTransfer.setData('application/x-nova-icon', JSON.stringify({ set: IconLib.set, name })))
    grid.appendChild(b)
    io.observe(b)
  }
  wrap.appendChild(ui.el('div', 'icon-count', `${shown.length} icons`))
  wrap.appendChild(grid)
  wrap.appendChild(ui.el('p', 'hint icon-credit', IconLib.set === 'fluent' ? 'Fluent Emoji by Microsoft, MIT license.' : 'Icons from game-icons.net by Lorc, Delapouite and contributors, CC BY 3.0.'))
}
