//--//Config//--
const http = require('http')
const fs = require('fs')
const path = require('path')
const os = require('os')

const PORT = 34872
const ROOT = path.join(__dirname, '..')
const CATALOG_BASE = 'https://noobiscool0.github.io/UI-Icon-Pack-Catalog/'
const CACHE_DIR = path.join(ROOT, 'cache', 'catalog')
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.otf': 'font/otf', '.ttf': 'font/ttf', '.lua': 'text/plain' }

//--//State//--
let version = 0
let queue = []
let pluginSeen = 0
let waiters = []
let fontCache = null

//--//Fonts//--
function robloxFontDirs() {
  const bases = []
  const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
  bases.push(path.join(local, 'Roblox', 'Versions'))
  bases.push('C:\\Program Files (x86)\\Roblox\\Versions')
  bases.push('C:\\Program Files\\Roblox\\Versions')
  bases.push('/Applications/RobloxStudio.app/Contents/Resources')
  const found = []
  for (const base of bases) {
    if (!fs.existsSync(base)) continue
    const direct = path.join(base, 'content', 'fonts')
    if (fs.existsSync(path.join(direct, 'families'))) found.push({ dir: direct, time: fs.statSync(direct).mtimeMs })
    for (const v of fs.readdirSync(base)) {
      const dir = path.join(base, v, 'content', 'fonts')
      if (fs.existsSync(path.join(dir, 'families'))) found.push({ dir, time: fs.statSync(dir).mtimeMs })
    }
  }
  return found.sort((a, b) => b.time - a.time).map(f => f.dir)
}

function scanFonts() {
  if (fontCache) return fontCache
  fontCache = { dir: null, families: [] }
  try {
    const dir = robloxFontDirs()[0]
    if (!dir) return fontCache
    fontCache.dir = dir
    for (const file of fs.readdirSync(path.join(dir, 'families'))) {
      if (!file.endsWith('.json')) continue
      try {
        const data = JSON.parse(fs.readFileSync(path.join(dir, 'families', file), 'utf8'))
        const faces = []
        for (const face of data.faces || []) {
          const asset = String(face.assetId || '')
          if (!asset.startsWith('rbxasset://fonts/')) continue
          const rel = asset.replace('rbxasset://fonts/', '')
          if (!fs.existsSync(path.join(dir, rel))) continue
          faces.push({ weight: face.weight || 400, style: face.style || 'normal', file: rel })
        }
        if (faces.length) fontCache.families.push({ name: file.replace('.json', ''), faces })
      } catch (err) {}
    }
  } catch (err) {}
  return fontCache
}

//--//Catalog//--
async function serveCatalog(res, rel) {
  if (!/\.png$/i.test(rel) || rel.includes('\0')) return send(res, 404, { error: 'not found' })
  const roots = []
  if (process.env.NOVA_CATALOG_DIR) roots.push(path.resolve(process.env.NOVA_CATALOG_DIR))
  roots.push(CACHE_DIR)
  for (const root of roots) {
    const file = path.resolve(root, rel)
    if (!file.startsWith(root + path.sep)) return send(res, 400, { error: 'bad path' })
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return send(res, 200, fs.readFileSync(file), 'image/png')
  }
  const target = path.resolve(CACHE_DIR, rel)
  if (!target.startsWith(CACHE_DIR + path.sep)) return send(res, 400, { error: 'bad path' })
  try {
    const r = await fetch(CATALOG_BASE + rel.split('/').map(encodeURIComponent).join('/'))
    if (!r.ok) return send(res, 404, { error: 'not found' })
    const buf = Buffer.from(await r.arrayBuffer())
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, buf)
    return send(res, 200, buf, 'image/png')
  } catch (err) {
    return send(res, 502, { error: 'catalog not reachable' })
  }
}

//--//Http//--
function send(res, code, body, type = 'application/json') {
  res.writeHead(code, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Private-Network': 'true',
    'Cache-Control': 'no-store',
  })
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', c => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function flushWaiters() {
  const list = waiters
  waiters = []
  for (const w of list) w()
}

function serveStatic(res, urlPath) {
  const clean = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath)
  const file = path.normalize(path.join(ROOT, clean))
  if (!file.startsWith(ROOT) || file.includes('node_modules') || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, { error: 'not found' })
  send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream')
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost')
  if (req.method === 'OPTIONS') return send(res, 204, '')

  if (url.pathname === '/status') {
    return send(res, 200, { ok: true, app: 'nova', version, plugin: Date.now() - pluginSeen < 4000 })
  }

  if (url.pathname === '/push' && req.method === 'POST') {
    const data = JSON.parse(await readBody(req))
    version += 1
    if (data.live) queue = queue.filter(item => !item.live || !item.payloads.some(p => data.payloads.some(q => q.sourceId === p.sourceId)))
    queue.push({ version, time: Date.now(), live: !!data.live, payloads: data.payloads })
    if (queue.length > 30) queue = queue.slice(-30)
    flushWaiters()
    return send(res, 200, { ok: true, version })
  }

  if (url.pathname === '/pull') {
    pluginSeen = Date.now()
    const since = Number(url.searchParams.get('since') || 0)
    const reply = () => {
      pluginSeen = Date.now()
      const fresh = since === 0 ? queue.filter(q => Date.now() - q.time < 60000) : queue.filter(q => q.version > since)
      send(res, 200, { version, items: since < 0 ? [] : fresh.map(({ time, ...rest }) => rest) })
    }
    if (since <= 0 || queue.some(q => q.version > since)) return reply()
    let done = false
    const timer = setTimeout(() => {
      if (done) return
      done = true
      waiters = waiters.filter(w => w !== wake)
      reply()
    }, 8000)
    const wake = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      reply()
    }
    waiters.push(wake)
    req.on('close', () => {
      done = true
      clearTimeout(timer)
    })
    return
  }

  if (url.pathname.startsWith('/catalog/')) return serveCatalog(res, decodeURIComponent(url.pathname.slice(9)))

  if (url.pathname === '/fonts') {
    const f = scanFonts()
    return send(res, 200, { dir: f.dir, families: f.families })
  }

  if (url.pathname.startsWith('/font/')) {
    const f = scanFonts()
    if (!f.dir) return send(res, 404, { error: 'no fonts' })
    const rel = decodeURIComponent(url.pathname.slice(6))
    const file = path.normalize(path.join(f.dir, rel))
    if (!file.startsWith(f.dir) || !fs.existsSync(file)) return send(res, 404, { error: 'not found' })
    return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'font/otf')
  }

  if (req.method === 'GET') return serveStatic(res, url.pathname)
  send(res, 404, { error: 'not found' })
}

//--//Start//--
function start(port = PORT) {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      handle(req, res).catch(err => send(res, 500, { error: String(err && err.message) }))
    })
    server.on('error', err => {
      if (err.code === 'EADDRINUSE') {
        console.log(`Nova bridge already running on port ${port}`)
        resolve(port)
      } else {
        console.error(err)
        resolve(port)
      }
    })
    server.listen(port, '127.0.0.1', () => {
      console.log(`Nova bridge running at http://127.0.0.1:${port}`)
      resolve(port)
    })
  })
}

module.exports = { start, PORT }

if (require.main === module) start()
