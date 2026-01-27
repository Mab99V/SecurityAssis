// Script para limpiar la base de datos
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.resolve('./asistencia.db');

if (!fs.existsSync(dbPath)) {
  console.log('La base de datos no existe.');
  process.exit(0);
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error abriendo la base de datos:', err);
    process.exit(1);
  }
  console.log('Base de datos abierta correctamente');
});

// Vaciar tabla de empleados
db.run("DELETE FROM empleados", (err) => {
  if (err) {
    console.error('Error eliminando empleados:', err);
  } else {
    console.log('✓ Todos los empleados han sido eliminados');
  }
  
  // Vaciar tabla de asistencia
  db.run("DELETE FROM asistencia", (err) => {
    if (err) {
      console.error('Error eliminando registros de asistencia:', err);
    } else {
      console.log('✓ Todos los registros de asistencia han sido eliminados');
    }
    
    // Vaciar tabla de días laborales
    db.run("DELETE FROM dias_laborales", (err) => {
      if (err) {
        console.error('Error eliminando días laborales:', err);
      } else {
        console.log('✓ Todos los días laborales han sido eliminados');
      }
      
      // Cerrar base de datos
      db.close((err) => {
        if (err) {
          console.error('Error cerrando la base de datos:', err);
        } else {
          console.log('\n✓ Base de datos limpiada correctamente');
          console.log('Ahora puedes reiniciar la aplicación y empezar con una BD vacía.');
        }
        process.exit(0);
      });
    });
  });
});
