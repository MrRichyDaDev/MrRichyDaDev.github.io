//--//Modal//--
function openModal(title, build, opts = {}) {
  closeModal()
  const back = document.createElement('div')
  back.className = 'modal-back'
  back.id = 'modal'
  const box = document.createElement('div')
  box.className = 'modal' + (opts.wide ? ' wide' : '')
  const head = document.createElement('h3')
  head.textContent = title
  const body = document.createElement('div')
  body.className = 'modal-body'
  box.append(head, body)
  back.appendChild(box)
  back.addEventListener('pointerdown', e => {
    e.stopPropagation()
    if (e.target === back) closeModal()
  })
  back.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Escape') closeModal()
  })
  document.body.appendChild(back)
  build(body, box)
  const first = body.querySelector('input, textarea')
  if (first) first.focus()
  return { body, box }
}

function closeModal() {
  const m = document.getElementById('modal')
  if (m) m.remove()
}

function modalFooter(box, buttons) {
  const foot = document.createElement('div')
  foot.className = 'modal-foot'
  for (const [label, cls, fn] of buttons) {
    const b = document.createElement('button')
    b.className = 'btn ' + cls
    b.textContent = label
    b.addEventListener('click', fn)
    foot.appendChild(b)
  }
  box.appendChild(foot)
}

function askText(title, value, placeholder) {
  return new Promise(resolve => {
    let done = false
    const finish = v => {
      if (done) return
      done = true
      closeModal()
      resolve(v)
    }
    openModal(title, (body, box) => {
      const input = ui.el('input', 'field text')
      input.value = value || ''
      if (placeholder) input.placeholder = placeholder
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') finish(input.value.trim() || null)
        if (e.key === 'Escape') finish(null)
      })
      body.appendChild(input)
      modalFooter(box, [['Cancel', 'ghost', () => finish(null)], ['Save', 'primary', () => finish(input.value.trim() || null)]])
      setTimeout(() => input.select(), 0)
    })
    const watch = setInterval(() => {
      if (!document.getElementById('modal')) {
        clearInterval(watch)
        finish(null)
      }
    }, 200)
  })
}

//--//Styles//--
const TEXT_STYLE_KEYS = ['font', 'weight', 'italic', 'size', 'lineHeight', 'case', 'alignX', 'alignY']
IC.style = '<svg viewBox="0 0 16 16"><circle cx="5" cy="5" r="2" fill="currentColor"/><circle cx="11" cy="5" r="2" fill="currentColor"/><circle cx="5" cy="11" r="2" fill="currentColor"/><circle cx="11" cy="11" r="2" fill="currentColor"/></svg>'

function stylesOf(kind) {
  return (Nova.doc.styles || []).filter(s => s.kind === kind)
}

function styleById(id) {
  return (Nova.doc.styles || []).find(s => s.id === id)
}

function styleDataFrom(kind, n) {
  if (kind === 'fill') {
    const { styleId, ...rest } = n.fill
    return JSON.parse(JSON.stringify(rest))
  }
  const data = {}
  for (const k of TEXT_STYLE_KEYS) data[k] = n.text[k]
  return data
}

function linkStyle(style, n) {
  if (style.kind === 'fill') n.fill = { ...JSON.parse(JSON.stringify(style.data)), styleId: style.id }
  else if (n.text) Object.assign(n.text, JSON.parse(JSON.stringify(style.data)), { styleId: style.id })
}

function createStyle(kind, n, name) {
  if (!Nova.doc.styles) Nova.doc.styles = []
  const style = { id: uid(), kind, name, data: styleDataFrom(kind, n) }
  Nova.doc.styles.push(style)
  for (const id of Nova.sel) {
    const x = getNode(id)
    if (x && (kind === 'fill' || x.text)) linkStyle(style, x)
  }
  commit()
  refresh()
  if (Nova.leftTab === 'assets') renderLayers()
  return style
}

function applyStyle(style, ids) {
  for (const id of ids) {
    const x = getNode(id)
    if (x && (style.kind === 'fill' || x.text)) linkStyle(style, x)
  }
  commit()
  refresh()
}

function detachStyle(kind, ids) {
  for (const id of ids) {
    const x = getNode(id)
    if (!x) continue
    if (kind === 'fill') delete x.fill.styleId
    else if (x.text) delete x.text.styleId
  }
  commit()
  refresh()
}

function syncStyles(nodes) {
  let changed = false
  for (const n of nodes) {
    for (const kind of ['fill', 'text']) {
      const src = kind === 'fill' ? n.fill : n.text
      const style = src && src.styleId && styleById(src.styleId)
      if (!style) continue
      const data = styleDataFrom(kind, n)
      if (JSON.stringify(data) === JSON.stringify(style.data)) continue
      style.data = data
      for (const o of Object.values(Nova.doc.nodes)) {
        const os = kind === 'fill' ? o.fill : o.text
        if (o !== n && os && os.styleId === style.id) linkStyle(style, o)
      }
      changed = true
    }
  }
  return changed
}

function deleteStyle(id) {
  Nova.doc.styles = Nova.doc.styles.filter(s => s.id !== id)
  for (const n of Object.values(Nova.doc.nodes)) {
    if (n.fill && n.fill.styleId === id) delete n.fill.styleId
    if (n.text && n.text.styleId === id) delete n.text.styleId
  }
  commit()
  refresh()
  renderLayers()
}

function styleRow(parent, kind, n) {
  const cur = kind === 'fill' ? n.fill.styleId : n.text && n.text.styleId
  const list = stylesOf(kind)
  const sel = ui.select(cur && styleById(cur) ? cur : '__none', [['__none', list.length ? 'No style' : 'No styles yet'], ...list.map(x => [x.id, x.name])], v => (v === '__none' ? detachStyle(kind, Nova.sel) : applyStyle(styleById(v), Nova.sel)), 'mini')
  const add = ui.icon(IC.style, `Create ${kind} style from this layer`, async () => {
    const name = await askText(kind === 'fill' ? 'New color style' : 'New text style', kind === 'fill' ? 'Color ' + (list.length + 1) : 'Text ' + (list.length + 1))
    if (name) createStyle(kind, n, name)
  })
  ui.row(parent, sel, add)
}

function renderStylesList(list, q) {
  const all = (Nova.doc.styles || []).filter(s => s.name.toLowerCase().includes(q))
  list.appendChild(ui.el('div', 'asset-head', 'Styles'))
  if (!all.length) {
    list.appendChild(ui.el('div', 'empty small', 'No styles yet. Pick a layer and tap the dots icon in its Fill or Typography section to save one.'))
    return
  }
  const wrap = ui.el('div', 'style-list')
  for (const s of all) {
    const row = ui.el('div', 'style-row')
    const sw = ui.el('span', 'style-sw')
    if (s.kind === 'fill') sw.style.background = s.data.type === 'gradient' ? `${gradientUrl(s.data)} center/100% 100% no-repeat` : fillCss(s.data)
    else {
      sw.textContent = 'Ag'
      sw.style.fontFamily = fontCss(s.data.font)
      sw.style.fontWeight = s.data.weight
    }
    const name = ui.el('span', 'style-name', s.name)
    const del = ui.icon(IC.minus, 'Delete style', e => {
      e.stopPropagation()
      deleteStyle(s.id)
    })
    row.append(sw, name, del)
    row.title = 'Click to apply, double-click to rename'
    row.addEventListener('click', () => Nova.sel.length && applyStyle(s, Nova.sel))
    row.addEventListener('dblclick', async () => {
      const nm = await askText('Rename style', s.name)
      if (nm) {
        s.name = nm
        commit()
        renderLayers()
        renderPanel(true)
      }
    })
    wrap.appendChild(row)
  }
  list.appendChild(wrap)
}

//--//Selection//--
function scopeIds(ids) {
  const out = new Set()
  for (const id of ids) for (const x of [id, ...descendants(id)]) out.add(x)
  return [...out].map(getNode).filter(Boolean)
}

function selectionColors(ids) {
  const map = new Map()
  const add = hex => map.set(hex, (map.get(hex) || 0) + 1)
  for (const n of scopeIds(ids)) {
    if (n.type !== 'vector' && n.fill.type === 'solid') add(n.fill.color)
    else if (n.type !== 'vector' && n.fill.type === 'gradient') n.fill.stops.forEach(s => add(s.color))
    if (n.stroke.enabled) add(n.stroke.color)
    if (n.text && n.type === 'text') add(n.text.color)
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14)
}

function replaceColor(ids, from, to) {
  for (const n of scopeIds(ids)) {
    if (n.fill.type === 'solid' && n.fill.color === from) n.fill.color = to
    if (n.fill.type === 'gradient') for (const s of n.fill.stops) if (s.color === from) s.color = to
    if (n.stroke.color === from) n.stroke.color = to
    if (n.text && n.text.color === from) n.text.color = to
  }
}

function renderSelectionColors(body) {
  if (!(Nova.sel.length > 1 || (Nova.sel.length === 1 && getNode(Nova.sel[0]).children.length))) return
  const colors = selectionColors(Nova.sel)
  if (colors.length < 2 && Nova.sel.length === 1) return
  if (!colors.length) return
  const s = ui.section(body, 'Selection colors')
  const ids = Nova.sel.slice()
  for (const [hex, count] of colors) {
    let cur = hex
    const row = ui.color(hex, 1, (h, a, live) => {
      replaceColor(ids, cur, h)
      cur = h
      renderCanvas()
      if (!live) {
        commit()
        renderPanel(true)
      }
    }, { noAlpha: true })
    const wrap = ui.el('div', 'row sel-color')
    wrap.append(row, ui.el('span', 'hint', String(count)))
    s.appendChild(wrap)
  }
}

function selectSibling(dir) {
  const roots = Nova.doc.roots
  if (!Nova.sel.length) return roots.length && select([roots[dir > 0 ? 0 : roots.length - 1]])
  const id = Nova.sel[dir > 0 ? Nova.sel.length - 1 : 0]
  const list = siblingsOf(id)
  const i = list.indexOf(id)
  select([list[(i + dir + list.length) % list.length]])
  const b = selectionBounds()
  if (b) zoomToRect(b, true)
}

//--//Find//--
function textMatches(q) {
  if (!q) return []
  const out = []
  const walk = id => {
    const n = getNode(id)
    if (n.type === 'text' && n.text.content.toLowerCase().includes(q.toLowerCase())) out.push(id)
    n.children.forEach(walk)
  }
  Nova.doc.roots.forEach(walk)
  return out
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function openFind() {
  let bar = document.getElementById('findbar')
  if (bar) return bar.querySelector('input').focus()
  bar = ui.el('div', 'findbar')
  bar.id = 'findbar'
  const find = ui.el('input', 'field text')
  find.placeholder = 'Find text'
  const rep = ui.el('input', 'field text')
  rep.placeholder = 'Replace with'
  const count = ui.el('span', 'find-count', '')
  let idx = -1
  const run = () => {
    const m = textMatches(find.value)
    count.textContent = find.value ? `${m.length} found` : ''
    if (m.length) select(m)
    else if (find.value) select([])
    idx = -1
    return m
  }
  const next = dir => {
    const m = textMatches(find.value)
    if (!m.length) return
    idx = (idx + dir + m.length) % m.length
    select([m[idx]])
    zoomToRect(absRect(m[idx]), true)
    count.textContent = `${idx + 1} of ${m.length}`
  }
  const replaceIn = ids => {
    if (!find.value) return
    const re = new RegExp(escapeRe(find.value), 'gi')
    let hit = 0
    for (const id of ids) {
      const n = getNode(id)
      if (n && n.type === 'text') {
        n.text.content = n.text.content.replace(re, () => rep.value)
        hit++
      }
    }
    commit()
    refresh()
    count.textContent = `Replaced in ${hit} layer${hit === 1 ? '' : 's'}`
  }
  find.addEventListener('input', run)
  find.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Enter') next(e.shiftKey ? -1 : 1)
    if (e.key === 'Escape') bar.remove()
  })
  rep.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Enter') replaceIn(textMatches(find.value))
    if (e.key === 'Escape') bar.remove()
  })
  const close = ui.icon(IC.minus, 'Close', () => bar.remove())
  const btns = ui.el('div', 'find-btns')
  btns.append(ui.button('Next', () => next(1), 'small'), ui.button('Replace all', () => replaceIn(textMatches(find.value)), 'small primary'))
  bar.append(find, rep, count, btns, close)
  bar.addEventListener('pointerdown', e => e.stopPropagation())
  document.getElementById('viewport').appendChild(bar)
  find.focus()
}

//--//Rename//--
function openRename() {
  const ids = Nova.sel.slice()
  if (!ids.length) return toast('Select a layer to rename', true)
  openModal(ids.length > 1 ? `Rename ${ids.length} layers` : 'Rename layer', (body, box) => {
    const pattern = ui.el('input', 'field text')
    pattern.value = '{name}'
    const find = ui.el('input', 'field text')
    find.placeholder = 'Find in names (optional)'
    const rep = ui.el('input', 'field text')
    rep.placeholder = 'Replace with'
    const preview = ui.el('div', 'hint pre')
    const compute = () => ids.map((id, i) => {
      let name = pattern.value.replace(/\{n\}/g, String(i + 1)).replace(/\{name\}/g, getNode(id).name)
      if (find.value) name = name.split(find.value).join(rep.value)
      return name
    })
    const show = () => (preview.textContent = compute().slice(0, 4).join('\n') + (ids.length > 4 ? '\n…' : ''))
    for (const i of [pattern, find, rep]) i.addEventListener('input', show)
    const go = () => {
      const names = compute()
      ids.forEach((id, i) => (getNode(id).name = names[i] || getNode(id).name))
      closeModal()
      commit()
      refresh()
    }
    for (const i of [pattern, find, rep]) i.addEventListener('keydown', e => e.key === 'Enter' && go())
    body.append(ui.el('div', 'field-label', 'Name pattern. {name} is the current name, {n} counts up from 1'), pattern, ui.el('div', 'field-label', 'Find and replace in the names'), find, rep, preview)
    modalFooter(box, [['Cancel', 'ghost', closeModal], ['Rename', 'primary', go]])
    show()
    setTimeout(() => pattern.select(), 0)
  })
}

//--//Export//--
function exportPad(ids) {
  let pad = 0
  for (const n of scopeIds(ids)) {
    if (n.stroke.enabled) pad = Math.max(pad, n.stroke.width)
    if (n.shadow.enabled) pad = Math.max(pad, n.shadow.blur + n.shadow.spread + Math.max(Math.abs(n.shadow.x), Math.abs(n.shadow.y)))
  }
  return Math.min(80, Math.ceil(pad))
}

function nodePngBlob(id, scale) {
  relayout()
  const n = getNode(id)
  const pad = exportPad([id])
  const w = Math.max(1, Math.ceil(n.w + pad * 2))
  const h = Math.max(1, Math.ceil(n.h + pad * 2))
  const wrap = document.createElement('div')
  wrap.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml')
  wrap.style.cssText = `position:relative;width:${w}px;height:${h}px;overflow:hidden;`
  const el = buildStatic(id)
  el.style.left = pad + 'px'
  el.style.top = pad + 'px'
  el.style.outline = 'none'
  const css = document.createElement('style')
  css.textContent = '.node{position:absolute;transform-origin:center;box-sizing:border-box}.node>.node-text{position:absolute;inset:0;display:flex;align-items:inherit;overflow-wrap:break-word;word-break:break-word;paint-order:stroke fill}.node:has(>.node-text){display:flex}*{box-sizing:border-box}'
  wrap.append(css, el)
  const xml = new XMLSerializer().serializeToString(wrap)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}"><foreignObject x="0" y="0" width="${w}" height="${h}">${xml}</foreignObject></svg>`
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = w * scale
      canvas.height = h * scale
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      try {
        canvas.toBlob(b => (b ? resolve(b) : reject(new Error('empty'))), 'image/png')
      } catch (err) {
        reject(err)
      }
    }
    img.onerror = () => reject(new Error('render failed'))
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
  })
}

async function exportPng(scale) {
  const ids = topLevelSelection()
  if (!ids.length) return toast('Select a layer to export', true)
  try {
    for (const id of ids) {
      const blob = await nodePngBlob(id, scale)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `${cleanName(getNode(id).name)}${scale === 1 ? '' : '@' + scale + 'x'}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 3000)
    }
    toast(`Exported ${ids.length} PNG${ids.length === 1 ? '' : 's'} at ${scale}x`)
  } catch (err) {
    toast('Could not render that layer to PNG', true)
  }
}

//--//Versions//--
async function saveVersion(name, quiet) {
  if (!Nova.fileId) return
  const label = name || (await askText('Name this version', 'Version ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })))
  if (!label) return
  await saveCurrentFile()
  const rec = await Files.get(Nova.fileId)
  if (!rec) return
  rec.versions = [{ id: uid(), name: label, time: Date.now(), doc: JSON.parse(JSON.stringify(Nova.doc)) }, ...(rec.versions || [])].slice(0, 30)
  await Files.put(rec)
  if (!quiet) toast(`Saved "${label}"`)
}

async function openVersions() {
  const rec = await Files.get(Nova.fileId)
  const versions = (rec && rec.versions) || []
  openModal('Version history', (body, box) => {
    if (!versions.length) body.appendChild(ui.el('div', 'empty small', 'No saved versions yet. Use File, Save version to pin a moment you can come back to.'))
    for (const v of versions) {
      const row = ui.el('div', 'version-row')
      const info = ui.el('div', 'version-info')
      info.append(ui.el('div', 'version-name', v.name), ui.el('div', 'hint', `${new Date(v.time).toLocaleString()} · ${Object.keys(v.doc.nodes || {}).length} layers`))
      const restore = ui.button('Restore', async () => {
        await saveVersion('Before restore', true)
        closeModal()
        loadDoc(JSON.parse(JSON.stringify(v.doc)))
        await saveCurrentFile()
        toast(`Restored "${v.name}"`)
      }, 'small')
      const del = ui.icon(IC.minus, 'Delete version', async () => {
        const r = await Files.get(Nova.fileId)
        r.versions = (r.versions || []).filter(x => x.id !== v.id)
        await Files.put(r)
        openVersions()
      })
      row.append(info, restore, del)
      body.appendChild(row)
    }
    modalFooter(box, [['Save version…', 'ghost', async () => {
      closeModal()
      await saveVersion()
    }], ['Close', 'primary', closeModal]])
  })
}

//--//Comments//--
function pinLayer() {
  let layer = document.getElementById('pins')
  if (!layer) {
    layer = ui.el('div', 'pins')
    layer.id = 'pins'
    document.getElementById('viewport').appendChild(layer)
  }
  return layer
}

function renderPins() {
  const layer = pinLayer()
  const list = (Nova.doc.comments || []).filter(c => !c.resolved || Nova.showResolved)
  const sig = list.map(c => `${c.id}${c.n}${c.x}${c.y}${c.resolved}`).join('|') + Nova.panX + Nova.panY + Nova.zoom
  if (layer._sig === sig) return
  layer._sig = sig
  layer.innerHTML = ''
  for (const c of list) {
    const p = toScreen(c.x, c.y)
    const pin = ui.el('button', 'pin' + (c.resolved ? ' resolved' : ''), String(c.n))
    pin.style.left = p.x + 'px'
    pin.style.top = p.y + 'px'
    pin.dataset.comment = c.id
    pin.title = c.text || 'Empty comment'
    pin.addEventListener('pointerdown', e => e.stopPropagation())
    pin.addEventListener('click', e => {
      e.stopPropagation()
      openCommentPop(c.id)
    })
    layer.appendChild(pin)
  }
}

function addComment(w) {
  if (!Nova.doc.comments) Nova.doc.comments = []
  const n = Math.max(0, ...Nova.doc.comments.map(c => c.n)) + 1
  const c = { id: uid(), n, x: Math.round(w.x), y: Math.round(w.y), text: '', resolved: false }
  Nova.doc.comments.push(c)
  renderPins()
  openCommentPop(c.id)
}

function closeCommentPop() {
  const pop = document.getElementById('comment-pop')
  if (!pop) return
  const c = (Nova.doc.comments || []).find(x => x.id === pop.dataset.id)
  pop.remove()
  if (c && !c.text.trim()) Nova.doc.comments = Nova.doc.comments.filter(x => x !== c)
  else commit()
  renderPins()
  if (!Nova.sel.length) renderPanel(true)
}

function openCommentPop(id) {
  closeCommentPop()
  const c = (Nova.doc.comments || []).find(x => x.id === id)
  if (!c) return
  const p = toScreen(c.x, c.y)
  const pop = ui.el('div', 'comment-pop')
  pop.id = 'comment-pop'
  pop.dataset.id = id
  pop.style.left = Math.min(p.x + 18, document.getElementById('viewport').clientWidth - 280) + 'px'
  pop.style.top = Math.max(8, p.y - 10) + 'px'
  const head = ui.el('div', 'cp-head', `Comment ${c.n}`)
  const area = ui.el('textarea', 'field area')
  area.placeholder = 'Say something helpful (or just "make it pop")'
  area.value = c.text
  area.addEventListener('input', () => {
    c.text = area.value
  })
  area.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Escape') closeCommentPop()
  })
  const row = ui.el('div', 'row cp-actions')
  row.append(
    ui.button(c.resolved ? 'Reopen' : 'Resolve', () => {
      c.resolved = !c.resolved
      closeCommentPop()
    }, 'small'),
    ui.button('Delete', () => {
      Nova.doc.comments = Nova.doc.comments.filter(x => x !== c)
      pop.remove()
      commit()
      renderPins()
      renderPanel(true)
    }, 'small ghost'),
    ui.button('Done', closeCommentPop, 'small primary'),
  )
  pop.append(head, area, row)
  pop.addEventListener('pointerdown', e => e.stopPropagation())
  document.getElementById('viewport').appendChild(pop)
  area.focus()
  setTimeout(() => area.focus(), 60)
}

function renderCommentsSection(body) {
  const list = Nova.doc.comments || []
  const s = ui.section(body, 'Comments', [ui.icon(IC.plus, 'Add comment (C)', () => setTool('comment'))])
  if (!list.length) return s.appendChild(ui.el('p', 'hint', 'Press C and click the canvas to drop a pin. Comments never get exported.'))
  for (const c of list) {
    const row = ui.el('button', 'comment-row' + (c.resolved ? ' resolved' : ''))
    row.append(ui.el('span', 'pin small', String(c.n)), ui.el('span', 'comment-text', c.text || 'Empty comment'))
    row.addEventListener('click', () => {
      const area = { x: c.x - 200, y: c.y - 140, w: 400, h: 280 }
      zoomToRect(area, true)
      setTimeout(() => openCommentPop(c.id), 380)
    })
    s.appendChild(row)
  }
  const done = list.filter(c => c.resolved).length
  if (done) ui.row(s, ui.check(`Show ${done} resolved`, Nova.showResolved, v => ((Nova.showResolved = v), renderPins())))
}

//--//Fun//--
function confettiBurst(x, y) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const colors = ['#ffffff', '#d4d4d4', '#8a8a8a', '#ffc83d', '#ffb000']
  for (let i = 0; i < 30; i++) {
    const bit = document.createElement('div')
    bit.className = 'confetti'
    bit.style.left = x + 'px'
    bit.style.top = y + 'px'
    bit.style.background = colors[i % colors.length]
    bit.style.width = 4 + Math.random() * 5 + 'px'
    bit.style.height = 6 + Math.random() * 6 + 'px'
    document.body.appendChild(bit)
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4
    const dist = 60 + Math.random() * 140
    const dx = Math.cos(angle) * dist
    const dy = Math.sin(angle) * dist
    const anim = bit.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx * 1.1}px, ${dy + 120}px) rotate(${Math.random() * 720}deg)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' })
    anim.onfinish = () => bit.remove()
  }
}
