const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('serialAPI', {
  listPorts: () => ipcRenderer.invoke('list-serial-ports'),
  connect: (com, baud) => ipcRenderer.invoke('connect-port', { com, baudRate: baud }),
  disconnect: () => ipcRenderer.invoke('disconnect-port'),
  onData: callback => ipcRenderer.on('serial-data', (_, data) => callback(data)),
  sendToSerial: (data) => ipcRenderer.send('send-to-serial', data)
});

contextBridge.exposeInMainWorld('dataAPI', {
  appendDataLog: (rows) => ipcRenderer.invoke('append-data-log', rows)
});

ipcRenderer.send('renderer-ready');
