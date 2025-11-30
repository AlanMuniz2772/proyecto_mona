const { app, BrowserWindow, ipcMain } = require('electron/main')
const path = require('path')
const { SerialPort } = require('serialport');

let port;
let renderer;

try {
  require('electron-reload')(__dirname, {

  });
} catch (err) {
  console.log('electron-reload not loaded in production');
}


const createWindow = () => {
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js')
    }
  })

  win.loadFile('index.html')
}

app.whenReady().then(() => {
  createWindow()

  // Aquí abres el puerto (ajusta el path y baudRate)
  port = new SerialPort({
    path: 'COM9',     // o '/dev/ttyUSB0'
    baudRate: 115200
  });

  port.on('open', () => {
    console.log('Serial port opened');
  });

  port.on('data', (data) => {
    console.log('Data from ESP32:', data.toString());
    // Mandar datos al renderer
    if (renderer) {
      renderer.send('serial-data', data.toString());
    } else {
      console.warn('Renderer not ready to receive serial data');
    }
  });
})

// Recibir datos desde el renderer para enviarlos al ESP32
ipcMain.on('send-to-serial', (event, msg) => {
  if (port && port.isOpen) {
    port.write(msg + '\n');
  }
});

ipcMain.on('renderer-ready', (event) => {
  renderer = event.sender;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
