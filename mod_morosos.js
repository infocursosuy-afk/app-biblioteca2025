// ===========================================
// MÓDULO MOROSOS – gestión de préstamos Excel
// ===========================================
const Morosos = (() => {
  let LOANS = [];
  // Registro de acciones (consultas y emails enviados)
  let ACTIONS_LOG = []; 

  const isMoroso = (r) => parseInt(r.retard || 0) >= 1;
  
  // Función auxiliar para registrar acciones
  const logAction = (type, details) => {
    ACTIONS_LOG.push({ 
      timestamp: new Date().toLocaleString("es-UY"), 
      type, 
      ...details 
    });
  };

  async function cargarExcel(f, log) {
    if (!f) return log.bad("Seleccioná el archivo Excel (.xls/.xlsx)");
    try {
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
      const head = aoa[0].map(h => String(h || "").trim());
      const idxRetard = head.findIndex(h => h.toLowerCase().includes("retard"));
      if (idxRetard === -1) return log.bad("No se encontró la columna 'retard'.");

      const pos = (name) => head.findIndex(h => h.toLowerCase().includes(name));
      LOANS = aoa.slice(1)
        .filter(r => r.some(c => String(c).trim() !== ""))
        .map(r => ({
          idUser: r[pos("id_empr")],
          nom: r[pos("empr_nom")],
          ape: r[pos("empr_prenom")],
          mail: r[pos("empr_mail")],
          titulo: r[pos("tit")],
          retard: r[idxRetard]
        }));

      log.ok(`Excel cargado (${LOANS.length} registros).`);
      const mor = LOANS.filter(isMoroso).length;
      log.warn(`Morosos detectados: ${mor}`);
      // Limpiar log de acciones al cargar nuevos datos
      ACTIONS_LOG = []; 
    } catch (e) {
      console.error(e);
      log.bad("Error leyendo el Excel.");
    }
  }

  function consultar(q, log) {
    if (!LOANS.length) return log.bad("Cargá el Excel primero.");
    const s = String(q).toLowerCase();
    const res = LOANS.filter(x =>
      String(x.idUser).toLowerCase() === s ||
      (`${x.nom} ${x.ape}`.toLowerCase().includes(s))
    );
    if (!res.length) {
      log.warn("No se encontró ningún estudiante.");
      logAction("Consulta", { query: q, status: "No encontrado" }); 
      return;
    }
    res.forEach(r => {
      const estado = isMoroso(r) ? "⚠ ADEUDA" : "✔ OK";
      log.info(`ID:${r.idUser} | ${r.nom} ${r.ape} | ${r.titulo} | ${estado}`);
    });
    logAction("Consulta", { query: q, status: "Éxito", count: res.length }); 
  }

  async function enviarUno(q, log, sendFn, user) {
    if (!LOANS.length) return log.bad("Cargá el Excel primero.");
    const s = q.toLowerCase().trim();
    const u = LOANS.find(x =>
      String(x.idUser).toLowerCase() === s ||
      (`${x.nom} ${x.ape}`.toLowerCase().includes(s))
    );
    if (!u) {
      logAction("Email-Individual", { query: q, status: "No encontrado" }); 
      return log.warn(`No se encontró "${q}".`);
    }
    if (!isMoroso(u)) {
      logAction("Email-Individual", { recipient: `${u.nom} ${u.ape}`, status: "No moroso" });
      return log.info(`${u.nom} ${u.ape} no figura como moroso.`);
    }

    const cuerpo = `Montevideo, ${new Date().toLocaleDateString('es-UY')}

Estimado/a ${u.nom} ${u.ape}:
Tiene ejemplares adeudados:
- ${u.titulo}

Le solicitamos regularizar la devolución a la brevedad.

Atentamente,
Biblioteca Académica INET
biblioteca.academica.inet@gmail.com`;

    log.info(`Enviando correo a ${u.nom} ${u.ape}...`);
    // El sendFn (sendEmail en main.js) ahora devuelve true/false
    const success = await sendFn(u.mail, `Aviso de adeudo de libros – ${u.nom}`, cuerpo, { usuario: `${u.nom} ${u.ape}` });

    if (success) {
      log.ok(`Correo enviado a ${u.nom} ${u.ape}.`);
      logAction("Email-Individual", { recipient: `${u.nom} ${u.ape}`, mail: u.mail, status: "Enviado" }); 
    } else {
      log.bad(`Error al enviar correo a ${u.nom} ${u.ape}.`);
      logAction("Email-Individual", { recipient: `${u.nom} ${u.ape}`, mail: u.mail, status: "Fallido" });
    }
  }

  async function enviarTodos(log, sendFn) {
    if (!LOANS.length) return log.bad("Cargá el Excel primero.");
    const mor = LOANS.filter(isMoroso);
    if (!mor.length) return log.info("No hay morosos a notificar.");
    log.ok(`Iniciando envío a ${mor.length} morosos…`);
    
    for (const u of mor) {
      const cuerpo = `Montevideo, ${new Date().toLocaleDateString('es-UY')}

Estimado/a ${u.nom} ${u.ape}:
Tiene ejemplares adeudados:
- ${u.titulo}

Atentamente,
Biblioteca Académica INET`;
      // El sendFn (sendEmail en main.js) ahora devuelve true/false
      const success = await sendFn(u.mail, `Aviso de adeudo – ${u.nom}`, cuerpo, { usuario: `${u.nom} ${u.ape}` });
      
      if (success) {
        logAction("Email-Masivo", { recipient: `${u.nom} ${u.ape}`, mail: u.mail, status: "Enviado" });
      } else {
        log.bad(`Error al enviar correo a ${u.nom} ${u.ape}.`);
        logAction("Email-Masivo", { recipient: `${u.nom} ${u.ape}`, mail: u.mail, status: "Fallido" });
      }
      
      await new Promise(r => setTimeout(r, 200));
    }
    log.ok("Proceso de envíos finalizado.");
  }

  function reporte(log, user) {
    const mor = LOANS.filter(isMoroso);
    const lines = [];
    lines.push("Biblioteca INET - Reporte de Morosos");
    lines.push(`Fecha: ${new Date().toLocaleString("es-UY")}`);
    lines.push(`Usuario: ${user}`);
    lines.push("==============================================");
    lines.push(`TOTALES: Registros cargados: ${LOANS.length} | Morosos: ${mor.length} | Acciones registradas: ${ACTIONS_LOG.length}`);

    // Sección: Registro de acciones (consultas y emails)
    lines.push("\n================ REGISTRO DE ACCIONES ================");
    if (ACTIONS_LOG.length === 0) {
      lines.push("No se registraron consultas ni envíos de email desde la última carga del Excel.");
    } else {
      ACTIONS_LOG.forEach(a => {
        let line = `[${a.timestamp}] [${a.type}] `;
        if (a.type.includes("Consulta")) {
          line += `Búsqueda: "${a.query}" -> Estado: ${a.status} (${a.count || 0} resultados)`;
        } else if (a.type.includes("Email")) {
          line += `Destinatario: ${a.recipient} (${a.mail}) -> Estado: ${a.status}`;
        }
        lines.push(line);
      });
    }

    // Sección: Listado de Morosos
    lines.push("\n================ LISTADO DE MOROSOS ================");
    if (mor.length === 0) {
      lines.push("No hay morosos registrados en el último Excel cargado.");
    } else {
      mor.forEach((r, i) => lines.push(`${i+1}. ID:${r.idUser} | ${r.nom} ${r.ape} | Título: ${r.titulo}`));
    }
    lines.push("==============================================");


    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `reporte-morosos-${user}-${(new Date()).toISOString().slice(0,10)}.txt`;
    a.click();
    log.ok("Reporte TXT generado.");
  }

  return { cargarExcel, consultar, enviarUno, enviarTodos, reporte };
})();