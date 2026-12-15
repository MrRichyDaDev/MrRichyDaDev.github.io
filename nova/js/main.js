//--//Boot//--
Nova.panelTab = 'design'

function boot() {
  const saved = restoreAutosave()
  if (saved && saved.nodes) loadDoc(saved)
  else loadDoc(starterDoc())
  setTool('select')
  bindEvents()
  setSaveState('Saved')
  pollStatus()
  setInterval(pollStatus, 2000)
  loadRobloxFonts()
}

//--//Events//--
function bindEvents() {
  const vp = document.getElementById('viewport')
  vp.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  vp.addEventListener('dblclick', onDoubleClick)
  vp.addEventListener('wheel', onWheel, { passive: false })
  vp.addEventListener('pointerleave', () => {
    if (!drag && Nova.hover) {
      Nova.hover = null
      renderOverlay()
    }
  })
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  document.addEventListener('paste', onPaste)
  window.addEventListener('resize', () => renderCanvas())
  window.addEventListener('blur', () => {
    spaceDown = false
    vp.classList.remove('space')
  })

  vp.addEventListener('dragover', e => e.preventDefault())
  vp.addEventListener('drop', e => {
    e.preventDefault()
    const p = viewportPoint(e)
    const w = toWorld(p.x, p.y)
    for (const file of e.dataTransfer.files) {
      if (file.type.startsWith('image/')) importImageFile(file, w)
      else if (/\.(nova|json)$/.test(file.name)) file.text().then(t => loadDoc(JSON.parse(t)))
    }
  })

  document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)))
  document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => {
    closeMenus()
    runAction(b.dataset.action)
  }))
  document.querySelectorAll('[data-menu]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation()
    const list = document.getElementById('menu-' + b.dataset.menu)
    const open = list.classList.contains('open')
    closeMenus()
    if (!open) list.classList.add('open')
  }))
  window.addEventListener('click', closeMenus)

  document.getElementById('send-btn').addEventListener('click', () => sendToStudio(false))
  document.getElementById('live-toggle').addEventListener('click', () => setLive(!Nova.live))
  document.getElementById('zoom-label').addEventListener('click', zoomToFit)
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

function closeMenus() {
  document.querySelectorAll('.menu-list.open').forEach(m => m.classList.remove('open'))
}

function runAction(a) {
  if (a === 'new') newFile()
  if (a === 'open') openFile()
  if (a === 'save') saveFile()
  if (a === 'image') pickImage()
  if (a === 'sample') loadDoc(starterDoc())
  if (a === 'export-json') exportJson()
}

boot()
