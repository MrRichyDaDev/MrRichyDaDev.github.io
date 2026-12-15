//--//Files//--
function download(name, text, type) {
  const blob = new Blob([text], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

function saveFile() {
  const name = (Nova.doc.name || 'Untitled').replace(/[^\w\- ]/g, '') + '.nova'
  download(name, JSON.stringify(Nova.doc), 'application/json')
  toast('Saved ' + name)
}

function openFile() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.nova,.json'
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    try {
      loadDoc(JSON.parse(await file.text()))
      Nova.doc.name = file.name.replace(/\.(nova|json)$/, '')
      toast('Opened ' + file.name)
    } catch (err) {
      toast('That file could not be opened', true)
    }
  }
  input.click()
}

function pickImage(replaceId) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    if (replaceId && getNode(replaceId)) {
      const src = await readFileAsDataUrl(file)
      const ref = hashString(src)
      Nova.doc.assets[ref] = src
      getNode(replaceId).image.ref = ref
      getNode(replaceId).image.assetId = ''
      commit()
      refresh()
      return
    }
    importImageFile(file)
  }
  input.click()
}

function loadDoc(doc) {
  const base = newDoc()
  Nova.doc = Object.assign(base, doc)
  Nova.doc.settings = Object.assign(newDoc().settings, doc.settings || {})
  Nova.doc.assets = doc.assets || {}
  for (const n of Object.values(Nova.doc.nodes)) upgradeNode(n)
  Nova.sel = []
  Nova.els.forEach(el => el.remove())
  Nova.els.clear()
  resetHistory()
  refresh()
  zoomToFit()
  document.getElementById('doc-name').value = Nova.doc.name
}

function upgradeNode(n) {
  const fresh = (() => {
    const saved = Nova.doc
    Nova.doc = { nodes: {} }
    const f = makeNode(n.type)
    Nova.doc = saved
    return f
  })()
  for (const key of Object.keys(fresh)) {
    if (n[key] === undefined) n[key] = fresh[key]
    else if (fresh[key] && typeof fresh[key] === 'object' && !Array.isArray(fresh[key])) n[key] = Object.assign({}, fresh[key], n[key])
  }
}

function newFile() {
  if (Nova.doc.roots.length && !confirm('Start a new file? Unsaved changes in this one will be lost.')) return
  loadDoc(newDoc())
}

//--//Autosave//--
let autosaveTimer = null

function scheduleAutosave() {
  clearTimeout(autosaveTimer)
  autosaveTimer = setTimeout(autosave, 800)
}

function autosave() {
  try {
    localStorage.setItem('nova-doc', JSON.stringify(Nova.doc))
    setSaveState('Saved')
  } catch (err) {
    try {
      const { assets, ...rest } = Nova.doc
      localStorage.setItem('nova-doc', JSON.stringify({ ...rest, assets: {} }))
      setSaveState('Saved (images too big for autosave, use Ctrl+S)')
    } catch (e) {
      setSaveState('Autosave failed, use Ctrl+S')
    }
  }
}

function setSaveState(text) {
  const el = document.getElementById('save-state')
  if (el) el.textContent = text
}

function restoreAutosave() {
  try {
    const raw = localStorage.getItem('nova-doc')
    if (raw) return JSON.parse(raw)
  } catch (err) {}
  return null
}

//--//Toasts//--
function toast(text, bad) {
  const t = document.createElement('div')
  t.className = 'toast' + (bad ? ' bad' : '')
  t.textContent = text
  document.getElementById('toasts').appendChild(t)
  setTimeout(() => t.classList.add('out'), 2600)
  setTimeout(() => t.remove(), 3000)
}

//--//Starter//--
function starterDoc() {
  Nova.doc = newDoc()
  Nova.doc.name = 'Shop UI'
  const screen = addNode(makeNode('frame', { name: 'Shop Screen', x: 0, y: 0, w: 1280, h: 720 }), null)
  screen.fill = { ...screen.fill, type: 'none' }
  screen.rb.rootMode = 'screen'

  const open = addNode(makeNode('frame', { name: 'Open Shop [button]', x: 40, y: 600, w: 180, h: 72, radius: 18 }), screen.id)
  open.fill.color = '#ffb800'
  open.stroke = { enabled: true, color: '#7a4a00', alpha: 1, width: 3 }
  open.rb.cy = 'bottom'
  Object.assign(open.layout, { mode: 'horizontal', alignMain: 'center', alignCross: 'center' })
  const openText = addNode(makeNode('text', { name: 'Label' }), open.id)
  Object.assign(openText.text, { content: 'SHOP', font: 'FredokaOne', size: 32, color: '#ffffff', stroke: true, strokeColor: '#7a4a00', strokeWidth: 2 })

  const panel = addNode(makeNode('frame', { name: 'Shop Panel', x: 340, y: 110, w: 600, h: 500, radius: 24 }), screen.id)
  panel.fill.color = '#26304f'
  panel.stroke = { enabled: true, color: '#0d1226', alpha: 1, width: 4 }
  panel.rb.cx = 'center'
  panel.rb.cy = 'center'
  panel.rb.startHidden = true

  const title = addNode(makeNode('text', { name: 'Title', x: 32, y: 24 }), panel.id)
  Object.assign(title.text, { content: 'Shop', font: 'FredokaOne', size: 44, color: '#ffffff' })

  const close = addNode(makeNode('frame', { name: 'Close [button]', x: 532, y: 20, w: 48, h: 48, radius: 14 }), panel.id)
  close.fill.color = '#ff4d5e'
  close.rb.cx = 'right'
  Object.assign(close.layout, { mode: 'horizontal', alignMain: 'center', alignCross: 'center' })
  const x = addNode(makeNode('text', { name: 'X' }), close.id)
  Object.assign(x.text, { content: 'X', font: 'FredokaOne', size: 28, color: '#ffffff' })

  const grid = addNode(makeNode('frame', { name: 'Items [scroll]', x: 32, y: 96, w: 536, h: 372, radius: 16 }), panel.id)
  grid.fill.color = '#1a2140'
  Object.assign(grid.layout, { mode: 'grid', gap: 12, padT: 12, padR: 12, padB: 12, padL: 12 })
  const colors = ['#4fd1c5', '#f6ad55', '#b794f4', '#68d391', '#fc8181', '#63b3ed']
  colors.forEach((c, i) => {
    const card = addNode(makeNode('frame', { name: `Item ${i + 1}`, w: 160, h: 170, radius: 14 }), grid.id)
    card.fill = { ...card.fill, type: 'gradient', angle: 90, stops: [{ pos: 0, color: c, alpha: 1 }, { pos: 1, color: '#2d3561', alpha: 1 }] }
    Object.assign(card.layout, { mode: 'vertical', alignMain: 'end', alignCross: 'center', padB: 12 })
    const price = addNode(makeNode('frame', { name: 'Buy [button]', w: 130, h: 36, radius: 10 }), card.id)
    price.fill.color = '#22c55e'
    price.rb.hover = true
    price.rb.hoverColor = '#34d870'
    price.rb.press = true
    Object.assign(price.layout, { mode: 'horizontal', alignMain: 'center', alignCross: 'center' })
    const pt = addNode(makeNode('text', { name: 'Price' }), price.id)
    Object.assign(pt.text, { content: `${(i + 1) * 100} Coins`, font: 'FredokaOne', size: 18, color: '#ffffff' })
  })

  open.rb.action = 'toggle'
  open.rb.target = panel.id
  open.rb.press = true
  close.rb.action = 'close'
  close.rb.target = panel.id
  close.rb.press = true
  return Nova.doc
}
