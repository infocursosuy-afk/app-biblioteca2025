// ===========================================
// MÓDULO AMB – Observaciones (independiente)
// ===========================================
const AMB = (() => {
  let OBS = [];
  let CHANGED = false;

  // MODIFICACIÓN: La función cargar ahora devuelve una Promesa para que sepamos cuándo termina.
  function cargar(f, log) {
    if (!f) return Promise.reject(log.bad("Seleccioná observaciones.csv"));
    
    return f.text().then(txt => { // Retornamos la promesa de f.text()
      const lines = txt.split(/\r?\n/).filter(Boolean);
      OBS = lines.slice(1).map(l => {
        const p = l.split(",");
        return {
          usuarioSistema: p[0] || "",
          fecha: p[1] || "",
          nombre: p[2] || "",
          nro: parseInt(p[3] || "0", 10) || 0,
          texto: p.slice(4).join(",") || ""
        };
      });
      log.ok(`observaciones.csv cargado (${OBS.length} registros). ¡Listo para trabajar!`);
      CHANGED = false; 
    }).catch(e => {
        log.bad("Error leyendo el CSV de observaciones.");
        console.error(e);
        return Promise.reject(e);
    });
  }

  function ver(nombre, log) {
    const lista = OBS.filter(o => o.nombre.toLowerCase().includes(nombre.toLowerCase()));
    if (!lista.length) return log.warn("No hay observaciones para ese estudiante.");
    lista.forEach(o => log.info(`#${o.nro} | ${o.nombre} | ${o.texto} (${o.usuarioSistema} - ${o.fecha})`));
  }

  function agregar(nombre, texto, user, log) {
    // Aseguramos que la numeración funcione con el array actual
    const nro = OBS.filter(o => o.nombre.toLowerCase() === nombre.toLowerCase()).length + 1;
    OBS.push({ usuarioSistema: user, fecha: new Date().toLocaleString("es-UY"), nombre, nro, texto });
    CHANGED = true;
    log.ok(`Observación #${nro} agregada para ${nombre}.`);
  }

  function modificar(nombre, nro, texto, log) {
    const i = OBS.findIndex(o => o.nombre === nombre && o.nro === nro);
    if (i < 0) return log.bad("No se encontró esa observación.");
    OBS[i].texto = texto;
    OBS[i].fecha = new Date().toLocaleString("es-UY");
    CHANGED = true;
    log.ok("Observación modificada.");
  }

  function eliminar(nombre, nro, log) {
    const i = OBS.findIndex(o => o.nombre === nombre && o.nro === nro);
    if (i < 0) return log.bad("No se encontró la observación.");
    OBS.splice(i, 1);
    CHANGED = true;
    log.ok(`Observación #${nro} eliminada de ${nombre}.`);
  }

  function eliminarTodas(nombre, log) {
    const antes = OBS.length;
    OBS = OBS.filter(o => o.nombre !== nombre);
    CHANGED = true;
    log.ok(`Eliminadas ${antes - OBS.length} observaciones de ${nombre}.`);
  }

  function exportar(log) {
    const lines = ['UsuarioSistema,Fecha,NombreApellido,NroObservacion,Observacion'];
    OBS.forEach(o => {
      const esc = s => `"${String(s).replace(/"/g, '""')}"`;
      lines.push([esc(o.usuarioSistema), esc(o.fecha), esc(o.nombre), o.nro, esc(o.texto)].join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `observaciones_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    log.ok("Observaciones exportadas.");
    CHANGED = false;
  }

  return { cargar, ver, agregar, modificar, eliminar, eliminarTodas, exportar, get CHANGED() { return CHANGED; } };
})();