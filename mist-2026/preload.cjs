const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mistDesktop', {
  getSettings: () => ipcRenderer.invoke('mist:settings'),
  listFiles: () => ipcRenderer.invoke('mist:list-files'),
  pickFolder: () => ipcRenderer.invoke('mist:pick-folder'),
  removeFolder: (folder) => ipcRenderer.invoke('mist:remove-folder', folder),
  saveSettings: (patch) => ipcRenderer.invoke('mist:save-settings', patch),
  togglePin: (filePath) => ipcRenderer.invoke('mist:toggle-pin', filePath),
  createFolder: (name) => ipcRenderer.invoke('mist:create-folder', name),
  openApp: (appId) => ipcRenderer.invoke('mist:open-app', appId),
  createDocument: (appId) => ipcRenderer.invoke('mist:create-document', appId),
  openFile: (filePath) => ipcRenderer.invoke('mist:open-file', filePath),
  saveFile: (filePath, content, title) => ipcRenderer.invoke('mist:save-file', filePath, content, title),
  windowAction: (action) => ipcRenderer.invoke('mist:window-action', action),
  onCreateDocument: (callback) => ipcRenderer.on('mist:create-document', (_event, data) => callback(data)),
  onOpenDocument: (callback) => ipcRenderer.on('mist:open-document', (_event, data) => callback(data)),
});
