//--//Icons//--
const TOOL_ICONS = {
  rect: '<svg viewBox="0 0 16 16"><rect x="2.5" y="3.5" width="11" height="9" rx="1" stroke="currentColor" fill="none" stroke-width="1.3"/></svg>',
  line: '<svg viewBox="0 0 16 16"><path d="M3 13L13 3" stroke="currentColor" stroke-width="1.4"/></svg>',
  arrow: '<svg viewBox="0 0 16 16"><path d="M3 13L13 3M7 3h6v6" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>',
  ellipse: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" stroke="currentColor" fill="none" stroke-width="1.3"/></svg>',
  polygon: '<svg viewBox="0 0 16 16"><path d="M8 2.5l6 10.5H2z" stroke="currentColor" fill="none" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 16 16"><path d="M8 1.8l1.9 4 4.3.5-3.2 3 .9 4.3L8 11.4l-3.9 2.2.9-4.3-3.2-3 4.3-.5z" stroke="currentColor" fill="none" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  pen: '<svg viewBox="0 0 16 16"><path d="M8 1.5l4.5 6.5-2.5 6H6l-2.5-6zM8 1.5v6" stroke="currentColor" fill="none" stroke-width="1.2" stroke-linejoin="round"/><circle cx="8" cy="8.5" r="1" fill="currentColor"/></svg>',
}

const SHAPE_ITEMS = [
  ['rect', 'Rectangle', 'R'],
  ['line', 'Line', 'L'],
  ['arrow', 'Arrow', 'Shift+L'],
  ['ellipse', 'Ellipse', 'O'],
  ['polygon', 'Polygon', ''],
  ['star', 'Star', ''],
]

function openShapeMenu(anchor) {
  const r = anchor.getBoundingClientRect()
  const menu = openMenu(SHAPE_ITEMS.map(([t, label, kbd]) => ({ label: `<span class="mi-icon">${TOOL_ICONS[t]}</span>${label}`, kbd, checked: Nova.tool === t, action: () => setTool(t) })), r.left - 6, r.top)
  const h = menu.getBoundingClientRect().height
  menu.style.top = r.top - h - 10 + 'px'
  menu.classList.add('up')
}

//--//Tips//--
let tipTimer = null
let tipEl = null

function bindTooltips() {
  document.addEventListener('mouseover', e => {
    const t = e.target.closest('[data-tip]')
    clearTimeout(tipTimer)
    if (!t) return hideTip()
    tipTimer = setTimeout(() => showTip(t), tipEl ? 0 : 380)
  })
  document.addEventListener('pointerdown', hideTip)
}

function showTip(t) {
  if (!t.isConnected) return
  hideTip(true)
  tipEl = document.createElement('div')
  tipEl.className = 'tip'
  tipEl.innerHTML = `<span>${t.dataset.tip}</span>${t.dataset.kbd ? `<kbd>${t.dataset.kbd}</kbd>` : ''}`
  document.body.appendChild(tipEl)
  const r = t.getBoundingClientRect()
  const tr = tipEl.getBoundingClientRect()
  const above = r.top > window.innerHeight - 120
  tipEl.style.left = Math.max(6, Math.min(window.innerWidth - tr.width - 6, r.left + r.width / 2 - tr.width / 2)) + 'px'
  tipEl.style.top = (above ? r.top - tr.height - 8 : r.bottom + 8) + 'px'
}

function hideTip(keep) {
  if (tipEl) tipEl.remove()
  if (keep !== true) tipEl = null
}
