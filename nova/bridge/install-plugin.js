//--//Config//--
const fs = require('fs')
const path = require('path')
const os = require('os')

const source = path.join(__dirname, '..', 'studio-plugin', 'NovaBridge.lua')

//--//Install//--
function pluginsDir() {
  if (process.platform === 'win32') return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Roblox', 'Plugins')
  return path.join(os.homedir(), 'Documents', 'Roblox', 'Plugins')
}

try {
  const dir = pluginsDir()
  fs.mkdirSync(dir, { recursive: true })
  const target = path.join(dir, 'NovaBridge.lua')
  const same = fs.existsSync(target) && fs.readFileSync(target, 'utf8') === fs.readFileSync(source, 'utf8')
  if (!same) fs.copyFileSync(source, target)
  console.log(same ? 'The Studio plugin is already up to date.' : 'Installed the Nova plugin to ' + dir + '. Restart Roblox Studio if it is open.')
} catch (err) {
  console.error('Could not install the Studio plugin: ' + err.message)
  console.error('You can copy studio-plugin/NovaBridge.lua into your Roblox Plugins folder by hand.')
  process.exitCode = 1
}
