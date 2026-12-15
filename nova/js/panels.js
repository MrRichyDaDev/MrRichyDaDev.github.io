//--//Widgets//--
const ui = {
  el(tag, cls, text) {
    const e = document.createElement(tag)
    if (cls) e.className = cls
    if (text != null) e.textContent = text
    return e
  },
  section(parent, title, extra) {
    const s = ui.el('div', 'section')
    const head = ui.el('div', 'section-head')
    head.appendChild(ui.el('span', null, title))
    if (extra) head.appendChild(extra)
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
    const wrap = ui.el('label', 'field num')
    const lab = ui.el('span', 'field-label', label)
    const input = ui.el('input')
    input.type = 'text'
    input.value = value === '' ? '' : Math.round(value * 100) / 100
    if (opts.title) wrap.title = opts.title
    const set = v => {
      if (isNaN(v)) return
      if (opts.min != null) v = Math.max(opts.min, v)
      if (opts.max != null) v = Math.min(opts.max, v)
      input.value = Math.round(v * 100) / 100
      onChange(v)
    }
    input.addEventListener('change', () => {
      let v = input.value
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
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        set((parseFloat(input.value) || 0) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : opts.step || 1))
      }
    })
    lab.addEventListener('pointerdown', e => {
      e.preventDefault()
      const start = e.clientX
      const base = parseFloat(input.value) || 0
      const move = ev => set(base + Math.round((ev.clientX - start) / (ev.shiftKey ? 0.2 : 1)) * (opts.step || 1))
      const up = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        commit()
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
      if (e.key === 'Enter') input.blur()
    })
    return input
  },
  select(value, options, onChange) {
    const s = ui.el('select', 'field select')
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
    wrap.append(c, ui.el('span', null, label))
    return wrap
  },
  seg(value, options, onChange) {
    const wrap = ui.el('div', 'seg')
    for (const [v, label, title] of options) {
      const b = ui.el('button', v === value ? 'active' : '', label)
      if (title) b.title = title
      b.addEventListener('click', () => {
        wrap.querySelectorAll('button').forEach(x => x.classList.remove('active'))
        b.classList.add('active')
        onChange(v)
      })
      wrap.appendChild(b)
    }
    return wrap
  },
  color(hex, alpha, onChange) {
    const wrap = ui.el('div', 'color-field')
    const sw = ui.el('input')
    sw.type = 'color'
    sw.value = hex
    const hexIn = ui.el('input', 'hex')
    hexIn.value = hex.replace('#', '').toUpperCase()
    const alphaIn = ui.el('input', 'alpha')
    alphaIn.value = Math.round(alpha * 100) + '%'
    const fire = (live) => {
      onChange(sw.value, Math.max(0, Math.min(1, (parseFloat(alphaIn.value) || 0) / 100)), live)
    }
    sw.addEventListener('input', () => {
      hexIn.value = sw.value.replace('#', '').toUpperCase()
      fire(true)
    })
    sw.addEventListener('change', () => fire(false))
    hexIn.addEventListener('change', () => {
      let v = hexIn.value.replace(/[^0-9a-f]/gi, '')
      if (v.length === 3) v = v.split('').map(c => c + c).join('')
      if (v.length !== 6) return
      sw.value = '#' + v.toLowerCase()
      hexIn.value = v.toUpperCase()
      fire(false)
    })
    alphaIn.addEventListener('change', () => {
      alphaIn.value = Math.max(0, Math.min(100, parseFloat(alphaIn.value) || 0)) + '%'
      fire(false)
    })
    for (const i of [hexIn, alphaIn]) i.addEventListener('keydown', e => {
      e.stopPropagation()
      if (e.key === 'Enter') i.blur()
    })
    wrap.append(sw, hexIn, alphaIn)
    return wrap
  },
  button(label, onClick, cls) {
    const b = ui.el('button', 'btn ' + (cls || ''), label)
    b.addEventListener('click', onClick)
    return b
  },
  icon(svg, title, onClick, active) {
    const b = ui.el('button', 'icon-btn' + (active ? ' active' : ''))
    b.innerHTML = svg
    b.title = title
    b.addEventListener('click', onClick)
    return b
  },
}

function apply(fn, opts = {}) {
  for (const id of Nova.sel) {
    const n = getNode(id)
    if (n) fn(n)
  }
  relayout()
  renderCanvas()
  if (opts.layers) renderLayers()
  if (!opts.live) commit()
  if (opts.rerender) renderPanel()
}

//--//Layers//--
const TYPE_ICONS = {
  frame: '<svg viewBox="0 0 16 16"><path d="M5 1v14M11 1v14M1 5h14M1 11h14" stroke="currentColor" fill="none"/></svg>',
  rect: '<svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="11" height="11" stroke="currentColor" fill="none"/></svg>',
  ellipse: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" stroke="currentColor" fill="none"/></svg>',
  text: '<svg viewBox="0 0 16 16"><path d="M3 3h10M8 3v10" stroke="currentColor" stroke-width="1.5" fill="none"/></svg>',
  image: '<svg viewBox="0 0 16 16"><rect x="2" y="3" width="12" height="10" stroke="currentColor" fill="none"/><path d="M3 12l4-4 3 3 2-2 2 2" stroke="currentColor" fill="none"/></svg>',
  layout: '<svg viewBox="0 0 16 16"><rect x="2.5" y="2.5" width="11" height="4" stroke="currentColor" fill="none"/><rect x="2.5" y="9.5" width="11" height="4" stroke="currentColor" fill="none"/></svg>',
}
const EYE = '<svg viewBox="0 0 16 16"><path d="M1 8s3-5 7-5 7 5 7 5-3 5-7 5-7-5-7-5z" stroke="currentColor" fill="none"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>'
const EYE_OFF = '<svg viewBox="0 0 16 16"><path d="M2 2l12 12M1 8s3-5 7-5c1.5 0 2.8.6 3.9 1.4M15 8s-3 5-7 5c-1.5 0-2.8-.6-3.9-1.4" stroke="currentColor" fill="none"/></svg>'
const LOCK = '<svg viewBox="0 0 16 16"><rect x="3.5" y="7.5" width="9" height="6.5" stroke="currentColor" fill="none"/><path d="M5.5 7.5V5a2.5 2.5 0 015 0v2.5" stroke="currentColor" fill="none"/></svg>'
const UNLOCK = '<svg viewBox="0 0 16 16"><rect x="3.5" y="7.5" width="9" height="6.5" stroke="currentColor" fill="none"/><path d="M5.5 7.5V5a2.5 2.5 0 015 0" stroke="currentColor" fill="none"/></svg>'

let layerDrag = null

function renderLayers() {
  const list = document.getElementById('layers')
  const scroll = list.scrollTop
  list.innerHTML = ''
  const addRows = (ids, depth) => {
    for (const id of ids.slice().reverse()) {
      const n = getNode(id)
      const row = ui.el('div', 'layer')
      row.dataset.id = id
      if (Nova.sel.includes(id)) row.classList.add('selected')
      if (!n.visible) row.classList.add('hidden')
      if (Nova.sel.some(s => s !== id && isInside(s, id))) row.classList.add('child-selected')
      row.style.paddingLeft = 8 + depth * 14 + 'px'
      const caret = ui.el('span', 'caret')
      if (n.children.length) {
        caret.textContent = Nova.collapsed.has(id) ? '▸' : '▾'
        caret.addEventListener('click', e => {
          e.stopPropagation()
          Nova.collapsed.has(id) ? Nova.collapsed.delete(id) : Nova.collapsed.add(id)
          renderLayers()
        })
      }
      const icon = ui.el('span', 'layer-icon')
      icon.innerHTML = hasLayout(n) ? TYPE_ICONS.layout : TYPE_ICONS[n.type]
      const name = ui.el('span', 'layer-name', n.name)
      const cls = resolveClass(n)
      const tag = ui.el('span', 'layer-class', cls.replace('Label', '').replace('Frame', depth === 0 ? 'Screen' : 'Frame'))
      const lock = ui.icon(n.locked ? LOCK : UNLOCK, 'Lock', e => {
        e.stopPropagation()
        n.locked = !n.locked
        commit()
        refresh()
      }, n.locked)
      lock.classList.add('layer-toggle')
      const eye = ui.icon(n.visible ? EYE : EYE_OFF, 'Show / hide', e => {
        e.stopPropagation()
        n.visible = !n.visible
        commit()
        refresh()
      }, !n.visible)
      eye.classList.add('layer-toggle')
      row.append(caret, icon, name, tag, lock, eye)
      row.draggable = true
      row.addEventListener('click', e => {
        if (e.shiftKey || e.ctrlKey || e.metaKey) select(Nova.sel.includes(id) ? Nova.sel.filter(s => s !== id) : [...Nova.sel, id])
        else select([id])
      })
      row.addEventListener('dblclick', () => {
        const input = ui.text(n.name, v => {
          if (v.trim()) n.name = v.trim()
          commit()
          refresh()
        })
        input.classList.add('layer-rename')
        name.replaceWith(input)
        input.focus()
        input.select()
        input.addEventListener('blur', () => renderLayers())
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
        row.dataset.zone = zone
        list.querySelectorAll('.layer').forEach(x => x !== row && delete x.dataset.zone)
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
            const listIds = parent ? getNode(parent).children : Nova.doc.roots
            let index = listIds.indexOf(id) + (zone === 'above' ? 1 : 0)
            reparent(d, parent, index, !(parent && hasLayout(getNode(parent))))
          }
        }
        layerDrag = null
        commit()
        refresh()
      })
      list.appendChild(row)
      if (n.children.length && !Nova.collapsed.has(id)) addRows(n.children, depth + 1)
    }
  }
  addRows(Nova.doc.roots, 0)
  if (!Nova.doc.roots.length) list.appendChild(ui.el('div', 'empty', 'Press F and drag to draw your first frame.'))
  list.scrollTop = scroll
}

//--//Design//--
const ALIGN_ICONS = {
  left: '<svg viewBox="0 0 16 16"><path d="M2 1v14" stroke="currentColor"/><rect x="4" y="4" width="9" height="3" fill="currentColor"/><rect x="4" y="9" width="5" height="3" fill="currentColor"/></svg>',
  hcenter: '<svg viewBox="0 0 16 16"><path d="M8 1v14" stroke="currentColor"/><rect x="3" y="4" width="10" height="3" fill="currentColor" opacity=".8"/><rect x="5" y="9" width="6" height="3" fill="currentColor" opacity=".8"/></svg>',
  right: '<svg viewBox="0 0 16 16"><path d="M14 1v14" stroke="currentColor"/><rect x="3" y="4" width="9" height="3" fill="currentColor"/><rect x="7" y="9" width="5" height="3" fill="currentColor"/></svg>',
  top: '<svg viewBox="0 0 16 16"><path d="M1 2h14" stroke="currentColor"/><rect x="4" y="4" width="3" height="9" fill="currentColor"/><rect x="9" y="4" width="3" height="5" fill="currentColor"/></svg>',
  vcenter: '<svg viewBox="0 0 16 16"><path d="M1 8h14" stroke="currentColor"/><rect x="4" y="3" width="3" height="10" fill="currentColor" opacity=".8"/><rect x="9" y="5" width="3" height="6" fill="currentColor" opacity=".8"/></svg>',
  bottom: '<svg viewBox="0 0 16 16"><path d="M1 14h14" stroke="currentColor"/><rect x="4" y="3" width="3" height="9" fill="currentColor"/><rect x="9" y="7" width="3" height="5" fill="currentColor"/></svg>',
  dh: '<svg viewBox="0 0 16 16"><rect x="1" y="4" width="3" height="8" fill="currentColor"/><rect x="6.5" y="4" width="3" height="8" fill="currentColor"/><rect x="12" y="4" width="3" height="8" fill="currentColor"/></svg>',
  dv: '<svg viewBox="0 0 16 16"><rect x="4" y="1" width="8" height="3" fill="currentColor"/><rect x="4" y="6.5" width="8" height="3" fill="currentColor"/><rect x="4" y="12" width="8" height="3" fill="currentColor"/></svg>',
}

function renderPanel() {
  const panel = document.getElementById('props')
  if (panel.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type !== 'checkbox') return
  const scroll = panel.scrollTop
  panel.innerHTML = ''
  const tabs = ui.el('div', 'tabs')
  for (const [key, label] of [['design', 'Design'], ['roblox', 'Roblox']]) {
    const t = ui.el('button', Nova.panelTab === key ? 'active' : '', label)
    t.addEventListener('click', () => {
      Nova.panelTab = key
      renderPanel()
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

function renderDocPanel(body) {
  const s = Nova.doc.settings
  const page = ui.section(body, 'Canvas')
  ui.row(page, ui.el('span', 'label', 'Background'), ui.color(s.bg, 1, (hex, a, live) => {
    s.bg = hex
    renderCanvas()
    if (!live) commit()
  }))
  const exp = ui.section(body, 'Roblox export')
  ui.row(exp, ui.el('span', 'label', 'Sizing'), ui.select(s.sizing, [['constraints', 'Use constraints'], ['scale', 'Everything scale']], v => {
    s.sizing = v
    commit()
  }))
  ui.row(exp, ui.num('W', s.refW, v => ((s.refW = v), commit()), { min: 100, title: 'Reference screen width' }), ui.num('H', s.refH, v => ((s.refH = v), commit()), { min: 100, title: 'Reference screen height' }))
  exp.appendChild(ui.el('p', 'hint', 'The reference screen is what centered frames auto-scale against in game.'))
  const help = ui.section(body, 'Shortcuts')
  help.appendChild(ui.el('div', 'hint pre', 'F frame · R rectangle · O ellipse · T text · I image\nShift+A auto layout · Ctrl+G group · Ctrl+Shift+G ungroup\nCtrl+D duplicate · Ctrl+Enter send to Studio\nShift+1 zoom to fit · Shift+2 zoom to selection\nSpace+drag pan · Ctrl+wheel zoom · Alt disables snapping\nLayer names: [button] [scroll] [input] [group]'))
}

function renderDesignPanel(body, n) {
  const parent = n.parent ? getNode(n.parent) : null
  const inLayout = hasLayout(parent)

  const alignRow = ui.el('div', 'align-row')
  for (const k of ['left', 'hcenter', 'right', 'top', 'vcenter', 'bottom']) alignRow.appendChild(ui.icon(ALIGN_ICONS[k], 'Align ' + k, () => align(k)))
  if (Nova.sel.length > 2) {
    alignRow.appendChild(ui.icon(ALIGN_ICONS.dh, 'Distribute horizontally', () => distribute('h')))
    alignRow.appendChild(ui.icon(ALIGN_ICONS.dv, 'Distribute vertically', () => distribute('v')))
  }
  body.appendChild(alignRow)

  const head = ui.section(body, Nova.sel.length > 1 ? `${Nova.sel.length} layers` : n.type === 'frame' ? (parent ? 'Frame' : 'Screen frame') : n.type[0].toUpperCase() + n.type.slice(1))
  ui.row(head, ui.text(n.name, v => apply(x => (x.name = v), { layers: true }), 'Name'))
  if (!inLayout) ui.row(head, ui.num('X', n.x, v => apply(x => (x.x = v))), ui.num('Y', n.y, v => apply(x => (x.y = v))))
  ui.row(head,
    ui.num('W', n.w, v => apply(x => {
      const old = x.w
      x.w = v
      if (x.type === 'text' && x.text.autoSize === 'width') x.text.autoSize = 'height'
      if (x.type === 'frame') {
        x.layout.hugW = false
        applyConstraints(x, old, x.h)
      }
    }), { min: 1 }),
    ui.num('H', n.h, v => apply(x => {
      const old = x.h
      x.h = v
      if (x.type === 'text') x.text.autoSize = 'fixed'
      if (x.type === 'frame') {
        x.layout.hugH = false
        applyConstraints(x, x.w, old)
      }
    }), { min: 1 }))
  ui.row(head, ui.num('°', n.rotation, v => apply(x => (x.rotation = v)), { title: 'Rotation' }), n.type !== 'ellipse' ? ui.num('◜', n.radius, v => apply(x => (x.radius = v)), { min: 0, title: 'Corner radius' }) : null)
  const flags = ui.row(head)
  if (n.type === 'frame') flags.appendChild(ui.check('Clip content', n.clip, v => apply(x => (x.clip = v))))
  flags.appendChild(ui.check('Visible', n.visible, v => apply(x => (x.visible = v), { layers: true })))

  if (inLayout) {
    const s = ui.section(body, 'Resizing in auto layout')
    ui.row(s, ui.check('Fill width', n.fillW, v => apply(x => (x.fillW = v))), ui.check('Fill height', n.fillH, v => apply(x => (x.fillH = v))))
  } else if (parent) {
    const s = ui.section(body, 'Constraints')
    ui.row(s, ui.el('span', 'label', 'Horizontal'), ui.select(n.rb.cx, [['left', 'Left'], ['right', 'Right'], ['center', 'Center'], ['stretch', 'Left & right'], ['scale', 'Scale']], v => apply(x => (x.rb.cx = v))))
    ui.row(s, ui.el('span', 'label', 'Vertical'), ui.select(n.rb.cy, [['top', 'Top'], ['bottom', 'Bottom'], ['center', 'Center'], ['stretch', 'Top & bottom'], ['scale', 'Scale']], v => apply(x => (x.rb.cy = v))))
  }

  if (n.type === 'frame') renderLayoutSection(body, n)
  if (n.type === 'text') renderTextSection(body, n)
  if (n.type === 'image') renderImageSection(body, n)

  const layer = ui.section(body, 'Layer')
  ui.row(layer, ui.num('Opacity %', Math.round(n.opacity * 100), v => apply(x => (x.opacity = v / 100)), { min: 0, max: 100 }))

  renderFillSection(body, n)

  const strokeToggle = ui.check('', n.stroke.enabled, v => apply(x => (x.stroke.enabled = v), { rerender: true }))
  const stroke = ui.section(body, n.type === 'text' ? 'Box stroke' : 'Stroke', strokeToggle)
  if (n.stroke.enabled) {
    ui.row(stroke, ui.color(n.stroke.color, n.stroke.alpha, (hex, a, live) => apply(x => Object.assign(x.stroke, { color: hex, alpha: a }), { live })))
    ui.row(stroke, ui.num('Width', n.stroke.width, v => apply(x => (x.stroke.width = v)), { min: 0, step: 0.5 }))
    stroke.appendChild(ui.el('p', 'hint', 'Drawn outside the edge, the same way UIStroke draws in Roblox.'))
  }
}

function renderFillSection(body, n) {
  const typeSel = ui.select(n.fill.type, [['none', 'None'], ['solid', 'Solid'], ['gradient', 'Gradient']], v => apply(x => (x.fill.type = v), { rerender: true }))
  const fill = ui.section(body, n.type === 'text' ? 'Background' : 'Fill', typeSel)
  if (n.fill.type === 'solid') {
    ui.row(fill, ui.color(n.fill.color, n.fill.alpha, (hex, a, live) => apply(x => Object.assign(x.fill, { color: hex, alpha: a }), { live })))
  }
  if (n.fill.type === 'gradient') {
    ui.row(fill, ui.num('Angle', n.fill.angle, v => apply(x => (x.fill.angle = v))), ui.button('Flip', () => apply(x => x.fill.stops.forEach(s => (s.pos = 1 - s.pos)), { rerender: true })))
    const preview = ui.el('div', 'grad-preview')
    preview.style.background = fillCss({ ...n.fill, angle: 0 })
    fill.appendChild(preview)
    n.fill.stops.forEach((s, i) => {
      const remove = n.fill.stops.length > 2 ? ui.button('−', () => apply(x => x.fill.stops.splice(i, 1), { rerender: true }), 'small') : null
      ui.row(fill,
        ui.num('%', Math.round(s.pos * 100), v => apply(x => x.fill.stops[i] && (x.fill.stops[i].pos = v / 100), { rerender: true }), { min: 0, max: 100 }),
        ui.color(s.color, s.alpha, (hex, a, live) => apply(x => x.fill.stops[i] && Object.assign(x.fill.stops[i], { color: hex, alpha: a }), { live })),
        remove)
    })
    ui.row(fill, ui.button('+ Add stop', () => apply(x => x.fill.stops.push({ pos: 0.5, color: '#888888', alpha: 1 }), { rerender: true })))
    fill.appendChild(ui.el('p', 'hint', 'Becomes a UIGradient. Angle 0 runs left to right, 90 runs top to bottom.'))
  }
}

function renderLayoutSection(body, n) {
  const L = n.layout
  const mode = ui.select(L.mode, [['none', 'Off'], ['vertical', 'Vertical'], ['horizontal', 'Horizontal'], ['grid', 'Grid']], v => apply(x => (x.layout.mode = v), { rerender: true, layers: true }))
  const s = ui.section(body, 'Auto layout', mode)
  if (L.mode === 'none') return
  ui.row(s, ui.num('Gap', L.gap, v => apply(x => (x.layout.gap = v))), L.mode !== 'grid' ? ui.check('Wrap', L.wrap, v => apply(x => (x.layout.wrap = v))) : null)
  ui.row(s, ui.num('↑', L.padT, v => apply(x => (x.layout.padT = v)), { min: 0, title: 'Padding top' }), ui.num('→', L.padR, v => apply(x => (x.layout.padR = v)), { min: 0, title: 'Padding right' }), ui.num('↓', L.padB, v => apply(x => (x.layout.padB = v)), { min: 0, title: 'Padding bottom' }), ui.num('←', L.padL, v => apply(x => (x.layout.padL = v)), { min: 0, title: 'Padding left' }))
  const mainOpts = [['start', 'Start'], ['center', 'Center'], ['end', 'End']]
  if (L.mode !== 'grid') mainOpts.push(['between', 'Space between'])
  ui.row(s, ui.el('span', 'label', 'Main axis'), ui.seg(L.alignMain, mainOpts.map(([v, l]) => [v, l]), v => apply(x => (x.layout.alignMain = v))))
  if (L.mode !== 'grid') ui.row(s, ui.el('span', 'label', 'Cross axis'), ui.seg(L.alignCross, [['start', 'Start'], ['center', 'Center'], ['end', 'End']], v => apply(x => (x.layout.alignCross = v))))
  ui.row(s, ui.check('Hug width', L.hugW, v => apply(x => (x.layout.hugW = v))), ui.check('Hug height', L.hugH, v => apply(x => (x.layout.hugH = v))))
  s.appendChild(ui.el('p', 'hint', L.mode === 'grid' ? 'Becomes a UIGridLayout. Every cell uses the first child’s size.' : 'Becomes UIListLayout + UIPadding. Hug becomes AutomaticSize, Fill becomes UIFlexItem.'))
}

function renderTextSection(body, n) {
  const t = n.text
  const s = ui.section(body, 'Text')
  const area = ui.el('textarea', 'field area')
  area.value = t.content
  area.addEventListener('input', () => apply(x => x.text && (x.text.content = area.value), { live: true }))
  area.addEventListener('change', () => commit())
  area.addEventListener('keydown', e => e.stopPropagation())
  s.appendChild(area)
  const fonts = Nova.fonts.includes(t.font) ? Nova.fonts : [t.font, ...Nova.fonts]
  ui.row(s, ui.select(t.font, fonts, v => apply(x => x.text && (x.text.font = v))))
  ui.row(s, ui.select(String(t.weight), WEIGHTS.map(w => [String(w), WEIGHT_NAMES[w]]), v => apply(x => x.text && (x.text.weight = Number(v)))), ui.num('Size', t.size, v => apply(x => x.text && (x.text.size = v)), { min: 1 }))
  ui.row(s, ui.check('Italic', t.italic, v => apply(x => x.text && (x.text.italic = v))), ui.num('Line', t.lineHeight, v => apply(x => x.text && (x.text.lineHeight = v)), { min: 0.5, max: 3, step: 0.05, title: 'Line height' }))
  ui.row(s, ui.color(t.color, t.alpha, (hex, a, live) => apply(x => x.text && Object.assign(x.text, { color: hex, alpha: a }), { live })))
  ui.row(s, ui.seg(t.alignX, [['left', '⇤', 'Left'], ['center', '↔', 'Center'], ['right', '⇥', 'Right']], v => apply(x => x.text && (x.text.alignX = v))), ui.seg(t.alignY, [['top', '⤒', 'Top'], ['center', '↕', 'Middle'], ['bottom', '⤓', 'Bottom']], v => apply(x => x.text && (x.text.alignY = v))))
  ui.row(s, ui.el('span', 'label', 'Resize'), ui.seg(t.autoSize, [['width', 'Auto width'], ['height', 'Auto height'], ['fixed', 'Fixed']], v => apply(x => x.text && (x.text.autoSize = v))))
  ui.row(s, ui.check('Scale text to fit (TextScaled)', t.scaled, v => apply(x => x.text && (x.text.scaled = v))))
  const st = ui.section(body, 'Text outline', ui.check('', t.stroke, v => apply(x => x.text && (x.text.stroke = v), { rerender: true })))
  if (t.stroke) {
    ui.row(st, ui.color(t.strokeColor, 1, (hex, a, live) => apply(x => x.text && (x.text.strokeColor = hex), { live })))
    ui.row(st, ui.num('Width', t.strokeWidth, v => apply(x => x.text && (x.text.strokeWidth = v)), { min: 0, step: 0.5 }))
  }
}

function renderImageSection(body, n) {
  const img = n.image
  const s = ui.section(body, 'Image')
  const src = Nova.doc.assets[img.ref]
  if (src) {
    const thumb = ui.el('div', 'thumb')
    thumb.style.backgroundImage = `url(${src})`
    s.appendChild(thumb)
  }
  ui.row(s, ui.button(src ? 'Replace image…' : 'Choose image…', () => pickImage(n.id)))
  ui.row(s, ui.el('span', 'label', 'Fit'), ui.seg(img.fit, [['stretch', 'Stretch'], ['fit', 'Fit'], ['crop', 'Crop']], v => apply(x => x.image && (x.image.fit = v))))
  ui.row(s, ui.el('span', 'label', 'Tint'), ui.color(img.tint, 1, (hex, a, live) => apply(x => x.image && (x.image.tint = hex), { live })))
  ui.row(s, ui.el('span', 'label', 'Roblox ID'), ui.text(img.assetId, v => apply(x => x.image && (x.image.assetId = v.replace(/\D/g, ''))), 'auto-upload'))
  s.appendChild(ui.el('p', 'hint', 'Leave the ID empty and the Studio plugin uploads the image for you on Send. Paste an ID to reuse one you already have.'))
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
  ui.row(s, ui.check('Start hidden in game', n.rb.startHidden, v => apply(x => (x.rb.startHidden = v))))
  if (cls === 'TextBox') ui.row(s, ui.el('span', 'label', 'Placeholder'), ui.text(n.rb.placeholder, v => apply(x => (x.rb.placeholder = v))))
  if (cls === 'ScrollingFrame') ui.row(s, ui.el('span', 'label', 'Scroll'), ui.seg(n.rb.scrollDir, [['Y', 'Vertical'], ['X', 'Horizontal'], ['XY', 'Both']], v => apply(x => (x.rb.scrollDir = v))))

  if (!n.parent) {
    const r = ui.section(body, 'On screen')
    ui.row(r, ui.el('span', 'label', 'Placement'), ui.select(n.rb.rootMode, [['auto', 'Automatic'], ['screen', 'Fill the screen'], ['center', 'Centered window']], v => apply(x => (x.rb.rootMode = v), { rerender: true })))
    if (n.rb.rootMode !== 'screen') ui.row(r, ui.check('Auto-scale to player screen (UIScale)', n.rb.autoScale, v => apply(x => (x.rb.autoScale = v))))
    r.appendChild(ui.el('p', 'hint', 'Fill the screen treats this frame as the whole screen; children follow their constraints. Centered window keeps it as a panel in the middle.'))
    ui.row(r, ui.button('Send this frame to Studio', () => sendToStudio(false, [n.id]), 'primary'))
  }

  const b = ui.section(body, 'Behavior')
  const targets = [['', '— choose —'], ...descendants(rootOf(n.id)).concat([rootOf(n.id)]).filter(id => id !== n.id).map(id => [id, getNode(id).name])]
  ui.row(b, ui.el('span', 'label', 'On click'), ui.select(n.rb.action, [['none', 'Nothing'], ['toggle', 'Toggle'], ['open', 'Open'], ['close', 'Close']], v => apply(x => (x.rb.action = v), { rerender: true, layers: true })))
  if (n.rb.action !== 'none') {
    ui.row(b, ui.el('span', 'label', 'Target'), ui.select(n.rb.target, targets, v => apply(x => (x.rb.target = v))))
    ui.row(b, ui.el('span', 'label', 'Animation'), ui.seg(n.rb.anim, [['none', 'None'], ['pop', 'Pop'], ['slide', 'Slide']], v => apply(x => (x.rb.anim = v))))
  }
  ui.row(b, ui.check('Hover color', n.rb.hover, v => apply(x => (x.rb.hover = v), { rerender: true, layers: true })))
  if (n.rb.hover) ui.row(b, ui.color(n.rb.hoverColor, 1, (hex, a, live) => apply(x => (x.rb.hoverColor = hex), { live })))
  ui.row(b, ui.check('Shrink when pressed', n.rb.press, v => apply(x => (x.rb.press = v), { layers: true })))
  b.appendChild(ui.el('p', 'hint', 'Behaviors make this a button and add a NovaBehaviors LocalScript to the ScreenGui.'))
}
