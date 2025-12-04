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
    }
}

async function stop_motor(){
    if(connected){
        window.serialAPI.sendToSerial("S0\n");
    }
}

async function set_to_horario(){
    if(connected){
        window.serialAPI.sendToSerial("D0\n");
    }
}

async function set_to_antihorario(){
    if(connected){
        window.serialAPI.sendToSerial("D1\n");
    }
}

async function set_to_simple(){
    if(connected){
        window.serialAPI.sendToSerial("M1\n");
    }
}
async function set_to_doble(){
    if(connected){
        window.serialAPI.sendToSerial("M2\n");
    }
}

async function set_to_medio_paso(){
    if(connected){
        window.serialAPI.sendToSerial("M3\n");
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
});


