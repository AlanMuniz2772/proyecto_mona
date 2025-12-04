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
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js')
    },
    autoHideMenuBar: true, 
    frame: true,
  })

  win.maximize();     
  win.show();

  win.loadFile('index.html')
}

app.whenReady().then(() => {
  createWindow()
})

ipcMain.handle('list-serial-ports', async () => {
  const ports = await SerialPort.list();

  // devolver solo puertos COM útiles
  return ports.map(p => ({
    path: p.path,           // "COM3"
    manufacturer: p.manufacturer || ""
  }));
});


/* ============================================================
   2) CONECTAR A UN PUERTO COM
   ============================================================ */
ipcMain.handle('connect-port', async (event, { com, baudRate }) => {
  if (port && port.isOpen) {
    port.close();
  }

  try {
    port = new SerialPort({
      path: com,
      baudRate: baudRate,
      autoOpen: false
    });

    await new Promise((resolve, reject) => {
      port.open(err => err ? reject(err) : resolve());
    });

    port.on('data', data => {
      renderer.send('serial-data', data.toString());
    });

    return { ok: true };

  } catch (err) {
    return { ok: false, error: err.message };
  }
});


/* ============================================================
   3) DESCONECTAR DEL PUERTO COM
   ============================================================ */
ipcMain.handle('disconnect-port', () => {
  if (port && port.isOpen) {
    port.close();
    return { ok: true };
  }
  return { ok: false, error: "No hay puerto conectado" };
});

ipcMain.on('send-to-serial', (event, data) => {
  console.log("Enviando a serial:", data);
  if (port && port.isOpen) {
    port.write(data);
  }
});

ipcMain.on('renderer-ready', (event) => {
  renderer = event.sender;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
