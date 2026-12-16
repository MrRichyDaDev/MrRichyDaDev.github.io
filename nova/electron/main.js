//--//Services//--
const { app, BrowserWindow, shell, Menu, dialog } = require('electron')
const path = require('path')
const bridge = require('../bridge/server')

//--//Window//--
let win = null

function createWindow(port) {
  win = new BrowserWindow({
    width: 1500,
    height: 920,
    minWidth: 900,
    minHeight: 560,
    backgroundColor: '#000000',
    title: 'Nova',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, spellcheck: false },
  })
  win.loadURL(`http://127.0.0.1:${port}/`)
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
  win.on('closed', () => (win = null))
}

//--//Start//--
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    const port = await bridge.start()
    if (bridge.state.status === 'blocked') {
      dialog.showErrorBox('Nova', `Port ${port} is being used by another program, so Nova cannot talk to Roblox Studio. Close that program and open Nova again.`)
      app.quit()
      return
    }
    createWindow(port)
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow(port)
    })
  })
  app.on('window-all-closed', () => app.quit())
}
