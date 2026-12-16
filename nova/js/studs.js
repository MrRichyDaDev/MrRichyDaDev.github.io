//--//Config//--
const STUD_TYPES = [
  ['none', 'None', ''],
  ['studs', 'Studs', '2881013914'],
  ['inlet', 'Inlet', '2881469226'],
  ['universal', 'Universal', '2881487862'],
  ['weld', 'Weld', '3447813050'],
  ['glue', 'Glue', '3527578761'],
]

const STUD_DEFAULT = { type: 'none', size: 32, opacity: 0.6 }
const studCache = {}

//--//Tiles//--
function studShapes(type) {
  const grad = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
  if (type === 'studs') {
    return `<defs>${grad('e', 'rgba(255,255,255,.8)', 'rgba(0,0,0,.55)')}</defs>
<rect x="17" y="18" width="34" height="34" rx="9" fill="#000" opacity=".3"/>
<rect x="14" y="14" width="36" height="36" rx="9" fill="#fff" opacity=".13"/>
<rect x="15" y="15" width="34" height="34" rx="8" fill="none" stroke="url(#e)" stroke-width="2.4"/>
<rect x="19" y="19" width="26" height="12" rx="6" fill="#fff" opacity=".14"/>`
  }
  if (type === 'inlet') {
    return `<defs>${grad('e', 'rgba(0,0,0,.65)', 'rgba(255,255,255,.7)')}</defs>
<circle cx="32" cy="32" r="16" fill="#000" opacity=".28"/>
<circle cx="32" cy="32" r="15" fill="none" stroke="url(#e)" stroke-width="2.6"/>
<circle cx="32" cy="35" r="9" fill="#fff" opacity=".08"/>`
  }
  if (type === 'universal') {
    return `<defs>${grad('e', 'rgba(255,255,255,.85)', 'rgba(0,0,0,.6)')}${grad('f', 'rgba(0,0,0,.6)', 'rgba(255,255,255,.75)')}</defs>
<rect x="17" y="18" width="34" height="34" rx="10" fill="#000" opacity=".28"/>
<rect x="14" y="14" width="36" height="36" rx="10" fill="#fff" opacity=".12"/>
<rect x="15" y="15" width="34" height="34" rx="9" fill="none" stroke="url(#e)" stroke-width="2.4"/>
<circle cx="32" cy="32" r="9" fill="#000" opacity=".3"/>
<circle cx="32" cy="32" r="8.5" fill="none" stroke="url(#f)" stroke-width="2"/>
<circle cx="32" cy="32" r="3.2" fill="#fff" opacity=".22"/>`
  }
  if (type === 'weld') {
    let d = ''
    const lines = [[-8, 20, 4], [6, 34, 4], [18, 46, 3.2], [30, 60, 3.6], [42, 72, 3], [54, 84, 3.4], [66, 96, 3]]
    for (const [a, b, w] of lines) d += `<path d="M${a} ${64} L${a + 64} 0" stroke="#fff" stroke-opacity=".28" stroke-width="${w}"/><path d="M${b - 20} 64 L${b + 44} 0" stroke="#000" stroke-opacity=".3" stroke-width="${w * 0.8}"/>`
    d += '<path d="M0 8L56 64M0 30L34 64M20 0L64 44M44 0L64 20" stroke="#fff" stroke-opacity=".16" stroke-width="2.2"/><path d="M0 18L46 64M12 0L64 52M38 0L64 26" stroke="#000" stroke-opacity=".2" stroke-width="1.8"/>'
    return d
  }
  if (type === 'glue') {
    const dots = [[8, 12, 2.4, 1], [22, 6, 1.6, 0], [40, 10, 3, 1], [56, 18, 2, 0], [12, 30, 1.8, 0], [30, 26, 2.8, 1], [48, 36, 1.7, 1], [60, 46, 2.6, 0], [6, 50, 2.7, 0], [24, 44, 1.6, 1], [38, 54, 2.4, 0], [52, 58, 1.7, 1], [16, 60, 1.5, 1], [58, 4, 1.5, 1], [34, 38, 1.5, 0]]
    return dots.map(([x, y, r, l]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${l ? '#fff' : '#000'}" opacity="${l ? 0.34 : 0.3}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.45}" fill="#fff" opacity=".35"/>`).join('')
  }
  return ''
}

function studTileSvg(type, opacity) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><g opacity="${opacity}">${studShapes(type)}</g></svg>`
}

function studUrl(type, opacity) {
  const key = type + '|' + opacity
  if (!studCache[key]) studCache[key] = `url("data:image/svg+xml,${encodeURIComponent(studTileSvg(type, opacity))}")`
  return studCache[key]
}

function studLayer(n) {
  const s = n.studs
  if (!s || !s.type || s.type === 'none') return ''
  if (n.type !== 'frame' && n.type !== 'rect' && n.type !== 'ellipse') return ''
  const size = Math.max(4, s.size || 32)
  return `${studUrl(s.type, Math.min(1, Math.max(0, s.opacity)))} 0 0 / ${size}px ${size}px repeat`
}

function studAssetId(type) {
  const t = STUD_TYPES.find(x => x[0] === type)
  return t ? t[2] : ''
}

//--//Panel//--
function renderStudSection(body, n) {
  if (n.type !== 'frame' && n.type !== 'rect' && n.type !== 'ellipse') return
  const cur = common(x => (x.studs ? x.studs.type : 'none'))
  const s = ui.section(body, 'Stud texture')
  const chips = ui.el('div', 'stud-chips')
  for (const [key, label] of STUD_TYPES) {
    const b = ui.el('button', 'stud-chip' + (cur === key ? ' active' : ''))
    b.dataset.stud = key
    const sw = ui.el('span', 'stud-swatch')
    if (key !== 'none') sw.style.background = `${studUrl(key, 1)} 0 0 / 100% 100% no-repeat, #6a6a6a`
    b.append(sw, ui.el('span', null, label))
    b.addEventListener('click', () => apply(x => {
      if (!x.studs) x.studs = { ...STUD_DEFAULT }
      x.studs.type = key
    }, { rerender: true }))
    chips.appendChild(b)
  }
  s.appendChild(chips)
  if (cur === 'none' || cur === '') return
  ui.row(s, ui.num('Tile', common(x => x.studs && x.studs.size), v => apply(x => x.studs && (x.studs.size = v)), { min: 4, max: 256, suffix: 'px', title: 'Tile size in pixels' }),
    ui.num(IC.opacity, Math.round(common(x => x.studs && x.studs.opacity) * 100), v => apply(x => x.studs && (x.studs.opacity = v / 100)), { min: 0, max: 100, suffix: '%', title: 'Texture opacity' }))
  s.appendChild(ui.el('p', 'hint', hasLayout(n) ? 'This frame uses auto layout, so the texture shows here but is not exported.' : 'Exports as a tiled ImageLabel named Studs, using the Roblox ' + STUD_TYPES.find(t => t[0] === cur)[1] + ' texture.'))
}

//--//Presets//--
const STUD_PRESETS = [
  ['Stud panel', 'panel', 240, 150],
  ['Stud button', 'button', 200, 150],
  ['Stud header', 'header', 240, 150],
  ['Stud tile', 'tile', 240, 150],
]

function studPresetNode(kind, parent) {
  if (kind === 'panel') {
    const f = T('frame', parent, { name: 'Stud Panel', w: 360, h: 240, radius: 12, fill: ['#3b4150', '#242831', 90], stroke: ['#101216', 3], shadow: { y: 8, blur: 24, alpha: 0.4 }, studs: { type: 'universal', size: 32, opacity: 0.55 } })
    return f
  }
  if (kind === 'button') {
    const f = T('frame', parent, { name: 'Stud Button [button]', w: 200, h: 56, radius: 10, fill: ['#ffd23f', '#ff9a00', 90], stroke: ['#6b3a00', 3], rb: { press: true, hover: true, hoverColor: '#ffe27a' }, studs: { type: 'studs', size: 28, opacity: 0.35 }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
    label(f, 'BUTTON', 24, { name: 'Label', text: { stroke: true, strokeColor: '#6b3a00', strokeWidth: 2 } })
    return f
  }
  if (kind === 'header') {
    const f = T('frame', parent, { name: 'Stud Header', w: 360, h: 52, radius: 10, fill: ['#6c7a99', '#454f66', 90], stroke: ['#161a24', 3], studs: { type: 'inlet', size: 24, opacity: 0.5 }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center' } })
    label(f, 'Title', 26, { name: 'Title', text: { stroke: true, strokeColor: '#161a24', strokeWidth: 2 } })
    return f
  }
  return T('frame', parent, { name: 'Stud Tile', w: 120, h: 120, radius: 8, fill: ['#8a8f9c', '#5b606c', 90], stroke: ['#202329', 3], studs: { type: 'weld', size: 32, opacity: 0.5 } })
}

function insertStudPreset(kind) {
  const vp = document.getElementById('viewport').getBoundingClientRect()
  const center = toWorld(vp.width / 2, vp.height / 2)
  const target = Nova.sel.length === 1 && canHaveChildren(getNode(Nova.sel[0])) && !hasLayout(getNode(Nova.sel[0])) ? getNode(Nova.sel[0]) : null
  const node = studPresetNode(kind, target ? target : null)
  if (target) {
    node.x = Math.round((target.w - node.w) / 2)
    node.y = Math.round((target.h - node.h) / 2)
  } else {
    node.x = Math.round(center.x - node.w / 2)
    node.y = Math.round(center.y - node.h / 2)
  }
  Nova.sel = [node.id]
  commit()
  refresh()
}

function studPresetThumb(kind) {
  const saved = Nova.doc
  Nova.doc = newDoc()
  const node = studPresetNode(kind, null)
  relayout()
  const holder = thumbnailFor(node.id, 104, 72)
  Nova.doc = saved
  return holder
}
