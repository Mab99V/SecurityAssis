const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.resolve('./asistencia.db');

const db = new sqlite3.Database(dbPath);

// Mapeo de códigos antiguos a nuevos (con el cero extra que el escáner lee)
const actualizaciones = {
  'ADM00010': 'ADM000100',
  'ADM00020': 'ADM000200',
  'ADM00030': 'ADM000300',
  'ADM00040': 'ADM000400',
  'ADM00050': 'ADM000500',
  'ADM00060': 'ADM000600',
  'ADM00070': 'ADM000700',
  'ADM00080': 'ADM000800',
  'ADM00090': 'ADM000900',
  // ADM00100 ya tiene el formato correcto, no necesita cambio
};

console.log('Iniciando actualización de códigos QR...\n');

db.serialize(() => {
  // Primero, mostrar los códigos actuales
  db.all("SELECT id, nombre, apellido, qr_asignado FROM empleados ORDER BY qr_asignado", (err, rows) => {
    if (err) {
      console.error("Error leyendo empleados:", err);
      db.close();
      return;
    }
    
    console.log('Códigos QR actuales en la base de datos:');
    console.log('==========================================');
    rows.forEach(emp => {
      console.log(`ID: ${emp.id} | ${emp.nombre} ${emp.apellido} | QR: ${emp.qr_asignado}`);
    });
    console.log('\n');
    
    // Actualizar los códigos
    let actualizados = 0;
    let noEncontrados = [];
    
    db.run("BEGIN TRANSACTION");
    
    Object.keys(actualizaciones).forEach(codigoAntiguo => {
      const codigoNuevo = actualizaciones[codigoAntiguo];
      
      db.run(
        "UPDATE empleados SET qr_asignado = ? WHERE qr_asignado = ?",
        [codigoNuevo, codigoAntiguo],
        function(err) {
          if (err) {
            console.error(`Error actualizando ${codigoAntiguo}:`, err);
          } else if (this.changes > 0) {
            console.log(`✓ Actualizado: ${codigoAntiguo} -> ${codigoNuevo}`);
            actualizados++;
          } else {
            noEncontrados.push(codigoAntiguo);
          }
        }
      );
    });
    
    // Esperar un momento para que se completen las actualizaciones
    setTimeout(() => {
      db.run("COMMIT", (err) => {
        if (err) {
          console.error("Error en commit:", err);
          db.run("ROLLBACK");
        } else {
          console.log('\n==========================================');
          console.log(`Actualización completada:`);
          console.log(`- Códigos actualizados: ${actualizados}`);
          if (noEncontrados.length > 0) {
            console.log(`- Códigos no encontrados (ya actualizados o no existen): ${noEncontrados.join(', ')}`);
          }
          console.log('==========================================\n');
          
          // Mostrar los códigos actualizados
          db.all("SELECT id, nombre, apellido, qr_asignado FROM empleados ORDER BY qr_asignado", (err, rows) => {
            if (err) {
              console.error("Error leyendo empleados actualizados:", err);
            } else {
              console.log('Códigos QR después de la actualización:');
              console.log('==========================================');
              rows.forEach(emp => {
                console.log(`ID: ${emp.id} | ${emp.nombre} ${emp.apellido} | QR: ${emp.qr_asignado}`);
              });
            }
            db.close();
          });
        }
      });
    }, 500);
  });
});
