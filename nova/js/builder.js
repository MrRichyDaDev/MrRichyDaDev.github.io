//--//Builder//--
function deepAssign(target, src) {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && target[k] && typeof target[k] === 'object') deepAssign(target[k], v)
    else target[k] = v
  }
  return target
}

function T(type, parent, props = {}) {
  const n = makeNode(type)
  const { fill, stroke, shadow, ...rest } = props
  deepAssign(n, rest)
  if (fill === 'none') n.fill.type = 'none'
  else if (typeof fill === 'string') n.fill = { ...n.fill, type: 'solid', color: fill, alpha: 1 }
  else if (Array.isArray(fill)) n.fill = { ...n.fill, type: 'gradient', angle: fill[2] == null ? 90 : fill[2], stops: [{ pos: 0, color: fill[0], alpha: 1 }, { pos: 1, color: fill[1], alpha: 1 }] }
  else if (fill) n.fill = { ...n.fill, ...fill }
  if (stroke) n.stroke = { enabled: true, color: stroke[0], width: stroke[1], alpha: stroke[2] == null ? 1 : stroke[2] }
  if (shadow) n.shadow = { ...n.shadow, enabled: true, ...(shadow === true ? {} : shadow) }
  addNode(n, parent ? parent.id : null)
  return n
}

function label(parent, content, size, extra = {}) {
  return T('text', parent, { name: extra.name || content.slice(0, 24), text: { content, font: 'FredokaOne', size, color: '#ffffff', ...(extra.text || {}) }, ...extra.props })
}

function buildTemplateDoc(name, fn) {
  const saved = Nova.doc
  Nova.doc = newDoc()
  Nova.doc.name = name
  fn()
  const doc = Nova.doc
  Nova.doc = saved
  return doc
}

function hbox(parent, props) {
  return T('frame', parent, { fill: 'none', clip: false, ...props, layout: { mode: 'horizontal', alignCross: 'center', hugW: true, hugH: true, ...(props.layout || {}) } })
}

function vbox(parent, props) {
  return T('frame', parent, { fill: 'none', clip: false, ...props, layout: { mode: 'vertical', hugW: true, hugH: true, ...(props.layout || {}) } })
}

