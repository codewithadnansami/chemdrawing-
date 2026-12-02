import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('chemStudio', {
  version: '0.1.0',
  getPlatform: () => process.platform,
  onCommand: (callback) => {
    const listener = (_event, command) => callback(command)
    ipcRenderer.on('app-command', listener)
    return () => ipcRenderer.removeListener('app-command', listener)
  },
})
