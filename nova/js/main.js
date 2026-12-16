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
    if (e.target.closest('#toolbar')) return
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
  document.getElementById('zoom-label').addEventListener('click', () => zoomToFit(true))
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
  document.getElementById('layers-title').textContent = { layers: 'Layers', assets: 'Local components', icons: 'Icon library' }[tab]
  document.getElementById('layer-search').placeholder = tab === 'icons' ? 'Search icons' : 'Search'
  renderLayers()
}

function runAction(a) {
  if (a === 'icons') showLeftTab('icons')
  if (a === 'ai') {
    Nova.panelTab = 'ai'
    renderPanel(true)
    setTimeout(() => {
      const t = document.querySelector('.ai-prompt')
      if (t) t.focus()
    }, 50)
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
