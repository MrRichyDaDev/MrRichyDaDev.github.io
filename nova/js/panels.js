//--//Widgets//--
const ui = {
  el(tag, cls, text) {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text
    return e
  },
  section(parent, title, actions) {
    const s = ui.el('div', 'section')
    const head = ui.el('div', 'section-head')
    head.appendChild(ui.el('span', 'section-title', title))
    const right = ui.el('div', 'section-actions')
    for (const a of [].concat(actions || [])) if (a) right.appendChild(a)
    head.appendChild(right)
    s.appendChild(head)
    const body = ui.el('div', 'section-body')
    s.appendChild(body)
    parent.appendChild(s)
    return body
  },
  row(parent, ...items) {
    const r = ui.el('div', 'row')
    for (const i of items) if (i) r.appendChild(i)
    parent.appendChild(r)
    return r
  },
  num(label, value, onChange, opts = {}) {
    const wrap = ui.el('label', 'field num' + (opts.wide ? ' wide' : ''))
    const lab = ui.el('span', 'field-label')
    if (label.startsWith('<')) lab.innerHTML = label
    else lab.textContent = label
    const input = ui.el('input')
    input.type = 'text'
    const mixed = value === '' || value == null
    input.value = mixed ? '' : Math.round(value * 100) / 100 + (opts.suffix || '')
    if (mixed) input.placeholder = 'Mixed'
    if (opts.title) wrap.title = opts.title
    const set = v => {
      if (isNaN(v)) return
      if (opts.min != null) v = Math.max(opts.min, v)
      if (opts.max != null) v = Math.min(opts.max, v)
      input.value = Math.round(v * 100) / 100 + (opts.suffix || '')
      onChange(v)
    }
    input.addEventListener('focus', () => input.select())
    input.addEventListener('change', () => {
      let v = input.value.replace(opts.suffix || '§', '')
      try {
        v = Function('"use strict";return (' + v.replace(/[^-+*/().\d\s]/g, '') + ')')()
      } catch (err) {
        v = parseFloat(v)
      }
      set(Number(v))
    })
    input.addEventListener('keydown', e => {
      e.stopPropagation()
      if (e.key === 'Enter') input.blur()
      if (e.key === 'Escape') input.blur()
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        set((parseFloat(input.value) || 0) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : opts.step || 1))
      }
    })
    lab.addEventListener('pointerdown', e => {
      e.preventDefault()
      const start = e.clientX
      const base = parseFloat(input.value) || 0
      document.body.classList.add('scrubbing')
      const move = ev => set(base + Math.round((ev.clientX - start) / (ev.shiftKey ? 0.2 : 1)) * (opts.step || 1))
      const up = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        document.body.classList.remove('scrubbing')
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
    })
    wrap.append(lab, input)
    return wrap
  },
  text(value, onChange, placeholder) {
    const input = ui.el('input', 'field text')
    input.value = value || ''
    if (placeholder) input.placeholder = placeholder
    input.addEventListener('change', () => onChange(input.value))
    input.addEventListener('keydown', e => {
      e.stopPropagation()
      if (e.key === 'Enter' || e.key === 'Escape') input.blur()
    })
    return input
  },
  select(value, options, onChange, cls) {
    const s = ui.el('select', 'field select ' + (cls || ''))
    if (value === '') {
      const mixed = ui.el('option', null, 'Mixed')
      mixed.value = ''
      mixed.disabled = true
      s.appendChild(mixed)
    }
    for (const o of options) {
      const opt = ui.el('option', null, Array.isArray(o) ? o[1] : o)
      opt.value = Array.isArray(o) ? o[0] : o
      s.appendChild(opt)
    }
    s.value = value
    s.addEventListener('change', () => onChange(s.value))
    return s
  },
  check(label, value, onChange) {
    const wrap = ui.el('label', 'check')
    const c = ui.el('input')
    c.type = 'checkbox'
    c.checked = !!value
    c.addEventListener('change', () => onChange(c.checked))
    const box = ui.el('span', 'check-box')
    wrap.append(c, box)
    if (label) wrap.appendChild(ui.el('span', null, label))
    return wrap
  },
  toggle(value, onChange) {
    const b = ui.el('button', 'switch' + (value ? ' on' : ''))
    b.addEventListener('click', () => {
      b.classList.toggle('on')
      onChange(b.classList.contains('on'))
    })
    return b
  },
  seg(value, options, onChange) {
    const wrap = ui.el('div', 'seg')
    const pill = ui.el('div', 'seg-pill')
    wrap.appendChild(pill)
    const place = b => {
      pill.style.left = b.offsetLeft + 'px'
      pill.style.width = b.offsetWidth + 'px'
    }
    for (const [v, label, title] of options) {
      const b = ui.el('button', v === value ? 'active' : '')
      if (label.startsWith('<')) b.innerHTML = label
      else b.textContent = label
      if (title) b.title = title
      b.addEventListener('click', () => {
        wrap.querySelectorAll('button').forEach(x => x.classList.remove('active'))
        b.classList.add('active')
        place(b)
        onChange(v)
      })
      wrap.appendChild(b)
    }
    requestAnimationFrame(() => {
      const active = wrap.querySelector('button.active')
      if (active) place(active)
      else pill.style.opacity = 0
    })
    return wrap
  },
  color(hex, alpha, onChange, opts = {}) {
    const wrap = ui.el('div', 'color-field')
    const sw = ui.el('button', 'swatch')
    const inner = ui.el('span')
    sw.appendChild(inner)
    const hexIn = ui.el('input', 'hex')
    const alphaIn = ui.el('input', 'alpha')
    const paint = (h, a) => {
      inner.style.background = `linear-gradient(90deg, ${h} 50%, ${rgba(h, a)} 50%)`
      hexIn.value = h.replace('#', '').toUpperCase()
      alphaIn.value = Math.round(a * 100) + '%'
    }
    let cur = { hex, alpha }
    paint(hex, alpha)
    const fire = live => onChange(cur.hex, cur.alpha, live)
    sw.addEventListener('click', e => {
      e.stopPropagation()
      openPicker(sw, cur.hex, cur.alpha, (h, a, live) => {
        cur = { hex: h, alpha: opts.noAlpha ? 1 : a }
        paint(cur.hex, cur.alpha)
        fire(live)
      })
    })
    hexIn.addEventListener('change', () => {
      let v = hexIn.value.replace(/[^0-9a-f]/gi, '')
      if (v.length === 3) v = v.split('').map(c => c + c).join('')
      if (v.length !== 6) return paint(cur.hex, cur.alpha)
      cur.hex = '#' + v.toLowerCase()
      paint(cur.hex, cur.alpha)
      fire(false)
    })
    alphaIn.addEventListener('change', () => {
      cur.alpha = Math.max(0, Math.min(100, parseFloat(alphaIn.value) || 0)) / 100
      paint(cur.hex, cur.alpha)
      fire(false)
    })
    for (const i of [hexIn, alphaIn]) {
      i.addEventListener('focus', () => i.select())
      i.addEventListener('keydown', e => {
        e.stopPropagation()
        if (e.key === 'Enter') i.blur()
      })
    }
    wrap.append(sw, hexIn)
    if (!opts.noAlpha) wrap.appendChild(alphaIn)
    return wrap
  },
  button(label, onClick, cls) {
    const b = ui.el('button', 'btn ' + (cls || ''))
    if (label.startsWith('<')) b.innerHTML = label
    else b.textContent = label
    b.addEventListener('click', onClick)
    return b
  },
  icon(svg, title, onClick, active) {
    const b = ui.el('button', 'icon-btn' + (active ? ' active' : ''))
    b.innerHTML = svg
    b.dataset.tip = title
    b.addEventListener('click', onClick)
    return b
  },
}

const IC = {
  plus: '<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.3"/></svg>',
  minus: '<svg viewBox="0 0 16 16"><path d="M3 8h10" stroke="currentColor" stroke-width="1.3"/></svg>',
  eye: '<svg viewBox="0 0 16 16"><path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" stroke="currentColor" fill="none"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>',
  eyeOff: '<svg viewBox="0 0 16 16"><path d="M2.5 2.5l11 11M1.5 8s2.5-4.5 6.5-4.5c1.3 0 2.5.5 3.4 1.1M14.5 8s-2.5 4.5-6.5 4.5c-1.3 0-2.5-.5-3.4-1.1" stroke="currentColor" fill="none"/></svg>',
  lock: '<svg viewBox="0 0 16 16"><rect x="3.5" y="7.5" width="9" height="6" rx="1" stroke="currentColor" fill="none"/><path d="M5.5 7.5V5.5a2.5 2.5 0 015 0v2" stroke="currentColor" fill="none"/></svg>',
  unlock: '<svg viewBox="0 0 16 16"><rect x="3.5" y="7.5" width="9" height="6" rx="1" stroke="currentColor" fill="none"/><path d="M5.5 7.5V5.5a2.5 2.5 0 015 0" stroke="currentColor" fill="none"/></svg>',
  frame: '<svg viewBox="0 0 16 16"><path d="M5 1.5v13M11 1.5v13M1.5 5h13M1.5 11h13" stroke="currentColor" fill="none"/></svg>',
  rect: '<svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="11" height="11" rx="1" stroke="currentColor" fill="none"/></svg>',
  ellipse: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" stroke="currentColor" fill="none"/></svg>',
  text: '<svg viewBox="0 0 16 16"><path d="M3.5 3.5h9M8 3.5v9" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>',
  image: '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" rx="1" stroke="currentColor" fill="none"/><circle cx="6" cy="6.5" r="1.2" fill="currentColor"/><path d="M2.5 12l4-3.5 3 2.5 2-1.5 2.5 2" stroke="currentColor" fill="none"/></svg>',
  vlayout: '<svg viewBox="0 0 16 16"><rect x="3" y="2.5" width="10" height="4" rx="1" stroke="currentColor" fill="none"/><rect x="3" y="9.5" width="10" height="4" rx="1" stroke="currentColor" fill="none"/></svg>',
  hlayout: '<svg viewBox="0 0 16 16"><rect x="2.5" y="3" width="4" height="10" rx="1" stroke="currentColor" fill="none"/><rect x="9.5" y="3" width="4" height="10" rx="1" stroke="currentColor" fill="none"/></svg>',
  grid: '<svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1" stroke="currentColor" fill="none"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1" stroke="currentColor" fill="none"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1" stroke="currentColor" fill="none"/><rect x="9" y="9" width="4.5" height="4.5" rx="1" stroke="currentColor" fill="none"/></svg>',
  wrap: '<svg viewBox="0 0 16 16"><path d="M2.5 4h9a2.5 2.5 0 010 5H5M7 7l-2 2 2 2M2.5 13h5" stroke="currentColor" fill="none"/></svg>',
  component: '<svg viewBox="0 0 16 16"><path d="M8 1.5l2.5 2.5L8 6.5 5.5 4zM8 9.5l2.5 2.5L8 14.5 5.5 12zM4 5.5L6.5 8 4 10.5 1.5 8zM12 5.5L14.5 8 12 10.5 9.5 8z" fill="currentColor"/></svg>',
  instance: '<svg viewBox="0 0 16 16"><path d="M8 2l6 6-6 6-6-6z" stroke="currentColor" fill="none" stroke-width="1.3"/></svg>',
  page: '<svg viewBox="0 0 16 16"><path d="M4 2.5h5.5l3 3v8H4z" stroke="currentColor" fill="none"/></svg>',
  search: '<svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5" stroke="currentColor" fill="none"/><path d="M10.5 10.5l3 3" stroke="currentColor"/></svg>',
  radius: '<svg viewBox="0 0 16 16"><path d="M3 13V8a5 5 0 015-5h5" stroke="currentColor" fill="none"/></svg>',
  rotate: '<svg viewBox="0 0 16 16"><path d="M12.5 8A4.5 4.5 0 118 3.5h2M8.5 1.5l2 2-2 2" stroke="currentColor" fill="none"/></svg>',
  opacity: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" stroke="currentColor" fill="none"/><path d="M8 2.5a5.5 5.5 0 010 11z" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 16 16"><path d="M5 3l8 5-8 5z" fill="currentColor"/></svg>',
}

function apply(fn, opts = {}) {
  for (const id of Nova.sel) {
    const n = getNode(id)
    if (n) fn(n)
  }
  syncStyles(Nova.sel.map(getNode).filter(Boolean))
  relayout()
  renderCanvas()
  if (opts.layers) renderLayers()
  if (!opts.live) commit()
  if (opts.rerender) renderPanel(true)
}

function common(get) {
  const vals = Nova.sel.map(getNode).filter(Boolean).map(get)
  return vals.every(v => v === vals[0]) ? vals[0] : ''
}

//--//Left//--
function renderPages() {
  const list = document.getElementById('pages')
  if (!list) return
  list.innerHTML = ''
  for (const p of Nova.doc.pages) {
    const row = ui.el('div', 'page' + (p.id === Nova.doc.pageId ? ' active' : ''))
    row.innerHTML = `<span class="page-check">${p.id === Nova.doc.pageId ? '✓' : ''}</span>`
    const name = ui.el('span', 'page-name', p.name)
    row.appendChild(name)
    row.addEventListener('click', () => switchPage(p.id))
    row.addEventListener('dblclick', () => {
      const input = ui.text(p.name, v => {
        if (v.trim()) p.name = v.trim()
        commit()
        renderPages()
      })
      input.classList.add('inline-rename')
      name.replaceWith(input)
      input.focus()
      input.select()
      input.addEventListener('blur', renderPages)
    })
    row.addEventListener('contextmenu', e => {
      e.preventDefault()
      openMenu([
        { label: 'Rename', action: () => row.dispatchEvent(new MouseEvent('dblclick')) },
        { label: 'Duplicate page', action: () => duplicatePage(p.id) },
        { label: 'Delete page', action: () => deletePage(p.id), disabled: Nova.doc.pages.length < 2 },
      ], e.clientX, e.clientY)
    })
    list.appendChild(row)
  }
}

function switchPage(id) {
  if (Nova.editingText) finishTextEdit()
  Nova.doc.pageId = id
  linkPage()
  Nova.sel = []
  refresh()
  renderPages()
  zoomToFit()
  scheduleAutosave()
}

function addPage() {
  const page = { id: uid(), name: `Page ${Nova.doc.pages.length + 1}`, roots: [] }
  Nova.doc.pages.push(page)
  switchPage(page.id)
  commit()
}

function duplicatePage(id) {
  const src = Nova.doc.pages.find(p => p.id === id)
  const page = { id: uid(), name: src.name + ' copy', roots: [] }
  Nova.doc.pages.push(page)
  const map = {}
  const all = []
  for (const r of src.roots) {
    const nodes = cloneSubtree(r, map)
    for (const n of nodes) {
      if (n.component) n.component = false
      Nova.doc.nodes[n.id] = n
    }
    page.roots.push(nodes[0].id)
    all.push(...nodes)
  }
  remapTargets(all, map)
  switchPage(page.id)
  commit()
}

function deletePage(id) {
  if (Nova.doc.pages.length < 2) return
  const page = Nova.doc.pages.find(p => p.id === id)
  for (const r of page.roots.slice()) {
    for (const d of descendants(r)) delete Nova.doc.nodes[d]
    delete Nova.doc.nodes[r]
  }
  Nova.doc.pages = Nova.doc.pages.filter(p => p.id !== id)
  if (Nova.doc.pageId === id) Nova.doc.pageId = Nova.doc.pages[0].id
  switchPage(Nova.doc.pageId)
  commit()
}

let layerDrag = null

function layerIcon(n) {
  if (n.component) return IC.component
  if (n.instanceOf) return IC.instance
  if (n.type === 'vector') return n.vector.kind === 'icon' ? '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" stroke="currentColor" fill="none"/><circle cx="6" cy="7" r=".9" fill="currentColor"/><circle cx="10" cy="7" r=".9" fill="currentColor"/><path d="M5.8 9.8c1.2 1.2 3.2 1.2 4.4 0" stroke="currentColor" fill="none"/></svg>' : TOOL_ICONS.pen
  if (n.line) return TOOL_ICONS.line
  if (hasLayout(n)) return n.layout.mode === 'horizontal' ? IC.hlayout : n.layout.mode === 'grid' ? IC.grid : IC.vlayout
  return IC[n.type]
}

function renderLayers() {
  const list = document.getElementById('layers')
  if (!list) return
  if (Nova.leftTab === 'assets') return renderAssets()
  if (Nova.leftTab === 'icons') return renderIconPanel(list)
  const scroll = list.scrollTop
  list.innerHTML = ''
  const filter = Nova.layerFilter.trim().toLowerCase()
  const matches = id => {
    const n = getNode(id)
    if (n.name.toLowerCase().includes(filter)) return true
    return n.children.some(matches)
  }
  const addRows = (ids, depth) => {
    for (const id of ids.slice().reverse()) {
      const n = getNode(id)
      if (filter && !matches(id)) continue
      const row = ui.el('div', 'layer')
      row.dataset.id = id
      if (Nova.sel.includes(id)) row.classList.add('selected')
      if (!n.visible) row.classList.add('hidden')
      if (isPurple(id)) row.classList.add('purple')
      if (Nova.sel.some(s => s !== id && getNode(s) && isInside(s, id))) row.classList.add('child-selected')
      row.style.paddingLeft = 6 + depth * 16 + 'px'
      for (let k = 0; k < depth; k++) {
        const g = ui.el('i', 'indent-guide')
        g.style.left = 13 + k * 16 + 'px'
        row.appendChild(g)
      }
      const caret = ui.el('span', 'caret')
      if (n.children.length) {
        caret.innerHTML = '<svg viewBox="0 0 16 16"><path d="M6 4l4 4-4 4" fill="currentColor"/></svg>'
        if (!Nova.collapsed.has(id) || filter) caret.classList.add('open')
        caret.addEventListener('click', e => {
          e.stopPropagation()
          const open = Nova.collapsed.has(id)
          const targets = e.altKey ? [id, ...descendants(id)] : [id]
          for (const t of targets) {
            if (!getNode(t).children.length) continue
            if (open) Nova.collapsed.delete(t)
            else Nova.collapsed.add(t)
          }
          renderLayers()
        })
      }
      const icon = ui.el('span', 'layer-icon')
      icon.innerHTML = layerIcon(n)
      const name = ui.el('span', 'layer-name', n.name)
      const lock = ui.icon(n.locked ? IC.lock : IC.unlock, n.locked ? 'Unlock' : 'Lock', e => {
        e.stopPropagation()
        n.locked = !n.locked
        commit()
        refresh()
      }, n.locked)
      lock.classList.add('layer-toggle')
      const eye = ui.icon(n.visible ? IC.eye : IC.eyeOff, n.visible ? 'Hide' : 'Show', e => {
        e.stopPropagation()
        n.visible = !n.visible
        commit()
        refresh()
      }, !n.visible)
      eye.classList.add('layer-toggle')
      row.append(caret, icon, name, lock, eye)
      row.draggable = true
      row.addEventListener('click', e => {
        if (e.shiftKey && Nova.anchor && getNode(Nova.anchor)) {
          const order = [...list.querySelectorAll('.layer')].map(r => r.dataset.id)
          const a = order.indexOf(Nova.anchor)
          const b = order.indexOf(id)
          if (a >= 0) return select(order.slice(Math.min(a, b), Math.max(a, b) + 1))
        }
        Nova.anchor = id
        if (e.ctrlKey || e.metaKey || e.shiftKey) select(Nova.sel.includes(id) ? Nova.sel.filter(s => s !== id) : [...Nova.sel, id])
        else select([id])
      })
      row.addEventListener('contextmenu', e => {
        e.preventDefault()
        if (!Nova.sel.includes(id)) select([id])
        openMenu(canvasMenuItems(), e.clientX, e.clientY)
      })
      row.addEventListener('dblclick', e => {
        if (e.target.closest('.layer-toggle') || e.target.closest('.caret')) return
        const input = ui.text(n.name, v => {
          if (v.trim()) n.name = v.trim()
          commit()
          refresh()
        })
        input.classList.add('inline-rename')
        name.replaceWith(input)
        input.focus()
        input.select()
        input.addEventListener('blur', () => renderLayers())
      })
      row.addEventListener('mouseenter', () => {
        Nova.hover = id
        renderOverlay()
      })
      row.addEventListener('mouseleave', () => {
        Nova.hover = null
        renderOverlay()
      })
      row.addEventListener('dragstart', e => {
        layerDrag = Nova.sel.includes(id) ? topLevelSelection() : [id]
        e.dataTransfer.effectAllowed = 'move'
      })
      row.addEventListener('dragover', e => {
        if (!layerDrag || layerDrag.some(d => isInside(id, d))) return
        e.preventDefault()
        const r = row.getBoundingClientRect()
        const f = (e.clientY - r.top) / r.height
        const zone = canHaveChildren(n) && f > 0.3 && f < 0.7 ? 'into' : f < 0.5 ? 'above' : 'below'
        list.querySelectorAll('.layer').forEach(x => x !== row && delete x.dataset.zone)
        row.dataset.zone = zone
      })
      row.addEventListener('dragleave', () => delete row.dataset.zone)
      row.addEventListener('drop', e => {
        e.preventDefault()
        const zone = row.dataset.zone
        delete row.dataset.zone
        if (!layerDrag || !zone) return
        for (const d of layerDrag) {
          if (zone === 'into') reparent(d, id, null, !hasLayout(n))
          else {
            const parent = n.parent
            if (parent && !canHaveChildren(getNode(parent))) continue
            const listIds = parent ? getNode(parent).children : Nova.doc.roots
            const index = listIds.indexOf(id) + (zone === 'above' ? 1 : 0)
            reparent(d, parent, index, !(parent && hasLayout(getNode(parent))))
          }
        }
        layerDrag = null
        commit()
        refresh()
      })
      list.appendChild(row)
      if (n.children.length && (!Nova.collapsed.has(id) || filter)) addRows(n.children, depth + 1)
    }
  }
  addRows(Nova.doc.roots, 0)
  if (!Nova.doc.roots.length) list.appendChild(ui.el('div', 'empty', 'Nothing here yet. Press F and drag on the canvas to draw your first frame.'))
  list.scrollTop = scroll
  const key = Nova.sel.join(',')
  if (key !== Nova.lastSelKey) {
    Nova.lastSelKey = key
    const target = list.querySelector('.layer.selected')
    if (target) target.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
}

function renderAssets() {
  const list = document.getElementById('layers')
  list.innerHTML = ''
  const q = Nova.layerFilter.trim().toLowerCase()
  renderStylesList(list, q)
  const studs = STUD_PRESETS.filter(p => p[0].toLowerCase().includes(q))
  if (studs.length) {
    list.appendChild(ui.el('div', 'asset-head', 'Stud style'))
    const sg = ui.el('div', 'asset-grid')
    for (const [name, kind] of studs) {
      const card = ui.el('button', 'asset')
      const thumb = ui.el('div', 'asset-thumb')
      thumb.appendChild(studPresetThumb(kind))
      card.append(thumb, ui.el('span', 'asset-name', name))
      card.title = 'Click to insert'
      card.addEventListener('click', () => insertStudPreset(kind))
      sg.appendChild(card)
    }
    list.appendChild(sg)
  }
  const comps = componentsList().filter(c => c.name.toLowerCase().includes(q))
  list.appendChild(ui.el('div', 'asset-head', 'Components'))
  if (!comps.length) {
    list.appendChild(ui.el('div', 'empty', 'No components yet. Select a frame and press Ctrl+Alt+K to make one, then drop copies of it from here.'))
    return
  }
  const grid = ui.el('div', 'asset-grid')
  for (const c of comps) {
    const card = ui.el('button', 'asset')
    const thumb = ui.el('div', 'asset-thumb')
    thumb.appendChild(thumbnailFor(c.id, 104, 72))
    card.append(thumb, ui.el('span', 'asset-name', c.name))
    card.title = 'Click to place an instance'
    card.addEventListener('click', () => insertInstance(c.id))
    grid.appendChild(card)
  }
  list.appendChild(grid)
}

function thumbnailFor(id, w, h) {
  const n = getNode(id)
  const holder = ui.el('div', 'thumb-holder')
  holder.style.width = w + 'px'
  holder.style.height = h + 'px'
  const el = buildStatic(id)
  const scale = Math.min(w / n.w, h / n.h)
  el.style.transformOrigin = '0 0'
  el.style.transform = `translate(${(w - n.w * scale) / 2}px, ${(h - n.h * scale) / 2}px) scale(${scale})`
  holder.appendChild(el)
  return holder
}

//--//Right//--
const ALIGN = {
  left: '<svg viewBox="0 0 16 16"><path d="M2.5 1.5v13" stroke="currentColor"/><rect x="4.5" y="4" width="9" height="3" rx=".5" fill="currentColor"/><rect x="4.5" y="9" width="5" height="3" rx=".5" fill="currentColor"/></svg>',
  hcenter: '<svg viewBox="0 0 16 16"><path d="M8 1.5v13" stroke="currentColor"/><rect x="3" y="4" width="10" height="3" rx=".5" fill="currentColor"/><rect x="5" y="9" width="6" height="3" rx=".5" fill="currentColor"/></svg>',
  right: '<svg viewBox="0 0 16 16"><path d="M13.5 1.5v13" stroke="currentColor"/><rect x="2.5" y="4" width="9" height="3" rx=".5" fill="currentColor"/><rect x="6.5" y="9" width="5" height="3" rx=".5" fill="currentColor"/></svg>',
  top: '<svg viewBox="0 0 16 16"><path d="M1.5 2.5h13" stroke="currentColor"/><rect x="4" y="4.5" width="3" height="9" rx=".5" fill="currentColor"/><rect x="9" y="4.5" width="3" height="5" rx=".5" fill="currentColor"/></svg>',
  vcenter: '<svg viewBox="0 0 16 16"><path d="M1.5 8h13" stroke="currentColor"/><rect x="4" y="3" width="3" height="10" rx=".5" fill="currentColor"/><rect x="9" y="5" width="3" height="6" rx=".5" fill="currentColor"/></svg>',
  bottom: '<svg viewBox="0 0 16 16"><path d="M1.5 13.5h13" stroke="currentColor"/><rect x="4" y="2.5" width="3" height="9" rx=".5" fill="currentColor"/><rect x="9" y="6.5" width="3" height="5" rx=".5" fill="currentColor"/></svg>',
  dh: '<svg viewBox="0 0 16 16"><rect x="1.5" y="4" width="3" height="8" rx=".5" fill="currentColor"/><rect x="6.5" y="4" width="3" height="8" rx=".5" fill="currentColor"/><rect x="11.5" y="4" width="3" height="8" rx=".5" fill="currentColor"/></svg>',
  dv: '<svg viewBox="0 0 16 16"><rect x="4" y="1.5" width="8" height="3" rx=".5" fill="currentColor"/><rect x="4" y="6.5" width="8" height="3" rx=".5" fill="currentColor"/><rect x="4" y="11.5" width="8" height="3" rx=".5" fill="currentColor"/></svg>',
}

function renderPanel(force) {
  const panel = document.getElementById('props')
  if (!panel) return
  const active = document.activeElement
  if (!force && panel.contains(active) && (active.tagName === 'TEXTAREA' || (active.tagName === 'INPUT' && active.type !== 'checkbox'))) return
  const scroll = panel.scrollTop
  panel.innerHTML = ''
  const tabs = ui.el('div', 'tabs')
  for (const [key, label] of [['design', 'Design'], ['roblox', 'Roblox']]) {
    const t = ui.el('button', Nova.panelTab === key ? 'active' : '', label)
    t.addEventListener('click', () => {
      Nova.panelTab = key
      renderPanel(true)
    })
    tabs.appendChild(t)
  }
  panel.appendChild(tabs)
  const body = ui.el('div', 'panel-body')
  panel.appendChild(body)
  const n = Nova.sel.length ? getNode(Nova.sel[0]) : null
  if (!n) renderDocPanel(body)
  else if (Nova.panelTab === 'roblox') renderRobloxPanel(body, n)
  else renderDesignPanel(body, n)
  panel.scrollTop = scroll
}

const FRAME_PRESETS = [
  ['Desktop', 1920, 1080],
  ['Laptop', 1366, 768],
  ['HUD 720p', 1280, 720],
  ['Tablet', 1024, 768],
  ['Phone landscape', 844, 390],
  ['Phone portrait', 390, 844],
  ['Popup', 600, 440],
  ['Square panel', 560, 560],
  ['Button', 220, 64],
  ['Card', 180, 220],
]

function addPresetFrame(name, w, h) {
  const rects = Nova.doc.roots.map(absRect)
  const n = makeNode('frame', { name, w, h })
  n.x = rects.length ? Math.max(...rects.map(r => r.x + r.w)) + 100 : 0
  n.y = rects.length ? Math.min(...rects.map(r => r.y)) : 0
  if (w < 400) n.fill.color = '#ffffff'
  addNode(n, null, null)
  Nova.sel = [n.id]
  setTool('select')
  commit()
  refresh()
  zoomToRect(absRect(n.id), true)
}

function renderDocPanel(body) {
  const s = Nova.doc.settings
  if (Nova.tool === 'frame') {
    const fp = ui.section(body, 'Frame presets')
    for (const [name, w, h] of FRAME_PRESETS) {
      const b = ui.el('button', 'preset')
      b.innerHTML = `<span>${name}</span><span class="preset-size">${w} × ${h}</span>`
      b.addEventListener('click', () => addPresetFrame(name, w, h))
      fp.appendChild(b)
    }
  }
  const page = ui.section(body, 'Page')
  ui.row(page, ui.color(s.bg, 1, (hex, a, live) => {
    s.bg = hex
    renderCanvas()
    if (!live) commit()
  }, { noAlpha: true }))
  const comps = componentsList()
  if (comps.length) {
    const c = ui.section(body, 'Local components')
    for (const comp of comps) {
      const r = ui.row(c, ui.button(`${IC.component}<span>${comp.name}</span>`, () => {
        const pg = pageOf(comp.id)
        if (pg && pg.id !== Nova.doc.pageId) switchPage(pg.id)
        select([comp.id])
        zoomToRect(absRect(comp.id), true)
      }, 'link purple'))
      r.classList.add('tight')
    }
  }
  renderCommentsSection(body)
  const exp = ui.section(body, 'Roblox export')
  ui.row(exp, ui.el('span', 'label', 'Sizing'), ui.select(s.sizing, [['constraints', 'Use constraints'], ['scale', 'Everything scale']], v => {
    s.sizing = v
    commit()
  }))
  ui.row(exp, ui.num('W', s.refW, v => ((s.refW = v), commit()), { min: 100, title: 'Reference screen width' }), ui.num('H', s.refH, v => ((s.refH = v), commit()), { min: 100, title: 'Reference screen height' }))
  exp.appendChild(ui.el('p', 'hint', 'Centered windows auto-scale against this reference screen in game.'))
  ui.row(exp, ui.button('Send everything to Studio', () => sendToStudio(false, Nova.doc.roots.slice()), 'primary'))
  ui.row(exp, ui.button('Copy Luau for the command bar', () => copyLuau(Nova.doc.roots.slice())), ui.button(`${IC.play}`, () => openPreview(), 'square'))
  const help = ui.section(body, 'Tips')
  help.appendChild(ui.el('div', 'hint pre', 'Ctrl+K opens quick actions.\nCtrl+Shift+? shows every shortcut.\nHold Alt over a layer to measure distances.\nRight-click anything for more options.'))
}

function renderDesignPanel(body, n) {
  const parent = n.parent ? getNode(n.parent) : null
  const inLayout = hasLayout(parent)
  const many = Nova.sel.length > 1

  const kind = many ? `${Nova.sel.length} layers` : n.component ? 'Main component' : n.instanceOf ? 'Instance' : n.type === 'frame' ? (n.name.startsWith('Group') && n.fill.type === 'none' ? 'Group' : 'Frame') : n.type[0].toUpperCase() + n.type.slice(1)
  const head = ui.el('div', 'kind-row')
  head.appendChild(ui.el('span', 'kind' + (isPurple(n.id) ? ' purple' : ''), kind))
  const headActions = ui.el('div', 'kind-actions')
  if (!many && n.type === 'frame' && !n.component && !n.instanceOf && !n.master) headActions.appendChild(ui.icon(IC.component, 'Create component (Ctrl+Alt+K)', createComponent))
  headActions.appendChild(ui.icon(IC.play, 'Preview (Ctrl+Alt+Enter)', () => openPreview(rootOf(n.id))))
  head.appendChild(headActions)
  body.appendChild(head)

  if (!many && (n.instanceOf || n.component)) {
    const comp = ui.el('div', 'instance-box')
    if (n.instanceOf) {
      const main = getNode(n.instanceOf)
      comp.appendChild(ui.el('div', 'instance-name', `${IC.component} ${main ? main.name : 'Missing'}`))
      comp.firstChild.innerHTML = `${IC.component}<span>${main ? main.name : 'Missing main'}</span>`
      const r = ui.el('div', 'row')
      r.append(ui.button('Go to main', goToMain, 'small'), ui.button('Reset', resetOverrides, 'small'), ui.button('Detach', detachInstance, 'small'))
      comp.appendChild(r)
    } else {
      const count = Object.values(Nova.doc.nodes).filter(x => x.instanceOf === n.id).length
      comp.innerHTML = `<div class="instance-name">${IC.component}<span>${count} instance${count === 1 ? '' : 's'}</span></div>`
      const r = ui.el('div', 'row')
      r.append(ui.button('Place instance', () => insertInstance(n.id), 'small'))
      comp.appendChild(r)
    }
    body.appendChild(comp)
  }

  const pos = ui.section(body, 'Position')
  const alignRow = ui.el('div', 'align-row')
  for (const k of ['left', 'hcenter', 'right', 'top', 'vcenter', 'bottom']) alignRow.appendChild(ui.icon(ALIGN[k], 'Align ' + k, () => align(k)))
  if (Nova.sel.length > 2) {
    alignRow.appendChild(ui.icon(ALIGN.dh, 'Distribute horizontally', () => distribute('h')))
    alignRow.appendChild(ui.icon(ALIGN.dv, 'Distribute vertically', () => distribute('v')))
  }
  pos.appendChild(alignRow)
  if (!inLayout) ui.row(pos, ui.num('X', common(x => x.x), v => apply(x => (x.x = v))), ui.num('Y', common(x => x.y), v => apply(x => (x.y = v))))
  ui.row(pos, ui.num(IC.rotate, common(x => x.rotation), v => apply(x => (x.rotation = v)), { suffix: '°', title: 'Rotation' }), ui.el('span'))
  if (parent && !inLayout && !many) renderConstraints(pos, n)

  if (Nova.sel.length > 1) {
    const bo = ui.section(body, 'Combine shapes')
    const row = ui.el('div', 'align-row')
    row.append(
      ui.icon('<svg viewBox="0 0 16 16"><path d="M2 2h8v4h4v8H6v-4H2z" fill="currentColor"/></svg>', 'Union', () => booleanOp('union')),
      ui.icon('<svg viewBox="0 0 16 16"><path d="M2 2h8v4H6v4H2z" fill="currentColor"/><path d="M6.5 6.5h7v7h-7z" stroke="currentColor" fill="none"/></svg>', 'Subtract', () => booleanOp('subtract')),
      ui.icon('<svg viewBox="0 0 16 16"><path d="M2.5 2.5h7v7h-7zM6.5 6.5h7v7h-7z" stroke="currentColor" fill="none"/><path d="M6 6h4v4H6z" fill="currentColor"/></svg>', 'Intersect', () => booleanOp('intersect')),
      ui.icon('<svg viewBox="0 0 16 16"><path d="M2 2h8v4H6v4H2zM10 6h4v8H6v-4h4z" fill="currentColor"/></svg>', 'Exclude', () => booleanOp('exclude')),
      ui.icon('<svg viewBox="0 0 16 16"><path d="M3 13l4-10 2 6 4-2" stroke="currentColor" fill="none" stroke-width="1.3"/></svg>', 'Flatten to vector (Ctrl+E)', flattenSelection),
    )
    bo.appendChild(row)
  }

  renderLayoutSection(body, n, parent, inLayout)

  const app = ui.section(body, 'Appearance', [ui.icon(n.visible ? IC.eye : IC.eyeOff, 'Show / hide', () => apply(x => (x.visible = !n.visible), { layers: true, rerender: true }))])
  ui.row(app, ui.num(IC.opacity, Math.round(common(x => x.opacity) * 100) || (common(x => x.opacity) === '' ? '' : 0), v => apply(x => (x.opacity = v / 100)), { min: 0, max: 100, suffix: '%', title: 'Opacity' }),
    n.type !== 'ellipse' ? ui.num(IC.radius, common(x => x.radius), v => apply(x => (x.radius = v)), { min: 0, title: 'Corner radius' }) : ui.el('span'))

  if (n.type === 'text') renderTextSection(body, n)
  if (n.type === 'image') renderImageSection(body, n)
  if (n.type === 'vector') renderVectorSection(body, n)
  if (!(n.type === 'vector' && n.vector.kind === 'icon')) {
    renderFillSection(body, n)
    renderStudSection(body, n)
    renderStrokeSection(body, n)
  }
  renderEffectsSection(body, n)
  renderSelectionColors(body)

  const ex = ui.section(body, 'Export')
  ui.row(ex, ui.button('Send to Studio', () => sendToStudio(false), 'primary'))
  ui.row(ex, ui.button('Copy Luau', () => copyLuau()), ui.button('Roblox JSON', () => exportJson()))
  ui.row(ex, ui.button('PNG 1x', () => exportPng(1)), ui.button('PNG 2x', () => exportPng(2)))
}

function renderConstraints(parentEl, n) {
  const wrap = ui.el('div', 'constraints')
  const box = ui.el('div', 'c-box')
  box.innerHTML = '<div class="c-inner"></div>'
  const bar = (cls, axis, value, title) => {
    const b = ui.el('button', 'c-bar ' + cls)
    b.title = title
    const cur = axis === 'x' ? n.rb.cx : n.rb.cy
    if (cur === value || (cur === 'stretch' && (value === 'left' || value === 'right' || value === 'top' || value === 'bottom'))) b.classList.add('on')
    b.addEventListener('click', e => {
      const key = axis === 'x' ? 'cx' : 'cy'
      apply(x => {
        const was = x.rb[key]
        const pair = axis === 'x' ? ['left', 'right'] : ['top', 'bottom']
        if (e.shiftKey && pair.includes(value) && (was === pair[0] || was === pair[1]) && was !== value) x.rb[key] = 'stretch'
        else x.rb[key] = value
      }, { rerender: true })
    })
    box.appendChild(b)
  }
  bar('l', 'x', 'left', 'Left')
  bar('r', 'x', 'right', 'Right (shift-click with left to stretch)')
  bar('t', 'y', 'top', 'Top')
  bar('b', 'y', 'bottom', 'Bottom (shift-click with top to stretch)')
  bar('cx', 'x', 'center', 'Center horizontally')
  bar('cy', 'y', 'center', 'Center vertically')
  const selects = ui.el('div', 'c-selects')
  selects.append(
    ui.select(n.rb.cx, [['left', 'Left'], ['right', 'Right'], ['center', 'Center'], ['stretch', 'Left & right'], ['scale', 'Scale']], v => apply(x => (x.rb.cx = v), { rerender: true })),
    ui.select(n.rb.cy, [['top', 'Top'], ['bottom', 'Bottom'], ['center', 'Center'], ['stretch', 'Top & bottom'], ['scale', 'Scale']], v => apply(x => (x.rb.cy = v), { rerender: true })),
  )
  wrap.append(box, selects)
  parentEl.appendChild(ui.el('div', 'sub-title', 'Constraints'))
  parentEl.appendChild(wrap)
}

function sizingOptions(n, axis, inLayout) {
  const opts = [['fixed', 'Fixed']]
  if (n.type === 'frame' && hasLayout(n)) opts.push(['hug', 'Hug'])
  if (n.type === 'text') opts.push(['hug', 'Hug'])
  if (inLayout) opts.push(['fill', 'Fill'])
  return opts
}

function sizingOf(n, axis) {
  if (axis === 'w' ? n.fillW : n.fillH) return 'fill'
  if (n.type === 'frame' && (axis === 'w' ? n.layout.hugW : n.layout.hugH) && hasLayout(n)) return 'hug'
  if (n.type === 'text') {
    if (axis === 'w' && n.text.autoSize === 'width') return 'hug'
    if (axis === 'h' && n.text.autoSize !== 'fixed') return 'hug'
  }
  return 'fixed'
}

function setSizing(x, axis, v) {
  if (axis === 'w') x.fillW = v === 'fill'
  else x.fillH = v === 'fill'
  if (x.type === 'frame') {
    if (axis === 'w') x.layout.hugW = v === 'hug'
    else x.layout.hugH = v === 'hug'
  }
  if (x.type === 'text') {
    if (axis === 'w') x.text.autoSize = v === 'hug' ? 'width' : x.text.autoSize === 'width' ? 'height' : x.text.autoSize
    else x.text.autoSize = v === 'hug' ? (x.text.autoSize === 'width' ? 'width' : 'height') : 'fixed'
  }
}

function renderLayoutSection(body, n, parent, inLayout) {
  const L = n.layout
  const isFrame = n.type === 'frame' && !Nova.sel.slice(1).some(id => getNode(id).type !== 'frame')
  const actions = []
  if (isFrame) {
    actions.push(ui.icon(L.mode === 'none' ? IC.plus : IC.minus, L.mode === 'none' ? 'Add auto layout (Shift+A)' : 'Remove auto layout', () => apply(x => x.type === 'frame' && (x.layout.mode = L.mode === 'none' ? 'vertical' : 'none'), { rerender: true, layers: true })))
  }
  const s = ui.section(body, isFrame && L.mode !== 'none' ? 'Auto layout' : 'Layout', actions)
  if (isFrame && L.mode !== 'none') {
    ui.row(s, ui.seg(L.mode, [['vertical', IC.vlayout, 'Vertical'], ['horizontal', IC.hlayout, 'Horizontal'], ['grid', IC.grid, 'Grid']], v => apply(x => (x.layout.mode = v), { rerender: true, layers: true })),
      L.mode !== 'grid' ? ui.icon(IC.wrap, 'Wrap', () => apply(x => (x.layout.wrap = !L.wrap), { rerender: true }), L.wrap) : null)
  }
  const wSel = ui.select(common(x => sizingOf(x, 'w')), sizingOptions(n, 'w', inLayout), v => apply(x => setSizing(x, 'w', v), { rerender: true }), 'mini')
  const hSel = ui.select(common(x => sizingOf(x, 'h')), sizingOptions(n, 'h', inLayout), v => apply(x => setSizing(x, 'h', v), { rerender: true }), 'mini')
  const wField = ui.num('W', common(x => x.w), v => apply(x => {
    const old = x.w
    x.w = v
    x.fillW = false
    if (x.type === 'text' && x.text.autoSize === 'width') x.text.autoSize = 'height'
    if (x.type === 'frame') {
      x.layout.hugW = false
      applyConstraints(x, old, x.h)
    }
  }, { rerender: true }), { min: 1 })
  const hField = ui.num('H', common(x => x.h), v => apply(x => {
    const old = x.h
    x.h = v
    x.fillH = false
    if (x.type === 'text') x.text.autoSize = 'fixed'
    if (x.type === 'frame') {
      x.layout.hugH = false
      applyConstraints(x, x.w, old)
    }
  }, { rerender: true }), { min: 1 })
  const wBox = ui.el('div', 'size-field')
  wBox.append(wField, wSel)
  const hBox = ui.el('div', 'size-field')
  hBox.append(hField, hSel)
  ui.row(s, wBox, hBox)

  if (isFrame && L.mode !== 'none') {
    const grid = ui.el('div', 'align-grid')
    const vertical = L.mode === 'vertical'
    const order = ['start', 'center', 'end']
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const main = vertical ? order[r] : order[c]
        const cross = vertical ? order[c] : order[r]
        const active = (L.alignMain === main || (L.alignMain === 'between' && main === 'start')) && (L.mode === 'grid' || L.alignCross === cross)
        const cell = ui.el('button', 'ag-cell' + (active ? ' on' : ''))
        cell.innerHTML = active ? (vertical ? '<i class="ag-v"></i>' : '<i class="ag-h"></i>') : '<i class="ag-dot"></i>'
        cell.addEventListener('click', () => apply(x => {
          x.layout.alignMain = L.alignMain === 'between' ? 'between' : main
          x.layout.alignCross = cross
        }, { rerender: true }))
        cell.addEventListener('dblclick', () => apply(x => (x.layout.alignMain = 'between'), { rerender: true }))
        grid.appendChild(cell)
      }
    }
    const spacing = ui.el('div', 'spacing-col')
    spacing.append(
      ui.num(vertical ? '<svg viewBox="0 0 16 16"><path d="M3 5h10M3 11h10M8 6.5v3" stroke="currentColor"/></svg>' : '<svg viewBox="0 0 16 16"><path d="M5 3v10M11 3v10M6.5 8h3" stroke="currentColor"/></svg>', L.alignMain === 'between' ? '' : L.gap, v => apply(x => {
        x.layout.gap = v
        if (x.layout.alignMain === 'between') x.layout.alignMain = 'start'
      }, { rerender: true }), { title: 'Gap between items' }),
      ui.select(L.alignMain === 'between' ? 'auto' : 'fixed', [['fixed', 'Fixed gap'], ['auto', 'Space between']], v => apply(x => (x.layout.alignMain = v === 'auto' ? 'between' : 'start'), { rerender: true }), 'mini'),
    )
    const alignWrap = ui.el('div', 'layout-grid-row')
    alignWrap.append(grid, spacing)
    s.appendChild(alignWrap)
    const padH = L.padL === L.padR ? L.padL : ''
    const padV = L.padT === L.padB ? L.padT : ''
    ui.row(s,
      ui.num('<svg viewBox="0 0 16 16"><path d="M2.5 3v10M13.5 3v10" stroke="currentColor"/><rect x="5" y="5" width="6" height="6" rx="1" stroke="currentColor" fill="none"/></svg>', padH, v => apply(x => Object.assign(x.layout, { padL: v, padR: v })), { min: 0, title: 'Horizontal padding' }),
      ui.num('<svg viewBox="0 0 16 16"><path d="M3 2.5h10M3 13.5h10" stroke="currentColor"/><rect x="5" y="5" width="6" height="6" rx="1" stroke="currentColor" fill="none"/></svg>', padV, v => apply(x => Object.assign(x.layout, { padT: v, padB: v })), { min: 0, title: 'Vertical padding' }))
    const more = ui.el('details', 'more')
    more.appendChild(ui.el('summary', null, 'Individual padding'))
    ui.row(more, ui.num('T', L.padT, v => apply(x => (x.layout.padT = v)), { min: 0 }), ui.num('R', L.padR, v => apply(x => (x.layout.padR = v)), { min: 0 }), ui.num('B', L.padB, v => apply(x => (x.layout.padB = v)), { min: 0 }), ui.num('L', L.padL, v => apply(x => (x.layout.padL = v)), { min: 0 }))
    s.appendChild(more)
  }
  if (n.type === 'frame') ui.row(s, ui.check('Clip content', n.clip, v => apply(x => x.type === 'frame' && (x.clip = v))))
}

function renderTextSection(body, n) {
  const t = n.text
  const s = ui.section(body, 'Typography')
  styleRow(s, 'text', n)
  const fonts = Nova.fonts.includes(t.font) ? Nova.fonts : [t.font, ...Nova.fonts]
  const fontSel = ui.select(t.font, fonts, v => apply(x => x.text && (x.text.font = v)), 'font-select')
  ui.row(s, fontSel)
  ui.row(s, ui.select(String(t.weight), WEIGHTS.map(w => [String(w), WEIGHT_NAMES[w]]), v => apply(x => x.text && (x.text.weight = Number(v)))), ui.num('<b>Aa</b>', common(x => x.text && x.text.size), v => apply(x => x.text && (x.text.size = v)), { min: 1, title: 'Font size' }))
  ui.row(s, ui.num('<svg viewBox="0 0 16 16"><path d="M3 3h10M3 13h10M8 5.5v5" stroke="currentColor"/></svg>', Math.round(t.lineHeight * 100), v => apply(x => x.text && (x.text.lineHeight = v / 100)), { min: 50, max: 300, suffix: '%', title: 'Line height' }),
    ui.seg(t.italic ? 'i' : 'n', [['n', 'Regular'], ['i', '<i>Italic</i>']], v => apply(x => x.text && (x.text.italic = v === 'i'))))
  ui.row(s, ui.seg(t.alignX, [['left', '<svg viewBox="0 0 16 16"><path d="M2 4h12M2 8h8M2 12h10" stroke="currentColor"/></svg>', 'Left'], ['center', '<svg viewBox="0 0 16 16"><path d="M2 4h12M4 8h8M3 12h10" stroke="currentColor"/></svg>', 'Center'], ['right', '<svg viewBox="0 0 16 16"><path d="M2 4h12M6 8h8M4 12h10" stroke="currentColor"/></svg>', 'Right']], v => apply(x => x.text && (x.text.alignX = v))),
    ui.seg(t.alignY, [['top', '<svg viewBox="0 0 16 16"><path d="M2 2.5h12M5 6h6M5 9h6" stroke="currentColor"/></svg>', 'Top'], ['center', '<svg viewBox="0 0 16 16"><path d="M5 5.5h6M5 10.5h6M2 8h12" stroke="currentColor" opacity=".9"/></svg>', 'Middle'], ['bottom', '<svg viewBox="0 0 16 16"><path d="M2 13.5h12M5 7h6M5 10h6" stroke="currentColor"/></svg>', 'Bottom']], v => apply(x => x.text && (x.text.alignY = v))))
  ui.row(s, ui.el('span', 'label', 'Resize'), ui.seg(t.autoSize, [['width', 'Auto W'], ['height', 'Auto H'], ['fixed', 'Fixed']], v => apply(x => x.text && (x.text.autoSize = v), { rerender: true })))
  ui.row(s, ui.el('span', 'label', 'Case'), ui.seg(t.case, [['none', '—'], ['upper', 'AG'], ['lower', 'ag'], ['title', 'Ag']], v => apply(x => x.text && (x.text.case = v))))
  ui.row(s, ui.color(t.color, t.alpha, (hex, a, live) => apply(x => x.text && Object.assign(x.text, { color: hex, alpha: a }), { live })))
  const area = ui.el('textarea', 'field area')
  area.value = t.content
  area.addEventListener('input', () => apply(x => x.text && (x.text.content = area.value), { live: true }))
  area.addEventListener('change', () => commit())
  area.addEventListener('keydown', e => e.stopPropagation())
  s.appendChild(area)
  const opts = ui.el('div', 'chips')
  opts.append(
    ui.check('TextScaled', t.scaled, v => apply(x => x.text && (x.text.scaled = v))),
    ui.check('Truncate', t.truncate, v => apply(x => x.text && (x.text.truncate = v))),
    ui.check('RichText', t.rich, v => apply(x => x.text && (x.text.rich = v))),
  )
  s.appendChild(opts)
  const st = ui.section(body, 'Text outline', [ui.icon(t.stroke ? IC.minus : IC.plus, t.stroke ? 'Remove outline' : 'Add outline', () => apply(x => x.text && (x.text.stroke = !t.stroke), { rerender: true }))])
  if (t.stroke) {
    ui.row(st, ui.color(t.strokeColor, 1, (hex, a, live) => apply(x => x.text && (x.text.strokeColor = hex), { live }), { noAlpha: true }), ui.num('W', t.strokeWidth, v => apply(x => x.text && (x.text.strokeWidth = v)), { min: 0, step: 0.5 }))
  }
}

function renderImageSection(body, n) {
  const img = n.image
  const s = ui.section(body, 'Image')
  const src = Nova.doc.assets[img.ref]
  const thumb = ui.el('button', 'thumb')
  if (src) thumb.style.backgroundImage = `url(${src})`
  else thumb.textContent = 'Click to choose an image'
  thumb.addEventListener('click', () => pickImage(n.id))
  s.appendChild(thumb)
  ui.row(s, ui.seg(img.fit, [['stretch', 'Stretch'], ['fit', 'Fit'], ['crop', 'Crop']], v => apply(x => x.image && (x.image.fit = v))))
  ui.row(s, ui.el('span', 'label', 'Tint'), ui.color(img.tint, 1, (hex, a, live) => apply(x => x.image && (x.image.tint = hex), { live }), { noAlpha: true }))
  ui.row(s, ui.el('span', 'label', 'Asset ID'), ui.text(img.assetId, v => apply(x => x.image && (x.image.assetId = v.replace(/\D/g, ''))), 'uploads on send'))
}

function renderVectorSection(body, n) {
  const v = n.vector
  if (v.kind === 'icon') {
    const s = ui.section(body, 'Icon')
    const top = ui.el('div', 'icon-current')
    const prev = ui.el('div', 'icon-prev')
    prev.style.backgroundImage = svgUrl(n)
    const info = ui.el('div')
    info.innerHTML = `<div class="ic-name">${prettyIcon(v.icon)}</div><div class="hint">${v.set === 'fluent' ? 'Cartoon set' : 'Game set'}</div>`
    top.append(prev, info)
    s.appendChild(top)
    ui.row(s, ui.button('Swap icon', () => {
      Nova.leftTab = 'icons'
      document.querySelectorAll('[data-ltab]').forEach(x => x.classList.toggle('active', x.dataset.ltab === 'icons'))
      document.getElementById('left').classList.add('assets-mode')
      renderLayers()
    }))
    if (v.set === 'game') {
      ui.row(s, ui.el('span', 'label', 'Color'), ui.color(v.tint || '#ffcc33', 1, (hex, a, live) => apply(x => x.vector && (x.vector.tint = hex), { live }), { noAlpha: true }))
      ui.row(s, ui.el('span', 'label', 'Outline'), ui.toggle(v.outline !== false, on => apply(x => x.vector && (x.vector.outline = on), { rerender: true })))
      if (v.outline !== false) ui.row(s, ui.color(v.outlineColor || '#1d1630', 1, (hex, a, live) => apply(x => x.vector && (x.vector.outlineColor = hex), { live }), { noAlpha: true }), ui.num('W', v.outlineWidth || 46, val => apply(x => x.vector && (x.vector.outlineWidth = val)), { min: 0, max: 120, step: 2 }))
      ui.row(s, ui.el('span', 'label', 'Shine'), ui.toggle(v.shine !== false, on => apply(x => x.vector && (x.vector.shine = on))))
    }
    s.appendChild(ui.el('p', 'hint', 'Icons become ImageLabels. The Studio plugin uploads them the first time you send.'))
    return
  }
  if (v.shape === 'polygon' || v.shape === 'star') {
    const s = ui.section(body, v.shape === 'star' ? 'Star' : 'Polygon')
    ui.row(s, ui.num(v.shape === 'star' ? 'Points' : 'Sides', v.sides, val => apply(x => x.vector && ((x.vector.sides = Math.round(val)), refreshShapePath(x))), { min: 3, max: 60 }),
      v.shape === 'star' ? ui.num('Ratio', Math.round(v.ratio * 100), val => apply(x => x.vector && ((x.vector.ratio = val / 100), refreshShapePath(x))), { min: 5, max: 100, suffix: '%' }) : ui.el('span'))
  }
}

function mixedProp(get) {
  const vals = Nova.sel.map(getNode).filter(Boolean).map(x => JSON.stringify(get(x)))
  return new Set(vals).size > 1
}

function mixedRow(s, n, key, label) {
  ui.row(s, ui.el('span', 'label', 'Mixed ' + label), ui.button('Match first', () => apply(x => (x[key] = JSON.parse(JSON.stringify(n[key]))), { rerender: true }), 'small ghost'))
}

function renderFillSection(body, n) {
  const f = n.fill
  const on = f.type !== 'none'
  const s = ui.section(body, n.type === 'text' ? 'Background' : 'Fill', [ui.icon(on ? IC.minus : IC.plus, on ? 'Remove fill' : 'Add fill', () => apply(x => (x.fill.type = on ? 'none' : 'solid'), { rerender: true }))])
  if (!on) return
  if (mixedProp(x => x.fill)) return mixedRow(s, n, 'fill', 'fills')
  styleRow(s, 'fill', n)
  ui.row(s, ui.select(common(x => x.fill.type), [['solid', 'Solid'], ['gradient', 'Linear gradient']], v => apply(x => (x.fill.type = v), { rerender: true }), 'mini'))
  if (f.type === 'solid') ui.row(s, ui.color(f.color, f.alpha, (hex, a, live) => apply(x => Object.assign(x.fill, { color: hex, alpha: a }), { live })))
  if (f.type === 'gradient') {
    const preview = ui.el('div', 'grad-preview')
    preview.style.background = fillCss({ ...f, angle: 0 })
    s.appendChild(preview)
    ui.row(s, ui.num(IC.rotate, f.angle, v => apply(x => (x.fill.angle = v), { rerender: true }), { suffix: '°', title: 'Angle (0 = left to right)' }), ui.button('Flip', () => apply(x => x.fill.stops.forEach(st => (st.pos = 1 - st.pos)), { rerender: true }), 'small'))
    f.stops.forEach((st, i) => {
      ui.row(s,
        ui.num('', Math.round(st.pos * 100), v => apply(x => x.fill.stops[i] && (x.fill.stops[i].pos = v / 100), { rerender: true }), { min: 0, max: 100, suffix: '%' }),
        ui.color(st.color, st.alpha, (hex, a, live) => apply(x => x.fill.stops[i] && Object.assign(x.fill.stops[i], { color: hex, alpha: a }), { live })),
        f.stops.length > 2 ? ui.icon(IC.minus, 'Remove stop', () => apply(x => x.fill.stops.splice(i, 1), { rerender: true })) : null).classList.add('stop-row')
    })
    ui.row(s, ui.button('+ Add stop', () => apply(x => x.fill.stops.push({ pos: 0.5, color: '#888888', alpha: 1 }), { rerender: true }), 'small ghost'))
  }
}

function renderStrokeSection(body, n) {
  if (n.type === 'text') return
  const on = n.stroke.enabled
  const s = ui.section(body, 'Stroke', [ui.icon(on ? IC.minus : IC.plus, on ? 'Remove stroke' : 'Add stroke', () => apply(x => (x.stroke.enabled = !on), { rerender: true }))])
  if (!on) return
  if (mixedProp(x => x.stroke)) return mixedRow(s, n, 'stroke', 'strokes')
  ui.row(s, ui.color(n.stroke.color, n.stroke.alpha, (hex, a, live) => apply(x => Object.assign(x.stroke, { color: hex, alpha: a }), { live })))
  ui.row(s, ui.num('<svg viewBox="0 0 16 16"><path d="M2 4h12" stroke="currentColor"/><path d="M2 9h12" stroke="currentColor" stroke-width="2.5"/></svg>', common(x => x.stroke.width), v => apply(x => (x.stroke.width = v)), { min: 0, step: 0.5, title: 'Weight' }), ui.el('span', 'hint', 'Outside'))
}

function renderEffectsSection(body, n) {
  const sh = n.shadow
  const on = sh.enabled
  const s = ui.section(body, 'Effects', [ui.icon(on ? IC.minus : IC.plus, on ? 'Remove shadow' : 'Add drop shadow', () => apply(x => (x.shadow.enabled = !on), { rerender: true }))])
  if (!on) return
  if (mixedProp(x => x.shadow)) return mixedRow(s, n, 'shadow', 'effects')
  ui.row(s, ui.el('span', 'label', 'Drop shadow'))
  ui.row(s, ui.num('X', sh.x, v => apply(x => (x.shadow.x = v))), ui.num('Y', sh.y, v => apply(x => (x.shadow.y = v))))
  ui.row(s, ui.num('Blur', sh.blur, v => apply(x => (x.shadow.blur = v)), { min: 0 }), ui.num('Spread', sh.spread, v => apply(x => (x.shadow.spread = v))))
  ui.row(s, ui.color(sh.color, sh.alpha, (hex, a, live) => apply(x => Object.assign(x.shadow, { color: hex, alpha: a }), { live })))
  s.appendChild(ui.el('p', 'hint', 'Roblox has no real shadows, so this exports as a soft frame behind the layer.'))
}

//--//Roblox//--
function renderRobloxPanel(body, n) {
  const cls = resolveClass(n)
  const s = ui.section(body, 'Instance')
  ui.row(s, ui.el('span', 'label', 'Becomes'), ui.el('span', 'pill', cls))
  const classes = n.type === 'text'
    ? [['auto', 'Automatic'], ['TextLabel', 'TextLabel'], ['TextButton', 'TextButton'], ['TextBox', 'TextBox']]
    : n.type === 'image'
      ? [['auto', 'Automatic'], ['ImageLabel', 'ImageLabel'], ['ImageButton', 'ImageButton']]
      : [['auto', 'Automatic'], ['Frame', 'Frame'], ['TextButton', 'Button'], ['ScrollingFrame', 'ScrollingFrame'], ['CanvasGroup', 'CanvasGroup']]
  ui.row(s, ui.el('span', 'label', 'Class'), ui.select(n.rb.cls, classes, v => apply(x => (x.rb.cls = v), { rerender: true, layers: true })))
  ui.row(s, ui.el('span', 'label', 'Start hidden'), ui.toggle(n.rb.startHidden, v => apply(x => (x.rb.startHidden = v))))
  if (cls === 'TextBox') ui.row(s, ui.el('span', 'label', 'Placeholder'), ui.text(n.rb.placeholder, v => apply(x => (x.rb.placeholder = v))))
  if (cls === 'ScrollingFrame') ui.row(s, ui.el('span', 'label', 'Scroll'), ui.seg(n.rb.scrollDir, [['Y', 'Vertical'], ['X', 'Horizontal'], ['XY', 'Both']], v => apply(x => (x.rb.scrollDir = v))))

  if (!n.parent) {
    const r = ui.section(body, 'On screen')
    ui.row(r, ui.el('span', 'label', 'Placement'), ui.select(n.rb.rootMode, [['auto', 'Automatic'], ['screen', 'Fill the screen'], ['center', 'Centered window']], v => apply(x => (x.rb.rootMode = v), { rerender: true })))
    if (n.rb.rootMode !== 'screen') ui.row(r, ui.el('span', 'label', 'Auto-scale'), ui.toggle(n.rb.autoScale, v => apply(x => (x.rb.autoScale = v))))
    r.appendChild(ui.el('p', 'hint', 'Fill the screen treats this frame as the whole screen. Centered window keeps it as a panel in the middle that scales with the player’s screen.'))
  }

  const b = ui.section(body, 'Interactions')
  const targets = [['', 'Choose a layer'], ...descendants(rootOf(n.id)).concat([rootOf(n.id)]).filter(id => id !== n.id).map(id => [id, getNode(id).name])]
  ui.row(b, ui.el('span', 'label', 'On click'), ui.select(n.rb.action, [['none', 'Nothing'], ['toggle', 'Toggle'], ['open', 'Open'], ['close', 'Close']], v => apply(x => (x.rb.action = v), { rerender: true, layers: true })))
  if (n.rb.action !== 'none') {
    ui.row(b, ui.el('span', 'label', 'Target'), ui.select(n.rb.target, targets, v => apply(x => (x.rb.target = v))))
    ui.row(b, ui.el('span', 'label', 'Animation'), ui.seg(n.rb.anim, [['none', 'Instant'], ['pop', 'Pop'], ['slide', 'Slide']], v => apply(x => (x.rb.anim = v))))
  }
  ui.row(b, ui.el('span', 'label', 'Hover color'), ui.toggle(n.rb.hover, v => apply(x => (x.rb.hover = v), { rerender: true, layers: true })))
  if (n.rb.hover) ui.row(b, ui.color(n.rb.hoverColor, 1, (hex, a, live) => apply(x => (x.rb.hoverColor = hex), { live }), { noAlpha: true }))
  ui.row(b, ui.el('span', 'label', 'Press shrink'), ui.toggle(n.rb.press, v => apply(x => (x.rb.press = v), { layers: true })))
  ui.row(b, ui.button(`${IC.play}<span>Preview interactions</span>`, () => openPreview(rootOf(n.id)), 'ghost'))
  b.appendChild(ui.el('p', 'hint', 'Interactions make this a button and add a NovaBehaviors LocalScript to the ScreenGui.'))
}
