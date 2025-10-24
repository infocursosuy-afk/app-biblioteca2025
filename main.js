/* ==========================================================
   SISTEMA DE GESTIÓN ACADÉMICA – INET – Taller 2 – 2025
   Versión v3.4 – Login + Consola interactiva funcional
   ========================================================== */

document.addEventListener("DOMContentLoaded", () => {

  /* === CONFIGURACIÓN EMAILJS === */
  const EMAILJS_SERVICE_ID = "service_l5m3777";
  const EMAILJS_TEMPLATE_ID = "template_e1f0cci";
  const EMAILJS_PUBLIC_KEY  = "fUXvWibDV7qhssGRP";

  /* === DOM === */
  const consola = document.getElementById("console");
  const viewLogin = document.getElementById("view-login");
  const viewApp = document.getElementById("view-app");

  /* === FUNCIONES DE CONSOLA === */
  const logHTML = (color, msg) => {
    const line = document.createElement("div");
    line.innerHTML = `<span style="color:${color}">${msg}</span>`;
    consola.appendChild(line);
    consola.scrollTop = consola.scrollHeight;
  };
  const ok   = (m) => logHTML("#22c55e", "✔ " + m);
  const bad  = (m) => logHTML("#ef4444", "✖ " + m);
  const warn = (m) => logHTML("#f59e0b", "⚠ " + m);
  const info = (m) => logHTML("#93c5fd", m);

  /* === ESTADO GLOBAL === */
  let USERS = [];
  let CURRENT = null;

  /* ==========================================================
     LOGIN Y USERS
     ========================================================== */
  function parseUsersCSV(raw) {
    raw = raw.replace(/^\uFEFF/, "").trim();
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) return [];
    const header = lines[0].toLowerCase();
    const hasHeader = header.includes("user") && header.includes("pass");
    const start = hasHeader ? 1 : 0;
    const out = [];
    for (let i = start; i < lines.length; i++) {
      const cols = lines[i].split(",").map(c => c.trim());
      if (cols.length < 2) continue;
      out.push({
        user: cols[0].toLowerCase(),
        pass: cols[1].trim(), 
        name: cols[2] || cols[0],
        role: "Usuario"
      });
    }
    return out;
  }

  // Cargar users.csv
  document.getElementById("btn-users-local").addEventListener("click", async () => {
    const f = document.getElementById("users-file").files?.[0];
    if (!f) return bad("Seleccioná users.csv");
    const txt = await f.text();
    USERS = parseUsersCSV(txt);
    if (!USERS.length) return bad("No se detectaron usuarios válidos.");
    ok(`users.csv cargado (${USERS.length} usuarios).`);
  });

  // Iniciar sesión
  document.getElementById("btn-login").addEventListener("click", () => {
    const u = document.getElementById("in-user").value.trim().toLowerCase();
    const p = document.getElementById("in-pass").value.trim();
    if (!USERS.length) return bad("Primero cargá users.csv.");
    const hit = USERS.find(x => x.user === u && x.pass === p);
    if (!hit) return bad("Usuario o contraseña incorrectos.");

    CURRENT = hit;
    ok(`Sesión iniciada por ${hit.name}.`);
    document.getElementById("msg-login-ok").classList.remove("hidden");

    // Ocultar login y mostrar aplicación
    viewLogin.classList.add("hidden");
    viewApp.classList.remove("hidden");
    document.getElementById("whoami").textContent = `${hit.name} (${hit.role})`;

    mostrarMenuPrincipal();
  });

  /* ==========================================================
     CONSOLA INTERACTIVA
     ========================================================== */
  function esperarEntrada(handler) {
    const prev = document.querySelector("#console input");
    if (prev) prev.remove();

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "👉 Ingrese número de opción y presione Enter...";
    input.style.width = "100%";
    input.style.marginTop = "10px";
    input.style.padding = "8px";
    input.style.background = "#0a0f1e";
    input.style.color = "#00ffcc";
    input.style.border = "1px solid #3b82f6";
    input.style.borderRadius = "8px";
    input.style.fontFamily = "ui-monospace, Menlo, Consolas";
    input.style.outline = "none";

    consola.appendChild(input);
    consola.scrollTop = consola.scrollHeight;
    input.focus();

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        const val = input.value.trim();
        if (!val) return;
        logHTML("#93c5fd", `> ${val}`);
        input.disabled = true;
        input.remove();
        handler(val);
      }
    });
  }

  /* ==========================================================
     MENÚ PRINCIPAL
     ========================================================== */
  function mostrarMenuPrincipal() {
    consola.innerHTML = "";
    info("===============================================");
    info("SISTEMA DE GESTIÓN ACADÉMICA – v3.4 – INET – 2025");
    info(`Usuario: ${CURRENT?.name || "-"} -- Rol: ${CURRENT?.role || "-"}`);
    info("===============================================");
    info("1. Enviar correos a todos los morosos");
    info("2. Enviar correo a un estudiante (ID o Nombre)");
    info("3. Consultar por estudiante (ID o Nombre)");
    info("4. Generar reporte TXT de morosos");
    info("5. Sistema de observaciones (AMB)");
    info("0. Cerrar sesión / Exportar observaciones");
    info("===============================================");

    esperarEntrada(menuPrincipalHandler);
  }

  /* ==========================================================
     AUXILIARES MOROSOS
     ========================================================== */
  const sendEmail = async (to, subject, body, data) => {
    const templateParams = {
      from_name: "Biblioteca INET",
      from_email: "biblioteca.academica.inet@gmail.com", 
      to_email: to,
      subject: subject,
      message: body,
      user_name: data.usuario
    };
    
    try {
      await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
      return true;
    } catch (error) {
      console.error("Error al enviar email con EmailJS:", error);
      return false;
    }
  };

  function handleEnviarTodosMorosos() {
    info("⚙ Iniciando envío masivo de correos a morosos...");
    Morosos.enviarTodos({ ok, bad, warn, info }, sendEmail)
        .then(() => setTimeout(() => mostrarMenuPrincipal(), 1500));
  }

  function handleEnviarUnoMoroso() {
    info("📧 Ingrese ID o Nombre/Apellido del estudiante para enviar un aviso:");
    esperarEntrada(q => {
      Morosos.enviarUno(q, { ok, bad, warn, info }, sendEmail, CURRENT.name)
        .then(() => setTimeout(() => mostrarMenuPrincipal(), 1500));
    });
  }
  
  function handleConsultarMoroso() {
    info("🔍 Ingrese ID o Nombre/Apellido del estudiante a consultar:");
    esperarEntrada(q => {
      Morosos.consultar(q, { ok, bad, warn, info });
      setTimeout(() => mostrarMenuPrincipal(), 1500);
    });
  }

  /* ==========================================================
     HANDLER DEL MENÚ PRINCIPAL
     ========================================================== */
  function menuPrincipalHandler(op) {
    switch (String(op).trim()) {
      case "1": handleEnviarTodosMorosos(); return; 
      case "2": handleEnviarUnoMoroso(); return;
      case "3": handleConsultarMoroso(); return;
      case "4": 
        Morosos.reporte({ ok, bad, warn, info }, CURRENT.name);
        break;
      case "5": mostrarMenuAMB(); return;
      case "0": cerrarSesion(); return;
      default: warn("Opción no válida.");
    }

    setTimeout(() => mostrarMenuPrincipal(), 1500);
  }

  /* ==========================================================
     AUXILIARES AMB
     ========================================================== */
  function handleVerObs() {
    info("📖 Ingrese el Nombre/Apellido del estudiante:");
    esperarEntrada(nombre => {
      AMB.ver(nombre, { ok, bad, warn, info });
      mostrarMenuAMB(false); 
    });
  }

  function handleAgregarObs() {
    info("✏️ Ingrese el Nombre/Apellido del estudiante para agregar observación:");
    esperarEntrada(nombre => {
      if (!nombre) return mostrarMenuAMB();
      info(`📝 Ingrese el texto de la observación para ${nombre}:`);
      esperarEntrada(texto => {
        if (!texto) return mostrarMenuAMB();
        AMB.agregar(nombre, texto, CURRENT.name, { ok, bad, warn, info });
        setTimeout(() => mostrarMenuAMB(), 1500);
      });
    });
  }

  function handleModificarObs() {
    info("🔄 Ingrese el Nombre/Apellido del estudiante a modificar:");
    esperarEntrada(nombre => {
      if (!nombre) return mostrarMenuAMB();
      info(`🔢 Ingrese el NÚMERO de observación a modificar para ${nombre}:`);
      esperarEntrada(nro => {
        const nroInt = parseInt(nro);
        if (isNaN(nroInt)) return warn("Número de observación inválido.");
        info(`📝 Ingrese el NUEVO texto de la observación #${nroInt}:`);
        esperarEntrada(texto => {
          if (!texto) return mostrarMenuAMB();
          AMB.modificar(nombre, nroInt, texto, { ok, bad, warn, info });
          setTimeout(() => mostrarMenuAMB(), 1500);
        });
      });
    });
  }

  function handleEliminarObs() {
    info("🗑️ Ingrese el Nombre/Apellido del estudiante para eliminar una observación:");
    esperarEntrada(nombre => {
      if (!nombre) return mostrarMenuAMB();
      info(`🔢 Ingrese el NÚMERO de observación a eliminar de ${nombre}:`);
      esperarEntrada(nro => {
        const nroInt = parseInt(nro);
        if (isNaN(nroInt)) return warn("Número de observación inválido.");
        AMB.eliminar(nombre, nroInt, { ok, bad, warn, info });
        setTimeout(() => mostrarMenuAMB(), 1500);
      });
    });
  }

  function handleEliminarTodasObs() {
    info("⚠️ Ingrese el Nombre/Apellido del estudiante para ELIMINAR TODAS sus observaciones:");
    esperarEntrada(nombre => {
      if (!nombre) return mostrarMenuAMB();
      AMB.eliminarTodas(nombre, { ok, bad, warn, info });
      setTimeout(() => mostrarMenuAMB(), 1500);
    });
  }

  /* ==========================================================
     AMB (SISTEMA DE OBSERVACIONES)
     ========================================================== */
  function mostrarMenuAMB(clear = true) { 
    if (clear) {
        consola.innerHTML = "";
    }
    info("===== SISTEMA AMB – Observaciones =====");
    info("1. Ver observaciones de un estudiante");
    info("2. Agregar nueva observación");
    info("3. Modificar una observación");
    info("4. Eliminar una observación");
    info("5. Eliminar todas las observaciones");
    info("6. Exportar observaciones a CSV");
    info("0. Volver al menú principal");

    esperarEntrada(menuAMBHandler);
  }

  function menuAMBHandler(op) {
    switch (String(op).trim()) {
      case "1": handleVerObs(); return; 
      case "2": handleAgregarObs(); return;
      case "3": handleModificarObs(); return;
      case "4": handleEliminarObs(); return;
      case "5": handleEliminarTodasObs(); return;
      case "6": AMB.exportar({ ok, bad, warn, info }); break;
      case "0":
        mostrarMenuPrincipal();
        return;
      default:
        warn("Opción no válida en AMB.");
    }
    setTimeout(() => mostrarMenuAMB(), 1000); 
  }

  /* ==========================================================
     CERRAR SESIÓN
     ========================================================== */
  function finalizarCierre() {
    CURRENT = null;
    viewApp.classList.add("hidden");
    viewLogin.classList.remove("hidden");
    ok("Sesión cerrada correctamente.");
  }
  
  function cerrarSesion() {
    // CAMBIO: Accedemos directamente a AMB.CHANGED
    if (typeof AMB !== 'undefined' && AMB.CHANGED) {
      warn("⚠ ¡Hay observaciones nuevas o modificadas sin exportar!");
      const shouldExport = confirm("¿Desea exportar las observaciones antes de cerrar sesión?");
      
      if (shouldExport) {
        AMB.exportar({ ok, bad, warn, info });
        setTimeout(() => finalizarCierre(), 1000); 
        return;
      }
    }
    
    finalizarCierre();
  }

  /* ==========================================================
     CONEXIÓN DE BOTONES DE CARGA DE DATOS
     ========================================================== */
  document.getElementById("btn-cargar-xlsx").addEventListener("click", () => {
    const f = document.getElementById("file-xlsx").files?.[0];
    Morosos.cargarExcel(f, { ok, bad, warn, info });
  });

  document.getElementById("obs-load").addEventListener("click", () => {
    const f = document.getElementById("obs-file").files?.[0];
    AMB.cargar(f, { ok, bad, warn, info });
  });

  document.getElementById("btn-clear-console").addEventListener("click", () => {
    consola.innerHTML = "";
    info("Consola despejada.");
    mostrarMenuPrincipal(); 
  });

  document.getElementById("btn-logout").addEventListener("click", cerrarSesion);

  /* ==========================================================
     INICIO
     ========================================================== */
  info("🟦 Sistema listo. Cargá users.csv e iniciá sesión.");

});