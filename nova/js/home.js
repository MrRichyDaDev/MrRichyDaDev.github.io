//--//Storage//--
let dbPromise = null

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open('nova', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'id' })
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  return dbPromise
}

async function dbCall(mode, fn) {
  const d = await db()
  return new Promise((resolve, reject) => {
    const tx = d.transaction('files', mode)
    const req = fn(tx.objectStore('files'))
    tx.oncomplete = () => resolve(req && req.result)
    tx.onerror = () => reject(tx.error)
  })
}

const Files = {
  all: () => dbCall('readonly', s => s.getAll()).then(list => (list || []).sort((a, b) => b.updated - a.updated)),
  get: id => dbCall('readonly', s => s.get(id)),
  put: file => dbCall('readwrite', s => s.put(file)),
  remove: id => dbCall('readwrite', s => s.delete(id)),
}

async function saveCurrentFile() {
  if (!Nova.fileId || !Nova.doc) return
  const old = await Files.get(Nova.fileId)
  await Files.put({ id: Nova.fileId, name: Nova.doc.name || 'Untitled', updated: Date.now(), starred: old ? !!old.starred : false, versions: old && old.versions ? old.versions : [], doc: JSON.parse(JSON.stringify(Nova.doc)) })
  localStorage.setItem('nova-last', Nova.fileId)
}

//--//Thumbs//--
function docThumb(doc, w, h) {
  const holder = document.createElement('div')
  holder.className = 'doc-thumb'
  holder.style.width = w + 'px'
  holder.style.height = h + 'px'
    holder.style.background = 'radial-gradient(120% 90% at 20% 10%, #2a2a2a, transparent 60%), radial-gradient(100% 80% at 90% 100%, #161616, transparent 70%), #0b0b0b'
  const saved = Nova.doc
  try {
    Nova.doc = doc
    linkPage(doc)
    const page = doc.pages.find(p => p.roots.length) || doc.pages[0]
    const root = page.roots.map(id => doc.nodes[id]).find(n => n && n.type === 'frame') || doc.nodes[page.roots[0]]
    if (root) {
      const prevRoots = doc.roots
      doc.roots = page.roots
      relayout()
      doc.roots = prevRoots
      const el = buildStatic(root.id)
      const place = (bw, bh) => {
        const scale = Math.min((bw * 0.86) / root.w, (bh * 0.86) / root.h)
        el.style.transformOrigin = '0 0'
        el.style.transform = `translate(${(bw - root.w * scale) / 2}px, ${(bh - root.h * scale) / 2}px) scale(${scale})`
      }
      place(w, h)
      new ResizeObserver(() => {
        if (holder.clientWidth && holder.clientHeight) place(holder.clientWidth, holder.clientHeight)
      }).observe(holder)
      holder.appendChild(el)
    } else {
      holder.innerHTML = '<div class="thumb-empty">Empty file</div>'
    }
  } catch (err) {
    holder.innerHTML = '<div class="thumb-empty">Preview unavailable</div>'
  }
  Nova.doc = saved
  if (saved) linkPage(saved)
  return holder
}

function timeAgo(t) {
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 60) return 'Edited just now'
  if (s < 3600) return `Edited ${Math.round(s / 60)} min ago`
  if (s < 86400) return `Edited ${Math.round(s / 3600)} h ago`
  return `Edited ${Math.round(s / 86400)} d ago`
}

//--//Home//--
const Wall = { ry: 0, rx: -4, items: [], cards: [], raf: 0, dragging: false, focus: null, hoverPause: false, vel: 0.035 }

async function showHome() {
  document.body.classList.add('at-home')
  document.getElementById('home').classList.add('open')
  document.getElementById('app').classList.remove('open')
  document.getElementById('home').scrollTop = 0
  const files = await Files.all()
  const query = (document.getElementById('home-search').value || '').toLowerCase()
  const items = []
  for (const f of files) items.push({ kind: 'file', id: f.id, name: f.name, tags: [f.starred ? 'Starred' : 'Design', `${Object.keys(f.doc.nodes || {}).length} layers`, timeAgo(f.updated).replace('Edited ', '')], doc: normalizeDoc(f.doc), starred: f.starred })
  const shown = items.filter(i => i.name.toLowerCase().includes(query))
  renderWall(items.length ? items : blankWallItems())
  renderGrid(document.getElementById('recent'), shown, true)
  document.getElementById('recent-empty').hidden = files.length > 0
  document.getElementById('recent-count').textContent = files.length ? `${files.length} file${files.length === 1 ? '' : 's'}` : ''
  document.getElementById('hero').classList.toggle('is-empty', !files.length)
  const last = localStorage.getItem('nova-last')
  const cont = document.getElementById('home-continue')
  const lastFile = files.find(f => f.id === last) || files[0]
  cont.hidden = !lastFile
  if (lastFile) {
    cont.querySelector('span').textContent = `Continue ${lastFile.name}`
    cont.onclick = () => openFileById(lastFile.id)
  }
}

function blankWallItems() {
  const tags = ['New', 'Blank canvas']
  return ['New design', 'Your next HUD', 'Shop screen?', 'Settings menu', 'Something shiny', 'Start here'].map(name => ({ kind: 'blank', id: 'blank', name: 'New design', hint: name, tags, doc: null }))
}

function blankThumb(w, h, hint) {
  const holder = document.createElement('div')
  holder.className = 'doc-thumb blank-thumb'
  holder.style.width = w + 'px'
  holder.style.height = h + 'px'
  holder.innerHTML = `<div class="blank-plus"><svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.4"/></svg></div><div class="blank-label">New design</div><div class="blank-hint"></div>`
  holder.querySelector('.blank-hint').textContent = hint || ''
  return holder
}

function renderGrid(grid, items, isFile) {
  grid.innerHTML = ''
  for (const it of items) {
    const card = document.createElement('div')
    card.className = 'file-card'
    const thumb = docThumb(it.doc, 300, 188)
    const info = document.createElement('div')
    info.className = 'fc-info'
    info.innerHTML = `<div class="fc-name"></div><div class="fc-meta"></div>`
    info.querySelector('.fc-name').textContent = it.name
    info.querySelector('.fc-meta').textContent = isFile ? it.tags[2] : it.tags.slice(1).join(' · ')
    card.append(thumb, info)
    if (isFile) {
      const more = document.createElement('button')
      more.className = 'fc-more'
      more.textContent = '•••'
      more.addEventListener('click', e => {
        e.stopPropagation()
        const r = more.getBoundingClientRect()
        openMenu([
          { label: 'Open', action: () => openFileById(it.id) },
          { label: it.starred ? 'Remove star' : 'Star', action: () => toggleStar(it.id) },
          { label: 'Duplicate', action: () => duplicateFile(it.id) },
          { label: 'Rename', action: () => renameFile(it.id) },
          '-',
          { label: 'Delete', action: () => deleteFile(it.id) },
        ], r.left, r.bottom + 4)
      })
      card.appendChild(more)
      if (it.starred) card.classList.add('starred')
    }
    card.addEventListener('click', () => openFileById(it.id))
    grid.appendChild(card)
  }
}

function renderWall(items) {
  const sphere = document.getElementById('sphere')
  sphere.innerHTML = ''
  Wall.items = items
  Wall.cards = []
  Wall.focus = null
  if (!items.length) return
  const thumbs = items.map(it => (it.kind === 'blank' ? blankThumb(440, 280, it.hint) : docThumb(it.doc, 440, 280)))
  const rows = [-14, 0, 14]
  const perRow = 18
  const step = 360 / perRow
  rows.forEach((phi, r) => {
    for (let i = 0; i < perRow; i++) {
      const index = (i * rows.length + r * 5) % items.length
      const card = document.createElement('div')
      card.className = 'card3d'
      const theta = i * step + (r % 2 ? step / 2 : 0)
      card.dataset.theta = theta
      card.dataset.phi = phi
      card.dataset.index = index
      card.style.transform = `rotateY(${theta}deg) rotateX(${-phi}deg) translateZ(-1500px)`
      card.appendChild(thumbs[index].cloneNode(true))
      card.addEventListener('mouseenter', () => {
        Wall.hoverPause = true
        setSpot(index)
      })
      card.addEventListener('mouseleave', () => (Wall.hoverPause = false))
      card.addEventListener('click', () => {
        if (Wall.moved) return
        openItem(items[index])
      })
      sphere.appendChild(card)
      Wall.cards.push(card)
    }
  })
  setSpot(0)
  cancelAnimationFrame(Wall.raf)
  const tick = () => {
    if (!Wall.dragging && !Wall.hoverPause) Wall.ry += Wall.vel
    sphere.style.transform = `translateZ(-260px) rotateX(${Wall.rx}deg) rotateY(${Wall.ry}deg)`
    let best = null
    for (const card of Wall.cards) {
      let a = (Number(card.dataset.theta) + Wall.ry) % 360
      if (a > 180) a -= 360
      if (a < -180) a += 360
      const visible = Math.abs(a) < 95
      card.style.visibility = visible ? 'visible' : 'hidden'
      card.style.opacity = visible ? String(Math.max(0.25, 1 - Math.abs(a) / 110)) : '0'
      if (Number(card.dataset.phi) === 0 && (!best || Math.abs(a) < best.a)) best = { a: Math.abs(a), card }
    }
    if (best && !Wall.hoverPause) setSpot(Number(best.card.dataset.index))
    if (document.getElementById('home').classList.contains('open')) Wall.raf = requestAnimationFrame(tick)
  }
  Wall.raf = requestAnimationFrame(tick)
}

function setSpot(index) {
  if (Wall.focus === index) return
  Wall.focus = index
  const it = Wall.items[index]
  if (!it) return
  const spot = document.getElementById('spot')
  spot.classList.remove('swap')
  void spot.offsetWidth
  spot.classList.add('swap')
  spot.querySelector('.spot-tags').innerHTML = it.tags.map(t => `<span class="tag">${t}</span>`).join('')
  spot.querySelector('.spot-title').textContent = it.name
  const star = spot.querySelector('.spot-star')
  star.classList.toggle('on', !!it.starred)
  star.hidden = it.kind !== 'file'
  star.onclick = e => {
    e.stopPropagation()
    toggleStar(it.id)
  }
  spot.querySelector('.spot-go').onclick = () => openItem(it)
}

function bindWall() {
  const hero = document.getElementById('hero')
  let sx = 0
  let sy = 0
  let base = null
  hero.addEventListener('pointerdown', e => {
    if (e.target.closest('button, input, .spot')) return
    Wall.dragging = true
    Wall.moved = false
    sx = e.clientX
    sy = e.clientY
    base = { ry: Wall.ry, rx: Wall.rx }
    hero.setPointerCapture(e.pointerId)
  })
  hero.addEventListener('pointermove', e => {
    if (!Wall.dragging) return
    const dx = e.clientX - sx
    const dy = e.clientY - sy
    if (Math.hypot(dx, dy) > 4) Wall.moved = true
    Wall.ry = base.ry + dx * 0.08
    Wall.rx = Math.max(-12, Math.min(8, base.rx - dy * 0.03))
  })
  const end = () => {
    Wall.dragging = false
    setTimeout(() => (Wall.moved = false), 0)
  }
  hero.addEventListener('pointerup', end)
  hero.addEventListener('pointercancel', end)
}

//--//Files//--
function openItem(it) {
  if (it.kind === 'file') openFileById(it.id)
  else newFileFromHome()
}

async function openFileById(id) {
  const f = await Files.get(id)
  if (!f) return
  Nova.fileId = id
  enterEditor(() => loadDoc(f.doc))
}

async function newFileFromHome() {
  if (Nova.fileId) await saveCurrentFile()
  const doc = newDoc()
  doc.name = 'Untitled'
  const id = uid()
  Nova.fileId = id
  await Files.put({ id, name: doc.name, updated: Date.now(), starred: false, doc })
  enterEditor(() => loadDoc(doc))
}

function enterEditor(load) {
  const home = document.getElementById('home')
  const app = document.getElementById('app')
  home.classList.add('leaving')
  setTimeout(() => {
    home.classList.remove('open', 'leaving')
    document.body.classList.remove('at-home')
    app.classList.add('open')
    cancelAnimationFrame(Wall.raf)
    load()
    localStorage.setItem('nova-last', Nova.fileId)
  }, 220)
}

async function goHome() {
  if (Nova.editingText) finishTextEdit()
  clearTimeout(autosaveTimer)
  await saveCurrentFile()
  closePreview()
  showHome()
}

async function toggleStar(id) {
  const f = await Files.get(id)
  if (!f) return
  f.starred = !f.starred
  await Files.put(f)
  showHome()
}

async function duplicateFile(id) {
  const f = await Files.get(id)
  if (!f) return
  await Files.put({ ...f, id: uid(), versions: [], name: f.name + ' copy', updated: Date.now(), doc: { ...f.doc, name: f.name + ' copy' } })
  showHome()
}

async function renameFile(id) {
  const f = await Files.get(id)
  if (!f) return
  const name = await askText('Rename file', f.name)
  if (!name) return
  f.name = name.trim()
  f.doc.name = f.name
  await Files.put(f)
  showHome()
}

async function deleteFile(id) {
  const f = await Files.get(id)
  if (!f || !confirm(`Delete "${f.name}"? This can't be undone.`)) return
  await Files.remove(id)
  showHome()
}

async function importNovaFile(file) {
  try {
    const doc = JSON.parse(await file.text())
    const id = uid()
    const name = file.name.replace(/\.(nova|json)$/, '')
    doc.name = name
    await Files.put({ id, name, updated: Date.now(), starred: false, doc })
    openFileById(id)
  } catch (err) {
    toast('That file could not be opened', true)
  }
}

async function migrateOldAutosave() {
  const raw = localStorage.getItem('nova-doc')
  if (!raw) return
  try {
    const doc = JSON.parse(raw)
    if (doc && doc.nodes && Object.keys(doc.nodes).length) {
      const id = uid()
      await Files.put({ id, name: doc.name || 'Recovered file', updated: Date.now(), starred: false, doc })
    }
  } catch (err) {}
  localStorage.removeItem('nova-doc')
}
