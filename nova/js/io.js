//--//Files//--
function download(name, text, type) {
  const blob = new Blob([text], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

function saveFile() {
  const name = (Nova.doc.name || 'Untitled').replace(/[^\w\- ]/g, '') + '.nova'
  const { roots, ...rest } = Nova.doc
  download(name, JSON.stringify(rest), 'application/json')
  toast('Saved a copy as ' + name)
}

function openFile() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.nova,.json'
  input.onchange = () => input.files[0] && importNovaFile(input.files[0])
  input.click()
}

function pickImage(replaceId) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    if (replaceId && getNode(replaceId)) {
      const src = await readFileAsDataUrl(file)
      const ref = hashString(src)
      Nova.doc.assets[ref] = src
      getNode(replaceId).image.ref = ref
      getNode(replaceId).image.assetId = ''
      commit()
      refresh()
      return
    }
    importImageFile(file)
  }
  input.click()
}

//--//Docs//--
function normalizeDoc(doc) {
  const out = Object.assign(newDoc(), doc)
  out.settings = Object.assign(newDoc().settings, doc.settings || {})
  out.assets = doc.assets || {}
  out.nodes = doc.nodes || {}
  out.styles = doc.styles || []
  out.comments = doc.comments || []
  if (!doc.pages || !doc.pages.length) {
    const page = { id: uid(), name: 'Page 1', roots: (doc.roots || []).slice() }
    out.pages = [page]
    out.pageId = page.id
  }
  linkPage(out)
  const saved = Nova.doc
  Nova.doc = { nodes: {} }
  for (const n of Object.values(out.nodes)) upgradeNode(n)
  Nova.doc = saved
  return out
}

function upgradeNode(n) {
  const fresh = makeNode(n.type)
  for (const key of Object.keys(fresh)) {
    if (n[key] === undefined) n[key] = fresh[key]
    else if (fresh[key] && typeof fresh[key] === 'object' && !Array.isArray(fresh[key]) && n[key] && typeof n[key] === 'object') n[key] = Object.assign({}, fresh[key], n[key])
  }
}

function loadDoc(doc) {
  Nova.doc = normalizeDoc(doc)
  Nova.sel = []
  Nova.liveRoots = new Set()
  Nova.els.forEach(el => el.remove())
  Nova.els.clear()
  resetHistory()
  refresh()
  renderPages()
  zoomToFit()
  document.getElementById('doc-name').value = Nova.doc.name
  setSaveState('Saved')
}

//--//Autosave//--
let autosaveTimer = null

function scheduleAutosave() {
  setSaveState('Saving…')
  clearTimeout(autosaveTimer)
  autosaveTimer = setTimeout(async () => {
    try {
      await saveCurrentFile()
      setSaveState('Saved')
    } catch (err) {
      setSaveState('Not saved, use Save local copy')
    }
  }, 700)
}

function setSaveState(text) {
  const el = document.getElementById('save-state')
  if (el) el.textContent = text
}

//--//Toasts//--
function toast(text, bad) {
  const t = document.createElement('div')
  t.className = 'toast' + (bad ? ' bad' : '')
  t.textContent = text
  document.getElementById('toasts').appendChild(t)
  setTimeout(() => t.classList.add('out'), 2800)
  setTimeout(() => t.remove(), 3200)
}
