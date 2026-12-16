//--//Config//--
const POP_IN = 'cubic-bezier(.34,1.56,.64,1)'
const EASE_IN = 'cubic-bezier(.4,0,1,1)'

//--//Open//--
function openPreview(rootId) {
  if (Nova.editingText) finishTextEdit()
  const roots = Nova.doc.roots.filter(id => getNode(id).type === 'frame' && getNode(id).visible)
  if (!roots.length) return toast('Draw a frame first', true)
  const start = rootId && roots.includes(rootId) ? rootId : Nova.sel.length && roots.includes(rootOf(Nova.sel[0])) ? rootOf(Nova.sel[0]) : roots[0]
  const wrap = document.getElementById('preview')
  wrap.innerHTML = ''
  const bar = document.createElement('div')
  bar.className = 'pv-bar'
  const picker = document.createElement('select')
  picker.className = 'field select pv-select'
  for (const id of roots) {
    const o = document.createElement('option')
    o.value = id
    o.textContent = getNode(id).name
    picker.appendChild(o)
  }
  picker.value = start
  const hint = document.createElement('span')
  hint.className = 'pv-hint'
  hint.textContent = 'Buttons, hovers and animations work here like they will in game'
  const restart = document.createElement('button')
  restart.className = 'btn small'
  restart.textContent = 'Restart'
  const close = document.createElement('button')
  close.className = 'pv-close'
  close.innerHTML = '✕'
  close.title = 'Close (Esc)'
  bar.append(picker, hint, restart, close)
  const stage = document.createElement('div')
  stage.className = 'pv-stage'
  wrap.append(bar, stage)
  const show = id => mountPreview(stage, id)
  picker.addEventListener('change', () => show(picker.value))
  restart.addEventListener('click', () => show(picker.value))
  close.addEventListener('click', closePreview)
  wrap.classList.add('open')
  show(start)
  window.addEventListener('resize', fitPreview)
}

function closePreview() {
  const wrap = document.getElementById('preview')
  wrap.classList.remove('open')
  window.removeEventListener('resize', fitPreview)
  setTimeout(() => {
    if (!wrap.classList.contains('open')) wrap.innerHTML = ''
  }, 250)
}

function fitPreview() {
  const stage = document.querySelector('#preview .pv-stage')
  const screen = stage && stage.firstChild
  if (!screen) return
  const w = Number(screen.dataset.w)
  const h = Number(screen.dataset.h)
  const r = stage.getBoundingClientRect()
  const scale = Math.min((r.width - 40) / w, (r.height - 40) / h, 2)
  screen.style.transform = `translate(-50%, -50%) scale(${scale})`
}

//--//Mount//--
function mountPreview(stage, rootId) {
  stage.innerHTML = ''
  const root = getNode(rootId)
  const screen = document.createElement('div')
  screen.className = 'pv-screen'
  screen.dataset.w = root.w
  screen.dataset.h = root.h
  screen.style.width = root.w + 'px'
  screen.style.height = root.h + 'px'
  const el = buildStatic(rootId, { preview: true })
  screen.appendChild(el)
  stage.appendChild(screen)
  fitPreview()
  screen.animate([{ opacity: 0, transform: screen.style.transform + ' scale(.97)' }, { opacity: 1, transform: screen.style.transform }], { duration: 260, easing: 'ease-out' })
  const byId = {}
  screen.querySelectorAll('[data-id]').forEach(x => (byId[x.dataset.id] = x))
  for (const [id, node] of Object.entries(byId)) {
    const n = getNode(id)
    const cls = resolveClass(n)
    if (cls === 'ScrollingFrame') {
      node.style.overflow = 'auto'
      node.classList.add('pv-scroll')
    }
    if (cls === 'TextBox' && n.type === 'text') {
      const span = node.firstChild
      span.contentEditable = 'true'
      span.classList.add('pv-input')
      if (!n.text.content && n.rb.placeholder) span.dataset.placeholder = n.rb.placeholder
    }
    if (cls !== 'TextButton' && cls !== 'ImageButton') continue
    node.classList.add('pv-button')
    if (n.rb.hover && n.fill.type === 'solid') {
      const base = node.style.background
      node.style.transition = 'background .12s ease-out'
      node.addEventListener('mouseenter', () => (node.style.background = rgba(n.rb.hoverColor, n.fill.alpha)))
      node.addEventListener('mouseleave', () => (node.style.background = base))
    }
    if (n.rb.press) {
      const baseT = node.style.transform
      const press = down => node.animate([{ transform: `${baseT} scale(${down ? 1 : 0.94})` }, { transform: `${baseT} scale(${down ? 0.94 : 1})` }], { duration: 120, easing: 'ease-out', fill: 'forwards' })
      node.addEventListener('pointerdown', () => press(true))
      node.addEventListener('pointerup', () => press(false))
      node.addEventListener('pointerleave', e => e.buttons && press(false))
    }
    if (n.rb.action !== 'none' && byId[n.rb.target]) {
      node.addEventListener('click', e => {
        e.stopPropagation()
        const target = byId[n.rb.target]
        const open = target.style.display !== 'none'
        if (n.rb.action === 'open' || (n.rb.action === 'toggle' && !open)) showPreviewEl(target, n.rb.anim, getNode(n.rb.target))
        else hidePreviewEl(target, n.rb.anim, getNode(n.rb.target))
      })
    }
  }
}

function showPreviewEl(el, anim, n) {
  el.style.display = n.type === 'text' ? 'flex' : ''
  const base = el.style.transform || ''
  if (anim === 'pop') el.animate([{ transform: `${base} scale(.6)`, opacity: 0.4 }, { transform: `${base} scale(1)`, opacity: 1 }], { duration: 240, easing: POP_IN })
  if (anim === 'slide') el.animate([{ transform: `${base} translateY(${n.h * 0.3}px)`, opacity: 0 }, { transform: base, opacity: 1 }], { duration: 260, easing: POP_IN })
}

function hidePreviewEl(el, anim, n) {
  const base = el.style.transform || ''
  if (anim === 'none') {
    el.style.display = 'none'
    return
  }
  const frames = anim === 'pop'
    ? [{ transform: `${base} scale(1)`, opacity: 1 }, { transform: `${base} scale(.6)`, opacity: 0 }]
    : [{ transform: base, opacity: 1 }, { transform: `${base} translateY(${n.h * 0.3}px)`, opacity: 0 }]
  el.animate(frames, { duration: 160, easing: EASE_IN }).onfinish = () => (el.style.display = 'none')
}
