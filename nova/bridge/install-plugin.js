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

const dir = pluginsDir()
fs.mkdirSync(dir, { recursive: true })
fs.copyFileSync(source, path.join(dir, 'NovaBridge.lua'))
console.log('Installed the Nova plugin to ' + dir + '. Restart Roblox Studio if it is open.')
