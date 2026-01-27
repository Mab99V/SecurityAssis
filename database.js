const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const dbPath = path.resolve('./asistencia.db');

const db = new sqlite3.Database(dbPath);

// Función para limpiar QR
function limpiarQR(qr) {
  if (!qr) return '';
  // Eliminar comillas, caracteres no imprimibles, espacios al inicio/final, y convertir a mayúsculas
  return qr.toString()
    .replace(/['"]/g, '') // Eliminar comillas
    .replace(/[\r\n\t]/g, '') // Eliminar saltos de línea y tabs
    .replace(/[^\x20-\x7E]/g, '') // Eliminar caracteres no ASCII imprimibles
    .trim() // Eliminar espacios al inicio y final
    .toUpperCase(); // Convertir a mayúsculas
}

// Función para calcular minutos entre dos horas (HH:MM)
function calcularMinutosDiferencia(hora1, hora2) {
  const [h1, m1] = hora1.split(':').map(Number);
  const [h2, m2] = hora2.split(':').map(Number);
  const minutos1 = h1 * 60 + m1;
  const minutos2 = h2 * 60 + m2;
  return minutos2 - minutos1;
}

// Función para calcular retardo en minutos y estado de tolerancia
function calcularRetardo(horaEntradaReal, horaEntradaEsperada, toleranciaMinutos) {
  const minutosReal = calcularMinutosDiferencia('00:00', horaEntradaReal);
  const minutosEsperada = calcularMinutosDiferencia('00:00', horaEntradaEsperada);
  const minutosLimite = minutosEsperada + toleranciaMinutos;
  
  // Si llega antes de la hora esperada, no hay retardo
  if (minutosReal < minutosEsperada) {
    return { minutosRetardo: 0, enTolerancia: false, antesDeHora: true };
  }
  
  // Si llega después del límite de tolerancia, hay retardo
  if (minutosReal > minutosLimite) {
    return { minutosRetardo: minutosReal - minutosLimite, enTolerancia: false, antesDeHora: false };
  }
  
  // Si llega entre la hora esperada y el límite de tolerancia, está en tolerancia
  if (minutosReal >= minutosEsperada && minutosReal <= minutosLimite) {
    return { minutosRetardo: 0, enTolerancia: true, antesDeHora: false };
  }
  
  return { minutosRetardo: 0, enTolerancia: false, antesDeHora: false };
}

// Función para calcular horas extra o tiempo faltante en minutos
function calcularHorasExtra(horaSalidaReal, horaSalidaEsperada) {
  const minutosReal = calcularMinutosDiferencia('00:00', horaSalidaReal);
  const minutosEsperada = calcularMinutosDiferencia('00:00', horaSalidaEsperada);
  return minutosReal - minutosEsperada; // Positivo = horas extra, Negativo = salió antes
}

// Inicializar base de datos
function inicializarBaseDeDatos(callback) {
  db.serialize(() => {
    // Tabla de empleados
    db.run(`CREATE TABLE IF NOT EXISTS empleados (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      apellido TEXT NOT NULL,
      area TEXT NOT NULL,
      qr_asignado TEXT UNIQUE NOT NULL,
      hora_entrada_esperada TEXT DEFAULT '09:00',
      hora_salida_esperada TEXT DEFAULT '17:00',
      tolerancia_minutos INTEGER DEFAULT 10,
      foto_path TEXT
    )`);
    
    // Agregar columna de foto si no existe (migración)
    db.run(`ALTER TABLE empleados ADD COLUMN foto_path TEXT`, (err) => {
      // Ignorar error si la columna ya existe
    });

    // Tabla de asistencia (permite múltiples registros por día para horarios con comida)
    db.run(`CREATE TABLE IF NOT EXISTS asistencia (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleado_id INTEGER NOT NULL,
      fecha TEXT NOT NULL,
      hora_entrada TEXT NOT NULL,
      hora_salida TEXT,
      minutos_retardo INTEGER DEFAULT 0,
      minutos_extra INTEGER DEFAULT 0,
      tipo_registro TEXT DEFAULT 'normal',
      FOREIGN KEY(empleado_id) REFERENCES empleados(id) ON DELETE CASCADE
    )`);
    
    // Agregar columna tipo_registro si no existe (migración)
    // tipo_registro puede ser: 'entrada_inicial', 'salida_comida', 'entrada_comida', 'salida_final'
    db.run(`ALTER TABLE asistencia ADD COLUMN tipo_registro TEXT DEFAULT 'normal'`, () => {});
    
    // Agregar columnas de horario si no existen (migración)
    db.run(`ALTER TABLE empleados ADD COLUMN hora_entrada_esperada TEXT DEFAULT '09:00'`, () => {});
    db.run(`ALTER TABLE empleados ADD COLUMN hora_salida_esperada TEXT DEFAULT '17:00'`, () => {});
    db.run(`ALTER TABLE empleados ADD COLUMN tolerancia_minutos INTEGER DEFAULT 10`, () => {});
    
    // Agregar columnas de cálculo si no existen (migración)
    db.run(`ALTER TABLE asistencia ADD COLUMN minutos_retardo INTEGER DEFAULT 0`, () => {});
    db.run(`ALTER TABLE asistencia ADD COLUMN minutos_extra INTEGER DEFAULT 0`, () => {});
    
    // Actualizar horarios de empleados existentes que no tengan valores
    db.run(`UPDATE empleados SET hora_entrada_esperada = '09:00', hora_salida_esperada = '17:00', tolerancia_minutos = 10 
            WHERE hora_entrada_esperada IS NULL OR hora_salida_esperada IS NULL OR tolerancia_minutos IS NULL`, () => {});

    // Tabla de horarios (para múltiples horarios: mañana, tarde, noche, etc.)
    db.run(`CREATE TABLE IF NOT EXISTS horarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL UNIQUE,
      hora_entrada TEXT NOT NULL,
      hora_salida TEXT NOT NULL,
      tolerancia_minutos INTEGER DEFAULT 10,
      descripcion TEXT,
      activo INTEGER DEFAULT 1,
      tiene_comida INTEGER DEFAULT 0,
      hora_salida_comida TEXT,
      hora_entrada_comida TEXT
    )`);
    
    // Agregar columnas de comida si no existen (migración)
    db.run(`ALTER TABLE horarios ADD COLUMN tiene_comida INTEGER DEFAULT 0`, () => {});
    db.run(`ALTER TABLE horarios ADD COLUMN hora_salida_comida TEXT`, () => {});
    db.run(`ALTER TABLE horarios ADD COLUMN hora_entrada_comida TEXT`, () => {});

    // Tabla de asignaciones de turnos (rotación semanal/mensual)
    db.run(`CREATE TABLE IF NOT EXISTS asignaciones_turnos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      empleado_id INTEGER NOT NULL,
      horario_id INTEGER NOT NULL,
      fecha_inicio TEXT NOT NULL,
      fecha_fin TEXT,
      activo INTEGER DEFAULT 1,
      FOREIGN KEY(empleado_id) REFERENCES empleados(id) ON DELETE CASCADE,
      FOREIGN KEY(horario_id) REFERENCES horarios(id) ON DELETE CASCADE
    )`);

    // Índices para asignaciones
    db.run("CREATE INDEX IF NOT EXISTS idx_asignaciones_empleado ON asignaciones_turnos(empleado_id)");
    db.run("CREATE INDEX IF NOT EXISTS idx_asignaciones_fecha ON asignaciones_turnos(fecha_inicio, fecha_fin)");
    db.run("CREATE INDEX IF NOT EXISTS idx_asignaciones_activo ON asignaciones_turnos(activo)");

    // Tabla de días laborales
    db.run(`CREATE TABLE IF NOT EXISTS dias_laborales (
      fecha TEXT PRIMARY KEY,
      usuario_apertura TEXT NOT NULL,
      hora_apertura TEXT NOT NULL,
      usuario_cierre TEXT,
      hora_cierre TEXT,
      cerrado INTEGER DEFAULT 1
    )`);
    
    // Tabla de configuración del sistema
    db.run(`CREATE TABLE IF NOT EXISTS configuracion (
      clave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    )`);
    
    // Tabla de resúmenes de días cerrados (historial permanente)
    db.run(`CREATE TABLE IF NOT EXISTS resumenes_dias (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fecha TEXT NOT NULL UNIQUE,
      usuario_apertura TEXT NOT NULL,
      hora_apertura TEXT NOT NULL,
      usuario_cierre TEXT NOT NULL,
      hora_cierre TEXT NOT NULL,
      total_empleados INTEGER DEFAULT 0,
      total_registros INTEGER DEFAULT 0,
      registros_completos INTEGER DEFAULT 0,
      registros_pendientes INTEGER DEFAULT 0,
      total_retardos INTEGER DEFAULT 0,
      total_minutos_retardo INTEGER DEFAULT 0,
      total_minutos_extra INTEGER DEFAULT 0,
      total_minutos_antes INTEGER DEFAULT 0,
      fecha_creacion TEXT DEFAULT (datetime('now'))
    )`);
    
    // Índice para búsquedas por fecha
    db.run("CREATE INDEX IF NOT EXISTS idx_resumenes_dias_fecha ON resumenes_dias(fecha)");
    
    // Insertar valores por defecto de configuración si no existen
    db.run(`INSERT OR IGNORE INTO configuracion (clave, valor) VALUES 
      ('hora_inicio_automatico', '07:00'),
      ('hora_cierre_automatico', '03:00'),
      ('inicio_automatico_habilitado', '1'),
      ('cierre_automatico_habilitado', '1')`);
    
    // Actualizar las horas si ya existe la configuración
    db.run(`UPDATE configuracion SET valor = '07:00' WHERE clave = 'hora_inicio_automatico'`);
    db.run(`UPDATE configuracion SET valor = '03:00' WHERE clave = 'hora_cierre_automatico'`);

    // Índices
    db.run("CREATE INDEX IF NOT EXISTS idx_qr_asignado ON empleados(qr_asignado)");
    db.run("CREATE INDEX IF NOT EXISTS idx_asistencia_empleado ON asistencia(empleado_id)");
    db.run("CREATE INDEX IF NOT EXISTS idx_asistencia_fecha ON asistencia(fecha)");
    db.run("CREATE INDEX IF NOT EXISTS idx_dias_laborales_fecha ON dias_laborales(fecha)");

    // Insertar empleados de ejemplo (solo si la tabla está vacía)
    db.get("SELECT COUNT(*) as count FROM empleados", (err, row) => {
      if (err) return callback(err);
      if (row.count === 0) {
        const empleados = [];


        
        db.run("BEGIN TRANSACTION");
        const stmt = db.prepare("INSERT INTO empleados (nombre, apellido, area, qr_asignado, hora_entrada_esperada, hora_salida_esperada, tolerancia_minutos, foto_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
        empleados.forEach(emp => {
          // Soportar tanto 'qr' como 'barra' en los datos
          const codigoBarras = emp.barra || emp.qr || '';
          const qrLimpio = limpiarQR(codigoBarras);
          stmt.run(emp.nombre, emp.apellido, emp.area, qrLimpio, emp.horaEntrada || '09:00', emp.horaSalida || '17:00', emp.tolerancia || 10, null);
        });
        stmt.finalize(err => {
          if (err) db.run("ROLLBACK", () => callback(err));
          else db.run("COMMIT", callback);
        });
      } else {
        callback(null);
      }
    });
  });
}

// Función para obtener el horario de un empleado según la fecha
// Prioridad: 1) Asignación activa en asignaciones_turnos, 2) Horario por defecto del empleado
function obtenerHorarioEmpleadoPorFecha(empleadoId, fecha, callback) {
  // Primero buscar si hay una asignación activa para esta fecha
  db.get(
    `SELECT h.hora_entrada, h.hora_salida, h.tolerancia_minutos, h.tiene_comida, 
            h.hora_salida_comida, h.hora_entrada_comida, e.area
     FROM asignaciones_turnos a
     JOIN horarios h ON a.horario_id = h.id
     JOIN empleados e ON a.empleado_id = e.id
     WHERE a.empleado_id = ? 
       AND a.activo = 1
       AND h.activo = 1
       AND a.fecha_inicio <= ?
       AND (a.fecha_fin IS NULL OR a.fecha_fin >= ?)
     ORDER BY a.fecha_inicio DESC
     LIMIT 1`,
    [empleadoId, fecha, fecha],
    (err, asignacion) => {
      if (err) return callback(err);
      
      if (asignacion) {
        // Usar horario de la asignación activa
        return callback(null, {
          hora_entrada_esperada: asignacion.hora_entrada,
          hora_salida_esperada: asignacion.hora_salida,
          tolerancia_minutos: asignacion.tolerancia_minutos,
          tiene_comida: asignacion.tiene_comida || 0,
          hora_salida_comida: asignacion.hora_salida_comida,
          hora_entrada_comida: asignacion.hora_entrada_comida,
          area: asignacion.area
        });
      }
      
      // Si no hay asignación activa, usar el horario por defecto del empleado
      db.get(
        `SELECT hora_entrada_esperada, hora_salida_esperada, tolerancia_minutos, area 
         FROM empleados WHERE id = ?`,
        [empleadoId],
        (err, horario) => {
          if (err) return callback(err);
          if (!horario) {
            horario = { hora_entrada_esperada: '09:00', hora_salida_esperada: '17:00', tolerancia_minutos: 10, area: '', tiene_comida: 0 };
          } else {
            horario.tiene_comida = 0;
            horario.hora_salida_comida = null;
            horario.hora_entrada_comida = null;
          }
          callback(null, horario);
        }
      );
    }
  );
}

// Verificar estado del día
function verificarEstadoDia(fecha, callback) {
  db.get(
    `SELECT cerrado, usuario_apertura, hora_apertura 
     FROM dias_laborales WHERE fecha = ?`,
    [fecha],
    (err, row) => {
      if (err) return callback(err);
      callback(null, row || { cerrado: 1 });
    }
  );
}
function validarCredenciales(usuario, contraseña, callback) {
  // Credenciales fijas
  const USUARIO_VALIDO = "logistica";
  const CONTRASEÑA_VALIDA = "ilogi";
  
  const valido = (usuario === USUARIO_VALIDO && contraseña === CONTRASEÑA_VALIDA);
  callback(null, valido);
}

// Iniciar día laboral
function iniciarDia(usuario, callback) {
  const fecha = new Date().toISOString().split('T')[0];
  
  db.run(
    `INSERT OR REPLACE INTO dias_laborales 
     (fecha, usuario_apertura, hora_apertura, cerrado) 
     VALUES (?, ?, datetime('now'), 0)`,
    [fecha, usuario],
    function(err) {
      if (err) return callback(err);
      callback(null, { 
        success: true, 
        fecha,
        usuario,
        hora: new Date().toLocaleTimeString()
      });
    }
  );
}

// Cerrar día laboral
function cerrarDia(usuario, callback) {
  const fecha = new Date().toISOString().split('T')[0];
  const horaCierre = new Date().toLocaleTimeString('es-MX', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
  
  db.serialize(() => {
    db.run("BEGIN TRANSACTION");
    
    // 1. Obtener información del día antes de cerrarlo
    db.get(
      `SELECT usuario_apertura, hora_apertura FROM dias_laborales WHERE fecha = ?`,
      [fecha],
      (err, diaInfo) => {
        if (err) return db.run("ROLLBACK", () => callback(err));
        
        const usuarioApertura = diaInfo ? diaInfo.usuario_apertura : 'Sistema';
        const horaApertura = diaInfo ? diaInfo.hora_apertura : horaCierre;
        
        // 2. Cerrar el día
        db.run(
          `UPDATE dias_laborales 
           SET cerrado = 1, usuario_cierre = ?, hora_cierre = datetime('now')
           WHERE fecha = ?`,
          [usuario, fecha],
          (err) => {
            if (err) return db.run("ROLLBACK", () => callback(err));
            
            // 3. Obtener estadísticas detalladas
            db.all(
              `SELECT 
                  COUNT(DISTINCT a.empleado_id) as total_empleados,
                  COUNT(*) as total_registros,
                  SUM(CASE WHEN a.hora_salida IS NOT NULL THEN 1 ELSE 0 END) as completos,
                  SUM(CASE WHEN a.hora_salida IS NULL THEN 1 ELSE 0 END) as pendientes,
                  SUM(CASE WHEN a.minutos_retardo > 0 THEN 1 ELSE 0 END) as total_retardos,
                  SUM(COALESCE(a.minutos_retardo, 0)) as total_minutos_retardo,
                  SUM(CASE WHEN a.minutos_extra > 0 THEN COALESCE(a.minutos_extra, 0) ELSE 0 END) as total_minutos_extra,
                  SUM(CASE WHEN a.minutos_extra < 0 AND e.area NOT IN ('Operativo', 'Ayudante') THEN ABS(COALESCE(a.minutos_extra, 0)) ELSE 0 END) as total_minutos_antes
               FROM asistencia a
               JOIN empleados e ON a.empleado_id = e.id
               WHERE a.fecha = ?`,
              [fecha],
              (err, stats) => {
                if (err) return db.run("ROLLBACK", () => callback(err));
                
                const estadisticas = stats[0] || {
                  total_empleados: 0,
                  total_registros: 0,
                  completos: 0,
                  pendientes: 0,
                  total_retardos: 0,
                  total_minutos_retardo: 0,
                  total_minutos_extra: 0,
                  total_minutos_antes: 0
                };
                
                // 4. Guardar resumen en tabla de historial permanente
                db.run(
                  `INSERT OR REPLACE INTO resumenes_dias 
                   (fecha, usuario_apertura, hora_apertura, usuario_cierre, hora_cierre,
                    total_empleados, total_registros, registros_completos, registros_pendientes,
                    total_retardos, total_minutos_retardo, total_minutos_extra, total_minutos_antes)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [
                    fecha,
                    usuarioApertura,
                    horaApertura,
                    usuario,
                    horaCierre,
                    estadisticas.total_empleados,
                    estadisticas.total_registros,
                    estadisticas.completos,
                    estadisticas.pendientes,
                    estadisticas.total_retardos,
                    estadisticas.total_minutos_retardo,
                    estadisticas.total_minutos_extra,
                    estadisticas.total_minutos_antes
                  ],
                  (err) => {
                    if (err) {
                      console.error('[Cierre] Error guardando resumen en resumenes_dias:', err);
                      return db.run("ROLLBACK", () => callback(err));
                    }
                    
                    console.log('[Cierre] ✓ Resumen guardado en resumenes_dias:', {
                      fecha,
                      total_empleados: estadisticas.total_empleados,
                      total_registros: estadisticas.total_registros,
                      completos: estadisticas.completos,
                      pendientes: estadisticas.pendientes
                    });
                    
                    db.run("COMMIT", (err) => {
                      if (err) return callback(err);
                      console.log('[Cierre] ✓ Transacción completada. Histórico guardado permanentemente.');
                      callback(null, {
                        fecha,
                        usuario,
                        total: estadisticas.total_registros,
                        completos: estadisticas.completos,
                        pendientes: estadisticas.pendientes,
                        total_empleados: estadisticas.total_empleados,
                        total_retardos: estadisticas.total_retardos,
                        total_minutos_retardo: estadisticas.total_minutos_retardo,
                        total_minutos_extra: estadisticas.total_minutos_extra,
                        total_minutos_antes: estadisticas.total_minutos_antes
                      });
                    });
                  }
                );
              }
            );
          }
        );
      }
    );
  });
}

// Registrar asistencia
function registrarAsistencia(empleado, callback) {
  const ahora = new Date();
  const fecha = ahora.toISOString().split('T')[0];
  const hora = ahora.toLocaleTimeString('es-MX', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
  const horaSinSegundos = hora.substring(0, 5); // HH:MM sin segundos

  // Verificar estado del día primero
  verificarEstadoDia(fecha, (err, dia) => {
    if (err) {
      console.error('[DB] Error verificando estado del día:', err);
      return callback(err);
    }
    console.log('[DB] Estado del día:', dia);
    if (dia.cerrado) {
      console.log('[DB] Día cerrado, no se puede registrar asistencia');
      return callback(null, {
        error: "Día no iniciado o cerrado",
        detail: "Debe iniciar el día para registrar asistencias"
      });
    }
    console.log('[DB] Día abierto, procediendo a registrar asistencia');

    // Obtener horario del empleado según la fecha (prioridad: asignación activa > horario por defecto)
    obtenerHorarioEmpleadoPorFecha(empleado.id, fecha, (err, horario) => {
      if (err) return callback(err);
      if (!horario) {
        horario = { hora_entrada_esperada: '09:00', hora_salida_esperada: '17:00', tolerancia_minutos: 10, area: '' };
      }
      // Actualizar el área del empleado con la de la base de datos
      empleado.area = horario.area || empleado.area;
      
      const tieneComida = horario.tiene_comida === 1;
      const horaSalidaComida = horario.hora_salida_comida;
      const horaEntradaComida = horario.hora_entrada_comida;

      // Verificar registros existentes y determinar qué tipo de registro es
      db.all(
        `SELECT id, hora_entrada, hora_salida, tipo_registro
         FROM asistencia 
         WHERE empleado_id = ? AND fecha = ?
         ORDER BY hora_entrada`,
        [empleado.id, fecha],
        (err, registros) => {
          if (err) return callback(err);
          
          // Verificar duplicados muy recientes (últimos 30 segundos)
          if (registros.length > 0) {
            const ultimoRegistro = registros[registros.length - 1];
            const ultimaHora = ultimoRegistro.hora_salida || ultimoRegistro.hora_entrada;
            const [horaUltima, minUltima, segUltima] = ultimaHora.split(':').map(Number);
            const ahora = new Date();
            const ahoraSegundos = ahora.getHours() * 3600 + ahora.getMinutes() * 60 + ahora.getSeconds();
            const ultimaSegundos = horaUltima * 3600 + minUltima * 60 + segUltima;
            const diferenciaSegundos = ahoraSegundos - ultimaSegundos;
            const diferenciaReal = diferenciaSegundos < 0 ? diferenciaSegundos + 86400 : diferenciaSegundos;
            
            if (diferenciaReal < 30 && diferenciaReal >= 0) {
              return callback(null, {
                error: "Registro duplicado",
                detail: `Ya se registró hace ${Math.ceil(diferenciaReal)} segundos. Espere al menos 30 segundos antes de escanear nuevamente.`
              });
            }
          }
          
          // Determinar qué tipo de registro corresponde según los registros existentes y el horario
          let tipoRegistro = 'normal';
          let esEntrada = true;
          
          if (tieneComida && horaSalidaComida && horaEntradaComida) {
            // Horario con comida: puede tener 4 registros
            const registrosCompletos = registros.filter(r => r.hora_entrada && r.hora_salida);
            const registrosPendientes = registros.filter(r => r.hora_entrada && !r.hora_salida);
            
            if (registros.length === 0) {
              // Primer registro: entrada inicial
              tipoRegistro = 'entrada_inicial';
              esEntrada = true;
            } else if (registrosPendientes.length > 0) {
              // Hay una entrada sin salida: debe ser una salida
              const ultimoPendiente = registrosPendientes[registrosPendientes.length - 1];
              const horaUltimaEntrada = ultimoPendiente.hora_entrada;
              
              // Determinar si es salida a comer o salida final
              const [hEntrada, mEntrada] = horaUltimaEntrada.split(':').map(Number);
              const minutosEntrada = hEntrada * 60 + mEntrada;
              const [hSalidaComida, mSalidaComida] = horaSalidaComida.split(':').map(Number);
              const minutosSalidaComida = hSalidaComida * 60 + mSalidaComida;
              
              if (minutosEntrada < minutosSalidaComida) {
                // La última entrada fue antes de la hora de salida a comer: es salida a comer
                tipoRegistro = 'salida_comida';
              } else {
                // La última entrada fue después de la hora de entrada de comida: es salida final
                tipoRegistro = 'salida_final';
              }
              esEntrada = false;
            } else if (registrosCompletos.length === 1) {
              // Ya hay una entrada/salida completa: debe ser entrada después de comer
              tipoRegistro = 'entrada_comida';
              esEntrada = true;
            } else if (registrosCompletos.length === 2) {
              // Ya hay dos registros completos: debe ser salida final
              tipoRegistro = 'salida_final';
              esEntrada = false;
            } else if (registrosCompletos.length >= 3) {
              // Ya tiene todos los registros
              return callback(null, {
                error: "Registro completo",
                detail: "Ya tiene todos los registros del día (entrada, salida comida, entrada comida, salida final)"
              });
            }
          } else {
            // Horario sin comida: solo 2 registros (entrada/salida)
            if (registros.length === 0) {
              // Primer registro: entrada
              esEntrada = true;
            } else if (registros.length === 1 && !registros[0].hora_salida) {
              // Hay entrada sin salida: es salida
              esEntrada = false;
            } else if (registros.length >= 1 && registros.every(r => r.hora_entrada && r.hora_salida)) {
              // Ya tiene entrada y salida completas
              return callback(null, {
                error: "Registro completo",
                detail: "Ya tiene entrada y salida registradas"
              });
            }
          }
          
          // Procesar según si es entrada o salida
          if (esEntrada) {
            // REGISTRAR ENTRADA
            let minutosRetardo = 0;
            let horaEsperada = horario.hora_entrada_esperada;
            
            if (tipoRegistro === 'entrada_comida' && horaEntradaComida) {
              horaEsperada = horaEntradaComida;
            }
            
            const resultadoRetardo = calcularRetardo(horaSinSegundos, horaEsperada, horario.tolerancia_minutos);
            minutosRetardo = resultadoRetardo.minutosRetardo;
            
            db.run(
              `INSERT INTO asistencia (empleado_id, fecha, hora_entrada, minutos_retardo, tipo_registro) 
               VALUES (?, ?, ?, ?, ?)`,
              [empleado.id, fecha, hora, minutosRetardo, tipoRegistro],
              function(err) {
                if (err) return callback(err);
                
                let mensaje = '';
                if (tipoRegistro === 'entrada_inicial') {
                  mensaje = minutosRetardo > 0 
                    ? `Entrada registrada a las ${hora} (Retardo: ${minutosRetardo} min)`
                    : `Entrada registrada a las ${hora} - Acceso correcto`;
                } else if (tipoRegistro === 'entrada_comida') {
                  mensaje = minutosRetardo > 0
                    ? `Regreso de comida registrado a las ${hora} (Retardo: ${minutosRetardo} min)`
                    : `Regreso de comida registrado a las ${hora} - Correcto`;
                }
                
                callback(null, {
                  tipo: 'entrada',
                  empleado,
                  fecha,
                  hora,
                  minutosRetardo,
                  tipoRegistro,
                  mensaje
                });
              }
            );
          } else {
            // REGISTRAR SALIDA
            const esOperativo = horario.area && horario.area.toLowerCase() === 'operativo';
            const esAyudante = horario.area && horario.area.toLowerCase() === 'ayudante';
            const horarioIndefinido = esOperativo || esAyudante;
            
            let minutosExtra = 0;
            let saliendoFueraHorario = false;
            let horaEsperada = horario.hora_salida_esperada;
            
            if (tipoRegistro === 'salida_comida' && horaSalidaComida) {
              horaEsperada = horaSalidaComida;
            }
            
            if (!horarioIndefinido && tipoRegistro === 'salida_final') {
              minutosExtra = calcularHorasExtra(horaSinSegundos, horaEsperada);
              saliendoFueraHorario = minutosExtra > 0;
            }
            
            // Buscar el registro pendiente (sin salida) para actualizar
            const registroPendiente = registros.find(r => r.hora_entrada && !r.hora_salida);
            
            if (!registroPendiente) {
              return callback(null, {
                error: "Error de estado",
                detail: "No se encontró un registro pendiente para cerrar"
              });
            }
            
            db.run(
              `UPDATE asistencia 
               SET hora_salida = ?, minutos_extra = ?, tipo_registro = ?
               WHERE id = ?`,
              [hora, minutosExtra, tipoRegistro, registroPendiente.id],
              function(err) {
                if (err) return callback(err);
                
                let mensaje = '';
                if (tipoRegistro === 'salida_comida') {
                  mensaje = `Salida a comer registrada a las ${hora}`;
                } else if (tipoRegistro === 'salida_final') {
                  if (horarioIndefinido) {
                    mensaje = `Salida registrada a las ${hora}`;
                  } else if (minutosExtra > 0) {
                    mensaje = `Salida registrada a las ${hora} (Horas extra: ${minutosExtra} min) - Saliendo fuera de tu horario laboral`;
                  } else if (minutosExtra < 0) {
                    mensaje = `Salida registrada a las ${hora} (Salió ${Math.abs(minutosExtra)} min antes)`;
                  } else {
                    mensaje = `Salida registrada a las ${hora}`;
                  }
                }
                
                callback(null, {
                  tipo: 'salida',
                  empleado,
                  fecha,
                  hora,
                  minutosExtra,
                  saliendoFueraHorario,
                  tipoRegistro,
                  mensaje
                });
              }
            );
          }
        });
    });
  });
}

// Verificar QR y registrar asistencia
function verificarAsistencia(params, callback) {
  if (!params?.qr) {
    return callback(null, { error: "QR inválido", detail: "No se proporcionó código QR" });
  }

  const qrLimpio = limpiarQR(params.qr);
  
  // Log para debugging
  console.log('[DB] Código recibido:', params.qr);
  console.log('[DB] Código limpio:', qrLimpio);
  console.log('[DB] Buscando empleado con QR:', qrLimpio);
  
  // Función auxiliar para buscar empleado
  function buscarEmpleado(codigo, callbackBusqueda) {
    console.log('[DB] Buscando exactamente:', codigo);
    db.get(
      `SELECT id, nombre, apellido, area, qr_asignado, foto_path FROM empleados WHERE qr_asignado = ?`,
      [codigo],
      (err, row) => {
        if (err) {
          console.error('[DB] Error en búsqueda:', err);
          return callbackBusqueda(err);
        }
        if (row) {
          console.log('[DB] ✓ Encontrado:', row.nombre, row.apellido, 'con QR:', row.qr_asignado);
        } else {
          console.log('[DB] ✗ No encontrado con código:', codigo);
        }
        callbackBusqueda(err, row);
      }
    );
  }
  
  // Primero intentar con el código exacto (sin modificaciones)
  buscarEmpleado(qrLimpio, (err, empleado) => {
    if (err) {
      console.error('[DB] Error buscando empleado:', err);
      return callback(err);
    }
    
    if (empleado) {
      console.log('[DB] ✓ Empleado encontrado directamente:', empleado.nombre, empleado.apellido);
      return registrarAsistencia(empleado, callback);
    }
    
    // Si no se encuentra, intentar variaciones comunes de errores de escaneo
    // Muchos escáneres agregan un dígito de verificación o checksum al final
    // Intentar variaciones: sin último carácter, sin últimos 2 caracteres, etc.
    
    const variaciones = [];
    
    // 1. Intentar sin el último carácter (más común - dígito de verificación)
    if (qrLimpio.length > 3) {
      variaciones.push({
        codigo: qrLimpio.substring(0, qrLimpio.length - 1),
        descripcion: 'sin último carácter (dígito de verificación)'
      });
    }
    
    // 2. Si el código tiene patrón de letras + ceros + números, intentar variaciones específicas
    // Ejemplo: ADM000100 -> ADM00010
    const match = qrLimpio.match(/^([A-Z]+)(0*)(\d+)$/);
    if (match) {
      const prefijo = match[1]; // ADM
      const ceros = match[2]; // 000
      const numero = match[3]; // 100
      
      // Si el número termina en 0 y tiene más de 1 dígito, intentar sin el último 0
      if (numero.length > 1 && numero.endsWith('0')) {
        const numeroSinUltimo = numero.substring(0, numero.length - 1);
        const codigoSinUltimoCero = prefijo + ceros + numeroSinUltimo;
        variaciones.push({
          codigo: codigoSinUltimoCero,
          descripcion: 'sin último cero del número (patrón letras+ceros+números)'
        });
        console.log(`[DB] Código con patrón detectado: ${qrLimpio} -> ${codigoSinUltimoCero}`);
      }
      
      // Si el número tiene más de 2 dígitos, también intentar sin el último dígito
      if (numero.length > 2) {
        const numeroSinUltimo = numero.substring(0, numero.length - 1);
        const codigoSinUltimoDigito = prefijo + ceros + numeroSinUltimo;
        // Solo agregar si es diferente a la variación anterior
        if (codigoSinUltimoDigito !== variaciones[variaciones.length - 1]?.codigo) {
          variaciones.push({
            codigo: codigoSinUltimoDigito,
            descripcion: 'sin último dígito numérico'
          });
        }
      }
    }
    
    // 3. Intentar sin los últimos 2 caracteres (por si hay 2 caracteres de control)
    if (qrLimpio.length > 4) {
      const codigoSinUltimos2 = qrLimpio.substring(0, qrLimpio.length - 2);
      // Solo agregar si no está ya en las variaciones
      if (!variaciones.some(v => v.codigo === codigoSinUltimos2)) {
        variaciones.push({
          codigo: codigoSinUltimos2,
          descripcion: 'sin últimos 2 caracteres'
        });
      }
    }
    
    // Buscar en las variaciones de forma secuencial (no paralela) para encontrar la primera que funcione
    if (variaciones.length === 0) {
      return callback(null, { 
        error: "Empleado no encontrado", 
        detail: `QR no registrado: ${qrLimpio}. Verifique que el código de barras sea correcto.` 
      });
    }
    
    // Función recursiva para intentar variaciones secuencialmente
    function intentarVariacion(index) {
      if (index >= variaciones.length) {
        // Todas las variaciones fallaron
        return callback(null, { 
          error: "Empleado no encontrado", 
          detail: `QR no registrado: ${qrLimpio}. El código escaneado no coincide con ningún empleado registrado. Verifique que el código de barras sea correcto.` 
        });
      }
      
      const variacion = variaciones[index];
      console.log(`[DB] Intentando variación ${index + 1}/${variaciones.length}: ${variacion.descripcion} -> ${variacion.codigo}`);
      
      buscarEmpleado(variacion.codigo, (err2, empleado2) => {
        if (!err2 && empleado2) {
          console.log(`[DB] ✓ Empleado encontrado con variación (${variacion.descripcion}):`, empleado2.nombre, empleado2.apellido);
          return registrarAsistencia(empleado2, callback);
        }
        
        // Intentar siguiente variación
        intentarVariacion(index + 1);
      });
    }
    
    // Empezar a intentar variaciones
    intentarVariacion(0);
  });
}

// Obtener historial del día
function obtenerHistorialDia(fecha, callback) {
  db.all(
    `SELECT e.nombre, e.apellido, e.area, e.foto_path,
            a.hora_entrada, a.hora_salida,
            a.minutos_retardo, a.minutos_extra,
            a.tipo_registro,
            CASE WHEN a.hora_salida IS NULL THEN 'Pendiente' ELSE 'Completo' END as estado
     FROM asistencia a
     JOIN empleados e ON a.empleado_id = e.id
     WHERE a.fecha = ?
     ORDER BY a.hora_entrada DESC`,
    [fecha],
    (err, rows) => {
      if (err) return callback(err);
      callback(null, rows || []);
    }
  );
}

// Obtener todos los empleados
function obtenerEmpleados(callback) {
  db.all(
    `SELECT id, nombre, apellido, area, qr_asignado, 
            hora_entrada_esperada, hora_salida_esperada, tolerancia_minutos, foto_path
     FROM empleados
     ORDER BY nombre, apellido`,
    (err, rows) => {
      if (err) return callback(err);
      callback(null, rows || []);
    }
  );
}

// Obtener un empleado por ID
function obtenerEmpleadoPorId(id, callback) {
  db.get(
    `SELECT id, nombre, apellido, area, qr_asignado, 
            hora_entrada_esperada, hora_salida_esperada, tolerancia_minutos, foto_path
     FROM empleados
     WHERE id = ?`,
    [id],
    (err, row) => {
      if (err) return callback(err);
      callback(null, row);
    }
  );
}

// Obtener un empleado por código QR/barras
function obtenerEmpleadoPorQR(codigo, callback) {
  db.get(
    `SELECT id, nombre, apellido, area, qr_asignado, 
            hora_entrada_esperada, hora_salida_esperada, tolerancia_minutos, foto_path
     FROM empleados
     WHERE qr_asignado = ?`,
    [codigo],
    (err, row) => {
      if (err) return callback(err);
      callback(null, row);
    }
  );
}

// Actualizar foto de empleado
function actualizarFotoEmpleado(id, fotoPath, callback) {
  db.run(
    `UPDATE empleados SET foto_path = ? WHERE id = ?`,
    [fotoPath, id],
    function(err) {
      if (err) return callback(err);
      callback(null, { success: true, changes: this.changes });
    }
  );
}

// Eliminar empleado (NO elimina registros de asistencia para mantener historial)
function eliminarEmpleado(id, callback) {
  // Verificar si el empleado tiene registros de asistencia (solo para informar, NO eliminar)
  db.get(
    `SELECT COUNT(*) as count FROM asistencia WHERE empleado_id = ?`,
    [id],
    (err, row) => {
      if (err) return callback(err);
      
      const tieneRegistros = row && row.count > 0;
      
      // IMPORTANTE: NO eliminamos los registros de asistencia para mantener el historial
      // Solo eliminamos el empleado de la tabla empleados
      // Los registros de asistencia se mantienen con el empleado_id para referencia histórica
      db.run(`DELETE FROM empleados WHERE id = ?`, [id], function(err) {
        if (err) return callback(err);
        callback(null, { 
          success: true, 
          changes: this.changes,
          registrosMantenidos: tieneRegistros ? row.count : 0,
          mensaje: tieneRegistros 
            ? `Empleado eliminado. ${row.count} registros de asistencia se mantienen en el historial.`
            : 'Empleado eliminado correctamente.'
        });
      });
    }
  );
}

// Función para obtener el prefijo del código según el área
function obtenerPrefijoArea(area) {
  // Mapeo de áreas a prefijos (basado en los ejemplos existentes)
  const mapeoAreas = {
    'Administrativo': 'ADM',
    'Monitorista': 'MON',
    'Vigilante Linda vista': 'VIG',
    'Vigilante Linda Vista': 'VIG',
    'Sistemas': 'SIS',
    'Operativo': 'OPR',
    'Ayudante': 'AYU',
    'Montacarguista': 'MON',
    'Almacén': 'ALM'
  };
  
  // Buscar coincidencia exacta primero
  if (mapeoAreas[area]) {
    return mapeoAreas[area];
  }
  
  // Buscar coincidencia parcial (case insensitive)
  const areaUpper = area.toUpperCase();
  for (const [key, prefijo] of Object.entries(mapeoAreas)) {
    if (key.toUpperCase() === areaUpper || areaUpper.includes(key.toUpperCase())) {
      return prefijo;
    }
  }
  
  // Si no hay coincidencia, usar primeras 3 letras del área
  return area.substring(0, 3).toUpperCase().padEnd(3, 'X');
}

// Función para generar el siguiente código consecutivo según el área
function generarSiguienteCodigo(area, callback) {
  const prefijo = obtenerPrefijoArea(area);
  
  // Buscar todos los códigos que empiecen con el prefijo
  db.all(
    `SELECT qr_asignado FROM empleados WHERE qr_asignado LIKE ? ORDER BY qr_asignado DESC`,
    [`${prefijo}%`],
    (err, rows) => {
      if (err) return callback(err);
      
      let siguienteNumero = 10; // Empezar desde 10 si no hay registros
      
      if (rows && rows.length > 0) {
        // Extraer el número más alto del último código
        const ultimoCodigo = rows[0].qr_asignado;
        const match = ultimoCodigo.match(new RegExp(`^${prefijo}(\\d+)$`));
        
        if (match) {
          const ultimoNumero = parseInt(match[1], 10);
          siguienteNumero = ultimoNumero + 10; // Incrementar en 10 (siguiendo el patrón ADM000100, ADM000200...)
        } else {
          // Si el formato no coincide, buscar el número más alto manualmente
          const numeros = rows
            .map(row => {
              const match = row.qr_asignado.match(new RegExp(`^${prefijo}(\\d+)$`));
              return match ? parseInt(match[1], 10) : 0;
            })
            .filter(n => !isNaN(n));
          
          if (numeros.length > 0) {
            siguienteNumero = Math.max(...numeros) + 10;
          }
        }
      }
      
      // Formatear el código con padding (5 dígitos para mantener formato ADM000100)
      const codigoFormateado = `${prefijo}${String(siguienteNumero).padStart(5, '0')}`;
      callback(null, codigoFormateado);
    }
  );
}

// Función para crear un nuevo empleado
function crearEmpleado(datos, callback) {
  const { nombre, apellido, area, hora_entrada_esperada, hora_salida_esperada, tolerancia_minutos, horario_id } = datos;
  
  // Generar código consecutivo
  generarSiguienteCodigo(area, (err, codigo) => {
    if (err) return callback(err);
    
    const qrLimpio = limpiarQR(codigo);
    
    // Insertar nuevo empleado
    db.run(
      `INSERT INTO empleados (nombre, apellido, area, qr_asignado, hora_entrada_esperada, hora_salida_esperada, tolerancia_minutos, foto_path)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [nombre, apellido, area, qrLimpio, hora_entrada_esperada || '09:00', hora_salida_esperada || '17:00', tolerancia_minutos || 10, null],
      function(err) {
        if (err) return callback(err);
        
        const empleadoId = this.lastID;
        
        // Si se proporcionó un horario_id, crear una asignación de turno por defecto (sin fecha de fin)
        if (horario_id) {
          const fechaInicio = new Date().toISOString().split('T')[0];
          crearAsignacionTurno({
            empleado_id: empleadoId,
            horario_id: horario_id,
            fecha_inicio: fechaInicio,
            fecha_fin: null,
            activo: 1
          }, (errAsignacion) => {
            // Ignorar errores de asignación, el empleado ya fue creado
            if (errAsignacion) {
              console.error('[DB] Error creando asignación de turno inicial:', errAsignacion);
            }
            callback(null, { 
              success: true, 
              id: empleadoId, 
              qr_asignado: qrLimpio 
            });
          });
        } else {
          callback(null, { 
            success: true, 
            id: empleadoId, 
            qr_asignado: qrLimpio 
          });
        }
      }
    );
  });
}

// Obtener días laborales
function obtenerDiasLaborales(limite = 30, callback) {
  db.all(
    `SELECT fecha, usuario_apertura, hora_apertura, 
            usuario_cierre, hora_cierre, cerrado
     FROM dias_laborales
     ORDER BY fecha DESC
     LIMIT ?`,
    [limite],
    (err, rows) => {
      if (err) return callback(err);
      callback(null, rows || []);
    }
  );
}

// Obtener historial semanal con estadísticas
function obtenerHistorialSemanal(fechaInicio, fechaFin, callback) {
  db.all(
    `SELECT e.id, e.nombre, e.apellido, e.area,
            e.hora_entrada_esperada, e.hora_salida_esperada,
            a.fecha, a.hora_entrada, a.hora_salida,
            a.minutos_retardo, a.minutos_extra
     FROM asistencia a
     JOIN empleados e ON a.empleado_id = e.id
     WHERE a.fecha >= ? AND a.fecha <= ?
     ORDER BY e.nombre, e.apellido, a.fecha`,
    [fechaInicio, fechaFin],
    (err, rows) => {
      if (err) return callback(err);
      
      // Agrupar por empleado y calcular estadísticas
      const estadisticas = {};
      
      rows.forEach(reg => {
        const key = `${reg.id}_${reg.nombre}_${reg.apellido}`;
        if (!estadisticas[key]) {
          estadisticas[key] = {
            empleado: {
              id: reg.id,
              nombre: reg.nombre,
              apellido: reg.apellido,
              area: reg.area,
              hora_entrada_esperada: reg.hora_entrada_esperada,
              hora_salida_esperada: reg.hora_salida_esperada
            },
            totalDias: 0,
            totalRetardos: 0,
            totalMinutosRetardo: 0,
            totalMinutosExtra: 0,
            totalMinutosAntes: 0,
            registros: []
          };
        }
        
        estadisticas[key].totalDias++;
        estadisticas[key].registros.push(reg);
        
        if (reg.minutos_retardo && reg.minutos_retardo > 0) {
          estadisticas[key].totalRetardos++;
          estadisticas[key].totalMinutosRetardo += reg.minutos_retardo;
        }
        
        if (reg.minutos_extra) {
          if (reg.minutos_extra > 0) {
            estadisticas[key].totalMinutosExtra += reg.minutos_extra;
          } else if (reg.minutos_extra < 0) {
            const esOperativo = reg.area && reg.area.toLowerCase() === 'operativo';
            const esAyudante = reg.area && reg.area.toLowerCase() === 'ayudante';
            if (!esOperativo && !esAyudante) {
              estadisticas[key].totalMinutosAntes += Math.abs(reg.minutos_extra);
            }
          }
        }
      });
      
      callback(null, Object.values(estadisticas));
    }
  );
}

// Obtener configuración
function obtenerConfiguracion(callback) {
  db.all(
    `SELECT clave, valor FROM configuracion`,
    [],
    (err, rows) => {
      if (err) return callback(err);
      const config = {};
      rows.forEach(row => {
        config[row.clave] = row.valor;
      });
      callback(null, config);
    }
  );
}

// Guardar configuración
function guardarConfiguracion(config, callback) {
  db.serialize(() => {
    db.run("BEGIN TRANSACTION");
    const stmt = db.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES (?, ?)");
    
    Object.keys(config).forEach(clave => {
      stmt.run(clave, config[clave]);
    });
    
    stmt.finalize(err => {
      if (err) db.run("ROLLBACK", () => callback(err));
      else db.run("COMMIT", callback);
    });
  });
}

// Obtener historial por rango de fechas
function obtenerHistorialPorRango(fechaInicio, fechaFin, callback) {
  db.all(
    `SELECT e.id, e.nombre, e.apellido, e.area,
            e.hora_entrada_esperada, e.hora_salida_esperada,
            a.fecha, a.hora_entrada, a.hora_salida,
            a.minutos_retardo, a.minutos_extra
     FROM asistencia a
     JOIN empleados e ON a.empleado_id = e.id
     WHERE a.fecha >= ? AND a.fecha <= ?
     ORDER BY e.nombre, e.apellido, a.fecha`,
    [fechaInicio, fechaFin],
    (err, rows) => {
      if (err) return callback(err);
      callback(null, rows || []);
    }
  );
}

// Obtener resúmenes de días cerrados por rango de fechas
function obtenerResumenesDias(fechaInicio, fechaFin, callback) {
  db.all(
    `SELECT fecha, usuario_apertura, hora_apertura, usuario_cierre, hora_cierre,
            total_empleados, total_registros, registros_completos, registros_pendientes,
            total_retardos, total_minutos_retardo, total_minutos_extra, total_minutos_antes,
            fecha_creacion
     FROM resumenes_dias
     WHERE fecha >= ? AND fecha <= ?
     ORDER BY fecha DESC`,
    [fechaInicio, fechaFin],
    (err, rows) => {
      if (err) return callback(err);
      callback(null, rows || []);
    }
  );
}

// Obtener resumen de un día específico
function obtenerResumenDia(fecha, callback) {
  db.get(
    `SELECT fecha, usuario_apertura, hora_apertura, usuario_cierre, hora_cierre,
            total_empleados, total_registros, registros_completos, registros_pendientes,
            total_retardos, total_minutos_retardo, total_minutos_extra, total_minutos_antes,
            fecha_creacion
     FROM resumenes_dias
     WHERE fecha = ?`,
    [fecha],
    (err, row) => {
      if (err) return callback(err);
      callback(null, row || null);
    }
  );
}

// ========== FUNCIONES DE GESTIÓN DE HORARIOS ==========

// Obtener todos los horarios
function obtenerHorarios(callback) {
  db.all(
    `SELECT id, nombre, hora_entrada, hora_salida, tolerancia_minutos, descripcion, activo,
            tiene_comida, hora_salida_comida, hora_entrada_comida
     FROM horarios
     ORDER BY nombre`,
    (err, rows) => {
      if (err) return callback(err);
      callback(null, rows || []);
    }
  );
}

// Crear un nuevo horario
function crearHorario(datos, callback) {
  const { nombre, hora_entrada, hora_salida, tolerancia_minutos, descripcion, tiene_comida, hora_salida_comida, hora_entrada_comida } = datos;
  
  db.run(
    `INSERT INTO horarios (nombre, hora_entrada, hora_salida, tolerancia_minutos, descripcion, activo, tiene_comida, hora_salida_comida, hora_entrada_comida)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    [
      nombre, 
      hora_entrada || '09:00', 
      hora_salida || '17:00', 
      tolerancia_minutos || 10, 
      descripcion || '',
      tiene_comida ? 1 : 0,
      hora_salida_comida || null,
      hora_entrada_comida || null
    ],
    function(err) {
      if (err) return callback(err);
      callback(null, { success: true, id: this.lastID, nombre });
    }
  );
}

// Actualizar horario
function actualizarHorario(id, datos, callback) {
  const { nombre, hora_entrada, hora_salida, tolerancia_minutos, descripcion, activo, tiene_comida, hora_salida_comida, hora_entrada_comida } = datos;
  
  db.run(
    `UPDATE horarios 
     SET nombre = ?, hora_entrada = ?, hora_salida = ?, tolerancia_minutos = ?, descripcion = ?, activo = ?,
         tiene_comida = ?, hora_salida_comida = ?, hora_entrada_comida = ?
     WHERE id = ?`,
    [
      nombre, 
      hora_entrada, 
      hora_salida, 
      tolerancia_minutos, 
      descripcion || '', 
      activo !== undefined ? activo : 1,
      tiene_comida ? 1 : 0,
      hora_salida_comida || null,
      hora_entrada_comida || null,
      id
    ],
    function(err) {
      if (err) return callback(err);
      callback(null, { success: true, changes: this.changes });
    }
  );
}

// Eliminar horario
function eliminarHorario(id, callback) {
  db.run(`DELETE FROM horarios WHERE id = ?`, [id], function(err) {
    if (err) return callback(err);
    callback(null, { success: true, changes: this.changes });
  });
}

// ========== FUNCIONES DE GESTIÓN DE ASIGNACIONES DE TURNOS ==========

// Obtener asignaciones de un empleado
function obtenerAsignacionesEmpleado(empleadoId, callback) {
  db.all(
    `SELECT a.id, a.empleado_id, a.horario_id, a.fecha_inicio, a.fecha_fin, a.activo,
            h.nombre as horario_nombre, h.hora_entrada, h.hora_salida, h.tolerancia_minutos,
            h.tiene_comida, h.hora_salida_comida, h.hora_entrada_comida
     FROM asignaciones_turnos a
     JOIN horarios h ON a.horario_id = h.id
     WHERE a.empleado_id = ?
     ORDER BY a.fecha_inicio DESC`,
    [empleadoId],
    (err, rows) => {
      if (err) return callback(err);
      callback(null, rows || []);
    }
  );
}

// Obtener todas las asignaciones activas
function obtenerAsignacionesActivas(callback) {
  db.all(
    `SELECT a.id, a.empleado_id, a.horario_id, a.fecha_inicio, a.fecha_fin, a.activo,
            e.nombre || ' ' || e.apellido as empleado_nombre,
            h.nombre as horario_nombre, h.hora_entrada, h.hora_salida,
            h.tiene_comida, h.hora_salida_comida, h.hora_entrada_comida
     FROM asignaciones_turnos a
     JOIN empleados e ON a.empleado_id = e.id
     JOIN horarios h ON a.horario_id = h.id
     WHERE a.activo = 1
     ORDER BY a.fecha_inicio DESC`,
    (err, rows) => {
      if (err) return callback(err);
      callback(null, rows || []);
    }
  );
}

// Crear asignación de turno
function crearAsignacionTurno(datos, callback) {
  const { empleado_id, horario_id, fecha_inicio, fecha_fin } = datos;
  
  // Desactivar otras asignaciones del empleado que se solapen
  db.run(
    `UPDATE asignaciones_turnos 
     SET activo = 0
     WHERE empleado_id = ? 
       AND activo = 1
       AND ((fecha_inicio <= ? AND (fecha_fin IS NULL OR fecha_fin >= ?))
            OR (fecha_inicio <= ? AND (fecha_fin IS NULL OR fecha_fin >= ?))
            OR (? <= fecha_inicio AND (fecha_fin IS NULL OR fecha_fin >= fecha_inicio)))`,
    [empleado_id, fecha_inicio, fecha_inicio, fecha_fin || '9999-12-31', fecha_fin || '9999-12-31', fecha_inicio],
    (err) => {
      if (err) return callback(err);
      
      // Crear nueva asignación
      db.run(
        `INSERT INTO asignaciones_turnos (empleado_id, horario_id, fecha_inicio, fecha_fin, activo)
         VALUES (?, ?, ?, ?, 1)`,
        [empleado_id, horario_id, fecha_inicio, fecha_fin || null],
        function(err) {
          if (err) return callback(err);
          callback(null, { success: true, id: this.lastID });
        }
      );
    }
  );
}

// Actualizar asignación de turno
function actualizarAsignacionTurno(id, datos, callback) {
  const { horario_id, fecha_inicio, fecha_fin, activo } = datos;
  
  db.run(
    `UPDATE asignaciones_turnos 
     SET horario_id = ?, fecha_inicio = ?, fecha_fin = ?, activo = ?
     WHERE id = ?`,
    [horario_id, fecha_inicio, fecha_fin || null, activo !== undefined ? activo : 1, id],
    function(err) {
      if (err) return callback(err);
      callback(null, { success: true, changes: this.changes });
    }
  );
}

// Eliminar asignación de turno
function eliminarAsignacionTurno(id, callback) {
  db.run(`DELETE FROM asignaciones_turnos WHERE id = ?`, [id], function(err) {
    if (err) return callback(err);
    callback(null, { success: true, changes: this.changes });
  });
}

module.exports = {
  inicializarBaseDeDatos,
  verificarAsistencia,
  iniciarDia,
  cerrarDia,
  validarCredenciales,
  verificarEstadoDia,
  obtenerHistorialDia,
  obtenerDiasLaborales,
  obtenerHistorialSemanal,
  obtenerHistorialPorRango,
  obtenerResumenesDias,
  obtenerResumenDia,
  obtenerConfiguracion,
  guardarConfiguracion,
  obtenerEmpleados,
  obtenerEmpleadoPorId,
  obtenerEmpleadoPorQR,
  actualizarFotoEmpleado,
  eliminarEmpleado,
  generarSiguienteCodigo,
  crearEmpleado,
  // Funciones de horarios
  obtenerHorarios,
  crearHorario,
  actualizarHorario,
  eliminarHorario,
  // Funciones de asignaciones
  obtenerAsignacionesEmpleado,
  obtenerAsignacionesActivas,
  crearAsignacionTurno,
  actualizarAsignacionTurno,
  eliminarAsignacionTurno,
  closeDB: () => db.close()
};