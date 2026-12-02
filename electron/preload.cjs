const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('agNative', {
  quit: () => ipcRenderer.send('ag-quit'),
  setFullscreen: (on) => ipcRenderer.send('ag-fullscreen', on),
  isApp: true,
});
