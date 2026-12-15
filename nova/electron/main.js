//--//Services//--
const { app, BrowserWindow, shell, Menu } = require('electron')
const path = require('path')
const bridge = require('../bridge/server')

//--//Window//--
function createWindow(port) {
  const win = new BrowserWindow({
    width: 1500,
    height: 920,
    minWidth: 900,
    minHeight: 560,
    backgroundColor: '#1e1e22',
    title: 'Nova',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, spellcheck: false },
  })
  win.loadURL(`http://127.0.0.1:${port}/`)
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

//--//Start//--
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null)
  const port = await bridge.start()
  createWindow(port)
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(port)
  })
})

app.on('window-all-closed', () => app.quit())
