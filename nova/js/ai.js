//--//Config//--
const AI = {
  provider: localStorage.getItem('nova-ai-provider') || 'ollama',
  endpoint: localStorage.getItem('nova-ai-endpoint') || '',
  model: localStorage.getItem('nova-ai-model') || '',
  models: [],
  status: '',
  busy: false,
  prompt: '',
  history: JSON.parse(localStorage.getItem('nova-ai-history') || '[]'),
  checked: false,
}

const AI_EXAMPLES = ['Pet shop with 6 pets and prices', 'Main menu with Play, Shop and Settings', 'Battle pass with 5 reward tiers', 'Victory screen with stars and rewards', 'Quest log with 3 quests and progress bars', 'Leaderboard with top 5 players']

const AI_SYSTEM = `You design Roblox game UI. Reply with ONE JSON object only, no prose.
Schema:
{"name":"Screen name","w":800,"h":560,"fill":"#hex" or ["#top","#bottom"],"radius":24,"stroke":["#hex",3],"layout":"vertical|horizontal|grid|none","gap":12,"padding":24,"align":"start|center|end|between","cross":"start|center|end","children":[NODE]}
NODE is one of:
{"type":"frame", same keys as the root, plus "x","y" when the parent layout is "none", "fillW":true to stretch across the parent}
{"type":"text","text":"Hello","size":24,"color":"#ffffff","font":"FredokaOne|GothamSSm|LuckiestGuy|BuilderSans","bold":true,"align":"left|center|right"}
{"type":"button","text":"PLAY","icon":"optional icon name","w":200,"h":56,"fill":"#22c55e","color":"#ffffff","size":24}
{"type":"icon","icon":"coin","size":48}
{"type":"bar","w":300,"h":20,"value":0.6,"fill":"#22c55e","track":"#00000066"}
Icon names are plain words. Best supported: coin, cash, gem, diamond, egg, luck, clover, dice, vip, crown, trophy, shop, settings, close, check, plus, minus, gift, music, sound, pets, paw, calendar, ticket, quest, target, book, stats, trade, rebirth, backpack, rocket, energy, shield, sword, heart, star, key, 2x speed, 3x wins. Other plain words like fire, potion, dog-face or locked also work.
Rules: bright cartoon game style, rounded corners, thick dark strokes on buttons, readable white text, use layouts instead of x/y where possible, 8 to 40 nodes total, sizes in pixels for a 1280x720 screen.`

//--//Bridge//--
async function aiFetch(path, body) {
  const res = await fetch(BRIDGE_URL + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  const data = await res.json()
  if (!res.ok || data.error) throw new Error(data.error || 'Request failed')
  return data
}

async function aiLoadModels() {
  AI.checked = true
  try {
    const data = await aiFetch(`/ai/models?provider=${AI.provider}&endpoint=${encodeURIComponent(AI.endpoint)}`)
    AI.models = data.models || []
    if (!AI.models.includes(AI.model)) AI.model = AI.models.find(m => /qwen|llama|mistral|gemma|phi|deepseek/i.test(m)) || AI.models[0] || ''
    AI.status = AI.models.length ? '' : 'No models found. Pull one first, for example: ollama pull qwen2.5:7b'
  } catch (err) {
    AI.models = []
    AI.status = Nova.studio.bridge ? `Could not reach ${AI.provider === 'ollama' ? 'Ollama' : 'the AI server'}. Make sure it is running.` : 'The Nova app or bridge needs to be running for the assistant.'
  }
  if (Nova.panelTab === 'ai') renderPanel(true)
}

function extractJson(text) {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) throw new Error('The model did not return a design')
  return JSON.parse(text.slice(start, end + 1))
}

async function aiGenerate(prompt, editId) {
  if (AI.busy || !prompt.trim()) return
  if (!AI.model) return toast('Pick a model first', true)
  AI.busy = true
  AI.status = editId ? 'Redesigning the selection…' : 'Designing…'
  renderPanel(true)
  await loadIcons().catch(() => {})
  const messages = [{ role: 'system', content: AI_SYSTEM }]
  if (editId) messages.push({ role: 'user', content: 'Current design JSON:\n' + JSON.stringify(nodeToSpec(getNode(editId))) })
  messages.push({ role: 'user', content: (editId ? 'Change it like this: ' : 'Design: ') + prompt })
  try {
    const data = await aiFetch('/ai/chat', { provider: AI.provider, endpoint: AI.endpoint, model: AI.model, messages })
    const spec = extractJson(data.content)
    await prefetchIcons(specIcons(spec))
    const root = buildFromSpec(spec, editId)
    AI.history.unshift(prompt)
    AI.history = [...new Set(AI.history)].slice(0, 8)
    localStorage.setItem('nova-ai-history', JSON.stringify(AI.history))
    AI.status = ''
    commit()
    refresh()
    select([root.id])
    zoomToRect(absRect(root.id), true)
    toast(editId ? 'Updated the design' : `Created ${root.name}`)
  } catch (err) {
    AI.status = 'That did not work: ' + err.message + '. Try again or pick a bigger model.'
  }
  AI.busy = false
  renderPanel(true)
}

//--//Spec//--
function specColor(v, fallback) {
  return typeof v === 'string' && /^#?[0-9a-f]{3,8}$/i.test(v) ? '#' + v.replace('#', '').slice(0, 6).padEnd(6, '0') : fallback
}

function specFill(v) {
  if (Array.isArray(v) && v.length >= 2) return [specColor(v[0], '#444444'), specColor(v[1], '#222222')]
  if (typeof v === 'string' && v !== 'none') return specColor(v, 'none')
  return 'none'
}

function num(v, d) {
  const n = Number(v)
  return Number.isFinite(n) ? n : d
}

function specLayout(s) {
  const mode = ['vertical', 'horizontal', 'grid'].includes(s.layout) ? s.layout : 'none'
  const pad = num(s.padding, mode === 'none' ? 0 : 16)
  return { mode, gap: num(s.gap, 12), padT: pad, padB: pad, padL: pad, padR: pad, alignMain: ['start', 'center', 'end', 'between'].includes(s.align) ? s.align : 'start', alignCross: ['start', 'center', 'end'].includes(s.cross) ? s.cross : 'center' }
}

function specIcons(s, out = []) {
  if (!s || typeof s !== 'object') return out
  if (typeof s.icon === 'string') out.push(s.icon)
  if (Array.isArray(s.children)) for (const c of s.children.slice(0, 60)) specIcons(c, out)
  return out
}

function specNode(s, parent) {
  const type = s.type || 'frame'
  const pos = parent && !hasLayout(parent) ? { x: num(s.x, 0), y: num(s.y, 0) } : {}
  if (type === 'text') {
    return label(parent, String(s.text || 'Text'), num(s.size, 22), { text: { font: ROBLOX_FONTS.includes(s.font) ? s.font : 'FredokaOne', color: specColor(s.color, '#ffffff'), weight: s.bold ? 700 : 400, alignX: ['left', 'center', 'right'].includes(s.align) ? s.align : 'left', stroke: !!s.outline, strokeColor: '#1d1630' }, props: pos })
  }
  if (type === 'icon') {
    const found = findIcon(s.icon)
    if (!found) return label(parent, '★', num(s.size, 40), { props: pos })
    const n = makeIconNode(found.set, found.name)
    n.w = n.h = num(s.size, 48)
    Object.assign(n, pos)
    addNode(n, parent ? parent.id : null)
    return n
  }
  if (type === 'bar') {
    const w = num(s.w, 260)
    const h = num(s.h, 18)
    const track = T('frame', parent, { name: s.name || 'Bar', w, h, radius: h / 2, fill: specColor(typeof s.track === 'string' ? s.track.slice(0, 7) : '', '#1a1a24'), stroke: ['#000000', 2, 0.4], ...pos })
    T('frame', track, { name: 'Fill', x: 0, y: 0, w: Math.round(w * Math.max(0, Math.min(1, num(s.value, 0.6)))), h, radius: h / 2, fill: specFill(s.fill || '#22c55e') })
    return track
  }
  if (type === 'button') {
    const fill = specFill(s.fill || '#22c55e')
    const base = Array.isArray(fill) ? fill[1] : fill === 'none' ? '#22c55e' : fill
    const btn = T('frame', parent, { name: `${s.text || s.name || 'Button'} [button]`, w: num(s.w, 180), h: num(s.h, 56), radius: num(s.radius, 16), fill, stroke: [darken(base, 0.55), 3], rb: { press: true, hover: !Array.isArray(fill), hoverColor: lighten(base, 0.2) }, layout: { mode: 'horizontal', alignMain: 'center', alignCross: 'center', gap: 8, padL: 12, padR: 12 }, ...pos })
    if (s.icon) {
      const found = findIcon(s.icon)
      if (found) {
        const ic = makeIconNode(found.set, found.name)
        ic.w = ic.h = Math.round(btn.h * 0.6)
        addNode(ic, btn.id)
      }
    }
    if (s.text) label(btn, String(s.text), num(s.size, 22), { text: { color: specColor(s.color, '#ffffff'), stroke: true, strokeColor: darken(base, 0.55), strokeWidth: 1.5 } })
    return btn
  }
  const n = T('frame', parent, {
    name: s.name || 'Frame',
    w: num(s.w, 200),
    h: num(s.h, 120),
    radius: num(s.radius, 0),
    fill: specFill(s.fill),
    clip: false,
    fillW: !!s.fillW,
    layout: specLayout(s),
    ...pos,
  })
  if (Array.isArray(s.stroke) && s.stroke.length) n.stroke = { enabled: true, color: specColor(s.stroke[0], '#000000'), width: num(s.stroke[1], 2), alpha: 1 }
  for (const c of Array.isArray(s.children) ? s.children.slice(0, 60) : []) {
    try {
      specNode(c, n)
    } catch (err) {}
  }
  if (n.layout.mode !== 'none' && s.hug !== false && !s.h) n.layout.hugH = true
  return n
}

function buildFromSpec(spec, replaceId) {
  const old = replaceId ? getNode(replaceId) : null
  const root = specNode({ ...spec, type: 'frame', w: num(spec.w, 800), h: num(spec.h, 560) }, null)
  root.rb.rootMode = root.w >= 960 ? 'screen' : 'center'
  if (old) {
    root.x = old.x
    root.y = old.y
    const list = siblingsOf(old.id)
    const i = list.indexOf(old.id)
    detach(root.id)
    const parent = old.parent
    removeNode(old.id)
    attach(root.id, parent, i)
  } else {
    const rects = Nova.doc.roots.filter(id => id !== root.id).map(absRect)
    root.x = rects.length ? Math.max(...rects.map(r => r.x + r.w)) + 120 : 0
    root.y = rects.length ? Math.min(...rects.map(r => r.y)) : 0
  }
  return root
}

function nodeToSpec(n) {
  const out = { name: n.name, type: n.type === 'text' ? 'text' : (n.type === 'vector' && n.vector.kind === 'icon') || (n.type === 'image' && n.image.pack) ? 'icon' : 'frame', w: Math.round(n.w), h: Math.round(n.h) }
  if (n.type === 'text') Object.assign(out, { text: n.text.content, size: n.text.size, color: n.text.color, font: n.text.font })
  else if (out.type === 'icon') Object.assign(out, { icon: n.type === 'image' ? packTitle(n.image.pack) : n.vector.icon, size: n.w })
  else {
    if (n.fill.type === 'solid') out.fill = n.fill.color
    if (n.fill.type === 'gradient') out.fill = [n.fill.stops[0].color, n.fill.stops[n.fill.stops.length - 1].color]
    if (n.radius) out.radius = n.radius
    if (n.layout.mode !== 'none') Object.assign(out, { layout: n.layout.mode, gap: n.layout.gap, padding: n.layout.padT, align: n.layout.alignMain })
    out.children = n.children.map(getNode).map(c => ({ ...nodeToSpec(c), ...(n.layout.mode === 'none' ? { x: Math.round(c.x), y: Math.round(c.y) } : {}) }))
  }
  return out
}

//--//Panel//--
function renderAiPanel(body) {
  if (!AI.checked) aiLoadModels()
  const head = ui.el('div', 'ai-hero')
  head.innerHTML = '<div class="ai-orb"></div><div><div class="ai-title">Design assistant</div><div class="ai-sub">Describe a screen and it appears on the canvas.</div></div>'
  body.appendChild(head)
  const s = ui.section(body, 'Prompt')
  const sel = Nova.sel.length === 1 ? getNode(Nova.sel[0]) : null
  const editable = sel && sel.type === 'frame' && !sel.parent
  const area = ui.el('textarea', 'field area ai-prompt')
  area.placeholder = editable ? `Describe changes to ${sel.name}, or a new screen` : 'A pet shop with 6 pets, prices and a close button'
  area.value = AI.prompt
  area.addEventListener('input', () => (AI.prompt = area.value))
  area.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) aiGenerate(area.value)
  })
  s.appendChild(area)
  const go = ui.button(AI.busy ? '<span class="spinner"></span>Working…' : '<svg viewBox="0 0 16 16"><path d="M8 1.5l1.6 4.4 4.4 1.6-4.4 1.6L8 13.5l-1.6-4.4L2 7.5l4.4-1.6z" fill="currentColor"/></svg>Generate', () => aiGenerate(area.value), 'primary ai-go')
  if (AI.busy) go.disabled = true
  ui.row(s, go)
  if (editable) ui.row(s, ui.button(`Apply to ${sel.name}`, () => aiGenerate(area.value, sel.id), 'ghost'))
  if (AI.status) s.appendChild(ui.el('p', 'ai-status' + (AI.busy ? ' busy' : ''), AI.status))
  const ex = ui.section(body, 'Try')
  const chips = ui.el('div', 'ai-chips')
  for (const t of [...AI.history.slice(0, 3), ...AI_EXAMPLES].slice(0, 7)) {
    const b = ui.el('button', 'ai-chip', t)
    b.addEventListener('click', () => {
      AI.prompt = t
      renderPanel(true)
    })
    chips.appendChild(b)
  }
  ex.appendChild(chips)
  const m = ui.section(body, 'Model')
  ui.row(m, ui.seg(AI.provider, [['ollama', 'Ollama'], ['openai', 'OpenAI-compatible']], v => {
    AI.provider = v
    localStorage.setItem('nova-ai-provider', v)
    aiLoadModels()
  }))
  if (AI.provider === 'openai') ui.row(m, ui.text(AI.endpoint, v => {
    AI.endpoint = v.trim()
    localStorage.setItem('nova-ai-endpoint', AI.endpoint)
    aiLoadModels()
  }, 'http://127.0.0.1:1234'))
  ui.row(m, ui.select(AI.model, AI.models.length ? AI.models : [['', 'No models found']], v => {
    AI.model = v
    localStorage.setItem('nova-ai-model', v)
  }), ui.icon('<svg viewBox="0 0 16 16"><path d="M13 8a5 5 0 11-1.5-3.6M13 2.5v2.5h-2.5" stroke="currentColor" fill="none" stroke-width="1.3"/></svg>', 'Refresh models', aiLoadModels))
  m.appendChild(ui.el('p', 'hint', 'Runs on your PC through Ollama (or LM Studio and other OpenAI-compatible servers), so nothing leaves your computer. Bigger models design better screens.'))
}
