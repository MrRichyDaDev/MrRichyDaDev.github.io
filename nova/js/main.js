//--//Boot//--
async function boot() {
  Nova.doc = newDoc()
  bindEditor()
  bindHome()
  bindTooltips()
  setTool('select')
  pollStatus()
  setInterval(pollStatus, 2000)
  loadRobloxFonts()
  await migrateOldAutosave()
  showHome()
  setTimeout(() => loadIcons().then(() => {
    if (document.getElementById('home').classList.contains('open')) showHome()
    else renderCanvas()
  }), 400)
}

//--//Editor//--
function bindEditor() {
  const vp = document.getElementById('viewport')
  vp.addEventListener('pointerdown', e => {
    if (e.target.closest('#toolbar, .pin, #comment-pop, #findbar')) return
    onPointerDown(e)
  })
  window.addEventListener('pointermove', e => {
    if (document.getElementById('app').classList.contains('open')) onPointerMove(e)
  })
  window.addEventListener('pointerup', onPointerUp)
  vp.addEventListener('dblclick', e => !e.target.closest('#toolbar') && onDoubleClick(e))
  vp.addEventListener('wheel', onWheel, { passive: false })
  vp.addEventListener('contextmenu', e => !e.target.closest('#toolbar') && onContextMenu(e))
  vp.addEventListener('pointerleave', () => {
    if (!drag && Nova.hover) {
      Nova.hover = null
      renderOverlay()
    }
  })
  window.addEventListener('keydown', e => {
    if (document.getElementById('app').classList.contains('open')) onKeyDown(e)
  })
  window.addEventListener('keyup', onKeyUp)
  document.addEventListener('paste', e => {
    if (document.getElementById('app').classList.contains('open')) onPaste(e)
  })
  window.addEventListener('resize', () => {
    if (document.getElementById('app').classList.contains('open')) renderCanvas()
  })
  window.addEventListener('blur', () => {
    spaceDown = false
    Nova.altDown = false
    vp.classList.remove('space')
  })
  window.addEventListener('pointerdown', () => closeMenus())

  vp.addEventListener('dragover', e => e.preventDefault())
  vp.addEventListener('drop', e => {
    e.preventDefault()
    const p = viewportPoint(e)
    const w = toWorld(p.x, p.y)
    const icon = e.dataTransfer.getData('application/x-nova-icon')
    if (icon) {
      const { set, name } = JSON.parse(icon)
      IconLib.replace = false
      return insertIcon(set, name, w)
    }
    for (const file of e.dataTransfer.files) {
      if (file.type.startsWith('image/')) importImageFile(file, w)
      else if (/\.(nova|json)$/.test(file.name)) importNovaFile(file)
    }
  })

  document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)))
  document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => runAction(b.dataset.action)))
  document.getElementById('main-menu').addEventListener('pointerdown', e => e.stopPropagation())
  document.getElementById('main-menu').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect()
    openMenu(mainMenuItems(), r.left, r.bottom + 6)
  })
  document.getElementById('send-btn').addEventListener('click', () => sendToStudio(false))
  document.getElementById('live-toggle').addEventListener('click', () => setLive(!Nova.live))
  document.getElementById('zoom-label').addEventListener('pointerdown', e => e.stopPropagation())
  document.getElementById('zoom-label').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect()
    const c = centerOfViewport()
    const to = z => zoomAt(z / Nova.zoom, ...c, true)
    openMenu([
      { label: 'Zoom in', kbd: 'Ctrl++', action: () => zoomAt(1.5, ...c, true) },
      { label: 'Zoom out', kbd: 'Ctrl+-', action: () => zoomAt(1 / 1.5, ...c, true) },
      { label: 'Zoom to fit', kbd: 'Shift+1', action: () => zoomToFit(true) },
      { label: 'Zoom to selection', kbd: 'Shift+2', action: () => zoomToRect(selectionBounds(), true), disabled: !Nova.sel.length },
      '-',
      { label: 'Zoom to 50%', action: () => to(0.5) },
      { label: 'Zoom to 100%', kbd: 'Shift+0', action: () => to(1) },
      { label: 'Zoom to 200%', action: () => to(2) },
      '-',
      { label: 'Pixel grid', checked: Nova.pixelGrid, action: () => ((Nova.pixelGrid = !Nova.pixelGrid), renderCanvas()) },
      { label: 'Rulers', kbd: 'Shift+R', checked: Nova.rulers, action: () => ((Nova.rulers = !Nova.rulers), renderCanvas()) },
    ], Math.max(8, r.right - 224), r.bottom + 6)
  })
  initResizers()
  const pagesOpen = localStorage.getItem('nova-pages-open') !== '0'
  document.querySelector('.pages-wrap').classList.toggle('collapsed', !pagesOpen)
  document.getElementById('pages-toggle').addEventListener('click', () => {
    const w = document.querySelector('.pages-wrap')
    w.classList.toggle('collapsed')
    localStorage.setItem('nova-pages-open', w.classList.contains('collapsed') ? '0' : '1')
  })
  document.getElementById('add-page').addEventListener('click', addPage)
  document.querySelectorAll('[data-ltab]').forEach(b => b.addEventListener('click', () => showLeftTab(b.dataset.ltab)))
  document.getElementById('shape-more').addEventListener('click', e => openShapeMenu(e.currentTarget))
  const search = document.getElementById('layer-search')
  search.addEventListener('input', () => {
    Nova.layerFilter = search.value
    renderLayers()
  })
  search.addEventListener('keydown', e => e.stopPropagation())
  const docName = document.getElementById('doc-name')
  docName.addEventListener('change', () => {
    Nova.doc.name = docName.value.trim() || 'Untitled'
    scheduleAutosave()
  })
  docName.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Enter') docName.blur()
  })
}

function showLeftTab(tab) {
  Nova.leftTab = tab
  document.querySelectorAll('[data-ltab]').forEach(x => x.classList.toggle('active', x.dataset.ltab === tab))
  document.getElementById('left').classList.toggle('assets-mode', tab !== 'layers')
  document.getElementById('layers-title').textContent = { layers: 'Layers', assets: 'Local components', icons: 'Icons' }[tab]
  document.getElementById('layer-search').placeholder = tab === 'icons' ? 'Search icons' : tab === 'assets' ? 'Search components' : 'Search layers'
  renderLayers()
}

function initResizers() {
  const root = document.documentElement
  for (const side of ['left', 'right']) {
    const saved = parseInt(localStorage.getItem('nova-w-' + side))
    if (saved) root.style.setProperty('--w-' + side, Math.min(420, Math.max(200, saved)) + 'px')
    const bar = document.getElementById('rs-' + side)
    bar.addEventListener('pointerdown', e => {
      e.preventDefault()
      e.stopPropagation()
      bar.classList.add('active')
      document.body.classList.add('resizing')
      const panel = document.getElementById(side)
      const startX = e.clientX
      const startW = panel.getBoundingClientRect().width
      const move = ev => {
        const w = Math.min(420, Math.max(200, startW + (side === 'left' ? ev.clientX - startX : startX - ev.clientX)))
        root.style.setProperty('--w-' + side, w + 'px')
        localStorage.setItem('nova-w-' + side, Math.round(w))
        renderCanvas()
      }
      const up = () => {
        bar.classList.remove('active')
        document.body.classList.remove('resizing')
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
    })
    bar.addEventListener('dblclick', () => {
      root.style.removeProperty('--w-' + side)
      localStorage.removeItem('nova-w-' + side)
      renderCanvas()
    })
  }
}

function runAction(a) {
  if (a === 'icons') {
    IconLib.set = 'pack'
    IconLib.cat = 'All'
    showLeftTab('icons')
    const s = document.getElementById('layer-search')
    s.focus()
  }
  if (a === 'image') pickImage()
  if (a === 'component') createComponent()
  if (a === 'palette') openPalette()
  if (a === 'preview') openPreview()
}

//--//Home//--
function bindHome() {
  document.getElementById('home-new').addEventListener('click', newFileFromHome)
  document.getElementById('hero-new').addEventListener('click', newFileFromHome)
  document.getElementById('empty-new').addEventListener('click', newFileFromHome)
  document.getElementById('home-import').addEventListener('click', openFile)
  const search = document.getElementById('home-search')
  let t = null
  search.addEventListener('input', () => {
    clearTimeout(t)
    t = setTimeout(showHome, 200)
  })
  bindWall()
  const home = document.getElementById('home')
  home.addEventListener('dragover', e => e.preventDefault())
  home.addEventListener('drop', e => {
    e.preventDefault()
    const f = [...e.dataTransfer.files].find(x => /\.(nova|json)$/.test(x.name))
    if (f) importNovaFile(f)
  })
}

boot()
