const { app, BrowserWindow, ipcMain } = require('electron/main')
const path = require('path')
const { SerialPort } = require('serialport');
const fs = require('fs');


let port;
let renderer;

// try {
//   require('electron-reload')(__dirname, {

//   });
// } catch (err) {
//   console.log('electron-reload not loaded in production');
// }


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

ipcMain.handle('append-data-log', async (event, rows) => {
  try {
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: 'No hay filas para guardar.' };
    }

    const filePath = "motor_data_log.txt";

    // Si el archivo no existe, escribimos encabezado
    let text = '';
    if (!fs.existsSync(filePath)) {
      const now = new Date();
      text += `REPORTE DE MOTOR\n`;
      text += `USUARIO  FECHA       HORA       DIR  POSICION(°)  VOLTAJE(V)  ALARMA\n`;
    }

    // Añadimos las filas nuevas
    rows.forEach(r => {
      text += `${(r.user || 'Operador').padEnd(8)} `;
      text += `${(r.date || '').padEnd(10)} `;
      text += `${(r.time || '').padEnd(10)} `;
      text += `${(r.dir || '').padEnd(3)} `;
      text += `${(Math.round(r.position) + '°').padEnd(10)} `;
      text += `${(r.voltage?.toFixed?.(2) || '0.00').padEnd(9)} `;
      text += `${(r.alarm || '')}\n`;
    });

    await fs.promises.appendFile(filePath, text, { encoding: 'utf8' });

    return { ok: true, path: filePath };
  } catch (err) {
    console.error('Error appending data log:', err);
    return { ok: false, error: err.message };
  }
});

ipcMain.on('renderer-ready', (event) => {
  renderer = event.sender;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
