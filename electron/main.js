import { app, BrowserWindow, Menu } from 'electron'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
let chemistryServiceProcess
let isQuitting = false

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

async function waitForChemistryService(timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs

  while (Date.now() < deadline) {
    try {
      const response = await fetch('http://127.0.0.1:8000/health')
      if (response.ok) {
        const health = await response.json()
        if (health.rdkit_available) return true
        console.error('The local chemistry service responded, but RDKit is unavailable.')
        return false
      }
    } catch {
      await delay(300)
    }
  }

  return false
}

async function startBundledChemistryService() {
  if (!app.isPackaged) return

  if (await waitForChemistryService(500)) return

  const executableName = process.platform === 'win32' ? 'chemistry-service.exe' : 'chemistry-service'
  const executable = path.join(process.resourcesPath, 'chemistry-service', executableName)
  if (!existsSync(executable)) {
    console.error(`Bundled chemistry service is missing: ${executable}`)
    return
  }

  chemistryServiceProcess = spawn(executable, [], {
    cwd: path.dirname(executable),
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  chemistryServiceProcess.stdout.on('data', (data) => {
    console.log(`[chemistry-service] ${data.toString().trimEnd()}`)
  })
  chemistryServiceProcess.stderr.on('data', (data) => {
    console.error(`[chemistry-service] ${data.toString().trimEnd()}`)
  })
  chemistryServiceProcess.on('error', (error) => {
    console.error('Unable to start the bundled chemistry service:', error)
  })
  chemistryServiceProcess.on('exit', (code, signal) => {
    if (!isQuitting) {
      console.error(`Bundled chemistry service exited (code=${code}, signal=${signal}).`)
    }
  })

  if (!(await waitForChemistryService())) {
    console.error('The bundled chemistry service did not become ready. See the service logs above.')
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1460,
    height: 930,
    minWidth: 1100,
    minHeight: 760,
    backgroundColor: '#f3f5f8',
    title: 'ChemStudio',
    ...(process.platform === 'win32' ? { icon: path.join(__dirname, 'icon.ico') } : {}),
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  if (app.isPackaged) {
    void window.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'))
  } else {
    void window.loadURL('http://localhost:5173')
  }
}

function sendCommand(command) {
  BrowserWindow.getFocusedWindow()?.webContents.send('app-command', command)
}

function installApplicationMenu() {
  const template = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'File',
      submenu: [
        { label: 'New Structure', accelerator: 'CmdOrCtrl+N', click: () => sendCommand('new') },
        { type: 'separator' },
        { label: 'Export Molecule…', accelerator: 'CmdOrCtrl+Shift+E', click: () => sendCommand('export') },
        { type: 'separator' },
        process.platform === 'darwin' ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        { label: 'Delete Selected Atom', accelerator: 'Backspace', click: () => sendCommand('delete') },
      ],
    },
    {
      label: 'Structure',
      submenu: [
        { label: 'Duplicate Structure', accelerator: 'CmdOrCtrl+D', click: () => sendCommand('duplicate') },
        { label: 'Check Structure', accelerator: 'CmdOrCtrl+Shift+R', click: () => sendCommand('validate') },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'window', submenu: [{ role: 'minimize' }, { role: 'zoom' }] },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

app.whenReady().then(() => {
  installApplicationMenu()
  createWindow()
  void startBundledChemistryService()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  isQuitting = true
  chemistryServiceProcess?.kill()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
