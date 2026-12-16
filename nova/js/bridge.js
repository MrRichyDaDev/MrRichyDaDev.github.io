//--//Status//--
async function pollStatus() {
  try {
    const res = await fetch(BRIDGE_URL + '/status', { cache: 'no-store' })
    const data = await res.json()
    Nova.studio = { bridge: true, plugin: !!data.plugin }
  } catch (err) {
    Nova.studio = { bridge: false, plugin: false }
  }
  const state = Nova.studio.plugin ? 'on' : Nova.studio.bridge ? 'half' : 'off'
  const text = Nova.studio.plugin ? 'Studio connected' : Nova.studio.bridge ? 'Waiting for Studio' : 'Bridge offline'
  document.querySelectorAll('.studio-dot').forEach(d => (d.className = 'studio-dot ' + state))
  document.querySelectorAll('.studio-label').forEach(l => (l.textContent = text))
  const tip = Nova.studio.plugin
    ? 'The Nova plugin in Roblox Studio is listening.'
    : Nova.studio.bridge
      ? 'Open Roblox Studio and turn on the Nova plugin (Plugins tab → Nova → Connect).'
      : 'Start the Nova desktop app (or run "npm run bridge") so designs can reach Studio.'
  document.querySelectorAll('.studio-status').forEach(el => (el.title = tip))
}

async function loadRobloxFonts() {
  try {
    const res = await fetch(BRIDGE_URL + '/fonts', { cache: 'no-store' })
    const data = await res.json()
    if (!data.families || !data.families.length) return
    const css = []
    for (const fam of data.families) {
      for (const face of fam.faces) {
        css.push(`@font-face{font-family:"rbx-${fam.name}";src:url("${BRIDGE_URL}/font/${encodeURIComponent(face.file)}");font-weight:${face.weight};font-style:${face.style};font-display:swap}`)
      }
    }
    const style = document.createElement('style')
    style.textContent = css.join('\n')
    document.head.appendChild(style)
    Nova.rbxFonts = true
    Nova.fonts = data.families.map(f => f.name).sort()
    await document.fonts.ready
    if (document.getElementById('app').classList.contains('open')) refresh()
  } catch (err) {}
}

//--//Send//--
function rootsToSend(explicit) {
  if (explicit) return explicit
  const roots = [...new Set(Nova.sel.map(rootOf))]
  return roots.length ? roots : Nova.doc.roots.slice()
}

async function buildPayloads(roots) {
  const refs = new Set()
  for (const r of roots) {
    for (const id of [r, ...descendants(r)]) {
      const n = getNode(id)
      if (n.type === 'image' && n.image.ref && !n.image.assetId) refs.add(n.image.ref)
    }
  }
  const rasters = new Map()
  for (const ref of refs) {
    if (!Nova.rasterCache) Nova.rasterCache = new Map()
    if (!Nova.rasterCache.has(ref)) Nova.rasterCache.set(ref, await rasterize(ref))
    rasters.set(ref, Nova.rasterCache.get(ref))
  }
  const vectors = []
  for (const r of roots) for (const id of [r, ...descendants(r)]) if (getNode(id).type === 'vector' && getNode(id).visible) vectors.push(getNode(id))
  if (vectors.some(v => v.vector.kind === 'icon')) await loadIcons().catch(() => {})
  if (!Nova.rasterCache) Nova.rasterCache = new Map()
  for (const v of vectors) {
    const svg = svgFor(v)
    const key = svg + '|' + Math.round(v.w) + 'x' + Math.round(v.h)
    if (!Nova.rasterCache.has(key)) Nova.rasterCache.set(key, await rasterizeSvg(svg, v.w, v.h).catch(() => null))
    const r = Nova.rasterCache.get(key)
    if (r) rasters.set('vec:' + v.id, r)
  }
  return roots.map(r => exportRoot(r, rasters))
}

async function sendToStudio(live, explicit) {
  const roots = rootsToSend(explicit).filter(id => getNode(id))
  if (!roots.length) {
    if (!live) toast('Draw a frame first', true)
    return
  }
  relayout()
  const payloads = await buildPayloads(roots)
  try {
    const res = await fetch(BRIDGE_URL + '/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ live: !!live, payloads }),
    })
    if (!res.ok) throw new Error('push failed')
    for (const r of roots) Nova.liveRoots.add(r)
    if (!live) {
      const warn = payloads.flatMap(p => p.warnings)
      if (!Nova.studio.plugin) toast('Sent. It will appear as soon as the Studio plugin connects.')
      else {
        toast(`Sent ${payloads.map(p => p.name).join(', ')} to StarterGui`)
        const b = document.getElementById('send-btn').getBoundingClientRect()
        confettiBurst(b.left + b.width / 2, b.top + b.height / 2)
      }
      if (warn.length) toast(warn[0], true)
    }
  } catch (err) {
    if (!live) toast('Bridge offline. Start the Nova app or run "npm run bridge".', true)
  }
}

//--//Live//--
let liveTimer = null

function scheduleLiveSync() {
  if (!Nova.live) return
  clearTimeout(liveTimer)
  liveTimer = setTimeout(() => {
    const roots = [...Nova.liveRoots].filter(id => getNode(id))
    const current = [...new Set(Nova.sel.map(rootOf))]
    const all = [...new Set([...roots, ...current])]
    if (all.length) sendToStudio(true, all)
  }, 250)
}

function setLive(on) {
  Nova.live = on
  document.querySelectorAll('.live-toggle').forEach(b => b.classList.toggle('active', on))
  if (on) {
    toast('Live sync on: every change goes straight to Studio')
    scheduleLiveSync()
  }
}

function exportJson() {
  buildPayloads(rootsToSend()).then(payloads => download((Nova.doc.name || 'nova') + '-roblox.json', JSON.stringify(payloads, null, 1), 'application/json'))
}
