const { app, BrowserWindow, ipcMain, dialog, globalShortcut, shell } = require('electron');
const path = require('path');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const crypto = require('crypto');
const db = require('./database');
const bwipjs = require('bwip-js');

// Cargar qrcode de forma segura
let QRCode;
try {
  QRCode = require('qrcode');
} catch (error) {
  console.error('[Main] Error cargando qrcode:', error);
  console.error('[Main] Por favor ejecuta: npm install qrcode');
  QRCode = null;
}

// Configuración de seguridad para credenciales verificables
const CREDENTIALS_DIR = path.join(__dirname, 'credentials');
const PRIVATE_KEY_PATH = path.join(CREDENTIALS_DIR, 'private_key.pem');
const PUBLIC_KEY_PATH = path.join(CREDENTIALS_DIR, 'public_key.pem');
const ISSUER_NAME = 'Sistema de Asistencia - Heineken México';

// Asegurar que el directorio de credenciales existe
if (!fs.existsSync(CREDENTIALS_DIR)) {
  fs.mkdirSync(CREDENTIALS_DIR, { recursive: true });
}

// Generar o cargar par de claves RSA para firmar credenciales
function obtenerClavesFirma() {
  let privateKey, publicKey;
  
  if (fs.existsSync(PRIVATE_KEY_PATH) && fs.existsSync(PUBLIC_KEY_PATH)) {
    // Cargar claves existentes
    privateKey = fs.readFileSync(PRIVATE_KEY_PATH, 'utf8');
    publicKey = fs.readFileSync(PUBLIC_KEY_PATH, 'utf8');
    console.log('[Crypto] Claves de firma cargadas desde archivos');
  } else {
    // Generar nuevo par de claves
    const { privateKey: privKey, publicKey: pubKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: {
        type: 'spki',
        format: 'pem'
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'pem'
      }
    });
    
    privateKey = privKey;
    publicKey = pubKey;
    
    // Guardar claves
    fs.writeFileSync(PRIVATE_KEY_PATH, privateKey, 'utf8');
    fs.writeFileSync(PUBLIC_KEY_PATH, publicKey, 'utf8');
    console.log('[Crypto] Nuevo par de claves generado y guardado');
  }
  
  return { privateKey, publicKey };
}

// Función para crear hash SHA-256 de los datos de la credencial
function crearHashCredencial(datos) {
  // Validar que todos los datos estén presentes
  if (!datos) {
    throw new Error('Datos de credencial no proporcionados');
  }
  
  const datosParaHash = {
    nombre: datos.nombre || '',
    apellido: datos.apellido || '',
    area: datos.area || '',
    qr_asignado: datos.qr_asignado || '',
    fecha_emision: datos.fecha_emision || new Date().toISOString(),
    id: datos.id || 0
  };
  
  const datosString = JSON.stringify(datosParaHash);
  return crypto.createHash('sha256').update(datosString).digest('hex');
}

// Función para firmar digitalmente un hash
function firmarHash(hash, privateKey) {
  const sign = crypto.createSign('SHA256');
  sign.update(hash);
  sign.end();
  return sign.sign(privateKey, 'base64');
}

// Función para verificar una firma
function verificarFirma(hash, firma, publicKey) {
  try {
    const verify = crypto.createVerify('SHA256');
    verify.update(hash);
    verify.end();
    return verify.verify(publicKey, firma, 'base64');
  } catch (error) {
    return false;
  }
}

// Función para generar credencial PDF verificable
async function generarCredencialPDF(empleado, filePath) {
  return new Promise(async (resolve, reject) => {
    try {
      // Validar que el empleado tenga todos los datos necesarios
      if (!empleado) {
        throw new Error('Datos del empleado no proporcionados');
      }
      
      if (!empleado.nombre || !empleado.apellido || !empleado.area || !empleado.qr_asignado || !empleado.id) {
        throw new Error(`Datos incompletos del empleado. Faltan: ${
          !empleado.nombre ? 'nombre, ' : ''
        }${
          !empleado.apellido ? 'apellido, ' : ''
        }${
          !empleado.area ? 'area, ' : ''
        }${
          !empleado.qr_asignado ? 'qr_asignado, ' : ''
        }${
          !empleado.id ? 'id' : ''
        }`);
      }
      
      console.log('[Credencial] Generando credencial para:', empleado.nombre, empleado.apellido, 'ID:', empleado.id);
      
      // Obtener claves de firma
      const { privateKey, publicKey } = obtenerClavesFirma();
      
      // Crear datos de la credencial
      let fechaEmision;
      try {
        const fechaActual = new Date();
        if (!fechaActual) {
          throw new Error('No se pudo crear objeto Date');
        }
        if (typeof fechaActual.toISOString !== 'function') {
          throw new Error('toISOString no está disponible');
        }
        fechaEmision = fechaActual.toISOString();
        if (!fechaEmision || typeof fechaEmision !== 'string') {
          throw new Error('toISOString no retornó un string válido');
        }
        console.log('[Credencial] Fecha de emisión creada:', fechaEmision);
      } catch (dateError) {
        console.error('[Credencial] Error creando fecha:', dateError);
        throw new Error(`Error al crear fecha de emisión: ${dateError.message}`);
      }
      const datosCredencial = {
        nombre: empleado.nombre || '',
        apellido: empleado.apellido || '',
        area: empleado.area || '',
        qr_asignado: empleado.qr_asignado || '',
        fecha_emision: fechaEmision,
        id: empleado.id,
        emisor: ISSUER_NAME
      };
      
      // Crear hash de la credencial
      const hash = crearHashCredencial(datosCredencial);
      
      // Firmar el hash
      const firma = firmarHash(hash, privateKey);
      
      // Contenido del QR: solo el código del empleado (igual que el código de barras).
      // Así el QR es simple, con pocos módulos y fácil de escanear como en credenciales estándar.
      // La verificación ya acepta este código y busca al empleado.
      const codigoQR = (empleado.qr_asignado || '').trim();
      
      // Generar QR code de verificación (código corto = QR simple y legible)
      let qrCodeDataURL = null;
      if (QRCode && codigoQR) {
        try {
          qrCodeDataURL = await QRCode.toDataURL(codigoQR, {
            errorCorrectionLevel: 'M',
            type: 'image/png',
            width: 300,
            margin: 4,
            color: {
              dark: '#000000',
              light: '#ffffff'
            }
          });
          console.log('[Credencial] QR code de verificación generado exitosamente');
        } catch (qrError) {
          console.warn('[Credencial] Error generando QR code, continuando sin QR:', qrError.message);
          qrCodeDataURL = null;
        }
      } else if (!QRCode) {
        console.warn('[Credencial] Biblioteca qrcode no disponible. La credencial se generará sin QR de verificación.');
        console.warn('[Credencial] Para habilitar QR de verificación, ejecuta: npm install qrcode');
      } else if (!codigoQR) {
        console.warn('[Credencial] Empleado sin código asignado. La credencial se generará sin QR.');
      }
      
      // Continuar con la generación del PDF
      const doc = new PDFDocument({ 
      size: [240, 380], // Tamaño de tarjeta de identificación (85.6mm x 53.98mm en puntos)
      margin: 15
    });
    
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Fondo con color de la empresa (opcional)
    doc.rect(0, 0, 240, 380).fill('#E31837'); // Color rojo Heineken
    
    // Área blanca para el contenido
    doc.rect(10, 10, 220, 360)
       .fill('#FFFFFF');

    // Logo (si existe)
    const logoPath = path.join(__dirname, 'images', 'heineken.jpg');
    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, 20, 20, { width: 200, height: 60, fit: [200, 60] });
    } else {
      // Título si no hay logo
      doc.fontSize(16)
         .fillColor('#000000')
         .text('SISTEMA DE ASISTENCIA', 20, 30, { align: 'center', width: 200 });
    }

    // Foto del empleado
    const yFoto = 100;
    if (empleado.foto_path && fs.existsSync(empleado.foto_path)) {
      try {
        doc.image(empleado.foto_path, 70, yFoto, { width: 100, height: 120, fit: [100, 120] });
      } catch (err) {
        // Si hay error cargando la imagen, dibujar un rectángulo placeholder
        doc.rect(70, yFoto, 100, 120)
           .stroke('#CCCCCC')
           .fontSize(10)
           .fillColor('#999999')
           .text('SIN FOTO', 70, yFoto + 50, { width: 100, align: 'center' });
      }
    } else {
      // Placeholder si no hay foto
      doc.rect(70, yFoto, 100, 120)
         .stroke('#CCCCCC')
         .fontSize(10)
         .fillColor('#999999')
         .text('SIN FOTO', 70, yFoto + 50, { width: 100, align: 'center' });
    }

    // Información del empleado
    const yInfo = 220; // Ajustado para dar más espacio
    doc.fontSize(14)
       .fillColor('#000000')
       .font('Helvetica-Bold')
       .text(`${empleado.nombre} ${empleado.apellido}`, 20, yInfo, { align: 'center', width: 200 });

    doc.fontSize(10)
       .font('Helvetica')
       .text(`Área: ${empleado.area}`, 20, yInfo + 25, { align: 'center', width: 200 });

    // Código de barras (texto)
    doc.fontSize(8)
       .fillColor('#000000')
       .text(`Código: ${empleado.qr_asignado}`, 20, yInfo + 45, { align: 'center', width: 200 });

    // Generar código de barras real usando bwip-js
    const yCodigo = yInfo + 65;
    const codigo = empleado.qr_asignado;
    const anchoCodigo = 180;
    const altoCodigo = 40;
    
    try {
      // Generar código de barras Code128 (formato estándar y legible)
      const barcodeBuffer = await bwipjs.toBuffer({
        bcid: 'code128',      // Tipo de código de barras
        text: codigo,          // Texto a codificar
        scale: 2,              // Escala para mejor calidad
        height: altoCodigo,    // Altura en puntos
        width: anchoCodigo,    // Ancho en puntos
        includetext: false,    // No incluir texto (lo agregamos manualmente)
        textxalign: 'center'
      });
      
      // Insertar código de barras como imagen en el PDF
      doc.image(barcodeBuffer, 30, yCodigo, { 
        width: anchoCodigo, 
        height: altoCodigo,
        align: 'center'
      });
    } catch (error) {
      console.error('Error generando código de barras:', error);
      // Fallback: dibujar un rectángulo con texto si falla
      doc.rect(30, yCodigo, anchoCodigo, altoCodigo)
         .stroke('#CCCCCC')
         .fontSize(8)
         .fillColor('#999999')
         .text('Error al generar código', 30, yCodigo + 15, { width: anchoCodigo, align: 'center' });
    }

    // Texto del código debajo del código de barras
    const yTextoCodigo = yCodigo + altoCodigo + 8;
    doc.fontSize(8)
       .fillColor('#000000')
       .text(codigo, 20, yTextoCodigo, { align: 'center', width: 200 });

      // Fecha de emisión - al final de la primera página
      const fechaEmisionTexto = new Date().toLocaleDateString('es-MX');
      const yFecha = yTextoCodigo + 15; // Después del texto del código
      doc.fontSize(7)
         .fillColor('#666666')
         .text(`Emitida: ${fechaEmisionTexto}`, 20, yFecha, { align: 'center', width: 200 });

      // Crear segunda página para el QR de verificación
      doc.addPage({ size: [240, 380] });
      
      // Fondo de la segunda página
      doc.rect(0, 0, 240, 380).fill('#E31837'); // Color rojo Heineken
      doc.rect(10, 10, 220, 360).fill('#FFFFFF'); // Área blanca
      
      // QR Code de verificación en la segunda página (tamaño estándar para lectura fácil)
      if (qrCodeDataURL) {
        try {
          const qrImageBuffer = Buffer.from(qrCodeDataURL.split(',')[1], 'base64');
          const anchoQR = 160; // Tamaño grande para lectura con cualquier lector
          const altoQR = 160;
          const yQR = 90; // Posición centrada verticalmente
          const xQR = (240 - anchoQR) / 2; // Centrado horizontalmente
          doc.image(qrImageBuffer, xQR, yQR, { width: anchoQR, height: altoQR });
          doc.fontSize(10)
             .fillColor('#000000')
             .font('Helvetica-Bold')
             .text('QR Verificación', 20, yQR + altoQR + 12, { align: 'center', width: 200 });
          doc.fontSize(8)
             .fillColor('#666666')
             .font('Helvetica')
             .text('Escanea este código para verificar la autenticidad de la credencial', 20, yQR + altoQR + 28, { align: 'center', width: 200 });
          console.log('[Credencial] QR code agregado en la segunda página del PDF');
        } catch (error) {
          console.error('[Credencial] Error agregando QR de verificación al PDF:', error);
          // Continuar sin QR si hay error
        }
      } else {
        // Si no hay QR, mostrar mensaje informativo en la segunda página
        doc.fontSize(10)
           .fillColor('#999999')
           .text('QR de verificación no disponible', 20, 150, { align: 'center', width: 200 });
        console.log('[Credencial] Credencial generada sin QR code (biblioteca no disponible)');
      }
      
      // Agregar metadatos de verificación al PDF (ocultos pero accesibles)
      // Nota: Comentado temporalmente porque PDFKit tiene problemas con doc.info en algunas versiones
      // Los metadatos no son críticos para la funcionalidad de la credencial
      /*
      try {
        const fechaCreacion = new Date();
        doc.info = {
          Title: `Credencial Digital - ${empleado.nombre} ${empleado.apellido}`,
          Author: ISSUER_NAME,
          Subject: 'Credencial Digital Verificable',
          Keywords: `verificable,credential,${hash.substring(0, 16)}`,
          CreationDate: fechaCreacion,
          ModDate: fechaCreacion
        };
        console.log('[Credencial] Metadatos del PDF agregados correctamente');
      } catch (infoError) {
        console.warn('[Credencial] Error agregando metadatos al PDF:', infoError.message);
      }
      */

      // Finalizar el documento
      try {
        doc.end();
        console.log('[Credencial] Documento PDF finalizado');
      } catch (endError) {
        console.error('[Credencial] Error al finalizar documento:', endError);
        throw endError;
      }
      
      stream.on('finish', () => {
        console.log(`[Credencial] Credencial verificable generada exitosamente: ${filePath}`);
        console.log(`[Credencial] Hash: ${hash.substring(0, 16)}...`);
        console.log(`[Credencial] Tamaño del archivo: ${fs.existsSync(filePath) ? fs.statSync(filePath).size : 'N/A'} bytes`);
        const codigo = empleado && empleado.qr_asignado ? String(empleado.qr_asignado).trim() : null;
        resolve({ hash, firma, codigoQR: codigo, filePath });
      });
      stream.on('error', (err) => {
        console.error('[Credencial] Error en stream del PDF:', err);
        reject(err);
      });
    } catch (error) {
      console.error('[Credencial] Error generando credencial verificable:', error);
      console.error('[Credencial] Stack trace:', error.stack);
      reject(error);
    }
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: true // Habilitar DevTools
    }
  });

  win.loadFile('index.html');
  
  // Abrir DevTools automáticamente en desarrollo
  // (Solo si no está empaquetado como producción)
  if (!app.isPackaged) {
    win.webContents.openDevTools();
    console.log('[Main] DevTools abierto automáticamente');
  }
  
  // Atajo de teclado global para abrir/cerrar DevTools (F12 o Ctrl+Shift+I)
  // Nota: Estos atajos funcionan incluso cuando la ventana no tiene foco
  
  // Registrar atajo F12
  const f12Registered = globalShortcut.register('F12', () => {
    if (win && !win.isDestroyed()) {
      if (win.webContents.isDevToolsOpened()) {
        win.webContents.closeDevTools();
        console.log('[Main] DevTools cerrado con F12');
      } else {
        win.webContents.openDevTools();
        console.log('[Main] DevTools abierto con F12');
      }
    }
  });
  
  if (!f12Registered) {
    console.warn('[Main] No se pudo registrar el atajo F12');
  }
  
  // Registrar Ctrl+Shift+I
  const ctrlShiftIRegistered = globalShortcut.register('CommandOrControl+Shift+I', () => {
    if (win && !win.isDestroyed()) {
      if (win.webContents.isDevToolsOpened()) {
        win.webContents.closeDevTools();
        console.log('[Main] DevTools cerrado con Ctrl+Shift+I');
      } else {
        win.webContents.openDevTools();
        console.log('[Main] DevTools abierto con Ctrl+Shift+I');
      }
    }
  });
  
  if (!ctrlShiftIRegistered) {
    console.warn('[Main] No se pudo registrar el atajo Ctrl+Shift+I');
  }
  
  return win;
}

// Función para normalizar formato de hora a HH:MM
function normalizarHora(hora) {
  if (!hora) return null;
  // Remover espacios y convertir a string
  hora = hora.toString().trim();
  // Si tiene formato HH:MM:SS, tomar solo HH:MM
  if (hora.length >= 5) {
    return hora.substring(0, 5);
  }
  return hora;
}

// Función auxiliar para comparar horas (retorna true si hora1 >= hora2)
function horaEsMayorOIgual(hora1, hora2) {
  if (!hora1 || !hora2) return false;
  const [h1, m1] = hora1.split(':').map(Number);
  const [h2, m2] = hora2.split(':').map(Number);
  const minutos1 = h1 * 60 + m1;
  const minutos2 = h2 * 60 + m2;
  return minutos1 >= minutos2;
}

// Variable para rastrear si es la primera verificación al iniciar
let esPrimeraVerificacion = true;

// Función para verificar y ejecutar inicio/cierre automático
function verificarInicioCierreAutomatico() {
  db.obtenerConfiguracion((err, config) => {
    if (err) {
      console.error("Error obteniendo configuración:", err);
      return;
    }
    
    const ahora = new Date();
    const horaActual = ahora.toTimeString().substring(0, 5); // HH:MM formato 24h
    const fecha = ahora.toISOString().split('T')[0];
    
    // Normalizar horas de configuración
    const horaInicioConfig = normalizarHora(config.hora_inicio_automatico);
    const horaCierreConfig = normalizarHora(config.hora_cierre_automatico);
    
    // Debug: mostrar configuración actual
    console.log(`[Auto] Hora actual: ${horaActual}, Inicio config: ${horaInicioConfig}, Cierre config: ${horaCierreConfig}`);
    console.log(`[Auto] Inicio habilitado: ${config.inicio_automatico_habilitado}, Cierre habilitado: ${config.cierre_automatico_habilitado}`);
    console.log(`[Auto] Primera verificación: ${esPrimeraVerificacion}`);
    
    // Verificar inicio automático
    if (config.inicio_automatico_habilitado === '1' && horaInicioConfig) {
      const esHoraExacta = horaActual === horaInicioConfig;
      const yaPasoHoraInicio = horaEsMayorOIgual(horaActual, horaInicioConfig);
      
      // Si es la primera verificación al iniciar Y ya pasó la hora de inicio, verificar estado
      // O si es la hora exacta de inicio
      if ((esPrimeraVerificacion && yaPasoHoraInicio) || esHoraExacta) {
        console.log(`[Auto] Verificando inicio automático (hora exacta: ${esHoraExacta}, ya pasó: ${yaPasoHoraInicio})`);
        db.verificarEstadoDia(fecha, (err, estado) => {
          if (err) {
            console.error("Error verificando estado:", err);
            return;
          }
          console.log(`[Auto] Estado del día:`, estado);
          // Iniciar si está cerrado (cerrado = 1) o no existe el registro
          if (estado.cerrado === 1 || estado.cerrado === undefined) {
            db.iniciarDia('Sistema Automático', (err) => {
              if (err) console.error("Error en inicio automático:", err);
              else {
                console.log("✓ Día iniciado automáticamente a las", horaActual);
                // Notificar a la ventana principal si está disponible
                if (mainWindow && !mainWindow.isDestroyed()) {
                  mainWindow.webContents.send('dia-iniciado-automatico', { fecha, hora: horaActual });
                }
              }
            });
          } else {
            console.log(`[Auto] Día ya está abierto, no se inicia`);
          }
        });
      }
    }
    
    // Verificar cierre automático
    if (config.cierre_automatico_habilitado === '1' && horaCierreConfig && horaActual === horaCierreConfig) {
      console.log(`[Auto] Verificando cierre automático a las ${horaActual}`);
      db.verificarEstadoDia(fecha, (err, estado) => {
        if (err) {
          console.error("Error verificando estado:", err);
          return;
        }
        console.log(`[Auto] Estado del día:`, estado);
        if (!estado.cerrado) {
          db.cerrarDia('Sistema Automático', (err) => {
            if (err) console.error("Error en cierre automático:", err);
            else {
              console.log("✓ Día cerrado automáticamente a las", horaActual);
              // Notificar a la ventana principal si está disponible
              if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.webContents.send('dia-cerrado-automatico', { fecha, hora: horaActual });
              }
            }
          });
        } else {
          console.log(`[Auto] Día ya está cerrado, no se cierra`);
        }
      });
    }
  });
}

let mainWindow = null;

app.whenReady().then(() => {
  db.inicializarBaseDeDatos((err) => {
    if (err) {
      console.error("Error inicializando BD:", err);
      app.quit();
      return;
    }

    mainWindow = createWindow();
    
    // Verificar inicio/cierre automático cada minuto
    setInterval(verificarInicioCierreAutomatico, 60000);
    
    // Verificar cada 10 segundos para pruebas (descomentar para pruebas rápidas)
    // setInterval(verificarInicioCierreAutomatico, 10000);
    
    // Verificar inmediatamente al iniciar (marcará como primera verificación)
    verificarInicioCierreAutomatico();
    // Después de la primera verificación, marcar como false
    setTimeout(() => {
      esPrimeraVerificacion = false;
    }, 2000); // 2 segundos después de iniciar
    
    // Log de inicio
    console.log('=== Sistema de Asistencia Iniciado ===');
    console.log('Verificación automática activa cada 60 segundos');

    // Manejadores IPC
    console.log('[Main] Registrando handlers IPC...');

    ipcMain.handle('validar-credenciales', async (_, { usuario, contraseña }) => {
      return new Promise(resolve => {
        db.validarCredenciales(usuario, contraseña, (err, valido) => {
          if (err) resolve({ error: "Error al validar credenciales" });
          else resolve({ valido });
        });
      });
    });


    ipcMain.handle('verificar-asistencia', async (_, params) => {
      return new Promise(resolve => {
        console.log('[IPC] Verificar asistencia llamado con:', params);
        db.verificarAsistencia(params, (err, result) => {
          if (err) {
            console.error('[IPC] Error en verificar-asistencia:', err);
            resolve({ error: "Error en servidor", detail: err.message });
          } else {
            console.log('[IPC] Resultado de verificar-asistencia:', result);
            resolve(result);
          }
        });
      });
    });

    ipcMain.handle('iniciar-dia', async (_, usuario) => {
      return new Promise(resolve => {
        db.iniciarDia(usuario, (err, result) => {
          if (err) resolve({ error: "Error al iniciar día" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('cerrar-dia', async (_, usuario) => {
      return new Promise(resolve => {
        db.cerrarDia(usuario, (err, result) => {
          if (err) resolve({ error: "Error al cerrar día" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('verificar-estado-dia', async () => {
      return new Promise(resolve => {
        const fecha = new Date().toISOString().split('T')[0];
        db.verificarEstadoDia(fecha, (err, result) => {
          if (err) resolve({ error: "Error al verificar estado" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('obtener-historial-dia', async (_, fecha) => {
      return new Promise(resolve => {
        db.obtenerHistorialDia(fecha, (err, result) => {
          if (err) resolve({ error: "Error al obtener historial" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('obtener-dias-laborales', async () => {
      return new Promise(resolve => {
        db.obtenerDiasLaborales(30, (err, result) => {
          if (err) resolve({ error: "Error al obtener días" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('obtener-historial-semanal', async (_, { fechaInicio, fechaFin }) => {
      return new Promise(resolve => {
        db.obtenerHistorialSemanal(fechaInicio, fechaFin, (err, result) => {
          if (err) resolve({ error: "Error al obtener historial semanal" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('obtener-historial-rango', async (_, { fechaInicio, fechaFin }) => {
      return new Promise(resolve => {
        db.obtenerHistorialPorRango(fechaInicio, fechaFin, (err, result) => {
          if (err) resolve({ error: "Error al obtener historial por rango" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('obtener-configuracion', async () => {
      return new Promise(resolve => {
        db.obtenerConfiguracion((err, result) => {
          if (err) resolve({ error: "Error al obtener configuración" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('guardar-configuracion', async (_, config) => {
      return new Promise(resolve => {
        db.guardarConfiguracion(config, (err) => {
          if (err) resolve({ error: "Error al guardar configuración" });
          else resolve({ success: true });
        });
      });
    });

    ipcMain.handle('obtener-resumenes-dias', async (_, { fechaInicio, fechaFin }) => {
      return new Promise(resolve => {
        db.obtenerResumenesDias(fechaInicio, fechaFin, (err, result) => {
          if (err) resolve({ error: "Error al obtener resúmenes" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('obtener-resumen-dia', async (_, fecha) => {
      return new Promise(resolve => {
        db.obtenerResumenDia(fecha, (err, result) => {
          if (err) resolve({ error: "Error al obtener resumen" });
          else resolve(result);
        });
      });
    });

    // Mostrar diálogo para seleccionar carpeta
    ipcMain.handle('show-open-dialog', async (_, options) => {
      const result = await dialog.showOpenDialog(mainWindow, {
        properties: ['openDirectory'],
        ...options
      });
      return result;
    });

    // Obtener todos los empleados
    ipcMain.handle('obtener-empleados', async () => {
      return new Promise(resolve => {
        db.obtenerEmpleados((err, result) => {
          if (err) resolve({ error: "Error al obtener empleados" });
          else resolve(result);
        });
      });
    });

    // Obtener empleado por ID
    ipcMain.handle('obtener-empleado', async (_, id) => {
      return new Promise(resolve => {
        db.obtenerEmpleadoPorId(id, (err, result) => {
          if (err) resolve({ error: "Error al obtener empleado" });
          else resolve(result);
        });
      });
    });

    // Crear nuevo empleado
    console.log('[Main] Registrando handler crear-empleado...');
    ipcMain.handle('crear-empleado', async (_, datos) => {
      console.log('[IPC] crear-empleado llamado con:', datos);
      return new Promise((resolve, reject) => {
        if (!db.crearEmpleado) {
          console.error('[IPC] db.crearEmpleado no está disponible');
          return reject(new Error('Función crearEmpleado no disponible en database'));
        }
        db.crearEmpleado(datos, (err, resultado) => {
          if (err) {
            console.error('[IPC] Error en crear-empleado:', err);
            return reject(err);
          }
          console.log('[IPC] Empleado creado exitosamente:', resultado);
          resolve(resultado);
        });
      });
    });
    console.log('[Main] Handler crear-empleado registrado correctamente');

    // Eliminar empleado
    ipcMain.handle('eliminar-empleado', async (_, id) => {
      console.log('[IPC] eliminar-empleado llamado con id:', id);
      return new Promise((resolve, reject) => {
        if (!db.eliminarEmpleado) {
          console.error('[IPC] db.eliminarEmpleado no está disponible');
          return reject(new Error('Función eliminarEmpleado no disponible en database'));
        }
        db.eliminarEmpleado(id, (err, resultado) => {
          if (err) {
            console.error('[IPC] Error en eliminar-empleado:', err);
            return reject(err);
          }
          console.log('[IPC] Empleado eliminado exitosamente:', resultado);
          resolve(resultado);
        });
      });
    });

    // ========== HANDLERS DE HORARIOS ==========
    ipcMain.handle('obtener-horarios', async () => {
      return new Promise(resolve => {
        db.obtenerHorarios((err, result) => {
          if (err) resolve({ error: "Error al obtener horarios" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('crear-horario', async (_, datos) => {
      return new Promise((resolve, reject) => {
        db.crearHorario(datos, (err, resultado) => {
          if (err) return reject(err);
          resolve(resultado);
        });
      });
    });

    ipcMain.handle('actualizar-horario', async (_, { id, datos }) => {
      return new Promise((resolve, reject) => {
        db.actualizarHorario(id, datos, (err, resultado) => {
          if (err) return reject(err);
          resolve(resultado);
        });
      });
    });

    ipcMain.handle('eliminar-horario', async (_, id) => {
      return new Promise((resolve, reject) => {
        db.eliminarHorario(id, (err, resultado) => {
          if (err) return reject(err);
          resolve(resultado);
        });
      });
    });

    // ========== HANDLERS DE ASIGNACIONES DE TURNOS ==========
    ipcMain.handle('obtener-asignaciones-empleado', async (_, empleadoId) => {
      return new Promise(resolve => {
        db.obtenerAsignacionesEmpleado(empleadoId, (err, result) => {
          if (err) resolve({ error: "Error al obtener asignaciones" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('obtener-asignaciones-activas', async () => {
      return new Promise(resolve => {
        db.obtenerAsignacionesActivas((err, result) => {
          if (err) resolve({ error: "Error al obtener asignaciones activas" });
          else resolve(result);
        });
      });
    });

    ipcMain.handle('crear-asignacion-turno', async (_, datos) => {
      return new Promise((resolve, reject) => {
        db.crearAsignacionTurno(datos, (err, resultado) => {
          if (err) return reject(err);
          resolve(resultado);
        });
      });
    });

    ipcMain.handle('actualizar-asignacion-turno', async (_, { id, datos }) => {
      return new Promise((resolve, reject) => {
        db.actualizarAsignacionTurno(id, datos, (err, resultado) => {
          if (err) return reject(err);
          resolve(resultado);
        });
      });
    });

    ipcMain.handle('eliminar-asignacion-turno', async (_, id) => {
      return new Promise((resolve, reject) => {
        db.eliminarAsignacionTurno(id, (err, resultado) => {
          if (err) return reject(err);
          resolve(resultado);
        });
      });
    });

    // Subir foto de empleado (guardar archivo)
    ipcMain.handle('subir-foto-empleado', async (_, { empleadoId, fotoData, nombreArchivo }) => {
      return new Promise(async (resolve) => {
        try {
          // Crear carpeta de fotos si no existe
          const fotosDir = path.join(__dirname, 'fotos_empleados');
          if (!fs.existsSync(fotosDir)) {
            fs.mkdirSync(fotosDir, { recursive: true });
          }
          
          // Obtener empleado para usar su código como nombre de archivo
          const empleado = await new Promise((res, rej) => {
            db.obtenerEmpleadoPorId(empleadoId, (err, result) => {
              if (err) rej(err);
              else res(result);
            });
          });
          
          if (!empleado) {
            return resolve({ error: "Empleado no encontrado" });
          }
          
          // Convertir base64 a buffer y guardar
          const base64Data = fotoData.replace(/^data:image\/\w+;base64,/, '');
          const buffer = Buffer.from(base64Data, 'base64');
          const extension = nombreArchivo.split('.').pop() || 'jpg';
          const nombreArchivoFinal = `${empleado.qr_asignado}.${extension}`;
          const rutaArchivo = path.join(fotosDir, nombreArchivoFinal);
          
          fs.writeFileSync(rutaArchivo, buffer);
          
          // Actualizar en base de datos
          db.actualizarFotoEmpleado(empleadoId, rutaArchivo, (err) => {
            if (err) {
              resolve({ error: "Error al actualizar foto en base de datos" });
            } else {
              resolve({ success: true, path: rutaArchivo });
            }
          });
        } catch (error) {
          resolve({ error: error.message });
        }
      });
    });

    // Generar credencial digital
    ipcMain.handle('generar-credencial', async (_, { empleadoId }) => {
      return new Promise(async (resolve) => {
        try {
          console.log('[IPC] Generar credencial llamado para empleado ID:', empleadoId);
          
          const empleado = await new Promise((res, rej) => {
            db.obtenerEmpleadoPorId(empleadoId, (err, result) => {
              if (err) {
                console.error('[IPC] Error obteniendo empleado:', err);
                rej(err);
              } else {
                console.log('[IPC] Empleado obtenido:', result ? `${result.nombre} ${result.apellido}` : 'null');
                res(result);
              }
            });
          });

          if (!empleado) {
            console.error('[IPC] Empleado no encontrado');
            return resolve({ error: "Empleado no encontrado" });
          }

          console.log('[IPC] Mostrando diálogo para guardar credencial...');
          const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
            title: "Guardar Credencial",
            defaultPath: path.join(app.getPath('documents'), `credencial_${empleado.qr_asignado}.pdf`),
            filters: [{ name: 'PDF', extensions: ['pdf'] }]
          });

          if (canceled || !filePath) {
            console.log('[IPC] Usuario canceló la operación');
            return resolve({ error: "Operación cancelada" });
          }

          console.log('[IPC] Generando credencial PDF en:', filePath);
          try {
            await generarCredencialPDF(empleado, filePath);
            
            // Verificar que el archivo se creó correctamente
            if (!fs.existsSync(filePath)) {
              console.error('[IPC] El archivo PDF no se creó en la ruta esperada');
              return resolve({ error: 'El archivo PDF no se pudo crear. Verifique los permisos de escritura.' });
            }
            
            const stats = fs.statSync(filePath);
            if (stats.size === 0) {
              console.error('[IPC] El archivo PDF está vacío');
              return resolve({ error: 'El archivo PDF se creó pero está vacío.' });
            }
            
            console.log('[IPC] Credencial generada exitosamente. Tamaño:', stats.size, 'bytes');
            
            // Intentar abrir el archivo con la aplicación predeterminada
            try {
              await shell.openPath(filePath);
              console.log('[IPC] Archivo abierto con aplicación predeterminada');
            } catch (openError) {
              console.warn('[IPC] No se pudo abrir el archivo automáticamente:', openError.message);
              // Continuar de todas formas, el archivo se generó correctamente
            }
            
            resolve({ success: true, path: filePath });
          } catch (genError) {
            console.error('[IPC] Error generando credencial PDF:', genError);
            console.error('[IPC] Stack trace:', genError.stack);
            resolve({ error: `Error al generar credencial: ${genError.message}` });
          }
        } catch (error) {
          console.error('[IPC] Error en generar-credencial:', error);
          resolve({ error: error.message || 'Error desconocido al generar credencial' });
        }
      });
    });

    // Generar credenciales para todos los empleados
    ipcMain.handle('generar-credenciales-todos', async (_, { carpetaDestino }) => {
      return new Promise(async (resolve) => {
        try {
          const empleados = await new Promise((res, rej) => {
            db.obtenerEmpleados((err, result) => {
              if (err) rej(err);
              else res(result);
            });
          });

          const resultados = [];
          for (const empleado of empleados) {
            const nombreArchivo = `credencial_${empleado.qr_asignado}.pdf`;
            const rutaArchivo = path.join(carpetaDestino, nombreArchivo);
            try {
              await generarCredencialPDF(empleado, rutaArchivo);
              resultados.push({ empleado: empleado.nombre, success: true, path: rutaArchivo });
            } catch (error) {
              resultados.push({ empleado: empleado.nombre, success: false, error: error.message });
            }
          }

          resolve({ success: true, resultados });
        } catch (error) {
          resolve({ error: error.message });
        }
      });
    });

    // Handler para verificar credencial digital
    ipcMain.handle('verificar-credencial', async (_, tokenBase64) => {
      return new Promise((resolve) => {
        try {
          // Validar que el token no esté vacío
          if (!tokenBase64 || typeof tokenBase64 !== 'string' || tokenBase64.trim().length === 0) {
            return resolve({ 
              valida: false, 
              error: 'El token de verificación está vacío. Por favor escanee el código QR de verificación de la credencial o el código de barras del empleado.' 
            });
          }
          
          const inputLimpio = tokenBase64.trim();
          
          // Intentar primero como código de barras (verificación simple)
          // Los códigos de barras típicamente tienen formato: LETRAS + NÚMEROS (ej: ADM000100)
          const esCodigoBarras = /^[A-Z]{2,4}\d+$/.test(inputLimpio);
          
          if (esCodigoBarras) {
            // Verificación simple por código de barras (menos seguro pero funcional)
            console.log('[Verificar] Detectado código de barras, verificando empleado...');
            db.obtenerEmpleadoPorQR(inputLimpio, (err, empleado) => {
              if (err || !empleado) {
                // Intentar variaciones comunes del código de barras
                const variaciones = [];
                if (inputLimpio.length > 3) {
                  variaciones.push(inputLimpio.substring(0, inputLimpio.length - 1));
                }
                if (inputLimpio.length > 4) {
                  variaciones.push(inputLimpio.substring(0, inputLimpio.length - 2));
                }
                
                let encontrado = false;
                function intentarVariacion(index) {
                  if (index >= variaciones.length) {
                    return resolve({ 
                      valida: false, 
                      error: `Empleado no encontrado con código: ${inputLimpio}. Verifique que el código de barras sea correcto.`,
                      tipo: 'codigo_barras'
                    });
                  }
                  
                  db.obtenerEmpleadoPorQR(variaciones[index], (err2, emp) => {
                    if (emp && !encontrado) {
                      encontrado = true;
                      resolve({ 
                        valida: true, 
                        empleado: {
                          nombre: emp.nombre,
                          apellido: emp.apellido,
                          area: emp.area,
                          qr_asignado: emp.qr_asignado
                        },
                        tipo: 'codigo_barras',
                        advertencia: 'Verificación por código de barras (menos seguro que QR criptográfico)'
                      });
                    } else {
                      intentarVariacion(index + 1);
                    }
                  });
                }
                
                if (variaciones.length > 0) {
                  intentarVariacion(0);
                } else {
                  resolve({ 
                    valida: false, 
                    error: `Empleado no encontrado con código: ${inputLimpio}. Verifique que el código de barras sea correcto.`,
                    tipo: 'codigo_barras'
                  });
                }
              } else {
                resolve({ 
                  valida: true, 
                  empleado: {
                    nombre: empleado.nombre,
                    apellido: empleado.apellido,
                    area: empleado.area,
                    qr_asignado: empleado.qr_asignado
                  },
                  tipo: 'codigo_barras',
                  advertencia: 'Verificación por código de barras (menos seguro que QR criptográfico)'
                });
              }
            });
            return;
          }
          
          // Si no es código de barras, intentar como token QR criptográfico
          // Decodificar token
          let tokenJson, token;
          try {
            tokenJson = Buffer.from(inputLimpio, 'base64').toString('utf8');
            token = JSON.parse(tokenJson);
          } catch (parseError) {
            return resolve({ 
              valida: false, 
              error: `El código escaneado no es un token de verificación válido ni un código de barras reconocido. Asegúrese de escanear el código QR de verificación (ubicado en la segunda página de la credencial) o el código de barras del empleado. Error: ${parseError.message}` 
            });
          }
          
          // Cargar clave pública
          if (!fs.existsSync(PUBLIC_KEY_PATH)) {
            return resolve({ 
              valida: false, 
              error: 'Clave pública no encontrada. No se puede verificar la credencial.' 
            });
          }
          
          const publicKey = fs.readFileSync(PUBLIC_KEY_PATH, 'utf8');
          
          // Verificar firma
          const firmaValida = verificarFirma(token.hash, token.firma, publicKey);
          
          if (!firmaValida) {
            return resolve({ 
              valida: false, 
              error: 'La firma digital no es válida. La credencial puede estar alterada.' 
            });
          }
          
          // Verificar emisor
          if (token.emisor !== ISSUER_NAME) {
            return resolve({ 
              valida: false, 
              error: 'El emisor de la credencial no es reconocido.' 
            });
          }
          
          // Obtener datos del empleado para verificación adicional
          db.obtenerEmpleadoPorId(token.id_empleado, (err, empleado) => {
            if (err || !empleado) {
              return resolve({ 
                valida: false, 
                error: 'Empleado no encontrado en el sistema.' 
              });
            }
            
            // Recrear hash con datos actuales del empleado
            const datosActuales = {
              nombre: empleado.nombre,
              apellido: empleado.apellido,
              area: empleado.area,
              qr_asignado: empleado.qr_asignado,
              fecha_emision: token.fecha_emision,
              id: empleado.id
            };
            
            const hashActual = crearHashCredencial(datosActuales);
            
            // Verificar que el hash coincida
            if (hashActual !== token.hash) {
              return resolve({ 
                valida: false, 
                error: 'Los datos de la credencial no coinciden con los registros del sistema. La credencial puede estar desactualizada o alterada.' 
              });
            }
            
            resolve({ 
              valida: true, 
              empleado: {
                nombre: empleado.nombre,
                apellido: empleado.apellido,
                area: empleado.area,
                qr_asignado: empleado.qr_asignado
              },
              fecha_emision: token.fecha_emision,
              emisor: token.emisor
            });
          });
        } catch (error) {
          resolve({ 
            valida: false, 
            error: `Error al verificar credencial: ${error.message}` 
          });
        }
      });
    });

    console.log('[Main] Todos los handlers IPC registrados correctamente');
    
    ipcMain.on('generar-pdf', async (event, { fecha, usuario }) => {
      try {
        const historial = await new Promise((resolve, reject) => {
          db.obtenerHistorialDia(fecha, (err, result) => {
            if (err) reject(err);
            else resolve(result);
          });
        });
    
        const { filePath } = await dialog.showSaveDialog({
          title: "Guardar Reporte de Asistencia",
          defaultPath: path.join(app.getPath('documents'), `asistencia_${fecha}.pdf`),
          filters: [{ name: 'PDF', extensions: ['pdf'] }]
        });
    
        if (!filePath) return;
    
        const doc = new PDFDocument({ 
          margin: 40,
          size: 'LETTER'
        });
        const stream = fs.createWriteStream(filePath);
        doc.pipe(stream);
    
        // Intentar cargar imagen del logo si existe
        const logoPath = path.join(__dirname, 'images', 'heineken.jpg');
        
        if (fs.existsSync(logoPath)) {
          try {
            doc.image(logoPath, {
              fit: [150, 80],
              align: 'center'
            });
            doc.moveDown(0.5);
          } catch (err) {
            console.log('No se pudo cargar el logo:', err.message);
          }
        }
    
        // Encabezado mejorado
        doc.fontSize(24)
          .font('Helvetica-Bold')
          .fillColor('#1c3e4e')
          .text('REPORTE DE ASISTENCIA', { align: 'center' });
        
        doc.moveDown(0.5);
        
        // Línea decorativa
        doc.rect(50, doc.y, 500, 2).fill('#3498db');
        doc.moveDown(0.8);
        
        doc.fontSize(11)
          .font('Helvetica')
          .fillColor('#34495e')
          .text(`Fecha: ${fecha}`, { align: 'center' })
          .text(`Generado por: ${usuario}`, { align: 'center' })
          .text(`Fecha de reporte: ${new Date().toLocaleString('es-MX')}`, { align: 'center' })
          .moveDown(1);
    
        // Tabla mejorada ajustada al ancho de página (LETTER = 612 puntos, margen 40 cada lado = 532 puntos disponibles)
        const pageWidth = 612;
        const margins = 40;
        const availableWidth = pageWidth - (margins * 2);
        
        const headers = ['Nombre', 'Área', 'Entrada', 'Salida', 'Retardo/Extra'];
        // Anchos proporcionales que sumen el ancho disponible
        const columnWidths = [
          availableWidth * 0.38,  // Nombre: 38%
          availableWidth * 0.20,  // Área: 20%
          availableWidth * 0.13,  // Entrada: 13%
          availableWidth * 0.13,  // Salida: 13%
          availableWidth * 0.16   // Retardo/Extra: 16%
        ];
        const marginLeft = margins;
        const colGap = 5;
        const rowHeight = 22;
        let y = doc.y + 15;
    
        // Encabezado de tabla con mejor diseño
        let x = marginLeft;
        const totalWidth = columnWidths.reduce((a, b) => a + b, 0) + colGap * (headers.length - 1);
        
        // Fondo del encabezado
        doc.save();
        doc.rect(x - 3, y - 4, totalWidth + 6, rowHeight + 3)
          .fill('#3498db');
        doc.restore();
    
        // Encabezados con texto blanco
        doc.font('Helvetica-Bold').fontSize(10).fillColor('#ffffff');
        x = marginLeft;
        headers.forEach((header, i) => {
          doc.text(header, x, y, { width: columnWidths[i], align: i >= 2 ? 'center' : 'left' });
          x += columnWidths[i] + colGap;
        });
    
        // Contenido de la tabla con mejor formato
        doc.font('Helvetica').fontSize(9);
        y += rowHeight + 2;
        
        historial.forEach((registro, index) => {
          // Verificar si necesita nueva página antes de dibujar la fila
          if (y + rowHeight > doc.page.height - 50) {
            doc.addPage();
            y = 50;
            
            // Redibujar encabezado de tabla en nueva página
            x = marginLeft;
            doc.save();
            doc.rect(x - 3, y - 4, totalWidth + 6, rowHeight + 3)
              .fill('#3498db');
            doc.restore();
            
            doc.font('Helvetica-Bold').fontSize(10).fillColor('#ffffff');
            x = marginLeft;
            headers.forEach((header, i) => {
              doc.text(header, x, y, { width: columnWidths[i], align: i >= 2 ? 'center' : 'left' });
              x += columnWidths[i] + colGap;
            });
            doc.font('Helvetica').fontSize(9);
            y += rowHeight + 2;
          }
          
          // Alternar color de fondo para mejor legibilidad
          if (index % 2 === 0) {
            doc.save();
            doc.rect(marginLeft - 3, y - 2, totalWidth + 6, rowHeight)
              .fill('#f8f9fa');
            doc.restore();
          }
          
          x = marginLeft;
          doc.fillColor('#2c3e50');
          
          // Nombre (con truncamiento si es muy largo)
          const nombreCompleto = `${registro.nombre} ${registro.apellido}`;
          doc.text(nombreCompleto, x, y, { 
            width: columnWidths[0], 
            align: 'left',
            ellipsis: true
          });
          x += columnWidths[0] + colGap;
    
          // Área
          doc.text(registro.area, x, y, { 
            width: columnWidths[1], 
            align: 'left',
            ellipsis: true
          });
          x += columnWidths[1] + colGap;
    
          // Entrada
          doc.text(registro.hora_entrada ? registro.hora_entrada.substring(0, 5) : '--:--', x, y, { 
            width: columnWidths[2], 
            align: 'center' 
          });
          x += columnWidths[2] + colGap;
    
          // Salida
          doc.text(registro.hora_salida ? registro.hora_salida.substring(0, 5) : '--:--', x, y, { 
            width: columnWidths[3], 
            align: 'center' 
          });
          x += columnWidths[3] + colGap;
    
          // Retardo/Horas Extra con mejor formato
          const esOperativo = registro.area && registro.area.toLowerCase() === 'operativo';
          const esAyudante = registro.area && registro.area.toLowerCase() === 'ayudante';
          const horarioIndefinido = esOperativo || esAyudante;
          let retardoExtra = '--';
          
          if (registro.minutos_retardo && registro.minutos_retardo > 0) {
            retardoExtra = `Ret: ${registro.minutos_retardo}`;
            doc.fillColor('#e74c3c'); // Rojo para retardo
          } else if (registro.minutos_extra !== null && registro.minutos_extra !== undefined) {
            if (horarioIndefinido && registro.hora_salida) {
              retardoExtra = 'Correcto';
              doc.fillColor('#2ecc71'); // Verde
            } else if (registro.minutos_extra > 0) {
              retardoExtra = `Extra: ${registro.minutos_extra}`;
              doc.fillColor('#2ecc71'); // Verde para horas extra
            } else if (registro.minutos_extra < 0) {
              retardoExtra = `Antes: ${Math.abs(registro.minutos_extra)}`;
              doc.fillColor('#f39c12'); // Naranja para salida antes
            } else {
              retardoExtra = '--';
              doc.fillColor('#7f8c8d');
            }
          } else {
            doc.fillColor('#7f8c8d');
          }
          
          doc.text(retardoExtra, x, y, { 
            width: columnWidths[4], 
            align: 'center',
            ellipsis: true
          });
          y += rowHeight;
        });
        
        // Pie de página
        const totalPages = doc.bufferedPageRange().count;
        for (let i = 0; i < totalPages; i++) {
          doc.switchToPage(i);
          doc.fontSize(8)
            .fillColor('#95a5a6')
            .text(
              `Página ${i + 1} de ${totalPages} - Generado el ${new Date().toLocaleString('es-MX')}`,
              margins,
              doc.page.height - 25,
              { align: 'center', width: availableWidth }
            );
        }
    
        doc.end();
        stream.on('finish', () => event.sender.send('pdf-generado', { success: true, path: filePath }));
        stream.on('error', (err) => event.sender.send('pdf-generado', { success: false, error: err.message }));
    
      } catch (error) {
        event.sender.send('pdf-generado', { success: false, error: error.message });
      }
    });

    ipcMain.on('generar-pdf-semanal', async (event, { fechaInicio, fechaFin, usuario }) => {
      try {
        const estadisticas = await new Promise((resolve, reject) => {
          db.obtenerHistorialSemanal(fechaInicio, fechaFin, (err, result) => {
            if (err) reject(err);
            else resolve(result);
          });
        });
    
        const { filePath } = await dialog.showSaveDialog({
          title: "Guardar Reporte Semanal",
          defaultPath: path.join(app.getPath('documents'), `reporte_semanal_${fechaInicio}_${fechaFin}.pdf`),
          filters: [{ name: 'PDF', extensions: ['pdf'] }]
        });
    
        if (!filePath) return;
    
        const doc = new PDFDocument({ margin: 50 });
        const stream = fs.createWriteStream(filePath);
        doc.pipe(stream);
    
        // Encabezado
        doc.fontSize(20).text('REPORTE SEMANAL DE ASISTENCIA', { align: 'center' });
        doc.fontSize(12)
          .text(`Período: ${fechaInicio} al ${fechaFin}`, { align: 'center' })
          .text(`Generado por: ${usuario}`, { align: 'center' })
          .text(`Fecha de reporte: ${new Date().toLocaleString()}`, { align: 'center' })
          .moveDown(1);
    
        // Resumen general
        let totalEmpleados = estadisticas.length;
        let totalRetardos = 0;
        let totalMinutosRetardo = 0;
        let totalMinutosExtra = 0;
        
        estadisticas.forEach(stat => {
          totalRetardos += stat.totalRetardos;
          totalMinutosRetardo += stat.totalMinutosRetardo;
          totalMinutosExtra += stat.totalMinutosExtra;
        });
        
        doc.fontSize(14).text('RESUMEN GENERAL', { underline: true }).moveDown(0.5);
        doc.fontSize(11)
          .text(`Total de empleados: ${totalEmpleados}`)
          .text(`Total de retardos: ${totalRetardos}`)
          .text(`Total minutos de retardo: ${totalMinutosRetardo} min (${(totalMinutosRetardo / 60).toFixed(1)} horas)`)
          .text(`Total minutos extra: ${totalMinutosExtra} min (${(totalMinutosExtra / 60).toFixed(1)} horas)`)
          .moveDown(1);
    
        // Detalle por empleado
        doc.fontSize(14).text('DETALLE POR EMPLEADO', { underline: true }).moveDown(0.5);
        
        estadisticas.forEach((stat, index) => {
          if (index > 0) {
            doc.moveDown(0.5);
          }
          
          doc.fontSize(12).font('Helvetica-Bold')
            .text(`${stat.empleado.nombre} ${stat.empleado.apellido} - ${stat.empleado.area}`);
          
          doc.fontSize(10).font('Helvetica')
            .text(`Horario: ${stat.empleado.hora_entrada_esperada} - ${stat.empleado.hora_salida_esperada}`)
            .text(`Días trabajados: ${stat.totalDias}`)
            .text(`Retardos: ${stat.totalRetardos} (${stat.totalMinutosRetardo} min total)`)
            .text(`Minutos extra: ${stat.totalMinutosExtra} min`)
            .text(`Minutos antes de salida: ${stat.totalMinutosAntes} min`);
        });
    
        doc.end();
        stream.on('finish', () => event.sender.send('pdf-generado', { success: true, path: filePath }));
        stream.on('error', (err) => event.sender.send('pdf-generado', { success: false, error: err.message }));
    
      } catch (error) {
        event.sender.send('pdf-generado', { success: false, error: error.message });
      }
    });

    ipcMain.on('generar-pdf-semanal', async (event, { fechaInicio, fechaFin, usuario }) => {
      try {
        const estadisticas = await new Promise((resolve, reject) => {
          db.obtenerHistorialSemanal(fechaInicio, fechaFin, (err, result) => {
            if (err) reject(err);
            else resolve(result);
          });
        });
    
        const { filePath } = await dialog.showSaveDialog({
          title: "Guardar Reporte Semanal",
          defaultPath: path.join(app.getPath('documents'), `reporte_semanal_${fechaInicio}_${fechaFin}.pdf`),
          filters: [{ name: 'PDF', extensions: ['pdf'] }]
        });
    
        if (!filePath) return;
    
        const doc = new PDFDocument({ margin: 50 });
        const stream = fs.createWriteStream(filePath);
        doc.pipe(stream);
    
        // Encabezado
        doc.fontSize(20).text('REPORTE SEMANAL DE ASISTENCIA', { align: 'center' });
        doc.fontSize(12)
          .text(`Período: ${fechaInicio} al ${fechaFin}`, { align: 'center' })
          .text(`Generado por: ${usuario}`, { align: 'center' })
          .text(`Fecha de reporte: ${new Date().toLocaleString()}`, { align: 'center' })
          .moveDown(1);
    
        // Resumen general
        let totalEmpleados = estadisticas.length;
        let totalRetardos = 0;
        let totalMinutosRetardo = 0;
        let totalMinutosExtra = 0;
        
        estadisticas.forEach(stat => {
          totalRetardos += stat.totalRetardos;
          totalMinutosRetardo += stat.totalMinutosRetardo;
          totalMinutosExtra += stat.totalMinutosExtra;
        });
        
        doc.fontSize(14).text('RESUMEN GENERAL', { underline: true }).moveDown(0.5);
        doc.fontSize(11)
          .text(`Total de empleados: ${totalEmpleados}`)
          .text(`Total de retardos: ${totalRetardos}`)
          .text(`Total minutos de retardo: ${totalMinutosRetardo} min (${(totalMinutosRetardo / 60).toFixed(1)} horas)`)
          .text(`Total minutos extra: ${totalMinutosExtra} min (${(totalMinutosExtra / 60).toFixed(1)} horas)`)
          .moveDown(1);
    
        // Detalle por empleado
        doc.fontSize(14).text('DETALLE POR EMPLEADO', { underline: true }).moveDown(0.5);
        
        estadisticas.forEach((stat, index) => {
          if (index > 0) {
            doc.moveDown(0.5);
          }
          
          doc.fontSize(12).font('Helvetica-Bold')
            .text(`${stat.empleado.nombre} ${stat.empleado.apellido} - ${stat.empleado.area}`);
          
          doc.fontSize(10).font('Helvetica')
            .text(`Horario: ${stat.empleado.hora_entrada_esperada} - ${stat.empleado.hora_salida_esperada}`)
            .text(`Días trabajados: ${stat.totalDias}`)
            .text(`Retardos: ${stat.totalRetardos} (${stat.totalMinutosRetardo} min total)`)
            .text(`Minutos extra: ${stat.totalMinutosExtra} min`)
            .text(`Minutos antes de salida: ${stat.totalMinutosAntes} min`);
        });
    
        doc.end();
        stream.on('finish', () => event.sender.send('pdf-generado', { success: true, path: filePath }));
        stream.on('error', (err) => event.sender.send('pdf-generado', { success: false, error: err.message }));
    
      } catch (error) {
        event.sender.send('pdf-generado', { success: false, error: error.message });
      }
    });
  });
});

app.on('window-all-closed', () => {
  // Limpiar todos los atajos globales
  globalShortcut.unregisterAll();
  if (process.platform !== 'darwin') app.quit();
});

// Limpiar atajos cuando la app se cierra
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});