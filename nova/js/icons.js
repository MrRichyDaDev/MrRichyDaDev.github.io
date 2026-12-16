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

const PACK_STOP = ['face', 'stone', 'bag', 'icon', 'symbol', 'of', 'the']
const PACK_SYNONYMS = { close: ['cross'], x: ['cross'], exit: ['cross'], cancel: ['cross'], shop: ['shop', 'basket'], store: ['shop', 'basket'], cart: ['basket'], settings: ['settings', 'gear'], options: ['settings', 'gear'], money: ['cash'], gem: ['gem', 'diamond'], gems: ['gem', 'diamond'], diamond: ['diamond', 'gem'], coins: ['coin'], gold: ['coin'], lucky: ['luck', 'clover'], luck: ['luck', 'clover'], pet: ['pets', 'paw'], pets: ['pets', 'paw'], paw: ['paw'], sound: ['sound', 'music'], audio: ['sound', 'music'], quest: ['target', 'book'], quests: ['target', 'book'], daily: ['calendar', 'ticket'], present: ['gift'], boost: ['rocket', 'energy'], speed: ['rocket', 'energy', 'shoe'], power: ['energy'], rebirth: ['rebirth'], leaderboard: ['trophy', 'crown'], vip: ['vip', 'crown'], sword: ['sword'], plus: ['plus'], add: ['plus'], minus: ['minus'], back: ['back'], next: ['forward'], ok: ['check'], yes: ['check'], confirm: ['check'], chat: ['message'], stats: ['stats'], trade: ['trade'], backpack: ['backpack'], inventory: ['backpack'], bag: ['backpack'] }
const PACK_ODD = ['cart', 'mine', 'piggy', 'bundle', 'pixel', 'v2']
const PACK_STYLE = { glossy: 3, bold: 2, sim: 1, regular: 0, outline: -1, outline2: -1, white: -2 }

const IconLib = { set: 'pack', cat: 'All', query: '', tint: '#ffcc33', loaded: null, packInfo: {}, packIndex: null }

//--//Load//--
function loadScript(src, key) {
  return new Promise(resolve => {
    if (window[key]) return resolve()
    const s = document.createElement('script')
    s.src = src
    s.onload = () => resolve()
    s.onerror = () => resolve()
    document.head.appendChild(s)
  })
}

function loadIcons() {
  if (!IconLib.loaded) {
    IconLib.loaded = Promise.all([loadScript('vendor/icons.js', 'NOVA_ICONS'), loadScript('vendor/catalog.js', 'NOVA_CATALOG')]).then(() => {
      for (const el of Nova.els.values()) el._sig = null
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
  const pk = findPackIcon(query)
  if (pk && IconLib.packInfo[pk.name]) return pk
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

//--//Pack//--
function packTitle(path) {
  const file = path.split('/').pop().replace(/\.png$/i, '')
  return file.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim()
}

function packUrl(path) {
  const enc = path.split('/').map(encodeURIComponent).join('/')
  return Nova.studio.bridge ? BRIDGE_URL + '/catalog/' + enc : window.NOVA_CATALOG.base + enc
}

function packIndex() {
  if (!IconLib.packIndex) {
    IconLib.packIndex = []
    for (const f of window.NOVA_CATALOG ? window.NOVA_CATALOG.folders : []) {
      for (const path of f.files) {
        const title = packTitle(path)
        const parts = path.split('/')
        const words = title.toLowerCase().split(' ')
        IconLib.packIndex.push({ path, folder: f.label, title, words, hay: (title + ' ' + parts.slice(1, -1).join(' ')).toLowerCase() })
      }
    }
  }
  return IconLib.packIndex
}

function findPackIcon(query) {
  const raw = String(query || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  const groups = raw.filter(w => !PACK_STOP.includes(w)).map(w => PACK_SYNONYMS[w] || [w])
  if (!groups.length) return null
  const wantsKey = raw.includes('key') || raw.includes('keyboard')
  const wantsRank = raw.includes('rank') || raw.includes('tier')
  let best = null
  for (const e of packIndex()) {
    let hits = 0
    let score = 0
    for (const g of groups) {
      let top = 0
      g.forEach((w, i) => {
        const exact = e.words.includes(w)
        const part = !exact && e.words.some(x => x.startsWith(w) && w.length > 2)
        if (exact || part) top = Math.max(top, (exact ? 10 : 4) - i)
      })
      if (top) hits++
      score += top
    }
    if (hits * 2 < groups.length || !hits) continue
    score += hits * 6 - e.words.length * 2
    for (const w of e.words) score += PACK_STYLE[w] || (PACK_ODD.includes(w) ? -3 : 0)
    if (e.folder === 'Keyboard Keys' && !wantsKey) score -= 20
    if (e.folder === 'Rank Icons' && !wantsRank) score -= 12
    if (e.folder === 'Emojis') score -= 2
    if (!best || score > best.score) best = { set: 'pack', name: e.path, score }
  }
  return best
}

async function fetchPackIcon(path) {
  if (IconLib.packInfo[path]) {
    Nova.doc.assets[IconLib.packInfo[path].ref] = IconLib.packInfo[path].src
    return IconLib.packInfo[path]
  }
  const res = await fetch(packUrl(path))
  if (!res.ok) throw new Error('icon missing')
  const src = await readFileAsDataUrl(await res.blob())
  const img = await loadImage(src)
  const ref = hashString(src)
  Nova.doc.assets[ref] = src
  IconLib.packInfo[path] = { ref, src, iw: img.width, ih: img.height }
  return IconLib.packInfo[path]
}

async function prefetchIcons(queries) {
  await loadIcons()
  const paths = new Set()
  for (const q of queries) {
    if (q && q.charAt(0) === '/') paths.add(q.slice(1))
    else {
      const f = findPackIcon(q)
      if (f) paths.add(f.name)
    }
  }
  await Promise.all([...paths].map(p => fetchPackIcon(p).catch(() => null)))
}

function makePackNode(path, size = 96) {
  const info = IconLib.packInfo[path]
  const n = makeNode('image', { name: packTitle(path) })
  n.image.ref = info ? info.ref : ''
  n.image.fit = 'fit'
  n.image.pack = path
  const k = info ? size / Math.max(info.iw, info.ih) : 1
  n.w = info ? Math.max(1, Math.round(info.iw * k)) : size
  n.h = info ? Math.max(1, Math.round(info.ih * k)) : size
  return n
}

//--//Insert//--
function makeIconNode(set, name) {
  if (set === 'pack') return makePackNode(name, 64)
  const n = makeNode('vector', { name: prettyIcon(name) })
  n.vector = { kind: 'icon', set, icon: name, tint: IconLib.tint, outline: true, outlineColor: '#1d1630', shine: true, vb: [100, 100], d: '' }
  n.fill.type = 'none'
  n.w = 64
  n.h = 64
  return n
}

async function insertIcon(set, name, at) {
  if (set === 'pack') {
    try {
      await fetchPackIcon(name)
    } catch (err) {
      return toast('Could not load that icon', true)
    }
  }
  const sel = Nova.sel.length === 1 ? getNode(Nova.sel[0]) : null
  if (set === 'pack' && sel && sel.type === 'image' && sel.image.pack && IconLib.replace) {
    const info = IconLib.packInfo[name]
    const k = Math.max(sel.w, sel.h) / Math.max(info.iw, info.ih)
    sel.image.ref = info.ref
    sel.image.pack = name
    sel.w = Math.max(1, Math.round(info.iw * k))
    sel.h = Math.max(1, Math.round(info.ih * k))
    sel.name = packTitle(name)
    commit()
    refresh()
    return
  }
  if (set !== 'pack' && sel && sel.type === 'vector' && sel.vector.kind === 'icon' && IconLib.replace) {
    sel.vector.set = set
    sel.vector.icon = name
    sel.name = prettyIcon(name)
    commit()
    refresh()
    return
  }
  const n = set === 'pack' ? makePackNode(name, 96) : makeIconNode(set, name)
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
  if (!window.NOVA_ICONS || !window.NOVA_CATALOG) {
    wrap.appendChild(ui.el('div', 'empty', 'Loading icons…'))
    loadIcons().then(() => renderLayers())
    return
  }
  const pack = IconLib.set === 'pack'
  const sel = Nova.sel.length === 1 ? getNode(Nova.sel[0]) : null
  IconLib.replace = !!(sel && (pack ? sel.type === 'image' && sel.image.pack : sel.type === 'vector' && sel.vector.kind === 'icon'))
  if (IconLib.replace) wrap.appendChild(ui.el('div', 'icon-banner', 'Click an icon to swap the selected one'))
  const top = ui.el('div', 'icon-top')
  top.appendChild(ui.seg(IconLib.set, [['pack', 'UI Pack'], ['fluent', 'Cartoon'], ['game', 'Game']], v => {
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
  const q = Nova.layerFilter.trim().toLowerCase()
  let items
  let cats
  if (pack) {
    cats = ['All', ...window.NOVA_CATALOG.folders.map(f => f.label)]
    const words = q.split(/\s+/).filter(Boolean)
    items = packIndex().filter(e => (IconLib.cat === 'All' || e.folder === IconLib.cat) && words.every(w => e.hay.includes(w))).map(e => ({ key: e.path, title: e.title }))
  } else {
    const names = iconNames(IconLib.set)
    cats = ['All', ...new Set(names.map(n => iconCategory(IconLib.set, n)))]
    const dq = q.replace(/\s+/g, '-')
    items = names.filter(n => (IconLib.cat === 'All' || iconCategory(IconLib.set, n) === IconLib.cat) && (!dq || n.includes(dq))).map(n => ({ key: n, title: prettyIcon(n) }))
  }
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
  const grid = ui.el('div', 'icon-grid' + (pack ? ' pack' : ''))
  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue
      const b = en.target
      b.style.backgroundImage = pack ? `url("${packUrl(b.dataset.name)}")` : iconPreviewUrl(IconLib.set, b.dataset.name)
      io.unobserve(b)
    }
  }, { root: list, rootMargin: '200px' })
  for (const it of items) {
    const b = ui.el('button', 'icon-cell')
    b.dataset.name = it.key
    b.dataset.tip = it.title
    b.draggable = true
    b.addEventListener('click', () => insertIcon(IconLib.set, it.key))
    b.addEventListener('dragstart', e => e.dataTransfer.setData('application/x-nova-icon', JSON.stringify({ set: IconLib.set, name: it.key })))
    grid.appendChild(b)
    io.observe(b)
  }
  wrap.appendChild(ui.el('div', 'icon-count', `${items.length} icons`))
  wrap.appendChild(grid)
  const credit = { pack: 'Icons from the UI Icon Pack catalog. Rank and keyboard icons by RhosGFX (CC0).', fluent: 'Fluent Emoji by Microsoft, MIT license.', game: 'Icons from game-icons.net by Lorc, Delapouite and contributors, CC BY 3.0.' }
  wrap.appendChild(ui.el('p', 'hint icon-credit', credit[IconLib.set]))
}
