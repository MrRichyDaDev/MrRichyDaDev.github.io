//--//Color//--
function hexToHsv(hex) {
  const [r, g, b] = rgb01(hex)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max ? d / max : 0, v: max }
}

function hsvToHex(h, s, v) {
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  let rgb = [0, 0, 0]
  if (h < 60) rgb = [c, x, 0]
  else if (h < 120) rgb = [x, c, 0]
  else if (h < 180) rgb = [0, c, x]
  else if (h < 240) rgb = [0, x, c]
  else if (h < 300) rgb = [x, 0, c]
  else rgb = [c, 0, x]
  return '#' + rgb.map(n => Math.round((n + m) * 255).toString(16).padStart(2, '0')).join('')
}

function documentColors() {
  const counts = {}
  const add = c => c && (counts[c.toLowerCase()] = (counts[c.toLowerCase()] || 0) + 1)
  for (const n of Object.values(Nova.doc.nodes)) {
    if (n.fill.type === 'solid') add(n.fill.color)
    if (n.fill.type === 'gradient') n.fill.stops.forEach(s => add(s.color))
    if (n.stroke.enabled) add(n.stroke.color)
    if (n.text) add(n.text.color)
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 16).map(e => e[0])
}

//--//Picker//--
let pickerState = null

function openPicker(anchor, hex, alpha, onChange) {
  closePicker()
  const hsv = hexToHsv(hex)
  const state = { ...hsv, a: alpha, onChange }
  pickerState = state
  const el = document.createElement('div')
  el.id = 'picker'
  el.className = 'popover'
  el.innerHTML = `
    <div class="pk-head"><span>Color</span><button class="pk-close" title="Close">✕</button></div>
    <div class="pk-sv"><div class="pk-sv-white"></div><div class="pk-sv-black"></div><div class="pk-knob"></div></div>
    <div class="pk-sliders">
      <button class="pk-eye" title="Pick a color from the screen"><svg viewBox="0 0 16 16"><path d="M10.5 2.5l3 3-1.5 1.5-.8-.8-5.7 5.7H3.5v-2l5.7-5.7-.8-.8z" stroke="currentColor" fill="none"/></svg></button>
      <div class="pk-tracks">
        <div class="pk-hue pk-track"><div class="pk-thumb"></div></div>
        <div class="pk-alpha pk-track"><div class="pk-alpha-fill"></div><div class="pk-thumb"></div></div>
      </div>
    </div>
    <div class="pk-inputs"><span class="pk-mode">Hex</span><input class="pk-hex"><input class="pk-a"></div>
    <div class="pk-doc-title">On this file</div>
    <div class="pk-swatches"></div>`
  document.body.appendChild(el)
  const r = anchor.getBoundingClientRect()
  const left = Math.max(8, Math.min(window.innerWidth - 256, r.left - 260))
  const top = Math.max(8, Math.min(window.innerHeight - 400, r.top - 40))
  el.style.left = left + 'px'
  el.style.top = top + 'px'

  const sv = el.querySelector('.pk-sv')
  const knob = el.querySelector('.pk-knob')
  const hue = el.querySelector('.pk-hue')
  const alphaTrack = el.querySelector('.pk-alpha')
  const hexIn = el.querySelector('.pk-hex')
  const aIn = el.querySelector('.pk-a')

  const paint = () => {
    const color = hsvToHex(state.h, state.s, state.v)
    sv.style.background = hsvToHex(state.h, 1, 1)
    knob.style.left = state.s * 100 + '%'
    knob.style.top = (1 - state.v) * 100 + '%'
    knob.style.background = color
    hue.querySelector('.pk-thumb').style.left = (state.h / 360) * 100 + '%'
    alphaTrack.querySelector('.pk-thumb').style.left = state.a * 100 + '%'
    alphaTrack.querySelector('.pk-alpha-fill').style.background = `linear-gradient(90deg, transparent, ${color})`
    if (document.activeElement !== hexIn) hexIn.value = color.slice(1).toUpperCase()
    if (document.activeElement !== aIn) aIn.value = Math.round(state.a * 100) + '%'
  }
  const emit = live => state.onChange(hsvToHex(state.h, state.s, state.v), Math.round(state.a * 100) / 100, live)
  const drag = (target, fn) => {
    target.addEventListener('pointerdown', e => {
      e.preventDefault()
      const move = ev => {
        const b = target.getBoundingClientRect()
        fn(Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (ev.clientY - b.top) / b.height)))
        paint()
        emit(true)
      }
      const up = () => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', up)
        emit(false)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      move(e)
    })
  }
  drag(sv, (x, y) => {
    state.s = x
    state.v = 1 - y
  })
  drag(hue, x => (state.h = Math.min(359.9, x * 360)))
  drag(alphaTrack, x => (state.a = x))
  hexIn.addEventListener('change', () => {
    let v = hexIn.value.replace(/[^0-9a-f]/gi, '')
    if (v.length === 3) v = v.split('').map(c => c + c).join('')
    if (v.length !== 6) return paint()
    Object.assign(state, hexToHsv('#' + v))
    paint()
    emit(false)
  })
  aIn.addEventListener('change', () => {
    state.a = Math.max(0, Math.min(100, parseFloat(aIn.value) || 0)) / 100
    paint()
    emit(false)
  })
  for (const i of [hexIn, aIn]) i.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Enter') i.blur()
    if (e.key === 'Escape') closePicker()
  })
  const eye = el.querySelector('.pk-eye')
  if (!window.EyeDropper) eye.disabled = true
  eye.addEventListener('click', async () => {
    try {
      const res = await new EyeDropper().open()
      Object.assign(state, hexToHsv(res.sRGBHex))
      paint()
      emit(false)
    } catch (err) {}
  })
  const sw = el.querySelector('.pk-swatches')
  for (const c of documentColors()) {
    const b = document.createElement('button')
    b.style.background = c
    b.title = c.toUpperCase()
    b.addEventListener('click', () => {
      Object.assign(state, hexToHsv(c))
      paint()
      emit(false)
    })
    sw.appendChild(b)
  }
  el.querySelector('.pk-close').addEventListener('click', closePicker)
  el.addEventListener('pointerdown', e => e.stopPropagation())
  setTimeout(() => window.addEventListener('pointerdown', closePicker, { once: true }), 0)
  paint()
}

function closePicker() {
  const el = document.getElementById('picker')
  if (el) el.remove()
  pickerState = null
}
