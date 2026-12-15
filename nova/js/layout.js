//--//Measure//--
let measureEl = null

function measureText(n) {
  if (!measureEl) {
    measureEl = document.createElement('div')
    measureEl.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;'
    document.body.appendChild(measureEl)
  }
  const t = n.text
  measureEl.style.fontFamily = fontCss(t.font)
  measureEl.style.fontWeight = t.weight
  measureEl.style.fontStyle = t.italic ? 'italic' : 'normal'
  measureEl.style.fontSize = t.size + 'px'
  measureEl.style.lineHeight = t.lineHeight
  measureEl.style.whiteSpace = t.autoSize === 'width' ? 'pre' : 'pre-wrap'
  measureEl.style.width = t.autoSize === 'width' ? 'auto' : n.w + 'px'
  measureEl.style.wordBreak = 'break-word'
  measureEl.textContent = t.content.endsWith('\n') ? t.content + ' ' : (t.content || ' ')
  const r = measureEl.getBoundingClientRect()
  return { w: Math.ceil(r.width) + 1, h: Math.ceil(r.height) }
}

//--//Layout//--
function relayout() {
  for (let pass = 0; pass < 2; pass++) {
    for (const id of Nova.doc.roots) layoutTree(id)
  }
}

function layoutTree(id) {
  const n = getNode(id)
  for (const c of n.children) layoutTree(c)
  if (n.type === 'text' && n.text.autoSize !== 'fixed') {
    const m = measureText(n)
    if (n.text.autoSize === 'width') n.w = m.w
    n.h = m.h
  }
  if (hasLayout(n)) layoutFrame(n)
}

function layoutFrame(f) {
  const L = f.layout
  const kids = f.children.map(getNode).filter(k => k.visible)
  if (!kids.length) {
    if (L.hugW) f.w = L.padL + L.padR
    if (L.hugH) f.h = L.padT + L.padB
    return
  }
  if (L.mode === 'grid') return layoutGrid(f, kids)

  const vertical = L.mode === 'vertical'
  const mainKey = vertical ? 'h' : 'w'
  const crossKey = vertical ? 'w' : 'h'
  const posMain = vertical ? 'y' : 'x'
  const posCross = vertical ? 'x' : 'y'
  const fillMain = k => (vertical ? k.fillH : k.fillW)
  const fillCross = k => (vertical ? k.fillW : k.fillH)
  const hugMain = vertical ? L.hugH : L.hugW
  const hugCross = vertical ? L.hugW : L.hugH
  const padMainStart = vertical ? L.padT : L.padL
  const padMainEnd = vertical ? L.padB : L.padR
  const padCrossStart = vertical ? L.padL : L.padT
  const padCrossEnd = vertical ? L.padR : L.padB

  let innerMain = f[mainKey] - padMainStart - padMainEnd
  let innerCross = f[crossKey] - padCrossStart - padCrossEnd

  const lines = []
  let line = []
  let used = 0
  for (const k of kids) {
    const size = fillMain(k) && !hugMain ? 0 : k[mainKey]
    if (L.wrap && line.length && used + L.gap + size > innerMain) {
      lines.push(line)
      line = []
      used = 0
    }
    used += (line.length ? L.gap : 0) + size
    line.push(k)
  }
  lines.push(line)

  if (hugMain) {
    let longest = 0
    for (const ln of lines) {
      const total = ln.reduce((s, k) => s + k[mainKey], 0) + L.gap * (ln.length - 1)
      longest = Math.max(longest, total)
    }
    f[mainKey] = longest + padMainStart + padMainEnd
    innerMain = longest
  }

  if (hugCross) {
    let total = 0
    for (const ln of lines) total += Math.max(...ln.map(k => (fillCross(k) ? 0 : k[crossKey])))
    total += L.gap * (lines.length - 1)
    f[crossKey] = total + padCrossStart + padCrossEnd
    innerCross = total
  }

  let crossOffset = padCrossStart
  for (const ln of lines) {
    const fills = ln.filter(k => fillMain(k) && !hugMain)
    const fixed = ln.filter(k => !(fillMain(k) && !hugMain)).reduce((s, k) => s + k[mainKey], 0)
    const gaps = L.gap * (ln.length - 1)
    if (fills.length) {
      const each = Math.max(0, (innerMain - fixed - gaps) / fills.length)
      for (const k of fills) k[mainKey] = Math.round(each)
    }
    const lineCross = lines.length > 1 ? Math.max(...ln.map(k => (fillCross(k) ? 0 : k[crossKey]))) : innerCross
    for (const k of ln) if (fillCross(k)) k[crossKey] = lineCross

    const total = ln.reduce((s, k) => s + k[mainKey], 0) + gaps
    let gap = L.gap
    let cursor = padMainStart
    if (L.alignMain === 'center') cursor += (innerMain - total) / 2
    if (L.alignMain === 'end') cursor += innerMain - total
    if (L.alignMain === 'between' && ln.length > 1) gap = (innerMain - total + gaps) / (ln.length - 1)

    for (const k of ln) {
      k[posMain] = Math.round(cursor)
      let c = crossOffset
      if (L.alignCross === 'center') c += (lineCross - k[crossKey]) / 2
      if (L.alignCross === 'end') c += lineCross - k[crossKey]
      k[posCross] = Math.round(c)
      cursor += k[mainKey] + gap
    }
    crossOffset += lineCross + L.gap
  }
}

function layoutGrid(f, kids) {
  const L = f.layout
  const cw = kids[0].w
  const ch = kids[0].h
  if (L.hugW) f.w = L.padL + L.padR + kids.length * cw + (kids.length - 1) * L.gap
  const innerW = f.w - L.padL - L.padR
  const cols = Math.max(1, Math.floor((innerW + L.gap) / (cw + L.gap)))
  const rows = Math.ceil(kids.length / cols)
  if (L.hugH) f.h = L.padT + L.padB + rows * ch + (rows - 1) * L.gap
  const usedW = Math.min(cols, kids.length) * cw + (Math.min(cols, kids.length) - 1) * L.gap
  let startX = L.padL
  if (L.alignMain === 'center') startX += (innerW - usedW) / 2
  if (L.alignMain === 'end') startX += innerW - usedW
  kids.forEach((k, i) => {
    k.w = cw
    k.h = ch
    k.x = Math.round(startX + (i % cols) * (cw + L.gap))
    k.y = Math.round(L.padT + Math.floor(i / cols) * (ch + L.gap))
  })
}

//--//Constraints//--
function applyConstraints(frame, oldW, oldH) {
  if (hasLayout(frame)) return
  const dw = frame.w - oldW
  const dh = frame.h - oldH
  if (!dw && !dh) return
  for (const id of frame.children) {
    const c = getNode(id)
    const ow = c.w
    const oh = c.h
    const cx = c.rb.cx
    const cy = c.rb.cy
    if (cx === 'right') c.x += dw
    if (cx === 'center') c.x += dw / 2
    if (cx === 'stretch') c.w = Math.max(1, c.w + dw)
    if (cx === 'scale' && oldW) {
      c.x = (c.x * frame.w) / oldW
      c.w = (c.w * frame.w) / oldW
    }
    if (cy === 'bottom') c.y += dh
    if (cy === 'center') c.y += dh / 2
    if (cy === 'stretch') c.h = Math.max(1, c.h + dh)
    if (cy === 'scale' && oldH) {
      c.y = (c.y * frame.h) / oldH
      c.h = (c.h * frame.h) / oldH
    }
    if (c.type === 'frame') applyConstraints(c, ow, oh)
  }
}
