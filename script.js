let connected = false;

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
        setMotorRunning(true);
    }
}

async function stop_motor(){
    if(connected){
        window.serialAPI.sendToSerial("S0\n");
        setMotorRunning(false);
    }
}

async function set_to_horario(){
    if(connected){
        window.serialAPI.sendToSerial("D1\n");
        setMotorDirection('CW');
    }
}

async function set_to_antihorario(){
    if(connected){
        window.serialAPI.sendToSerial("D0\n");
        setMotorDirection('CCW');
    }
}

async function set_to_simple(){
    if(connected){
        window.serialAPI.sendToSerial("M1\n");
        setMotorMode('SIMPLE');
    }
}
async function set_to_doble(){
    if(connected){
        window.serialAPI.sendToSerial("M2\n");
        setMotorMode('DOUBLE');
    }
}

async function set_to_medio_paso(){
    if(connected){
        window.serialAPI.sendToSerial("M3\n");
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
    // Esto lo reemplazas con tu función real de serial
    window.serialAPI.sendToSerial(`R${rpm}\n`);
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
