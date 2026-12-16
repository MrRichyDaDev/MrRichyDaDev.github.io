//--//Menus//--
function closeMenus() {
  document.querySelectorAll('.menu-pop').forEach(m => m.remove())
}

function openMenu(items, x, y, opts = {}) {
  if (!opts.keep) closeMenus()
  const menu = document.createElement('div')
  menu.className = 'menu-pop' + (opts.sub ? ' sub' : '')
  for (const item of items) {
    if (item === '-') {
      menu.appendChild(document.createElement('hr'))
      continue
    }
    if (item.hidden) continue
    const b = document.createElement('button')
    b.className = 'menu-item' + (item.disabled ? ' disabled' : '') + (item.checked ? ' checked' : '')
    b.innerHTML = `<span class="mi-check">${item.checked ? '✓' : ''}</span><span class="mi-label">${item.label}</span>${item.kbd ? `<kbd>${item.kbd}</kbd>` : ''}${item.sub ? '<span class="mi-arrow">›</span>' : ''}`
    if (item.sub) {
      b.addEventListener('mouseenter', () => {
        menu.querySelectorAll(':scope ~ .menu-pop.sub').forEach(m => m.remove())
        document.querySelectorAll('.menu-pop.sub').forEach(m => m !== menu && m.remove())
        const r = b.getBoundingClientRect()
        openMenu(item.sub, r.right - 4, r.top - 6, { keep: true, sub: true })
      })
    } else {
      b.addEventListener('mouseenter', () => {
        if (!opts.sub) document.querySelectorAll('.menu-pop.sub').forEach(m => m.remove())
      })
      b.addEventListener('click', e => {
        e.stopPropagation()
        if (item.disabled) return
        closeMenus()
        item.action()
      })
    }
    menu.appendChild(b)
  }
  menu.addEventListener('pointerdown', e => e.stopPropagation())
  menu.addEventListener('contextmenu', e => e.preventDefault())
  document.body.appendChild(menu)
  const r = menu.getBoundingClientRect()
  menu.style.left = Math.min(x, window.innerWidth - r.width - 8) + 'px'
  menu.style.top = Math.min(y, window.innerHeight - r.height - 8) + 'px'
  return menu
}

function canvasMenuItems() {
  const has = Nova.sel.length > 0
  const n = has ? getNode(Nova.sel[0]) : null
  const isFrame = n && n.type === 'frame'
  return [
    { label: 'Copy', kbd: 'Ctrl+C', action: () => copySelection(false), disabled: !has },
    { label: 'Paste here', kbd: 'Ctrl+V', action: () => pasteHere(), disabled: !Nova.clipboard },
    { label: 'Duplicate', kbd: 'Ctrl+D', action: duplicateSelection, disabled: !has },
    { label: 'Delete', kbd: 'Del', action: deleteSelection, disabled: !has },
    '-',
    { label: 'Bring to front', kbd: 'Ctrl+Alt+]', action: () => reorder('top'), disabled: !has },
    { label: 'Bring forward', kbd: 'Ctrl+]', action: () => reorder('up'), disabled: !has },
    { label: 'Send backward', kbd: 'Ctrl+[', action: () => reorder('down'), disabled: !has },
    { label: 'Send to back', kbd: 'Ctrl+Alt+[', action: () => reorder('bottom'), disabled: !has },
    '-',
    { label: 'Group selection', kbd: 'Ctrl+G', action: () => groupSelection(false), disabled: !has },
    { label: 'Frame selection', kbd: 'Ctrl+Alt+G', action: () => groupSelection(false, true), disabled: !has },
    { label: 'Ungroup', kbd: 'Ctrl+Shift+G', action: ungroupSelection, disabled: !isFrame },
    { label: 'Add auto layout', kbd: 'Shift+A', action: toggleAutoLayout, disabled: !has },
    { label: 'Boolean', hidden: Nova.sel.length < 2, sub: [
      { label: 'Union', action: () => booleanOp('union') },
      { label: 'Subtract', action: () => booleanOp('subtract') },
      { label: 'Intersect', action: () => booleanOp('intersect') },
      { label: 'Exclude', action: () => booleanOp('exclude') },
    ] },
    { label: 'Flatten to vector', kbd: 'Ctrl+E', action: flattenSelection, hidden: !(n && (n.type === 'rect' || n.type === 'ellipse')) },
    '-',
    { label: 'Create component', kbd: 'Ctrl+Alt+K', action: createComponent, disabled: !has || (n && (n.component || n.instanceOf)), hidden: n && n.instanceOf },
    { label: 'Go to main component', action: goToMain, hidden: !(n && (n.instanceOf || n.master)) },
    { label: 'Reset overrides', action: resetOverrides, hidden: !(n && (n.instanceOf || n.master)) },
    { label: 'Detach instance', kbd: 'Ctrl+Alt+B', action: detachInstance, hidden: !(n && n.instanceOf) },
    '-',
    { label: n && !n.visible ? 'Show' : 'Hide', kbd: 'Ctrl+Shift+H', action: () => toggleProp('visible'), disabled: !has },
    { label: n && n.locked ? 'Unlock' : 'Lock', kbd: 'Ctrl+Shift+L', action: () => toggleProp('locked'), disabled: !has },
    '-',
    { label: 'Preview', kbd: 'Ctrl+Alt+Enter', action: () => openPreview(has ? rootOf(n.id) : null) },
    { label: 'Send to Studio', kbd: 'Ctrl+Enter', action: () => sendToStudio(false) },
    { label: 'Copy Luau for command bar', action: () => copyLuau() },
    { label: 'Rename…', kbd: 'Ctrl+R', action: openRename, disabled: !has },
    { label: 'Export as PNG', sub: [
      { label: '1x', action: () => exportPng(1) },
      { label: '2x', action: () => exportPng(2) },
    ], hidden: !has },
  ]
}

function mainMenuItems() {
  return [
    { label: 'Back to files', action: goHome },
    { label: 'Quick actions…', kbd: 'Ctrl+K', action: openPalette },
    '-',
    { label: 'File', sub: [
      { label: 'New design file', action: () => newFileFromHome() },
      { label: 'Open .nova file…', kbd: 'Ctrl+O', action: openFile },
      { label: 'Save local copy', kbd: 'Ctrl+S', action: saveFile },
      { label: 'Save version…', action: () => saveVersion() },
      { label: 'Version history…', action: openVersions },
      { label: 'Export selection as PNG (2x)', action: () => exportPng(2) },
      { label: 'Place image…', kbd: 'I', action: () => pickImage() },
    ] },
    { label: 'Edit', sub: [
      { label: 'Undo', kbd: 'Ctrl+Z', action: undo },
      { label: 'Redo', kbd: 'Ctrl+Shift+Z', action: redo },
      '-',
      { label: 'Copy', kbd: 'Ctrl+C', action: () => copySelection(false) },
      { label: 'Cut', kbd: 'Ctrl+X', action: () => copySelection(true) },
      { label: 'Paste', kbd: 'Ctrl+V', action: () => pasteData(Nova.clipboard) },
      { label: 'Duplicate', kbd: 'Ctrl+D', action: duplicateSelection },
      { label: 'Delete', kbd: 'Del', action: deleteSelection },
      '-',
      { label: 'Select all', kbd: 'Ctrl+A', action: selectAll },
      { label: 'Find and replace text…', kbd: 'Ctrl+F', action: openFind },
      { label: 'Rename layers…', kbd: 'Ctrl+R', action: openRename },
    ] },
    { label: 'View', sub: [
      { label: 'Rulers', kbd: 'Shift+R', checked: Nova.rulers, action: () => ((Nova.rulers = !Nova.rulers), renderCanvas()) },
      { label: 'Pixel grid', checked: Nova.pixelGrid, action: () => ((Nova.pixelGrid = !Nova.pixelGrid), renderCanvas()) },
      { label: 'Show / hide UI', kbd: 'Ctrl+\\', action: () => document.body.classList.toggle('hide-ui') },
      '-',
      { label: 'Zoom in', kbd: 'Ctrl++', action: () => zoomAt(1.5, ...centerOfViewport(), true) },
      { label: 'Zoom out', kbd: 'Ctrl+-', action: () => zoomAt(1 / 1.5, ...centerOfViewport(), true) },
      { label: 'Zoom to 100%', kbd: 'Shift+0', action: () => zoomAt(1 / Nova.zoom, ...centerOfViewport(), true) },
      { label: 'Zoom to fit', kbd: 'Shift+1', action: () => zoomToFit(true) },
      { label: 'Zoom to selection', kbd: 'Shift+2', action: () => zoomToRect(selectionBounds(), true) },
    ] },
    { label: 'Object', sub: [
      { label: 'Group selection', kbd: 'Ctrl+G', action: () => groupSelection(false) },
      { label: 'Frame selection', kbd: 'Ctrl+Alt+G', action: () => groupSelection(false, true) },
      { label: 'Ungroup', kbd: 'Ctrl+Shift+G', action: ungroupSelection },
      { label: 'Add auto layout', kbd: 'Shift+A', action: toggleAutoLayout },
      '-',
      { label: 'Union', action: () => booleanOp('union') },
      { label: 'Subtract', action: () => booleanOp('subtract') },
      { label: 'Intersect', action: () => booleanOp('intersect') },
      { label: 'Exclude', action: () => booleanOp('exclude') },
      { label: 'Flatten to vector', kbd: 'Ctrl+E', action: flattenSelection },
      '-',
      { label: 'Create component', kbd: 'Ctrl+Alt+K', action: createComponent },
      { label: 'Detach instance', kbd: 'Ctrl+Alt+B', action: detachInstance },
      '-',
      { label: 'Bring to front', kbd: 'Ctrl+Alt+]', action: () => reorder('top') },
      { label: 'Send to back', kbd: 'Ctrl+Alt+[', action: () => reorder('bottom') },
    ] },
    { label: 'Roblox', sub: [
      { label: 'Send to Studio', kbd: 'Ctrl+Enter', action: () => sendToStudio(false) },
      { label: 'Live sync', checked: Nova.live, action: () => setLive(!Nova.live) },
      { label: 'Copy Luau for command bar', action: () => copyLuau() },
      { label: 'Export Roblox JSON', action: exportJson },
    ] },
    '-',
    { label: 'Keyboard shortcuts', kbd: 'Ctrl+Shift+?', action: showShortcuts },
  ]
}

function pasteHere() {
  if (!Nova.clipboard) return
  pasteData(Nova.clipboard)
  const p = Nova.contextPoint
  if (!p) return
  const b = selectionBounds()
  if (!b) return
  for (const id of Nova.sel) {
    const n = getNode(id)
    n.x += Math.round(p.x - b.x)
    n.y += Math.round(p.y - b.y)
  }
  commit()
  refresh()
}

//--//Palette//--
function paletteItems() {
  const items = []
  const walk = (list, prefix) => {
    for (const it of list) {
      if (it === '-' || it.hidden) continue
      if (it.sub) walk(it.sub, it.label + ' › ')
      else if (it.action && it.label !== 'Quick actions…') items.push({ label: prefix + it.label, kbd: it.kbd, action: it.action })
    }
  }
  walk(mainMenuItems(), '')
  items.push({ label: 'Tools › Frame', kbd: 'F', action: () => setTool('frame') })
  items.push({ label: 'Tools › Rectangle', kbd: 'R', action: () => setTool('rect') })
  items.push({ label: 'Tools › Ellipse', kbd: 'O', action: () => setTool('ellipse') })
  items.push({ label: 'Tools › Text', kbd: 'T', action: () => setTool('text') })
  items.push({ label: 'Tools › Comment', kbd: 'C', action: () => setTool('comment') })
  items.push({ label: 'Tools › Pen', kbd: 'P', action: () => setTool('pen') })
  items.push({ label: 'Tools › Line', kbd: 'L', action: () => setTool('line') })
  items.push({ label: 'Tools › Arrow', kbd: 'Shift+L', action: () => setTool('arrow') })
  items.push({ label: 'Tools › Polygon', action: () => setTool('polygon') })
  items.push({ label: 'Tools › Star', action: () => setTool('star') })
  items.push({ label: 'Open icon library', kbd: 'Shift+I', action: () => showLeftTab('icons') })
  items.push({ label: 'Union selection', action: () => booleanOp('union') })
  items.push({ label: 'Subtract selection', action: () => booleanOp('subtract') })
  items.push({ label: 'Add page', action: addPage })
  items.push({ label: 'Preview', kbd: 'Ctrl+Alt+Enter', action: () => openPreview() })
  for (const c of componentsList()) items.push({ label: 'Place component › ' + c.name, action: () => insertInstance(c.id) })
  for (const p of Nova.doc.pages) items.push({ label: 'Go to page › ' + p.name, action: () => switchPage(p.id) })
  for (const id of Nova.doc.roots) items.push({ label: 'Go to frame › ' + getNode(id).name, action: () => (select([id]), zoomToRect(absRect(id), true)) })
  return items
}

function fuzzy(text, q) {
  text = text.toLowerCase()
  let i = 0
  let score = 0
  for (const ch of q) {
    const j = text.indexOf(ch, i)
    if (j < 0) return -1
    score += j - i
    i = j + 1
  }
  return score + (text.includes(q) ? -50 : 0)
}

function openPalette() {
  closeMenus()
  const old = document.getElementById('palette')
  if (old) return old.remove()
  const wrap = document.createElement('div')
  wrap.id = 'palette'
  wrap.innerHTML = '<div class="pal-box"><div class="pal-search"><svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" stroke="currentColor" fill="none"/><path d="M10.5 10.5l3 3" stroke="currentColor"/></svg><input placeholder="Search actions, frames, pages, components"></div><div class="pal-list"></div></div>'
  document.body.appendChild(wrap)
  const input = wrap.querySelector('input')
  const list = wrap.querySelector('.pal-list')
  const all = paletteItems()
  let shown = []
  let index = 0
  const draw = () => {
    const q = input.value.trim().toLowerCase()
    shown = q ? all.map(it => ({ it, s: fuzzy(it.label, q) })).filter(x => x.s >= 0).sort((a, b) => a.s - b.s).map(x => x.it).slice(0, 40) : all.slice(0, 40)
    index = Math.min(index, Math.max(0, shown.length - 1))
    list.innerHTML = ''
    shown.forEach((it, i) => {
      const b = document.createElement('button')
      b.className = 'pal-item' + (i === index ? ' active' : '')
      b.innerHTML = `<span>${it.label}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ''}`
      b.addEventListener('mouseenter', () => {
        index = i
        list.querySelectorAll('.pal-item').forEach((x, j) => x.classList.toggle('active', j === index))
      })
      b.addEventListener('click', () => run(it))
      list.appendChild(b)
    })
    if (!shown.length) list.innerHTML = '<div class="pal-empty">Nothing found</div>'
  }
  const run = it => {
    wrap.remove()
    it.action()
  }
  input.addEventListener('input', () => {
    index = 0
    draw()
  })
  input.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Escape') wrap.remove()
    if (e.key === 'ArrowDown') index = Math.min(shown.length - 1, index + 1)
    if (e.key === 'ArrowUp') index = Math.max(0, index - 1)
    if (e.key === 'Enter' && shown[index]) return run(shown[index])
    if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      list.querySelectorAll('.pal-item').forEach((x, j) => x.classList.toggle('active', j === index))
      const act = list.querySelector('.pal-item.active')
      if (act) act.scrollIntoView({ block: 'nearest' })
    }
  })
  wrap.addEventListener('pointerdown', e => {
    if (e.target === wrap) wrap.remove()
  })
  draw()
  input.focus()
}

//--//Shortcuts//--
function showShortcuts() {
  const groups = {
    Tools: [['Move', 'V'], ['Frame', 'F or A'], ['Rectangle', 'R'], ['Line / arrow', 'L / Shift+L'], ['Ellipse', 'O'], ['Pen', 'P'], ['Text', 'T'], ['Image', 'I'], ['Icon library', 'Shift+I'], ['Hand', 'H or Space']],
    Edit: [['Flatten to vector', 'Ctrl+E'], ['Undo / redo', 'Ctrl+Z / Ctrl+Shift+Z'], ['Duplicate', 'Ctrl+D'], ['Group / ungroup', 'Ctrl+G / Ctrl+Shift+G'], ['Frame selection', 'Ctrl+Alt+G'], ['Auto layout', 'Shift+A'], ['Nudge', 'Arrows (+Shift)'], ['Reorder', '[ ] or Ctrl+[ ]'], ['Select parent / children', 'Esc / Enter']],
    Components: [['Create component', 'Ctrl+Alt+K'], ['Detach instance', 'Ctrl+Alt+B']],
    View: [['Zoom', 'Ctrl+wheel, Ctrl+ +/-'], ['Fit / selection / 100%', 'Shift+1 / 2 / 0'], ['Rulers', 'Shift+R'], ['Hide UI', 'Ctrl+\\'], ['Measure', 'Hold Alt'], ['Quick actions', 'Ctrl+K']],
    Roblox: [['Send to Studio', 'Ctrl+Enter'], ['Preview', 'Ctrl+Alt+Enter'], ['Layer tags', '[button] [scroll] [input] [group]']],
  }
  const wrap = document.createElement('div')
  wrap.id = 'shortcuts'
  wrap.className = 'modal-wrap'
  let html = '<div class="modal"><div class="modal-head"><span>Keyboard shortcuts</span><button class="modal-close">✕</button></div><div class="sc-grid">'
  for (const [g, rows] of Object.entries(groups)) {
    html += `<div class="sc-group"><h4>${g}</h4>`
    for (const [a, k] of rows) html += `<div class="sc-row"><span>${a}</span><kbd>${k}</kbd></div>`
    html += '</div>'
  }
  wrap.innerHTML = html + '</div></div>'
  document.body.appendChild(wrap)
  const close = () => wrap.remove()
  wrap.querySelector('.modal-close').addEventListener('click', close)
  wrap.addEventListener('pointerdown', e => e.target === wrap && close())
  window.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') {
      close()
      window.removeEventListener('keydown', esc, true)
    }
  }, true)
}

async function copyLuau(explicit) {
  const roots = rootsToSend(explicit).filter(id => getNode(id))
  if (!roots.length) return toast('Draw a frame first', true)
  relayout()
  const payloads = await buildPayloads(roots)
  const code = luauScript(payloads)
  try {
    await navigator.clipboard.writeText(code)
    toast('Luau copied. Paste it into the Studio command bar and press Enter.')
  } catch (err) {
    download((Nova.doc.name || 'nova') + '.lua', code, 'text/plain')
    toast('Clipboard blocked, so the script was downloaded instead')
  }
  if (payloads.some(p => p.images.length)) toast('Images need the Studio plugin (or an asset ID) to show up', true)
}
