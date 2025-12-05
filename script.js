let connected = false;
let voltageRandomInterval = null;

let selectedDirection = 'CW\n';
let selectedStepMode = 'M1\n'; 
let selectedRPM = 'R10\n';

async function loadComPorts() {
  const ports = await window.serialAPI.listPorts();
  const select = document.getElementById("com-select");

  select.innerHTML = "";
  ports.forEach(p => {
    const option = document.createElement("option");
    option.value = p.path;
    option.textContent = `${p.path} - ${p.manufacturer}`;
    select.appendChild(option);
  });
}

loadComPorts();

async function connect() {
  const com = document.getElementById("com-select").value;
  const res = await window.serialAPI.connect(com, 115200);

  if (res.ok) {
    connected = true;
    console.log("Conectado a", com);
    document.getElementById("dot-connection").style.backgroundColor = "green";
    document.getElementById("status-connection").textContent = "Conectado";
  } else {
    console.error("Error:", res.error);
  }
}

async function disconnect() {
  const res = await window.serialAPI.disconnect();

  if (res.ok) {
    connected = false;
    console.log("Desconectado");
    document.getElementById("dot-connection").style.backgroundColor = "red";
    document.getElementById("status-connection").textContent = "Desconectado";
  } else {
    console.error(res.error);
  }
}

window.serialAPI.onData((data) => {
  console.log("Datos recibidos:", data);
    registerLog(data);
});

function registerLog(message) {
  // --- Añadir nueva línea ---
  const register = document.querySelector(".log-area-placeholder");
  const line = document.createElement("div");
  line.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  register.appendChild(line);

  // --- Límite de líneas ---
  const MAX_LINES = 60; // cambia según tu UI

  while (register.children.length > MAX_LINES) {
    register.removeChild(register.firstElementChild);
  }

  // --- Auto scroll hacia abajo ---
  register.scrollTop = register.scrollHeight;
}

async function start_motor(){
    if(connected){
        window.serialAPI.sendToSerial("S1\n");
        window.serialAPI.sendToSerial(selectedDirection);
        window.serialAPI.sendToSerial(selectedStepMode);
        window.serialAPI.sendToSerial(selectedRPM);
        setMotorRunning(true);
        startRandomVoltageSimulation();
    }
}

async function stop_motor(){
    if(connected){
        window.serialAPI.sendToSerial("S0\n");
        setMotorRunning(false);
        stopRandomVoltageSimulation();
    }
}

async function set_to_horario(){
    if(connected){
        selectedDirection = "D1\n";
        window.serialAPI.sendToSerial("D1\n");
        setMotorDirection('CW');
    }
}

async function set_to_antihorario(){
    if(connected){
        selectedDirection = "D0\n";
        window.serialAPI.sendToSerial(selectedDirection);
        setMotorDirection('CCW');
    }
}

async function set_to_simple(){
    if(connected){
        selectedStepMode = "M1\n";
        window.serialAPI.sendToSerial(selectedStepMode);
        setMotorMode('SIMPLE');
    }
}
async function set_to_doble(){
    if(connected){
        selectedStepMode = "M2\n";
        window.serialAPI.sendToSerial(selectedStepMode);
        setMotorMode('DOUBLE');
    }
}

async function set_to_medio_paso(){
    if(connected){
        selectedStepMode = "M3\n";
        window.serialAPI.sendToSerial(selectedStepMode);
        setMotorMode('HALF');
    }
}

const slider = document.getElementById("rpm-slider");
const display = document.getElementById("rpm-value");

slider.addEventListener("input", () => {
display.textContent = slider.value;
});

// Enviar al ESP32 vía Serial
slider.addEventListener("change", () => {
    const rpm = slider.value;
    selectedRPM = `R${rpm}\n`;
    window.serialAPI.sendToSerial(selectedRPM);
    setMotorRPM(rpm);
});

function cambiarModo(value) {
    console.log("Modo cambiado a:", value);
    if (value === "horario") {
        set_to_horario();
    } else if (value === "antihorario") {
        set_to_antihorario();
    } else if (value === "simple") {
        set_to_simple();
    } else if (value === "medio") {
        set_to_medio_paso();
    } else if (value === "doble") {
        set_to_doble();
    }
}

const motorViz = {
    currentAngle: 0,      // in degrees, 0–360
    direction: 'CW',      // 'CW' or 'CCW'
    stepMode: 'HALF',     // 'SIMPLE' | 'DOUBLE' | 'HALF'
    rpm: 10,              // logical RPM value
    isRunning: false,
    lastTimestamp: null,
    vizSpeedScale: 0.15    // <--- FACTOR ÚNICO DE ESCALA VISUAL
  };

  const needleEl = document.querySelector('.gauge-needle');
  const angleEl = document.getElementById('gauge-angle');
  const modeEl = document.getElementById('gauge-mode');
  const rpmEl = document.getElementById('gauge-rpm');

  function getStepsPerRevolution() {
    if (motorViz.stepMode === 'HALF') return 1024;
    return 512;
  }

  function getDegreesPerStep() {
    return 360 / getStepsPerRevolution();
  }

function updateLabels() {
  angleEl.textContent = `${motorViz.displayAngle.toFixed(1)}°`;
  
  const modeText = motorViz.stepMode === 'SIMPLE' ? 'Simple step' : 
                   motorViz.stepMode === 'DOUBLE' ? 'Double step' : 'Half step';
  const dirText = motorViz.direction === 'CW' ? 'CW' : 'CCW';
  
  modeEl.textContent = `${modeText} · ${dirText}`;
  rpmEl.textContent = `RPM: ${motorViz.rpm}`;
}

 function drawNeedle() {
  // Cuantizar el ángulo acumulado a pasos
  const stepDeg = getDegreesPerStep();
  const quantizedAngle = Math.round(motorViz.currentAngle / stepDeg) * stepDeg;
  
  // Aplicar rotación con el ángulo cuantizado (sin normalizar para evitar saltos)
  needleEl.style.transform = `translateX(-50%) rotate(${quantizedAngle}deg)`;
  
  // Calcular ángulo de display normalizado (0-360°)
  motorViz.displayAngle = ((quantizedAngle % 360) + 360) % 360;
  
  updateLabels();
    updateIndicatorsAngle(motorViz.displayAngle);

}

  function motorAnimationLoop(timestamp) {
  if (!motorViz.lastTimestamp) motorViz.lastTimestamp = timestamp;
  const dt = timestamp - motorViz.lastTimestamp; // ms
  motorViz.lastTimestamp = timestamp;

  if (motorViz.isRunning && motorViz.rpm > 0) {
    // Calcular RPM efectivo con el factor de escala visual
    const revPerMin = motorViz.rpm * motorViz.vizSpeedScale;
    const revPerMs = revPerMin / 60000; // rev/ms
    const directionSign = (motorViz.direction === 'CW') ? 1 : -1;
    
    // Acumular el cambio de ángulo SIN cuantizar
    // Esto permite que movimientos pequeños se sumen hasta formar un paso visible
    const deltaAngle = directionSign * (revPerMs * 360 * dt);
    motorViz.currentAngle += deltaAngle;
    
    // NO normalizamos currentAngle aquí para evitar saltos en 360°
    // La cuantización a pasos se hace en drawNeedle()
  }

  drawNeedle();
  requestAnimationFrame(motorAnimationLoop);
}

  requestAnimationFrame(motorAnimationLoop);

  // === Public API ===
  function setMotorDirection(dir) {
    motorViz.direction = (dir === 'CCW') ? 'CCW' : 'CW';
    updateLabels();
  }

  function setMotorMode(mode) {
    const upper = mode.toUpperCase();
    if (['SIMPLE', 'DOUBLE', 'HALF'].includes(upper)) {
      motorViz.stepMode = upper;
      updateLabels();
    }
  }

  function setMotorRPM(value) {
    const v = Number(value);
    if (!isNaN(v) && v > 0) {
      motorViz.rpm = v;
      updateLabels();
    }
  }

  function setMotorRunning(isRunning) {
    motorViz.isRunning = !!isRunning;
  }

  function resetMotorGauge() {
  motorViz.currentAngle = 0;
  motorViz.lastTimestamp = null;  // limpia el tiempo previo
  drawNeedle();                   // actualiza visualmente
}


  // === Voltage chart state ===
  const voltageChart = {
    canvas: null,
    ctx: null,
    data: [],          // array of { t: timestamp_ms, v: voltage }
    maxPoints: 60,     // how many points to display (e.g. last 60 samples)
    minVoltage: 0,
    maxVoltage: 6,
    samplingIntervalMs: 500 // random value every 500 ms (for now)
  };

  function initVoltageChart() {
    voltageChart.canvas = document.getElementById('voltage-canvas');
    if (!voltageChart.canvas) return;

    // Proper canvas size
    const rect = voltageChart.canvas.getBoundingClientRect();
    voltageChart.canvas.width = rect.width;
    voltageChart.canvas.height = rect.height;

    voltageChart.ctx = voltageChart.canvas.getContext('2d');

    // Start with some dummy data
    const now = Date.now();
    for (let i = 0; i < voltageChart.maxPoints; i++) {
      voltageChart.data.push({
        t: now - (voltageChart.maxPoints - i) * voltageChart.samplingIntervalMs,
        v: 5.0
      });
    }

    drawVoltageChart();
    
  }

  // Call this when you have a new real voltage value
  function updateVoltageChart(newVoltage) {
    const now = Date.now();
    voltageChart.data.push({ t: now, v: newVoltage });

    if (voltageChart.data.length > voltageChart.maxPoints) {
      voltageChart.data.shift();
    }

    const currentEl = document.getElementById('voltage-current');
    const lastUpdateEl = document.getElementById('voltage-last-update');

    if (currentEl) {
      currentEl.textContent = `Voltage: ${newVoltage.toFixed(2)} V`;
    }
    if (lastUpdateEl) {
      lastUpdateEl.textContent =
        `Last update: ${new Date().toLocaleTimeString()}`;
    }

    drawVoltageChart();

  updateIndicatorsVoltage(newVoltage);

  }

  function drawVoltageChart() {
    const ctx = voltageChart.ctx;
    const canvas = voltageChart.canvas;
    if (!ctx || !canvas) return;

    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = '#f9fafc';
    ctx.fillRect(0, 0, w, h);

    // Draw grid
    drawVoltageGrid(ctx, w, h);

    if (voltageChart.data.length === 0) return;

    // Determine X/Y scaling
    const data = voltageChart.data;
    const tMin = data[0].t;
    const tMax = data[data.length - 1].t;
    const tRange = Math.max(tMax - tMin, 1);

    const vMin = voltageChart.minVoltage;
    const vMax = voltageChart.maxVoltage;
    const vRange = Math.max(vMax - vMin, 0.1);

    // Line style
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1976d2';
    ctx.beginPath();

    data.forEach((p, i) => {
      const x = ((p.t - tMin) / tRange) * (w - 30) + 15; // small margin
      const y = h - ((p.v - vMin) / vRange) * (h - 20) - 10;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.stroke();
  }

  function drawVoltageGrid(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = '#d0d4e0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    // Horizontal grid lines (0V, 2V, 4V, 6V)
    const steps = 3;
    for (let i = 0; i <= steps; i++) {
      const y = h - (i / steps) * (h - 20) - 10;
      ctx.beginPath();
      ctx.moveTo(10, y);
      ctx.lineTo(w - 10, y);
      ctx.stroke();
    }

    ctx.restore();
  }

  // === For now: random voltage simulation ===
  function startRandomVoltageSimulation() {
  if (voltageRandomInterval) return; // ya está corriendo

  voltageRandomInterval = setInterval(() => {
    const base = 5.0;
    const noise = (Math.random() - 0.5) * 0.3; // ±0.15 V
    const v = Math.max(
      voltageChart.minVoltage,
      Math.min(voltageChart.maxVoltage, base + noise)
    );

    updateVoltageChart(v);
  }, voltageChart.samplingIntervalMs);
}

function stopRandomVoltageSimulation() {
  if (voltageRandomInterval) {
    clearInterval(voltageRandomInterval);
    voltageRandomInterval = null;
  }
}


  // Initialize when DOM is ready
  document.addEventListener('DOMContentLoaded', () => {
    initVoltageChart();
      startMotorDataLogTimer();
    });


  function updateIndicatorsAngle(angleDeg) {
  const el = document.getElementById('indicator-angle');
  if (!el) return;
  el.textContent = `${angleDeg.toFixed(1)}°`;
}

function updateIndicatorsVoltage(voltage) {
  const vEl = document.getElementById('indicator-voltage');
  const aEl = document.getElementById('indicator-alarm');
  if (!vEl || !aEl) return;

  vEl.textContent = `${voltage.toFixed(2)} V`;


  const threshold = 5.0;

 lastVoltageValue = voltage; // << guardar último voltaje

  aEl.classList.remove('indicator-normal', 'indicator-overvoltage');

  if (voltage > threshold) {
    lastAlarmState = 'SOBRE-VOLTAJE'; // << guardar último estado
    aEl.textContent = lastAlarmState;
    aEl.classList.add('indicator-overvoltage');
  } else {
    lastAlarmState = 'NORMAL';
    aEl.textContent = lastAlarmState;
    aEl.classList.add('indicator-normal');
  }
}

const motorDataLog = {
  rows: [],                 // aquí guardamos los registros
  samplingIntervalMs: 1000, // 1 segundo
  timerId: null
};

// para compartir últimos valores de voltaje/alarma
let lastVoltageValue = 5.0;
let lastAlarmState = 'NORMAL';


function startMotorDataLogTimer() {
  if (motorDataLog.timerId) return;

  motorDataLog.timerId = setInterval(() => {
    // Solo registrar si el motor está corriendo
    if (!motorViz || !motorViz.isRunning) return;

    const userInput = document.getElementById('registro-usuario');
    const dateInput = document.getElementById('registro-fecha');

    const user = userInput?.value || 'Operador';
    const date = dateInput?.value || new Date().toISOString().slice(0, 10);
    const now = new Date();
    const timeStr = now.toLocaleTimeString();

    const dirStr = motorViz.direction === 'CCW' ? 'CCW' : 'CW';
    const posDeg = motorViz.displayAngle || 0;
    const volt = lastVoltageValue || 0;
    const alarm = lastAlarmState || 'NORMAL';

    const row = {
      user,
      date,
      time: timeStr,
      dir: dirStr,
      position: posDeg,
      voltage: volt,
      alarm
    };

    motorDataLog.rows.push(row);
    appendDataLogRow(row);
  }, motorDataLog.samplingIntervalMs);
}

function appendDataLogRow(row) {
  const tbody = document.getElementById('data-log-body');
  const emptyMsg = document.getElementById('data-log-empty');
  if (!tbody) return;

  if (emptyMsg) {
    emptyMsg.style.display = 'none';
  }

  const tr = document.createElement('tr');

  tr.innerHTML = `
    <td>${row.user}</td>
    <td>${row.date}</td>
    <td>${row.time}</td>
    <td>${row.dir}</td>
    <td>${row.position.toFixed(1)}°</td>
    <td>${row.voltage.toFixed(2)} V</td>
    <td>${row.alarm}</td>
  `;

  tbody.appendChild(tr);
}

async function saveDataLogToFile() {
  if (!motorDataLog.rows.length) {
    return;
  }

  try {
    const result = await window.dataAPI.appendDataLog(motorDataLog.rows);
    if (result.ok) {
      console.log('Datos guardados en motor_data_log.txt');
      motorDataLog.rows = [];
      document.getElementById('data-log-body').innerHTML = '';
      document.getElementById('data-log-empty').style.display = 'flex';
    } else {
      console.error('Error al guardar datos:', result.error || 'desconocido');
    }
  } catch (err) {
    console.error(err);
    alert('Error al guardar datos.');
  }
}

function applyManualMotorAngle() {
  const input = document.getElementById('manual-angle-input');
  if (!input) return;

  const angle = Number(input.value);

  if (isNaN(angle)) {

    return;
  }

  // Solo permitir cuando el motor está detenido
  if (motorViz && motorViz.isRunning) {

    return;
  }



  // Actualizar estado del "motor" en la app
  motorViz.currentAngle = angle;
  motorViz.lastTimestamp = null; // resetea el tiempo para la animación

  // Actualizar visualmente
  drawNeedle();               // mueve la aguja



}
