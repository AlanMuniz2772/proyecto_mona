const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  sendToSerial: (msg) => ipcRenderer.send('send-to-serial', msg),
  onSerialData: (callback) => ipcRenderer.on('serial-data', (event, data) => callback(data))
});

ipcRenderer.send('renderer-ready');
