//--//Builder//--
function deepAssign(target, src) {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') deepAssign(target[k], v)
    else target[k] = v
  }
  return target
}

function T(type, parent, props = {}) {
  const n = makeNode(type)
  const { fill, stroke, shadow, ...rest } = props
  deepAssign(n, rest)
  if (fill === 'none') n.fill.type = 'none'
  else if (typeof fill === 'string') n.fill = { ...n.fill, type: 'solid', color: fill, alpha: 1 }
  else if (Array.isArray(fill)) n.fill = { ...n.fill, type: 'gradient', angle: fill[2] == null ? 90 : fill[2], stops: [{ pos: 0, color: fill[0], alpha: 1 }, { pos: 1, color: fill[1], alpha: 1 }] }
  else if (fill) n.fill = { ...n.fill, ...fill }
  if (stroke) n.stroke = { enabled: true, color: stroke[0], width: stroke[1], alpha: stroke[2] == null ? 1 : stroke[2] }
  if (shadow) n.shadow = { ...n.shadow, enabled: true, ...(shadow === true ? {} : shadow) }
  addNode(n, parent ? parent.id : null)
  return n
}

function label(parent, content, size, extra = {}) {
  return T('text', parent, { name: extra.name || content.slice(0, 24), text: { content, font: 'FredokaOne', size, color: '#ffffff', ...(extra.text || {}) }, ...extra.props })
}

function buildTemplateDoc(name, fn) {
  const saved = Nova.doc
  Nova.doc = newDoc()
  Nova.doc.name = name
  fn()
  const doc = Nova.doc
  Nova.doc = saved
  return doc
}

function hbox(parent, props) {
  return T('frame', parent, { fill: 'none', clip: false, ...props, layout: { mode: 'horizontal', alignCross: 'center', hugW: true, hugH: true, ...(props.layout || {}) } })
}

function vbox(parent, props) {
  return T('frame', parent, { fill: 'none', clip: false, ...props, layout: { mode: 'vertical', hugW: true, hugH: true, ...(props.layout || {}) } })
}

//--//Icons//--
const PK = {
  coin: '01 Currency/Coins/Coin_Bold.png',
  gem: '01 Currency/Gems/Gem_Blue_Bold.png',
  shop: '05 Menu Buttons/Shop/ShopBasket_Glossy.png',
  paw: '05 Menu Buttons/Pets/PetPaw_Glossy.png',
  settings: '05 Menu Buttons/Settings/Settings_Glossy.png',
  gift: '05 Menu Buttons/Gifts/Gift_Glossy.png',
  crown: '05 Menu Buttons/VIP & Leaderboard/Crown_Glossy.png',
  sword: '07 Items/Weapons/Sword_Flat_Regular.png',
  shield: '07 Items/Shields/Shield_Glossy.png',
  energy: '04 Luck & Boosts/Boosts/Energy_Glossy.png',
  clover: '04 Luck & Boosts/Clovers/Clover_Bold.png',
  music: '05 Menu Buttons/Audio/Music_Glossy.png',
  sound: '05 Menu Buttons/Audio/Sound_Glossy.png',
}
const TemplateIcons = { done: false, running: null }

function packIcon(parent, key, size, fallback, fallbackSize) {
  const info = IconLib.packInfo[PK[key]]
  if (!info) return label(parent, fallback, fallbackSize || Math.round(size * 0.7), { name: 'Icon' })
  Nova.doc.assets[info.ref] = info.src
  const n = makePackNode(PK[key], size)
  n.name = 'Icon'
  addNode(n, parent.id)
  return n
}

function warmTemplateIcons() {
  if (TemplateIcons.done) return Promise.resolve(false)
  if (!TemplateIcons.running) {
    const before = Object.keys(IconLib.packInfo).length
    TemplateIcons.running = loadIcons().then(() => Promise.all(Object.values(PK).map(p => fetchPackIcon(p).catch(() => null)))).then(all => {
      TemplateIcons.running = null
      TemplateIcons.done = all.every(Boolean)
      if (Object.keys(IconLib.packInfo).length === before) return false
      for (const k of Object.keys(templateDocs)) delete templateDocs[k]
      return true
    })
  }
  return TemplateIcons.running
}

//--//Templates//--
const TEMPLATES = [
  {
    id: 'shop',
    name: 'Item Shop',
    tags: ['Template', 'Shop', 'Grid'],
    art: ['#ff9a3c', '#3b1d6e'],
    build() {
      const screen = T('frame', null, { name: 'Shop Screen', w: 1280, h: 720, fill: 'none', rb: { rootMode: 'screen' } })
      const open = T('frame', screen, { name: 'Open Shop [button]', x: 32, y: 616, w: 168, h: 72, radius: 20, fill: ['#ffd23f', '#ff9a00'], stroke: ['#7a3d00', 3], rb: { cy: 'bottom', press: true }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center', gap: 8 } })
      packIcon(open, 'shop', 44, '🛒', 28)
      label(open, 'SHOP', 28, { name: 'Label', text: { stroke: true, strokeColor: '#7a3d00', strokeWidth: 2 } })
      const panel = T('frame', screen, { name: 'Shop Panel', x: 290, y: 80, w: 700, h: 560, radius: 28, fill: ['#2a2350', '#171230'], stroke: ['#0b0820', 4], rb: { cx: 'center', cy: 'center', startHidden: true }, shadow: { y: 12, blur: 40, alpha: 0.5 } })
      const head = T('frame', panel, { name: 'Header', x: 0, y: 0, w: 700, h: 88, fill: 'none', rb: { cx: 'stretch' } })
      label(head, 'Item Shop', 40, { name: 'Title', props: { x: 32, y: 22 } })
      const close = T('frame', head, { name: 'Close [button]', x: 628, y: 22, w: 48, h: 48, radius: 14, fill: '#ff4d6d', stroke: ['#7a0f24', 3], rb: { cx: 'right', press: true }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
      label(close, 'X', 26, { name: 'X' })
      const tabs = hbox(panel, { name: 'Tabs', x: 32, y: 92, layout: { gap: 8 } })
      ;['Featured', 'Boosts', 'Pets'].forEach((t, i) => {
        const tab = T('frame', tabs, { name: `${t} Tab [button]`, w: 120, h: 40, radius: 20, fill: i === 0 ? '#ffffff' : '#ffffff', layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
        tab.fill.alpha = i === 0 ? 1 : 0.08
        label(tab, t, 18, { text: { color: i === 0 ? '#1b1640' : '#c9c3ff' } })
      })
      const grid = T('frame', panel, { name: 'Items [scroll]', x: 32, y: 152, w: 636, h: 376, radius: 20, fill: '#120e28', layout: { mode: 'grid', gap: 14, padT: 14, padR: 14, padB: 14, padL: 14 } })
      const items = [['🗡️', 'Blade', '#4fd1c5', 250, 'sword'], ['🛡️', 'Shield', '#f6ad55', 400, 'shield'], ['🐉', 'Dragon', '#b794f4', 1200], ['⚡', 'Speed', '#68d391', 150, 'energy'], ['💎', 'Gems', '#63b3ed', 99, 'gem'], ['🍀', 'Luck', '#fc8181', 300, 'clover']]
      items.forEach(([icon, nm, c, price, key]) => {
        const card = T('frame', grid, { name: nm, w: 192, h: 166, radius: 18, fill: [c, '#241d4a'], layout: { mode: 'vertical', alignMain: 'center', alignCross: 'center', gap: 6, padB: 12, padT: 10 } })
        if (key) packIcon(card, key, 64, icon, 44)
        else label(card, icon, 44, { name: 'Icon' })
        label(card, nm, 20)
        const buy = T('frame', card, { name: 'Buy [button]', w: 132, h: 36, radius: 12, fill: '#22c55e', stroke: ['#0f5a2a', 2], rb: { hover: true, hoverColor: '#3ee07a', press: true }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center', gap: 4 } })
        if (IconLib.packInfo[PK.coin]) {
          packIcon(buy, 'coin', 22)
          label(buy, String(price), 18, { name: 'Price' })
        } else label(buy, `🪙 ${price}`, 18, { name: 'Price' })
      })
      open.rb.action = 'toggle'
      open.rb.target = panel.id
      close.rb.action = 'close'
      close.rb.target = panel.id
    },
  },
  {
    id: 'hud',
    name: 'Game HUD',
    tags: ['Template', 'HUD', 'Bars'],
    art: ['#00d4ff', '#0a1a3a'],
    build() {
      const screen = T('frame', null, { name: 'HUD', w: 1280, h: 720, fill: 'none', rb: { rootMode: 'screen' } })
      const top = hbox(screen, { name: 'Currencies', x: 24, y: 24, layout: { gap: 12 } })
      for (const [icon, value, c, key] of [['🪙', '12,450', '#ffcc33', 'coin'], ['💎', '320', '#5ee7ff', 'gem']]) {
        const pill = T('frame', top, { name: 'Currency', w: 180, h: 52, radius: 26, fill: '#05070f', stroke: ['#ffffff', 2, 0.15], layout: { mode: 'horizontal', alignCross: 'center', gap: 10, padL: 8, padR: 18, hugW: true } })
        pill.fill.alpha = 0.55
        if (IconLib.packInfo[PK[key]]) packIcon(pill, key, 40)
        else {
          const coin = T('frame', pill, { name: 'Icon', w: 38, h: 38, radius: 19, fill: [c, '#ffffff', 135], layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
          label(coin, icon, 20)
        }
        label(pill, value, 24, { name: 'Amount' })
      }
      const side = vbox(screen, { name: 'Menu', x: 1184, y: 252, rb: { cx: 'right', cy: 'center' }, layout: { gap: 12 } })
      for (const [icon, nm, a, b, key] of [['🛒', 'Shop', '#ffb02e', '#ff6a00', 'shop'], ['🐾', 'Pets', '#7cf29c', '#14a44d', 'paw'], ['⚙️', 'Settings', '#9aa5ff', '#4b4fd8', 'settings']]) {
        const btn = T('frame', side, { name: `${nm} [button]`, w: 72, h: 72, radius: 20, fill: [a, b], stroke: ['#000000', 3, 0.35], rb: { press: true }, layout: { mode: 'vertical', alignMain: 'center', alignCross: 'center', gap: 0 } })
        packIcon(btn, key, 36, icon, 28)
        label(btn, nm, 13, { name: 'Label' })
      }
      const bars = vbox(screen, { name: 'Bars', x: 430, y: 610, rb: { cx: 'center', cy: 'bottom' }, layout: { gap: 8, alignCross: 'center' } })
      const hp = T('frame', bars, { name: 'Health', w: 420, h: 30, radius: 15, fill: '#05070f', stroke: ['#ffffff', 2, 0.2] })
      hp.fill.alpha = 0.6
      T('frame', hp, { name: 'Fill', x: 3, y: 3, w: 300, h: 24, radius: 12, fill: ['#ff5f6d', '#ffc371', 0] })
      label(hp, '❤ 72 / 100', 17, { name: 'Value', props: { x: 168, y: 4 } })
      const xp = T('frame', bars, { name: 'XP', w: 420, h: 12, radius: 6, fill: '#05070f' })
      xp.fill.alpha = 0.6
      T('frame', xp, { name: 'Fill', x: 2, y: 2, w: 180, h: 8, radius: 4, fill: ['#5ee7ff', '#8b5cf6', 0] })
      const lvl = T('ellipse', screen, { name: 'Level Badge', x: 24, y: 620, w: 76, h: 76, fill: ['#8b5cf6', '#3b0f8a', 135], stroke: ['#ffffff', 3, 0.8], rb: { cy: 'bottom' } })
      label(screen, '12', 34, { name: 'Level', props: { x: 44, y: 638, rb: { cy: 'bottom' } } })
      lvl.shadow = { ...lvl.shadow, enabled: true, y: 4, blur: 12 }
    },
  },
  {
    id: 'daily',
    name: 'Daily Rewards',
    tags: ['Template', 'Rewards', 'Popup'],
    art: ['#ffe259', '#ff4e50'],
    build() {
      const panel = T('frame', null, { name: 'Daily Rewards', w: 780, h: 520, radius: 32, fill: ['#3a1c71', '#1a0b3b'], stroke: ['#120626', 4], rb: { rootMode: 'center' }, layout: { mode: 'vertical', alignCross: 'center', gap: 18, padT: 32, padB: 32, padL: 32, padR: 32, hugH: true } })
      label(panel, 'Daily Rewards', 44, { text: { stroke: true, strokeColor: '#120626', strokeWidth: 3 } })
      label(panel, 'Come back every day for bigger prizes', 18, { name: 'Subtitle', text: { color: '#c9b6ff', font: 'GothamSSm', weight: 500 } })
      const grid = T('frame', panel, { name: 'Days', w: 716, h: 280, fill: 'none', clip: false, layout: { mode: 'grid', gap: 12, alignMain: 'center' } })
      const prizes = ['🪙 100', '🪙 250', '💎 10', '🪙 500', '💎 25', '🎁 Box', '👑 Mega']
      prizes.forEach((p, i) => {
        const claimed = i < 2
        const today = i === 2
        const tile = T('frame', grid, { name: `Day ${i + 1}`, w: 160, h: 130, radius: 20, fill: today ? ['#ffe259', '#ffa751'] : claimed ? '#2b174f' : ['#4b2a8a', '#2e1760'], stroke: today ? ['#ffffff', 3] : ['#000000', 2, 0.3], layout: { mode: 'vertical', alignMain: 'center', alignCross: 'center', gap: 4 } })
        label(tile, `Day ${i + 1}`, 16, { text: { color: today ? '#5a2a00' : '#c9b6ff' } })
        packIcon(tile, { '🪙': 'coin', '💎': 'gem', '🎁': 'gift', '👑': 'crown' }[p.split(' ')[0]], 48, p.split(' ')[0], 40)
        label(tile, claimed ? '✓ Claimed' : p.split(' ')[1], 16, { name: 'Amount', text: { color: today ? '#5a2a00' : '#ffffff' } })
        if (claimed) tile.opacity = 0.6
      })
      const claim = T('frame', panel, { name: 'Claim [button]', w: 260, h: 64, radius: 20, fill: ['#5eff8f', '#16b34a'], stroke: ['#0a5a24', 3], rb: { press: true, hover: false }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' }, shadow: { y: 6, blur: 0, alpha: 0.35 } })
      label(claim, 'CLAIM', 30, { text: { stroke: true, strokeColor: '#0a5a24', strokeWidth: 2 } })
    },
  },
  {
    id: 'settings',
    name: 'Settings Menu',
    tags: ['Template', 'Settings', 'Toggles'],
    art: ['#43e97b', '#0b2b2b'],
    build() {
      const panel = T('frame', null, { name: 'Settings', w: 560, h: 600, radius: 28, fill: '#11151c', stroke: ['#ffffff', 2, 0.08], rb: { rootMode: 'center' }, layout: { mode: 'vertical', gap: 14, padT: 28, padB: 28, padL: 28, padR: 28, hugH: true }, shadow: { y: 20, blur: 60, alpha: 0.6 } })
      const head = T('frame', panel, { name: 'Header', w: 504, h: 44, fill: 'none', fillW: true, layout: { mode: 'horizontal', alignMain: 'between', alignCross: 'center' } })
      label(head, 'Settings', 32, { text: { font: 'GothamSSm', weight: 700 } })
      const x = T('frame', head, { name: 'Close [button]', w: 40, h: 40, radius: 20, fill: '#ffffff', rb: { press: true }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
      x.fill.alpha = 0.08
      label(x, '✕', 18, { text: { font: 'GothamSSm' } })
      const rows = [['🎵', 'Music', true, 'music'], ['🔊', 'Sound effects', true, 'sound'], ['🌓', 'Shadows', false], ['🚀', 'Performance mode', false]]
      for (const [icon, nm, on, key] of rows) {
        const row = T('frame', panel, { name: nm, w: 504, h: 64, radius: 18, fill: '#1a2029', fillW: true, layout: { mode: 'horizontal', alignMain: 'between', alignCross: 'center', padL: 18, padR: 14 } })
        const left = hbox(row, { name: 'Label', layout: { gap: 12 } })
        if (key) packIcon(left, key, 30, icon, 22)
        else label(left, icon, 22)
        label(left, nm, 20, { text: { font: 'GothamSSm', weight: 500 } })
        const sw = T('frame', row, { name: 'Toggle [button]', w: 60, h: 34, radius: 17, fill: on ? '#22c55e' : '#3a4250', rb: { press: true }, layout: { mode: 'horizontal', alignMain: on ? 'end' : 'start', alignCross: 'center', padL: 4, padR: 4 } })
        T('ellipse', sw, { name: 'Knob', w: 26, h: 26, fill: '#ffffff', shadow: { y: 2, blur: 4, alpha: 0.3 } })
      }
      const slider = T('frame', panel, { name: 'Sensitivity', w: 504, h: 92, radius: 18, fill: '#1a2029', fillW: true, layout: { mode: 'vertical', gap: 14, padL: 18, padR: 18, padT: 16, padB: 16 } })
      label(slider, '🎮  Camera sensitivity', 20, { text: { font: 'GothamSSm', weight: 500 } })
      const track = T('frame', slider, { name: 'Track', w: 468, h: 10, radius: 5, fill: '#3a4250', fillW: true, clip: false })
      T('frame', track, { name: 'Fill', x: 0, y: 0, w: 300, h: 10, radius: 5, fill: ['#22c55e', '#4ade80', 0] })
      T('ellipse', track, { name: 'Knob', x: 288, y: -7, w: 24, h: 24, fill: '#ffffff', shadow: { y: 2, blur: 6, alpha: 0.4 } })
    },
  },
  {
    id: 'loading',
    name: 'Loading Screen',
    tags: ['Template', 'Loading', 'Fullscreen'],
    art: ['#7f00ff', '#e100ff'],
    build() {
      const screen = T('frame', null, { name: 'Loading Screen', w: 1280, h: 720, fill: ['#1b0638', '#000000', 90], rb: { rootMode: 'screen' } })
      T('ellipse', screen, { name: 'Glow', x: 340, y: 40, w: 600, h: 600, fill: { type: 'gradient', angle: 90, stops: [{ pos: 0, color: '#a855f7', alpha: 0.35 }, { pos: 1, color: '#a855f7', alpha: 0 }] }, rb: { cx: 'center', cy: 'center' } })
      const col = vbox(screen, { name: 'Content', x: 340, y: 230, rb: { cx: 'center', cy: 'center' }, layout: { gap: 18, alignCross: 'center' } })
      label(col, 'ADVENTURE', 84, { name: 'Title', text: { font: 'LuckiestGuy', stroke: true, strokeColor: '#3b0764', strokeWidth: 4 } })
      label(col, 'Loading the world…', 22, { name: 'Status', text: { font: 'GothamSSm', weight: 500, color: '#d8b4fe' } })
      const bar = T('frame', col, { name: 'Progress', w: 520, h: 18, radius: 9, fill: '#ffffff', stroke: ['#ffffff', 1, 0.15] })
      bar.fill.alpha = 0.1
      T('frame', bar, { name: 'Fill', x: 0, y: 0, w: 340, h: 18, radius: 9, fill: ['#a855f7', '#ec4899', 0], shadow: { blur: 16, alpha: 0.6, color: '#d946ef', y: 0 } })
      label(screen, 'Tip: Hold Shift to sprint', 18, { name: 'Tip', props: { x: 540, y: 660, rb: { cx: 'center', cy: 'bottom' } }, text: { font: 'GothamSSm', color: '#9ca3af' } })
    },
  },
  {
    id: 'inventory',
    name: 'Inventory',
    tags: ['Template', 'Inventory', 'Tabs'],
    art: ['#4facfe', '#1e1b4b'],
    build() {
      const panel = T('frame', null, { name: 'Inventory', w: 920, h: 560, radius: 28, fill: ['#1e2140', '#121428'], stroke: ['#06081a', 4], rb: { rootMode: 'center' } })
      label(panel, 'Inventory', 36, { name: 'Title', props: { x: 28, y: 22 } })
      const tabs = vbox(panel, { name: 'Tabs', x: 28, y: 88, layout: { gap: 10 } })
      ;[['⭐', 'All'], ['🗡️', 'Weapons'], ['🐾', 'Pets'], ['🧪', 'Potions']].forEach(([icon, nm], i) => {
        const t = T('frame', tabs, { name: `${nm} [button]`, w: 160, h: 48, radius: 14, fill: i === 0 ? ['#4facfe', '#3b5bfd', 0] : '#2a2e55', rb: { press: true }, layout: { mode: 'horizontal', alignCross: 'center', gap: 10, padL: 14 } })
        label(t, icon, 20)
        label(t, nm, 18)
      })
      const grid = T('frame', panel, { name: 'Slots [scroll]', x: 208, y: 88, w: 420, h: 444, radius: 18, fill: '#0d0f22', layout: { mode: 'grid', gap: 10, padT: 12, padL: 12, padR: 12, padB: 12 } })
      const rarity = ['#9ca3af', '#22c55e', '#3b82f6', '#a855f7', '#f59e0b']
      const icons = ['🗡️', '🏹', '🪓', '🛡️', '🐉', '🦊', '🧪', '💍', '🔮', '🍖', '🪄', '🐺']
      icons.forEach((icon, i) => {
        const c = rarity[i % rarity.length]
        const slot = T('frame', grid, { name: `Slot ${i + 1} [button]`, w: 88, h: 88, radius: 16, fill: [c, '#151833'], stroke: [c, 2], rb: { press: true }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
        slot.fill.stops[0].alpha = 0.45
        label(slot, icon, 38)
      })
      const detail = T('frame', panel, { name: 'Details', x: 648, y: 88, w: 244, h: 444, radius: 18, fill: '#191c38', layout: { mode: 'vertical', alignCross: 'center', gap: 10, padT: 24, padL: 18, padR: 18, padB: 18 } })
      const big = T('frame', detail, { name: 'Preview', w: 150, h: 150, radius: 75, fill: ['#a855f7', '#151833'], stroke: ['#a855f7', 3], layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
      label(big, '🐉', 72)
      label(detail, 'Ember Dragon', 24)
      const pill = T('frame', detail, { name: 'Rarity', w: 90, h: 26, radius: 13, fill: '#a855f7', layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center', hugW: true, padL: 12, padR: 12 } })
      label(pill, 'EPIC', 14)
      label(detail, '+25% coins while equipped. Breathes tiny harmless fire.', 15, { name: 'Description', props: { w: 208 }, text: { font: 'GothamSSm', color: '#b8bde8', autoSize: 'height', alignX: 'center' } })
      const equip = T('frame', detail, { name: 'Equip [button]', w: 208, h: 50, radius: 16, fill: ['#4ade80', '#16a34a'], stroke: ['#0a5a24', 3], rb: { press: true }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
      label(equip, 'EQUIP', 24)
    },
  },
]

function templateDoc(id) {
  const t = TEMPLATES.find(x => x.id === id)
  return buildTemplateDoc(t.name, t.build)
}
