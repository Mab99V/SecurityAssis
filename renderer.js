// Verificar que estamos en el contexto correcto
console.log('[Init] Renderer.js cargado');
console.log('[Init] window disponible:', typeof window !== 'undefined');
console.log('[Init] document disponible:', typeof document !== 'undefined');

// Elementos del DOM
const elements = {
    // Elementos principales
    barcodeInput: document.getElementById('barcode-input'),
    resultadoDiv: document.getElementById('resultado'),
    iniciarDiaBtn: document.getElementById('iniciar-dia'),
    cerrarDiaBtn: document.getElementById('cerrar-dia'),
    estadoDiaElement: document.getElementById('estado-dia'),
    historialContainer: document.getElementById('historial-container'),
    fechaActualElement: document.getElementById('fecha-actual'),
    generarPdfBtn: document.getElementById('generar-pdf'),
    cierreSemanaBtn: document.getElementById('cierre-semana'),
    reporteRangoBtn: document.getElementById('reporte-rango'),
    configuracionBtn: document.getElementById('configuracion'),
    configModal: document.getElementById('config-modal'),
    configForm: document.getElementById('config-form'),
    configHoraInicio: document.getElementById('config-hora-inicio'),
    configHoraCierre: document.getElementById('config-hora-cierre'),
    configInicioHabilitado: document.getElementById('config-inicio-habilitado'),
    configCierreHabilitado: document.getElementById('config-cierre-habilitado'),
    configError: document.getElementById('config-error'),
    configCancelBtn: document.getElementById('config-cancel-btn'),
  
    // Elementos de autenticación
    authModal: document.getElementById('auth-modal'),
    authForm: document.getElementById('auth-form'),
    authTitle: document.getElementById('auth-title'),
    authUser: document.getElementById('auth-user'),
    authPass: document.getElementById('auth-pass'),
    authError: document.getElementById('auth-error'),
    
    // Elementos de rango de fechas
    rangoModal: document.getElementById('rango-modal'),
    rangoForm: document.getElementById('rango-form'),
    rangoFechaInicio: document.getElementById('rango-fecha-inicio'),
    rangoFechaFin: document.getElementById('rango-fecha-fin'),
    rangoError: document.getElementById('rango-error'),
    rangoCancelBtn: document.getElementById('rango-cancel-btn'),
    
    // Elementos de gestión de empleados
    gestionarEmpleadosBtn: document.getElementById('gestionar-empleados'),
    verificarCredencialBtn: document.getElementById('verificar-credencial'),
    verificarCredencialModal: document.getElementById('verificar-credencial-modal'),
    verificarCredencialInput: document.getElementById('verificar-credencial-input'),
    verificarCredencialBtnVerificar: document.getElementById('verificar-credencial-btn'),
    verificarCredencialCerrarBtn: document.getElementById('verificar-credencial-cerrar-btn'),
    verificarCredencialError: document.getElementById('verificar-credencial-error'),
    verificarCredencialResultado: document.getElementById('verificar-credencial-resultado'),
    empleadosModal: document.getElementById('empleados-modal'),
    empleadosLista: document.getElementById('empleados-lista'),
    empleadosGenerarTodosBtn: document.getElementById('empleados-generar-todos'),
    empleadosCerrarBtn: document.getElementById('empleados-cerrar-btn'),
    empleadosNuevoBtn: document.getElementById('empleados-nuevo-btn'),
    nuevoEmpleadoModal: document.getElementById('nuevo-empleado-modal'),
    nuevoEmpleadoForm: document.getElementById('nuevo-empleado-form'),
    nuevoEmpleadoError: document.getElementById('nuevo-empleado-error'),
    nuevoEmpleadoCancelBtn: document.getElementById('nuevo-empleado-cancel-btn')
  };
  
  // Log de elementos encontrados
  console.log('[Init] Elementos encontrados:', {
    barcodeInput: !!elements.barcodeInput,
    iniciarDiaBtn: !!elements.iniciarDiaBtn,
    cerrarDiaBtn: !!elements.cerrarDiaBtn,
    generarPdfBtn: !!elements.generarPdfBtn,
    cierreSemanaBtn: !!elements.cierreSemanaBtn,
    reporteRangoBtn: !!elements.reporteRangoBtn,
    configuracionBtn: !!elements.configuracionBtn,
    gestionarEmpleadosBtn: !!elements.gestionarEmpleadosBtn
  });
  
  // Variables de estado
  let currentAuthResolve = null;
  
  // Variables para captura de código de barras
  let barcodeBuffer = '';
  let barcodeTimeout = null;
  let ultimoBarcode = '';
  let ultimoBarcodeTime = 0;
  let ultimoBarcodeRegistrado = ''; // Código del último registro exitoso
  let ultimoBarcodeRegistradoTime = 0; // Tiempo del último registro exitoso
  const BLOQUEO_REPESCANEO_MS = 10000; // 10 segundos para códigos de barras (aumentado para evitar duplicados)
  const TIMEOUT_BARCODE_MS = 100; // Tiempo de espera para completar el código
  
  // Función auxiliar para verificar si hay modales abiertos
  function hayModalesAbiertos() {
    return (
      (elements.authModal && elements.authModal.style.display === 'flex') ||
      (elements.configModal && elements.configModal.style.display === 'flex') ||
      (elements.rangoModal && elements.rangoModal.style.display === 'flex') ||
      (elements.empleadosModal && elements.empleadosModal.style.display === 'flex') ||
      (elements.nuevoEmpleadoModal && elements.nuevoEmpleadoModal.style.display === 'flex') ||
      (elements.verificarCredencialModal && elements.verificarCredencialModal.style.display === 'flex') ||
      document.getElementById('retardo-modal')?.style.display === 'flex' ||
      document.getElementById('correcto-modal')?.style.display === 'flex' ||
      document.getElementById('salida-fuera-modal')?.style.display === 'flex'
    );
  }
  
  // Credenciales fijas
  const CREDENCIALES_VALIDAS = {
    usuario: "logistica",
    contraseña: "ilogi"
  };
  
  // Función para mostrar fecha actual
  function mostrarFechaActual() {
    if (!elements.fechaActualElement) return;
  
    const hoy = new Date();
    elements.fechaActualElement.textContent = hoy.toLocaleDateString('es-MX', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  
  // Función para mostrar el modal de autenticación
  function mostrarAuthModal(accion = "") {
    return new Promise((resolve) => {
      // Verificar que los elementos existan
      if (!elements.authModal || !elements.authForm || !elements.authUser || !elements.authPass || !elements.authError || !elements.authTitle) {
        console.error('Elementos de autenticación no encontrados');
        resolve(null);
        return;
      }
  
      // Configurar el modal
      elements.authTitle.textContent = accion ? `Autenticación - ${accion}` : 'Autenticación';
      elements.authUser.value = '';
      elements.authPass.value = '';
      elements.authError.style.display = 'none';
      elements.authError.textContent = '';
      elements.authModal.style.display = 'flex';
      elements.authUser.focus();
  
      // Manejador temporal para el submit
      const handleSubmit = async (e) => {
        e.preventDefault();
  
        const usuario = elements.authUser.value.trim();
        const contraseña = elements.authPass.value;
  
        // Validación simple
        if (usuario === CREDENCIALES_VALIDAS.usuario && contraseña === CREDENCIALES_VALIDAS.contraseña) {
          elements.authModal.style.display = 'none';
          elements.authForm.removeEventListener('submit', handleSubmit);
          resolve(usuario);
        } else {
          mostrarErrorAuth('Credenciales incorrectas. Usuario: logistica, Contraseña: ilogi');
        }
      };
  
      // Agregar event listener
      elements.authForm.addEventListener('submit', handleSubmit);
  
      // Manejador para botón cancelar
      const cancelBtn = document.getElementById('auth-cancel-btn');
      const handleCancel = () => {
        elements.authModal.style.display = 'none';
        elements.authForm.removeEventListener('submit', handleSubmit);
        if (cancelBtn) {
          cancelBtn.removeEventListener('click', handleCancel);
        }
        document.removeEventListener('keydown', handleEsc);
        resolve(null);
      };
      
      if (cancelBtn) {
        cancelBtn.addEventListener('click', handleCancel);
      }
  
      // Permitir cierre con ESC
      const handleEsc = (e) => {
        if (e.key === 'Escape') {
          handleCancel();
        }
      };
      document.addEventListener('keydown', handleEsc);
    });
  }
  
  // Función para mostrar errores en el modal
  function mostrarErrorAuth(mensaje) {
    if (!elements.authError) {
      console.error('Elemento auth-error no encontrado');
      return;
    }
  
    elements.authError.textContent = mensaje;
    elements.authError.style.display = 'block';
  
    // Ocultar después de 3 segundos
    setTimeout(() => {
      if (elements.authError) {
        elements.authError.style.display = 'none';
      }
    }, 3000);
  }
  
  // Función para mostrar resultados
  function mostrarResultado(resultado) {
    if (!elements.resultadoDiv) return;
  
    const div = document.createElement('div');
    div.className = `registro-exitoso ${resultado.tipo === 'error' ? 'error' : resultado.tipo === 'warning' ? 'warning' : ''}`;
  
    let extra = '';
    if (typeof resultado.total !== "undefined") {
      extra += `<p><strong>Total registros:</strong> ${resultado.total}</p>`;
      extra += `<p><strong>Completos:</strong> ${resultado.completos}</p>`;
      extra += `<p><strong>Pendientes:</strong> ${resultado.pendientes}</p>`;
    }
  
    div.innerHTML = `
        <h3><i class="fas fa-${
          resultado.tipo === 'error'
            ? 'exclamation-circle'
            : resultado.tipo === 'warning'
            ? 'exclamation-triangle'
            : 'check-circle'
        }"></i> ${resultado.titulo || resultado.tipo.toUpperCase()}</h3>
        ${resultado.mensaje ? `<p>${resultado.mensaje}</p>` : ''}
        ${resultado.fecha ? `<p><strong>Fecha:</strong> ${resultado.fecha}</p>` : ''}
        ${resultado.hora ? `<p><strong>Hora:</strong> ${resultado.hora}</p>` : ''}
        ${resultado.empleado ? `
            <p><strong>Nombre:</strong> ${resultado.empleado.nombre} ${resultado.empleado.apellido}</p>
            <p><strong>Área:</strong> ${resultado.empleado.area}</p>
        ` : ''}
        ${resultado.filePath ? `<div class="file-path">${resultado.filePath}</div>` : ''}
        ${extra}
    `;
  
    elements.resultadoDiv.innerHTML = '';
    elements.resultadoDiv.appendChild(div);
  }
  
  // Función para mostrar errores
  function mostrarError(titulo, mensaje) {
    mostrarResultado({
      tipo: 'error',
      titulo: titulo,
      mensaje: mensaje
    });
  }
  
  // Función para mostrar modal de retardo grande
  function mostrarRetardoModal(minutosRetardo, empleado) {
    const modal = document.getElementById('retardo-modal');
    const minutosElement = document.getElementById('retardo-minutos');
    const empleadoElement = document.getElementById('retardo-empleado');
    const fotoContainer = document.getElementById('retardo-foto-container');
    const fotoImg = document.getElementById('retardo-foto');
    
    if (!modal || !minutosElement || !empleadoElement) return;
    
    minutosElement.textContent = minutosRetardo;
    empleadoElement.textContent = `${empleado.nombre} ${empleado.apellido} - ${empleado.area}`;
    
    // Mostrar foto si existe
    if (fotoContainer && fotoImg && empleado.foto_path) {
      const fotoSrc = empleado.foto_path.startsWith('file://') 
        ? empleado.foto_path 
        : `file://${empleado.foto_path}`;
      fotoImg.src = fotoSrc;
      fotoImg.onerror = () => {
        fotoContainer.style.display = 'none';
      };
      fotoContainer.style.display = 'block';
    } else if (fotoContainer) {
      fotoContainer.style.display = 'none';
    }
    
    modal.style.display = 'flex';
    
    // Cerrar automáticamente después de 5 segundos
    setTimeout(() => {
      modal.style.display = 'none';
    }, 5000);
    
    // Permitir cerrar con clic fuera o tecla ESC
    const cerrarModal = (e) => {
      if (e.target === modal || e.key === 'Escape') {
        modal.style.display = 'none';
        document.removeEventListener('click', cerrarModal);
        document.removeEventListener('keydown', cerrarModal);
      }
    };
    
    setTimeout(() => {
      document.addEventListener('click', cerrarModal);
      document.addEventListener('keydown', cerrarModal);
    }, 500);
  }
  
  // Función para mostrar modal de correcto grande
  function mostrarCorrectoModal(empleado, enTolerancia = false, tipo = 'entrada') {
    const modal = document.getElementById('correcto-modal');
    const empleadoElement = document.getElementById('correcto-empleado');
    const textoElement = document.getElementById('correcto-texto');
    const fotoContainer = document.getElementById('correcto-foto-container');
    const fotoImg = document.getElementById('correcto-foto');
    
    if (!modal || !empleadoElement) return;
    
    empleadoElement.textContent = `${empleado.nombre} ${empleado.apellido} - ${empleado.area}`;
    
    // Configurar el texto según el tipo y estado
    if (textoElement) {
      if (tipo === 'salida') {
        textoElement.textContent = 'SALIDA REGISTRADA';
      } else {
        textoElement.textContent = 'ACCESO CORRECTO';
      }
    }
    
    // Mostrar foto si existe
    if (fotoContainer && fotoImg && empleado.foto_path) {
      const fotoSrc = empleado.foto_path.startsWith('file://') 
        ? empleado.foto_path 
        : `file://${empleado.foto_path}`;
      fotoImg.src = fotoSrc;
      fotoImg.onerror = () => {
        fotoContainer.style.display = 'none';
      };
      fotoContainer.style.display = 'block';
    } else if (fotoContainer) {
      fotoContainer.style.display = 'none';
    }
    
    modal.style.display = 'flex';
    
    // Cerrar automáticamente después de 3 segundos (más rápido que el de retardo)
    setTimeout(() => {
      modal.style.display = 'none';
      // Restaurar texto original
      if (textoElement) {
        textoElement.textContent = 'ACCESO CORRECTO';
      }
    }, 3000);
    
    // Permitir cerrar con clic fuera o tecla ESC
    const cerrarModal = (e) => {
      if (e.target === modal || e.key === 'Escape') {
        modal.style.display = 'none';
        // Restaurar texto original
        if (textoElement) {
          textoElement.textContent = 'ACCESO CORRECTO';
        }
        document.removeEventListener('click', cerrarModal);
        document.removeEventListener('keydown', cerrarModal);
      }
    };
    
    setTimeout(() => {
      document.addEventListener('click', cerrarModal);
      document.addEventListener('keydown', cerrarModal);
    }, 500);
  }
  
  // Función para mostrar modal de salida fuera de horario
  function mostrarSalidaFueraHorarioModal(empleado, minutosExtra) {
    const modal = document.getElementById('salida-fuera-modal');
    const empleadoElement = document.getElementById('salida-fuera-empleado');
    const minutosElement = document.getElementById('salida-fuera-minutos');
    const fotoContainer = document.getElementById('salida-fuera-foto-container');
    const fotoImg = document.getElementById('salida-fuera-foto');
    
    if (!modal || !empleadoElement) return;
    
    empleadoElement.textContent = `${empleado.nombre} ${empleado.apellido} - ${empleado.area}`;
    if (minutosElement) {
      minutosElement.textContent = minutosExtra;
    }
    
    // Mostrar foto si existe
    if (fotoContainer && fotoImg && empleado.foto_path) {
      const fotoSrc = empleado.foto_path.startsWith('file://') 
        ? empleado.foto_path 
        : `file://${empleado.foto_path}`;
      fotoImg.src = fotoSrc;
      fotoImg.onerror = () => {
        fotoContainer.style.display = 'none';
      };
      fotoContainer.style.display = 'block';
    } else if (fotoContainer) {
      fotoContainer.style.display = 'none';
    }
    
    modal.style.display = 'flex';
    
    // Cerrar automáticamente después de 5 segundos
    setTimeout(() => {
      modal.style.display = 'none';
    }, 5000);
    
    // Permitir cerrar con clic fuera o tecla ESC
    const cerrarModal = (e) => {
      if (e.target === modal || e.key === 'Escape') {
        modal.style.display = 'none';
        document.removeEventListener('click', cerrarModal);
        document.removeEventListener('keydown', cerrarModal);
      }
    };
    
    setTimeout(() => {
      document.addEventListener('click', cerrarModal);
      document.addEventListener('keydown', cerrarModal);
    }, 500);
  }
  
  // Función para verificar estado del día
  async function verificarEstadoDia() {
    if (!elements.estadoDiaElement) return;
  
    try {
      const estado = await window.electronAPI.verificarEstadoDia();
      const fecha = new Date().toISOString().split('T')[0];
  
      if (estado.cerrado) {
        elements.estadoDiaElement.innerHTML = `
                <span class="badge cerrado">
                    <i class="fas fa-lock"></i> Día cerrado
                </span>
            `;
        if (elements.scanBtn) elements.scanBtn.disabled = true;
      } else {
        elements.estadoDiaElement.innerHTML = `
                <span class="badge abierto">
                    <i class="fas fa-lock-open"></i> Día abierto
                </span>
                <small>Iniciado por: ${estado.usuario_apertura} a las ${estado.hora_apertura}</small>
            `;
        if (elements.scanBtn) elements.scanBtn.disabled = false;
      }
  
      await cargarHistorialDia(fecha);
    } catch (error) {
      console.error("Error verificando estado:", error);
    }
  }
  
  // Función para cargar historial del día
  async function cargarHistorialDia(fecha) {
    if (!elements.historialContainer) return;
  
    try {
      elements.historialContainer.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Cargando...</div>';
      const registros = await window.electronAPI.obtenerHistorialDia(fecha);
  
      if (!registros || registros.length === 0) {
        elements.historialContainer.innerHTML = '<div class="no-data">No hay registros para este día</div>';
        return;
      }
  
      let html = `
            <table>
                <thead>
                    <tr>
                        <th style="width: 80px;">Foto</th>
                        <th>Nombre</th>
                        <th>Área</th>
                        <th>Entrada</th>
                        <th>Salida</th>
                        <th>Retardo/Horas Extra</th>
                        <th>Estado</th>
                    </tr>
                </thead>
                <tbody>
        `;
  
      registros.forEach(reg => {
        const esOperativo = reg.area && reg.area.toLowerCase() === 'operativo';
        const esAyudante = reg.area && reg.area.toLowerCase() === 'ayudante';
        const horarioIndefinido = esOperativo || esAyudante;
        let retardoExtra = '--';
        if (reg.minutos_retardo && reg.minutos_retardo > 0) {
          retardoExtra = `<span style="color: #e74c3c;">Retardo: ${reg.minutos_retardo} min</span>`;
        }
        if (reg.minutos_extra !== null && reg.minutos_extra !== undefined) {
          if (horarioIndefinido) {
            // Para Operativo y Ayudante, mostrar "Correcto" en lugar de "Antes"
            if (reg.hora_salida) {
              retardoExtra = retardoExtra !== '--'
                ? `${retardoExtra}<br><span style="color: #2ecc71;">Correcto</span>`
                : `<span style="color: #2ecc71;">Correcto</span>`;
            }
          } else {
            // Para otras áreas, mostrar horas extra o tiempo antes
            if (reg.minutos_extra > 0) {
              retardoExtra = retardoExtra !== '--' 
                ? `${retardoExtra}<br><span style="color: #2ecc71;">Extra: ${reg.minutos_extra} min</span>`
                : `<span style="color: #2ecc71;">Extra: ${reg.minutos_extra} min</span>`;
            } else if (reg.minutos_extra < 0) {
              retardoExtra = retardoExtra !== '--'
                ? `${retardoExtra}<br><span style="color: #f39c12;">Antes: ${Math.abs(reg.minutos_extra)} min</span>`
                : `<span style="color: #f39c12;">Antes: ${Math.abs(reg.minutos_extra)} min</span>`;
            }
          }
        }
        
        // Generar HTML de la foto
        let fotoHTML = '<div style="width: 60px; height: 60px; background-color: #f0f0f0; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #999; font-size: 10px; text-align: center;">SIN<br>FOTO</div>';
        if (reg.foto_path) {
          const fotoSrc = reg.foto_path.startsWith('file://') 
            ? reg.foto_path 
            : `file://${reg.foto_path}`;
          fotoHTML = `<img src="${fotoSrc}" 
                           alt="${reg.nombre} ${reg.apellido}" 
                           style="width: 60px; height: 60px; object-fit: cover; border-radius: 4px; border: 2px solid #ddd;"
                           onerror="this.parentElement.innerHTML='<div style=\\'width: 60px; height: 60px; background-color: #f0f0f0; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #999; font-size: 10px; text-align: center;\\'>SIN<br>FOTO</div>'">`;
        }
        
        html += `
                <tr>
                    <td style="text-align: center; padding: 8px;">${fotoHTML}</td>
                    <td>${reg.nombre} ${reg.apellido}</td>
                    <td>${reg.area}</td>
                    <td>${reg.hora_entrada || '--:--'}</td>
                    <td>${reg.hora_salida || '--:--'}</td>
                    <td>${retardoExtra}</td>
                    <td class="${reg.estado === 'Completo' ? 'completo' : 'pendiente'}">
                        ${reg.estado}
                    </td>
                </tr>
            `;
      });
  
      html += `</tbody></table>`;
      elements.historialContainer.innerHTML = html;
    } catch (error) {
      elements.historialContainer.innerHTML = `
            <div class="error">
                <i class="fas fa-exclamation-triangle"></i> Error al cargar historial
            </div>
        `;
    }
  }
  
  // Función para iniciar día
  async function iniciarDia() {
    try {
      const usuario = await mostrarAuthModal("Iniciar día");
      if (!usuario) {
        console.log('Autenticación cancelada');
        return;
      }
  
      if (elements.iniciarDiaBtn) {
        elements.iniciarDiaBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Iniciando...';
        elements.iniciarDiaBtn.disabled = true;
      }
  
      const resultado = await window.electronAPI.iniciarDia(usuario);
  
      mostrarResultado({
        tipo: 'success',
        titulo: 'DÍA INICIADO',
        mensaje: `El día ha sido iniciado correctamente por ${usuario}`,
        fecha: resultado.fecha
      });
  
      await verificarEstadoDia();
    } catch (error) {
      mostrarError("Error al iniciar día", error.message || 'Ocurrió un error al iniciar el día');
    } finally {
      if (elements.iniciarDiaBtn) {
        elements.iniciarDiaBtn.innerHTML = '<i class="fas fa-calendar-day"></i> Iniciar Día';
        elements.iniciarDiaBtn.disabled = false;
      }
    }
  }
  
  // Función para cerrar día
  async function cerrarDia() {
    try {
      const usuario = await mostrarAuthModal("Cerrar día");
      if (!usuario) {
        console.log('Autenticación cancelada');
        return;
      }
  
      if (elements.cerrarDiaBtn) {
        elements.cerrarDiaBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Cerrando...';
        elements.cerrarDiaBtn.disabled = true;
      }
  
      const resultado = await window.electronAPI.cerrarDia(usuario);
  
      // Mensaje detallado confirmando que se guardó el histórico
      const mensajeDetallado = `
        El día ha sido cerrado correctamente por ${usuario}.
        <br><br>
        <strong>Resumen guardado en histórico:</strong>
        <br>• Total de empleados: ${resultado.total_empleados || 0}
        <br>• Total de registros: ${resultado.total || 0}
        <br>• Registros completos: ${resultado.completos || 0}
        <br>• Registros pendientes: ${resultado.pendientes || 0}
        <br>• Total de retardos: ${resultado.total_retardos || 0}
        <br>• Minutos de retardo: ${resultado.total_minutos_retardo || 0}
        <br>• Minutos extra: ${resultado.total_minutos_extra || 0}
        <br><br>
        <strong>✓ El histórico ha sido guardado permanentemente en la base de datos.</strong>
      `;
  
      mostrarResultado({
        tipo: 'success',
        titulo: 'DÍA CERRADO - HISTÓRICO GUARDADO',
        mensaje: mensajeDetallado,
        fecha: resultado.fecha,
        total: resultado.total,
        completos: resultado.completos,
        pendientes: resultado.pendientes
      });
      
      console.log('[Cierre] Histórico guardado:', {
        fecha: resultado.fecha,
        total_empleados: resultado.total_empleados,
        total_registros: resultado.total,
        completos: resultado.completos,
        pendientes: resultado.pendientes,
        total_retardos: resultado.total_retardos,
        total_minutos_retardo: resultado.total_minutos_retardo,
        total_minutos_extra: resultado.total_minutos_extra
      });
  
      await verificarEstadoDia();
    } catch (error) {
      mostrarError("Error al cerrar día", error.message || 'Ocurrió un error al cerrar el día');
    } finally {
      if (elements.cerrarDiaBtn) {
        elements.cerrarDiaBtn.innerHTML = '<i class="fas fa-calendar-check"></i> Cerrar Día';
        elements.cerrarDiaBtn.disabled = false;
      }
    }
  }
  
  // Función para generar reporte por rango de fechas
  async function generarReportePorRango() {
    try {
      const usuario = await mostrarAuthModal("Reporte por Rango");
      if (!usuario) {
        console.log('Autenticación cancelada');
        return;
      }
  
      // Verificar que los elementos del modal existan
      if (!elements.rangoModal || !elements.rangoForm || !elements.rangoFechaInicio || !elements.rangoFechaFin) {
        mostrarError("Error al configurar", "Elementos de rango de fechas no encontrados");
        return;
      }
      
      // Establecer fechas por defecto (últimos 7 días)
      const hoy = new Date();
      const hace7Dias = new Date();
      hace7Dias.setDate(hoy.getDate() - 7);
      
      elements.rangoFechaInicio.value = hace7Dias.toISOString().split('T')[0];
      elements.rangoFechaFin.value = hoy.toISOString().split('T')[0];
      
      // Limpiar error
      if (elements.rangoError) {
        elements.rangoError.style.display = 'none';
        elements.rangoError.textContent = '';
      }
      
      // Mostrar modal
      elements.rangoModal.style.display = 'flex';
      
      // Handler para submit
      const handleSubmit = async (e) => {
        e.preventDefault();
        
        const fechaInicio = elements.rangoFechaInicio.value;
        const fechaFin = elements.rangoFechaFin.value;
        
        // Validar fechas
        if (!fechaInicio || !fechaFin) {
          if (elements.rangoError) {
            elements.rangoError.textContent = 'Por favor, complete ambas fechas';
            elements.rangoError.style.display = 'block';
          }
          return;
        }
        
        // Validar que fecha inicio sea menor o igual a fecha fin
        if (new Date(fechaInicio) > new Date(fechaFin)) {
          if (elements.rangoError) {
            elements.rangoError.textContent = 'La fecha de inicio debe ser menor o igual a la fecha de fin';
            elements.rangoError.style.display = 'block';
          }
          return;
        }
        
        // Cerrar modal
        elements.rangoModal.style.display = 'none';
        elements.rangoForm.removeEventListener('submit', handleSubmit);
        
        if (elements.reporteRangoBtn) {
          elements.reporteRangoBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generando...';
          elements.reporteRangoBtn.disabled = true;
        }
        
        try {
          // Obtener historial del rango de fechas
          const historial = await window.electronAPI.obtenerHistorialRango({ fechaInicio, fechaFin });
          
          if (!historial || historial.length === 0) {
            mostrarError("Sin datos", `No hay registros de asistencia entre ${fechaInicio} y ${fechaFin}`);
            return;
          }
          
          // Generar PDF con el historial
          await new Promise((resolve) => {
            window.electronAPI.generarPDFSemanal({ fechaInicio, fechaFin, usuario, historial });
    
            window.electronAPI.onPDFGenerado((data) => {
              if (data.success) {
                mostrarResultado({
                  tipo: 'success',
                  titulo: 'REPORTE GENERADO',
                  mensaje: `El reporte del ${fechaInicio} al ${fechaFin} se ha generado correctamente`,
                  filePath: data.path
                });
              } else {
                mostrarError("Error al generar reporte", data.error || 'Ocurrió un error al generar el reporte');
              }
              resolve();
            });
          });
        } catch (error) {
          mostrarError("Error al generar reporte", error.message || 'Ocurrió un error al generar el reporte');
        } finally {
          if (elements.reporteRangoBtn) {
            elements.reporteRangoBtn.innerHTML = '<i class="fas fa-calendar-alt"></i> Reporte por Rango';
            elements.reporteRangoBtn.disabled = false;
          }
        }
      };
      
      // Handler para cancelar
      const handleCancel = () => {
        elements.rangoModal.style.display = 'none';
        elements.rangoForm.removeEventListener('submit', handleSubmit);
        if (elements.rangoCancelBtn) {
          elements.rangoCancelBtn.removeEventListener('click', handleCancel);
        }
        document.removeEventListener('keydown', handleEsc);
      };
      
      // Handler para ESC
      const handleEsc = (e) => {
        if (e.key === 'Escape') {
          handleCancel();
        }
      };
      
      // Agregar event listeners
      elements.rangoForm.addEventListener('submit', handleSubmit);
      if (elements.rangoCancelBtn) {
        elements.rangoCancelBtn.addEventListener('click', handleCancel);
      }
      document.addEventListener('keydown', handleEsc);
      
    } catch (error) {
      mostrarError("Error al generar reporte", error.message || 'Ocurrió un error al generar el reporte');
    }
  }
  
  // Función para mostrar configuración
  async function mostrarConfiguracion() {
    try {
      const usuario = await mostrarAuthModal("Configuración");
      if (!usuario) {
        console.log('Autenticación cancelada');
        return;
      }
      
      // Obtener configuración actual
      const config = await window.electronAPI.obtenerConfiguracion();
      
      // Verificar que los elementos existan
      if (!elements.configModal || !elements.configForm || !elements.configHoraInicio || 
          !elements.configHoraCierre || !elements.configInicioHabilitado || !elements.configCierreHabilitado) {
        mostrarError("Error al configurar", "Elementos de configuración no encontrados");
        return;
      }
      
      // Convertir hora HH:MM a formato time (HH:MM)
      const convertirHoraATime = (hora) => {
        if (!hora) return '07:00';
        // Si ya está en formato HH:MM, usarlo directamente
        if (hora.length === 5 && hora.includes(':')) {
          return hora;
        }
        return hora;
      };
      
      // Llenar el formulario con valores actuales
      elements.configHoraInicio.value = convertirHoraATime(config.hora_inicio_automatico || '07:00');
      elements.configHoraCierre.value = convertirHoraATime(config.hora_cierre_automatico || '03:00');
      elements.configInicioHabilitado.checked = config.inicio_automatico_habilitado === '1';
      elements.configCierreHabilitado.checked = config.cierre_automatico_habilitado === '1';
      
      // Limpiar error
      if (elements.configError) {
        elements.configError.style.display = 'none';
        elements.configError.textContent = '';
      }
      
      // Mostrar modal
      elements.configModal.style.display = 'flex';
      
      // Manejador para el submit
      const handleSubmit = async (e) => {
        e.preventDefault();
        
        const horaInicio = elements.configHoraInicio.value;
        const horaCierre = elements.configHoraCierre.value;
        const inicioHabilitado = elements.configInicioHabilitado.checked;
        const cierreHabilitado = elements.configCierreHabilitado.checked;
        
        // Validar formato de hora
        if (!horaInicio || !horaCierre) {
          if (elements.configError) {
            elements.configError.textContent = 'Por favor, complete todos los campos';
            elements.configError.style.display = 'block';
          }
          return;
        }
        
        // Normalizar formato de hora (asegurar HH:MM)
        const normalizarHora = (hora) => {
          if (!hora) return null;
          // Si viene del input type="time", ya está en formato HH:MM
          // Pero asegurémonos de que sea consistente
          const partes = hora.split(':');
          if (partes.length >= 2) {
            const horas = partes[0].padStart(2, '0');
            const minutos = partes[1].padStart(2, '0');
            return `${horas}:${minutos}`;
          }
          return hora;
        };
        
        const horaInicioNormalizada = normalizarHora(horaInicio);
        const horaCierreNormalizada = normalizarHora(horaCierre);
        
        const nuevaConfig = {
          hora_inicio_automatico: horaInicioNormalizada,
          hora_cierre_automatico: horaCierreNormalizada,
          inicio_automatico_habilitado: inicioHabilitado ? '1' : '0',
          cierre_automatico_habilitado: cierreHabilitado ? '1' : '0'
        };
        
        console.log('Guardando configuración:', nuevaConfig);
        
        const resultado = await window.electronAPI.guardarConfiguracion(nuevaConfig);
        
        if (resultado.success) {
          elements.configModal.style.display = 'none';
          elements.configForm.removeEventListener('submit', handleSubmit);
          mostrarResultado({
            tipo: 'success',
            titulo: 'CONFIGURACIÓN GUARDADA',
            mensaje: `Configuración actualizada correctamente. Inicio: ${horaInicioNormalizada}, Cierre: ${horaCierreNormalizada}`
          });
          // Recargar estado del día después de guardar
          setTimeout(() => {
            verificarEstadoDia();
          }, 1000);
        } else {
          if (elements.configError) {
            elements.configError.textContent = resultado.error || 'Error al guardar configuración';
            elements.configError.style.display = 'block';
          }
        }
      };
      
      // Manejador para cancelar
      const handleCancel = () => {
        elements.configModal.style.display = 'none';
        elements.configForm.removeEventListener('submit', handleSubmit);
        if (elements.configCancelBtn) {
          elements.configCancelBtn.removeEventListener('click', handleCancel);
        }
        document.removeEventListener('keydown', handleEsc);
      };
      
      // Manejador para ESC
      const handleEsc = (e) => {
        if (e.key === 'Escape') {
          handleCancel();
        }
      };
      
      // Agregar event listeners
      elements.configForm.addEventListener('submit', handleSubmit);
      if (elements.configCancelBtn) {
        elements.configCancelBtn.addEventListener('click', handleCancel);
      }
      document.addEventListener('keydown', handleEsc);
      
    } catch (error) {
      mostrarError("Error al configurar", error.message || 'Ocurrió un error');
    }
  }
  
  // Función para generar PDF semanal
  async function generarPDFSemanal() {
    try {
      const usuario = await mostrarAuthModal("Cierre de Semana");
      if (!usuario) {
        console.log('Autenticación cancelada');
        return;
      }
  
      if (elements.cierreSemanaBtn) {
        elements.cierreSemanaBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generando...';
        elements.cierreSemanaBtn.disabled = true;
      }
  
      // Calcular fecha de inicio y fin de la semana (lunes a domingo)
      const hoy = new Date();
      const diaSemana = hoy.getDay(); // 0 = domingo, 1 = lunes, etc.
      const diasDesdeLunes = diaSemana === 0 ? 6 : diaSemana - 1; // Ajustar si es domingo
      
      const fechaInicio = new Date(hoy);
      fechaInicio.setDate(hoy.getDate() - diasDesdeLunes);
      fechaInicio.setHours(0, 0, 0, 0);
      
      const fechaFin = new Date(fechaInicio);
      fechaFin.setDate(fechaInicio.getDate() + 6);
      fechaFin.setHours(23, 59, 59, 999);
      
      const fechaInicioStr = fechaInicio.toISOString().split('T')[0];
      const fechaFinStr = fechaFin.toISOString().split('T')[0];
  
      await new Promise((resolve) => {
        window.electronAPI.generarPDFSemanal({ fechaInicio: fechaInicioStr, fechaFin: fechaFinStr, usuario });
  
        window.electronAPI.onPDFGenerado((data) => {
          if (data.success) {
            mostrarResultado({
              tipo: 'success',
              titulo: 'REPORTE SEMANAL GENERADO',
              mensaje: `El reporte semanal se ha generado correctamente`,
              filePath: data.path
            });
          } else {
            mostrarError("Error al generar reporte semanal", data.error || 'Ocurrió un error al generar el reporte');
          }
          resolve();
        });
      });
    } catch (error) {
      mostrarError("Error al generar reporte semanal", error.message || 'Ocurrió un error al generar el reporte');
    } finally {
      if (elements.cierreSemanaBtn) {
        elements.cierreSemanaBtn.innerHTML = '<i class="fas fa-calendar-week"></i> Cierre de Semana';
        elements.cierreSemanaBtn.disabled = false;
      }
    }
  }
  
  // Función para generar PDF
  async function generarPDF() {
    try {
      const usuario = await mostrarAuthModal("Generar PDF");
      if (!usuario) {
        console.log('Autenticación cancelada');
        return;
      }
  
      if (elements.generarPdfBtn) {
        elements.generarPdfBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generando...';
        elements.generarPdfBtn.disabled = true;
      }
  
      const fecha = new Date().toISOString().split('T')[0];
  
      await new Promise((resolve) => {
        window.electronAPI.generarPDF({ fecha, usuario });
  
        window.electronAPI.onPDFGenerado((data) => {
          if (data.success) {
            mostrarResultado({
              tipo: 'success',
              titulo: 'PDF GENERADO',
              mensaje: `El reporte PDF se ha generado correctamente`,
              filePath: data.path
            });
          } else {
            mostrarError("Error al generar PDF", data.error || 'Ocurrió un error al generar el PDF');
          }
          resolve();
        });
      });
    } catch (error) {
      mostrarError("Error al generar PDF", error.message || 'Ocurrió un error al generar el PDF');
    } finally {
      if (elements.generarPdfBtn) {
        elements.generarPdfBtn.innerHTML = '<i class="fas fa-file-pdf"></i> Generar PDF';
        elements.generarPdfBtn.disabled = false;
      }
    }
  }
  
  // Función para inicializar captura de código de barras
  function inicializarBarcodeScanner() {
    if (!elements.barcodeInput) {
      console.error('[Barcode] Campo de código de barras no encontrado');
      return;
    }
    
    console.log('[Barcode] Inicializando escáner de código de barras...');
    
    // Limpiar event listeners anteriores si existen
    const nuevoInput = elements.barcodeInput.cloneNode(true);
    elements.barcodeInput.parentNode.replaceChild(nuevoInput, elements.barcodeInput);
    elements.barcodeInput = nuevoInput;
    
    // Enfocar el input al cargar (solo si no hay modales)
    setTimeout(() => {
      if (!hayModalesAbiertos() && elements.barcodeInput) {
        elements.barcodeInput.focus();
        console.log('[Barcode] Campo enfocado');
      }
    }, 200);
    
    // Manejar entrada de teclado (para escáneres que actúan como teclado)
    elements.barcodeInput.addEventListener('keydown', (e) => {
      console.log('[Barcode] Tecla presionada:', e.key);
      // Si es Enter, procesar el código inmediatamente
      if (e.key === 'Enter') {
        e.preventDefault();
        const codigo = elements.barcodeInput.value.trim();
        if (codigo.length > 0) {
          procesarBarcode(codigo);
          elements.barcodeInput.value = '';
          barcodeBuffer = '';
        }
        return;
      }
      
      // Limpiar timeout anterior
      if (barcodeTimeout) {
        clearTimeout(barcodeTimeout);
      }
      
      // Si es un carácter imprimible, agregarlo al buffer
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        barcodeBuffer += e.key;
        
        // Actualizar el input
        elements.barcodeInput.value = barcodeBuffer;
        
        // Configurar timeout para procesar cuando termine de escanear
        // Los escáneres suelen enviar rápidamente todos los caracteres
        barcodeTimeout = setTimeout(() => {
          if (barcodeBuffer.length > 0) {
            procesarBarcode(barcodeBuffer);
            barcodeBuffer = '';
            elements.barcodeInput.value = '';
          }
        }, TIMEOUT_BARCODE_MS);
      }
    });
    
    // Manejar cambios en el input (por si el escáner usa eventos de input)
    elements.barcodeInput.addEventListener('input', (e) => {
      const valor = e.target.value.trim();
      console.log('[Barcode] Input cambiado:', valor);
      
      // Limpiar timeout anterior
      if (barcodeTimeout) {
        clearTimeout(barcodeTimeout);
      }
      
      // Si el valor tiene una longitud razonable para código de barras (más de 3 caracteres)
      if (valor.length >= 3) {
        // Esperar un poco más para asegurar que terminó de escanear
        barcodeTimeout = setTimeout(() => {
          console.log('[Barcode] Procesando código desde input:', valor);
          procesarBarcode(valor);
          elements.barcodeInput.value = '';
          barcodeBuffer = '';
        }, TIMEOUT_BARCODE_MS * 2);
      }
    });
    
    // Mantener el foco en el input SOLO si no hay modales abiertos
    elements.barcodeInput.addEventListener('blur', () => {
      setTimeout(() => {
        // Verificar si hay algún modal abierto
        if (!hayModalesAbiertos() && elements.barcodeInput) {
          // Verificar también que el elemento activo no sea un input de un modal
          const elementoActivo = document.activeElement;
          const esInputDeModal = elementoActivo && (
            elementoActivo.id === 'auth-user' ||
            elementoActivo.id === 'auth-pass' ||
            elementoActivo.id === 'config-hora-inicio' ||
            elementoActivo.id === 'config-hora-cierre' ||
            elementoActivo.id === 'config-inicio-habilitado' ||
            elementoActivo.id === 'config-cierre-habilitado' ||
            elementoActivo.id === 'rango-fecha-inicio' ||
            elementoActivo.id === 'rango-fecha-fin'
          );
          
          if (!esInputDeModal) {
            elements.barcodeInput.focus();
            console.log('[Barcode] Foco restaurado después de blur');
          }
        }
      }, 100);
    });
    
    // Agregar listener de focus para logging
    elements.barcodeInput.addEventListener('focus', () => {
      console.log('[Barcode] Campo recibió foco');
    });
    
    console.log('[Barcode] Escáner inicializado correctamente');
  }
  
  // Función para limpiar código de barras (eliminar caracteres especiales, espacios, etc.)
  function limpiarCodigoBarras(codigo) {
    if (!codigo) return '';
    // Eliminar caracteres no imprimibles, espacios al inicio/final, y convertir a mayúsculas
    let codigoLimpio = codigo.toString()
      .replace(/[\r\n\t]/g, '') // Eliminar saltos de línea y tabs
      .replace(/[^\x20-\x7E]/g, '') // Eliminar caracteres no ASCII imprimibles
      .trim() // Eliminar espacios al inicio y final
      .toUpperCase(); // Convertir a mayúsculas
    
    // Detectar y eliminar ceros extra al final si el código tiene patrón letras+números
    // Ejemplo: ADM000100 -> ADM00010 (si el patrón sugiere que el último 0 es extra)
    const match = codigoLimpio.match(/^([A-Z]+)(0*)(\d+)$/);
    if (match) {
      const prefijo = match[1]; // ADM
      const ceros = match[2]; // 000
      const numeros = match[3]; // 100 o 10
      
      // Si hay muchos ceros seguidos de números que terminan en 0, podría ser un cero extra
      // Intentar sin el último carácter si el número termina en 0 y tiene más de 1 dígito
      if (numeros.length > 1 && numeros.endsWith('0')) {
        const numeroSinUltimo = numeros.substring(0, numeros.length - 1);
        const codigoAlternativo = prefijo + ceros + numeroSinUltimo;
        console.log('[Frontend] Código original:', codigoLimpio, '| Código alternativo (sin último 0):', codigoAlternativo);
        // No lo cambiamos automáticamente, pero lo logueamos para debugging
        // La búsqueda flexible en el backend lo manejará
      }
    }
    
    return codigoLimpio;
  }
  
  // Función para procesar código de barras escaneado
  async function procesarBarcode(codigo) {
    if (!codigo || codigo.length === 0) return;
    
    // Limpiar el código antes de procesarlo
    const codigoLimpio = limpiarCodigoBarras(codigo);
    
    if (codigoLimpio.length === 0) {
      mostrarError("Código inválido", "El código de barras escaneado está vacío o no es válido");
      return;
    }
    
    // Log para debugging (puedes quitar esto después)
    console.log('Código original:', codigo, '| Código limpio:', codigoLimpio);
    
    // Debounce mejorado: verificar tanto el código actual como el último registro exitoso
    const ahora = Date.now();
    
    // Bloquear si es el mismo código escaneado muy recientemente
    if (codigoLimpio === ultimoBarcode && (ahora - ultimoBarcodeTime) < BLOQUEO_REPESCANEO_MS) {
      mostrarResultado({
        tipo: "warning",
        titulo: "ESPERA ANTES DE REPETIR ESCANEO",
        mensaje: "Por favor, espere un momento antes de escanear nuevamente."
      });
      return;
    }
    
    // Bloquear si el mismo código fue registrado exitosamente muy recientemente
    if (codigoLimpio === ultimoBarcodeRegistrado && (ahora - ultimoBarcodeRegistradoTime) < BLOQUEO_REPESCANEO_MS) {
      mostrarResultado({
        tipo: "warning",
        titulo: "REGISTRO RECIENTE",
        mensaje: `Este código ya fue registrado hace menos de ${Math.ceil((BLOQUEO_REPESCANEO_MS - (ahora - ultimoBarcodeRegistradoTime)) / 1000)} segundos. Espere antes de escanear nuevamente.`
      });
      return;
    }
    
    // Actualizar el código actual (antes de procesar)
    ultimoBarcode = codigoLimpio;
    ultimoBarcodeTime = ahora;
    
    if (!elements.resultadoDiv) return;
    
    // Mostrar que se está procesando
    elements.barcodeInput.style.borderColor = '#3498db';
    elements.barcodeInput.style.backgroundColor = '#e3f2fd';
    
    elements.resultadoDiv.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Procesando código de barras...</div>';
    
    try {
      console.log('[Frontend] Enviando código a verificar:', codigoLimpio);
      const resultado = await window.electronAPI.verificarAsistencia({ qr: codigoLimpio });
      
      console.log('[Frontend] Resultado recibido:', resultado);
      
      // Restaurar estilo del input
      elements.barcodeInput.style.borderColor = '#3498db';
      elements.barcodeInput.style.backgroundColor = '#ffffff';
      
      if (resultado.error) {
        console.log('[Frontend] Error en resultado:', resultado.error, resultado.detail);
        mostrarError(resultado.error, resultado.detail);
      } else {
        console.log('[Frontend] Procesando resultado exitoso:', resultado.tipo, resultado.empleado?.nombre);
        // Solo actualizar el registro exitoso si NO hay error
        ultimoBarcodeRegistrado = codigoLimpio;
        ultimoBarcodeRegistradoTime = Date.now();
        
        // Si es entrada, mostrar modal según el caso
        if (resultado.tipo === 'entrada') {
          if (resultado.minutosRetardo && resultado.minutosRetardo > 0) {
            // Solo mostrar retardo si realmente hay retardo (después de la tolerancia)
            mostrarRetardoModal(resultado.minutosRetardo, resultado.empleado);
          } else {
            // Si está a tiempo, antes de la hora, o dentro de la tolerancia → siempre "Correcto"
            mostrarCorrectoModal(resultado.empleado, false);
          }
        }
        
        // Si es salida
        if (resultado.tipo === 'salida') {
          const esOperativo = resultado.empleado.area && resultado.empleado.area.toLowerCase() === 'operativo';
          const esAyudante = resultado.empleado.area && resultado.empleado.area.toLowerCase() === 'ayudante';
          const horarioIndefinido = esOperativo || esAyudante;
          const area = resultado.empleado.area ? resultado.empleado.area.toLowerCase() : '';
          const areasConModalSalida = ['montacarguista', 'almacen', 'administrativo'];
          const mostrarModalSalida = areasConModalSalida.includes(area);
          
          if (horarioIndefinido || mostrarModalSalida) {
            // Para Operativo, Ayudante, Montacarguista, Almacen y Administrativo, mostrar modal de correcto
            mostrarCorrectoModal(resultado.empleado, false, 'salida');
          } else if (resultado.saliendoFueraHorario) {
            // Para otras áreas, mostrar advertencia si sale fuera de horario
            mostrarSalidaFueraHorarioModal(resultado.empleado, resultado.minutosExtra);
          }
        }
        
        mostrarResultado({
          tipo: resultado.tipo === 'entrada' ? 'success' : 'warning',
          titulo: `${resultado.tipo === 'entrada' ? 'ENTRADA' : 'SALIDA'} REGISTRADA`,
          empleado: resultado.empleado,
          hora: resultado.hora,
          mensaje: resultado.mensaje
        });

        await cargarHistorialDia(new Date().toISOString().split('T')[0]);
      }
    } catch (error) {
      mostrarError("Error al procesar código de barras", error.message || 'Ocurrió un error al procesar el código de barras');
      // Restaurar estilo del input
      elements.barcodeInput.style.borderColor = '#3498db';
      elements.barcodeInput.style.backgroundColor = '#ffffff';
    }
    
    // Limpiar el input después de procesar (solo si no hay modales abiertos)
    setTimeout(() => {
      if (elements.barcodeInput) {
        elements.barcodeInput.value = '';
        // Solo volver a enfocar si no hay modales abiertos
        if (!hayModalesAbiertos()) {
          elements.barcodeInput.focus();
        }
      }
    }, 500);
  }
  
  // Función auxiliar para recargar la lista de empleados
  async function recargarListaEmpleados() {
    if (!elements.empleadosLista) return;
    
    try {
      elements.empleadosLista.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Cargando empleados...</div>';
      
      const empleados = await window.electronAPI.obtenerEmpleados();
      console.log('[Empleado] Empleados obtenidos:', empleados ? empleados.length : 0);
      
      if (!empleados || empleados.length === 0) {
        elements.empleadosLista.innerHTML = '<div class="no-data">No hay empleados registrados</div>';
        return;
      }
      
      let html = '';
      empleados.forEach(emp => {
        const fotoSrc = emp.foto_path && emp.foto_path.startsWith('file://') 
          ? emp.foto_path 
          : (emp.foto_path ? `file://${emp.foto_path}` : '');
        
        html += `
          <div class="empleado-item" data-id="${emp.id}">
            ${emp.foto_path ? 
              `<img src="${fotoSrc}" class="empleado-foto-preview" alt="Foto">` :
              `<div class="foto-placeholder">SIN<br>FOTO</div>`
            }
            <div class="empleado-info">
              <h3>${emp.nombre} ${emp.apellido}</h3>
              <p><strong>Área:</strong> ${emp.area}</p>
              <p><strong>Código:</strong> ${emp.qr_asignado}</p>
            </div>
            <div class="empleado-acciones">
              <input type="file" accept="image/*" id="foto-${emp.id}" style="display: none;" onchange="subirFoto(${emp.id}, this.files[0])">
              <button class="btn-secondary" onclick="document.getElementById('foto-${emp.id}').click()">
                <i class="fas fa-camera"></i> Subir Foto
              </button>
              <button class="btn-success" onclick="generarCredencialIndividual(${emp.id})">
                <i class="fas fa-id-card"></i> Generar Credencial
              </button>
              <button class="btn-danger" onclick="eliminarEmpleado(${emp.id}, '${emp.nombre} ${emp.apellido}')" style="background-color: #e74c3c; color: white; border: none; padding: 8px 12px; border-radius: 4px; cursor: pointer; font-size: 13px;">
                <i class="fas fa-trash"></i> Eliminar
              </button>
            </div>
          </div>
        `;
      });
      
      elements.empleadosLista.innerHTML = html;
      console.log('[Empleado] Lista de empleados actualizada con', empleados.length, 'empleados');
    } catch (error) {
      console.error('[Empleado] Error recargando lista:', error);
      mostrarError("Error al cargar empleados", error.message || 'Ocurrió un error');
    }
  }
  
  // Función para eliminar empleado
  window.eliminarEmpleado = async function(id, nombreCompleto) {
    try {
      // Confirmar eliminación
      const confirmar = confirm(`¿Está seguro de que desea eliminar al empleado "${nombreCompleto}"?\n\nEsta acción eliminará al empleado del sistema, pero se mantendrán todos sus registros de asistencia en el historial para referencia.`);
      
      if (!confirmar) {
        return;
      }
      
      // Mostrar loading
      const empleadoItem = document.querySelector(`.empleado-item[data-id="${id}"]`);
      if (empleadoItem) {
        empleadoItem.style.opacity = '0.5';
        empleadoItem.style.pointerEvents = 'none';
      }
      
      const resultado = await window.electronAPI.eliminarEmpleado(id);
      
      if (resultado.error) {
        throw new Error(resultado.error);
      }
      
      // Mostrar mensaje de éxito
      mostrarResultado({
        tipo: 'success',
        titulo: 'EMPLEADO ELIMINADO',
        mensaje: resultado.mensaje || `${nombreCompleto} ha sido eliminado del sistema. ${resultado.registrosMantenidos || 0} registros de asistencia se mantienen en el historial.`
      });
      
      // Recargar lista de empleados
      await recargarListaEmpleados();
      
    } catch (error) {
      console.error('Error eliminando empleado:', error);
      mostrarError("Error al eliminar empleado", error.message || 'Ocurrió un error al eliminar el empleado');
      
      // Restaurar estilo del item
      const empleadoItem = document.querySelector(`.empleado-item[data-id="${id}"]`);
      if (empleadoItem) {
        empleadoItem.style.opacity = '1';
        empleadoItem.style.pointerEvents = 'auto';
      }
    }
  };
  
  // Función para mostrar gestión de empleados
  async function mostrarGestionEmpleados() {
    try {
      const usuario = await mostrarAuthModal("Gestión de Empleados");
      if (!usuario) {
        console.log('Autenticación cancelada');
        return;
      }
      
      if (!elements.empleadosModal || !elements.empleadosLista) {
        mostrarError("Error", "Elementos de gestión de empleados no encontrados");
        return;
      }
      
      // Mostrar modal primero
      elements.empleadosModal.style.display = 'flex';
      
      // Cargar lista de empleados
      await recargarListaEmpleados();
      
    } catch (error) {
      console.error('[Empleado] Error en mostrarGestionEmpleados:', error);
      mostrarError("Error al cargar empleados", error.message || 'Ocurrió un error');
    }
  }
  
  // Función para subir foto de empleado
  window.subirFoto = async function(empleadoId, archivo) {
    try {
      if (!archivo) return;
      
      // Leer el archivo como base64 o guardar la ruta
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          // Guardar la imagen en una carpeta de fotos
          const fotoPath = await window.electronAPI.subirFotoEmpleado({
            empleadoId: empleadoId,
            fotoData: e.target.result,
            nombreArchivo: archivo.name
          });
          
          if (fotoPath.error) {
            mostrarError("Error al subir foto", fotoPath.error);
          } else {
            mostrarResultado({
              tipo: 'success',
              titulo: 'FOTO SUBIDA',
              mensaje: 'La foto se ha subido correctamente'
            });
            // Recargar la lista de empleados
            console.log('[Empleado] Foto subida, recargando lista...');
            await recargarListaEmpleados();
          }
        } catch (error) {
          mostrarError("Error al procesar foto", error.message);
        }
      };
      reader.readAsDataURL(archivo);
    } catch (error) {
      mostrarError("Error al subir foto", error.message);
    }
  };
  
  // Función para generar credencial individual
  window.generarCredencialIndividual = async function(empleadoId) {
    try {
      console.log('[Credencial] Iniciando generación de credencial para empleado ID:', empleadoId);
      
      if (elements.empleadosGenerarTodosBtn) {
        elements.empleadosGenerarTodosBtn.disabled = true;
        elements.empleadosGenerarTodosBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generando...';
      }
      
      console.log('[Credencial] Llamando a electronAPI.generarCredencial...');
      const resultado = await window.electronAPI.generarCredencial({ empleadoId });
      
      console.log('[Credencial] Resultado recibido:', resultado);
      
      if (resultado.error) {
        console.error('[Credencial] Error en resultado:', resultado.error);
        mostrarError("Error al generar credencial", resultado.error);
      } else if (resultado.success) {
        console.log('[Credencial] Credencial generada exitosamente en:', resultado.path);
        mostrarResultado({
          tipo: 'success',
          titulo: 'CREDENCIAL GENERADA',
          mensaje: `La credencial se ha generado correctamente en:\n${resultado.path}`,
          filePath: resultado.path
        });
      } else {
        console.error('[Credencial] Resultado inesperado:', resultado);
        mostrarError("Error al generar credencial", "Respuesta inesperada del sistema");
      }
    } catch (error) {
      console.error('[Credencial] Excepción al generar credencial:', error);
      console.error('[Credencial] Stack:', error.stack);
      mostrarError("Error al generar credencial", error.message || 'Error desconocido');
    } finally {
      if (elements.empleadosGenerarTodosBtn) {
        elements.empleadosGenerarTodosBtn.disabled = false;
        elements.empleadosGenerarTodosBtn.innerHTML = '<i class="fas fa-id-card"></i> Generar Todas las Credenciales';
      }
    }
  };
  
  // Función para crear nuevo empleado
  async function crearNuevoEmpleado() {
    try {
      if (!elements.nuevoEmpleadoForm) return;
      
      const nombre = document.getElementById('nuevo-empleado-nombre').value.trim();
      const apellido = document.getElementById('nuevo-empleado-apellido').value.trim();
      const area = document.getElementById('nuevo-empleado-area').value;
      const horaEntrada = document.getElementById('nuevo-empleado-hora-entrada').value;
      const horaSalida = document.getElementById('nuevo-empleado-hora-salida').value;
      const tolerancia = parseInt(document.getElementById('nuevo-empleado-tolerancia').value, 10);
      
      if (!nombre || !apellido || !area) {
        if (elements.nuevoEmpleadoError) {
          elements.nuevoEmpleadoError.textContent = 'Por favor complete todos los campos requeridos';
          elements.nuevoEmpleadoError.style.display = 'block';
        }
        return;
      }
      
      // Mostrar loading
      const submitBtn = elements.nuevoEmpleadoForm.querySelector('button[type="submit"]');
      const originalText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Guardando...';
      
      const resultado = await window.electronAPI.crearEmpleado({
        nombre,
        apellido,
        area,
        hora_entrada_esperada: horaEntrada,
        hora_salida_esperada: horaSalida,
        tolerancia_minutos: tolerancia
      });
      
      if (resultado.error) {
        throw new Error(resultado.error);
      }
      
      // Cerrar modal y recargar lista
      if (elements.nuevoEmpleadoModal) {
        elements.nuevoEmpleadoModal.style.display = 'none';
      }
      
      mostrarResultado({
        tipo: 'success',
        titulo: 'EMPLEADO CREADO',
        mensaje: `${nombre} ${apellido} ha sido registrado con el código: ${resultado.qr_asignado}`
      });
      
      // Cerrar modal de nuevo empleado
      if (elements.nuevoEmpleadoModal) {
        elements.nuevoEmpleadoModal.style.display = 'none';
      }
      
      // Recargar lista de empleados si el modal está abierto
      if (elements.empleadosModal && elements.empleadosModal.style.display === 'flex') {
        console.log('[Empleado] Recargando lista de empleados después de crear nuevo...');
        // Forzar recarga de la lista
        await recargarListaEmpleados();
      }
      
    } catch (error) {
      console.error('Error creando empleado:', error);
      if (elements.nuevoEmpleadoError) {
        elements.nuevoEmpleadoError.textContent = error.message || 'Error al crear empleado';
        elements.nuevoEmpleadoError.style.display = 'block';
      }
    } finally {
      const submitBtn = elements.nuevoEmpleadoForm.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-save"></i> Guardar';
      }
    }
  }
  
  // Función para mostrar modal de verificación de credencial
  function mostrarVerificarCredencial() {
    if (!elements.verificarCredencialModal) return;
    
    elements.verificarCredencialModal.style.display = 'flex';
    if (elements.verificarCredencialInput) {
      elements.verificarCredencialInput.focus();
    }
    if (elements.verificarCredencialError) {
      elements.verificarCredencialError.style.display = 'none';
    }
    if (elements.verificarCredencialResultado) {
      elements.verificarCredencialResultado.innerHTML = '';
    }
  }
  
  // Función para verificar credencial digital
  async function verificarCredencial() {
    try {
      if (!elements.verificarCredencialInput || !elements.verificarCredencialResultado) return;
      
      let token = elements.verificarCredencialInput.value.trim();
      
      if (!token) {
        if (elements.verificarCredencialError) {
          elements.verificarCredencialError.textContent = 'Por favor ingrese o escanee el código QR de verificación de la credencial o el código de barras del empleado';
          elements.verificarCredencialError.style.display = 'block';
        }
        return;
      }
      
      // Mostrar loading
      elements.verificarCredencialResultado.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Verificando credencial...</div>';
      
      if (elements.verificarCredencialError) {
        elements.verificarCredencialError.style.display = 'none';
      }
      
      const resultado = await window.electronAPI.verificarCredencial(token);
      
      if (resultado.valida) {
        let advertenciaHTML = '';
        if (resultado.tipo === 'codigo_barras' && resultado.advertencia) {
          advertenciaHTML = `
            <div style="background-color: #fff3cd; border: 2px solid #ffc107; border-radius: 6px; padding: 10px; margin-top: 10px; text-align: left;">
              <i class="fas fa-exclamation-triangle" style="color: #856404;"></i>
              <strong style="color: #856404;">Advertencia:</strong> ${resultado.advertencia}
            </div>
          `;
        }
        
        let infoHTML = '';
        if (resultado.tipo === 'codigo_barras') {
          infoHTML = `
            <div style="text-align: left; background: white; padding: 15px; border-radius: 6px; margin-top: 15px;">
              <p><strong>Nombre:</strong> ${resultado.empleado.nombre} ${resultado.empleado.apellido}</p>
              <p><strong>Área:</strong> ${resultado.empleado.area}</p>
              <p><strong>Código:</strong> ${resultado.empleado.qr_asignado}</p>
            </div>
          `;
        } else {
          infoHTML = `
            <div style="text-align: left; background: white; padding: 15px; border-radius: 6px; margin-top: 15px;">
              <p><strong>Nombre:</strong> ${resultado.empleado.nombre} ${resultado.empleado.apellido}</p>
              <p><strong>Área:</strong> ${resultado.empleado.area}</p>
              <p><strong>Código:</strong> ${resultado.empleado.qr_asignado}</p>
              <p><strong>Emitida:</strong> ${new Date(resultado.fecha_emision).toLocaleString('es-MX')}</p>
              <p><strong>Emisor:</strong> ${resultado.emisor}</p>
            </div>
            <p style="margin-top: 15px; color: #155724; font-size: 12px;">
              <i class="fas fa-shield-alt"></i> Esta credencial ha sido verificada criptográficamente
            </p>
          `;
        }
        
        elements.verificarCredencialResultado.innerHTML = `
          <div style="background-color: #d4edda; border: 2px solid #28a745; border-radius: 8px; padding: 20px; text-align: center;">
            <div style="font-size: 48px; color: #28a745; margin-bottom: 15px;">
              <i class="fas fa-check-circle"></i>
            </div>
            <h3 style="color: #155724; margin-bottom: 15px;">CREDENCIAL VÁLIDA</h3>
            ${infoHTML}
            ${advertenciaHTML}
          </div>
        `;
      } else {
        elements.verificarCredencialResultado.innerHTML = `
          <div style="background-color: #f8d7da; border: 2px solid #dc3545; border-radius: 8px; padding: 20px; text-align: center;">
            <div style="font-size: 48px; color: #dc3545; margin-bottom: 15px;">
              <i class="fas fa-times-circle"></i>
            </div>
            <h3 style="color: #721c24; margin-bottom: 15px;">CREDENCIAL INVÁLIDA</h3>
            <p style="color: #721c24;">${resultado.error || 'La credencial no pudo ser verificada'}</p>
          </div>
        `;
      }
    } catch (error) {
      console.error('Error verificando credencial:', error);
      if (elements.verificarCredencialError) {
        elements.verificarCredencialError.textContent = `Error: ${error.message || 'Error al verificar credencial'}`;
        elements.verificarCredencialError.style.display = 'block';
      }
      if (elements.verificarCredencialResultado) {
        elements.verificarCredencialResultado.innerHTML = '';
      }
    }
  }
  
  // Función para generar credenciales de todos los empleados
  async function generarCredencialesTodos() {
    try {
      const dialogResult = await window.electronAPI.showOpenDialog({
        properties: ['openDirectory']
      });
      
      if (!dialogResult || !dialogResult.filePaths || dialogResult.filePaths.length === 0) {
        return;
      }
      
      const carpetaDestino = dialogResult.filePaths[0];
      
      if (elements.empleadosGenerarTodosBtn) {
        elements.empleadosGenerarTodosBtn.disabled = true;
        elements.empleadosGenerarTodosBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generando...';
      }
      
      const resultado = await window.electronAPI.generarCredencialesTodos({ carpetaDestino });
      
      if (resultado.error) {
        mostrarError("Error al generar credenciales", resultado.error);
      } else {
        const exitosas = resultado.resultados.filter(r => r.success).length;
        const fallidas = resultado.resultados.filter(r => !r.success).length;
        
        mostrarResultado({
          tipo: 'success',
          titulo: 'CREDENCIALES GENERADAS',
          mensaje: `Se generaron ${exitosas} credenciales exitosamente${fallidas > 0 ? `. ${fallidas} fallaron.` : '.'}`
        });
      }
    } catch (error) {
      mostrarError("Error al generar credenciales", error.message);
    } finally {
      if (elements.empleadosGenerarTodosBtn) {
        elements.empleadosGenerarTodosBtn.disabled = false;
        elements.empleadosGenerarTodosBtn.innerHTML = '<i class="fas fa-id-card"></i> Generar Todas las Credenciales';
      }
    }
  }
  
  // Inicialización de la aplicación
  async function initializeApp() {
    console.log('[Init] Iniciando aplicación...');
    
    // Verificar que los elementos principales existan
    const elementosRequeridos = {
      barcodeInput: elements.barcodeInput,
      iniciarDiaBtn: elements.iniciarDiaBtn,
      cerrarDiaBtn: elements.cerrarDiaBtn,
      generarPdfBtn: elements.generarPdfBtn,
      cierreSemanaBtn: elements.cierreSemanaBtn
    };
    
    const elementosFaltantes = Object.keys(elementosRequeridos).filter(key => !elementosRequeridos[key]);
    
    if (elementosFaltantes.length > 0) {
      console.error('[Init] Elementos principales no encontrados:', elementosFaltantes);
      alert('Error: Algunos elementos no se encontraron. Por favor, recarga la página.');
      return;
    }
    
    console.log('[Init] Todos los elementos principales encontrados');
  
    // Inicializar captura de código de barras
    try {
      inicializarBarcodeScanner();
      console.log('[Init] Escáner de código de barras inicializado');
    } catch (error) {
      console.error('[Init] Error inicializando escáner:', error);
    }
    
    // Reinicializar el escáner periódicamente para asegurar que funcione
    setInterval(() => {
      if (elements.barcodeInput && !hayModalesAbiertos()) {
        // Verificar si el campo tiene foco
        if (document.activeElement !== elements.barcodeInput) {
          console.log('[Barcode] Campo perdió el foco, restaurando...');
          elements.barcodeInput.focus();
        }
      }
    }, 2000); // Verificar cada 2 segundos
  
    // Configurar event listeners con manejo de errores
    try {
      if (elements.iniciarDiaBtn) {
        // Remover listener anterior si existe
        const nuevoBtn = elements.iniciarDiaBtn.cloneNode(true);
        elements.iniciarDiaBtn.parentNode.replaceChild(nuevoBtn, elements.iniciarDiaBtn);
        elements.iniciarDiaBtn = nuevoBtn;
        
        elements.iniciarDiaBtn.addEventListener('click', (e) => {
          console.log('[Click] Iniciar Día - Evento capturado');
          e.preventDefault();
          e.stopPropagation();
          try {
            iniciarDia();
          } catch (error) {
            console.error('[Click] Error en iniciarDia:', error);
            alert('Error al iniciar día: ' + error.message);
          }
        });
        elements.iniciarDiaBtn.setAttribute('data-listener', 'true');
        console.log('[Init] Event listener agregado: iniciarDiaBtn');
      } else {
        console.error('[Init] iniciarDiaBtn no encontrado');
      }
      
      // Función helper para agregar listeners de forma segura
      function agregarListenerSeguro(elemento, nombre, callback) {
        if (!elemento) {
          console.error(`[Init] ${nombre} no encontrado`);
          return false;
        }
        
        try {
          // Remover listener anterior si existe
          const nuevoElemento = elemento.cloneNode(true);
          elemento.parentNode.replaceChild(nuevoElemento, elemento);
          const elementoActualizado = nuevoElemento;
          
          elementoActualizado.addEventListener('click', (e) => {
            console.log(`[Click] ${nombre} - Evento capturado`);
            e.preventDefault();
            e.stopPropagation();
            try {
              callback();
            } catch (error) {
              console.error(`[Click] Error en ${nombre}:`, error);
              alert(`Error: ${error.message}`);
            }
          });
          elementoActualizado.setAttribute('data-listener', 'true');
          
          // Actualizar referencia en elements
          const key = Object.keys(elements).find(k => elements[k] === elemento);
          if (key) {
            elements[key] = elementoActualizado;
          }
          
          console.log(`[Init] Event listener agregado: ${nombre}`);
          return true;
        } catch (error) {
          console.error(`[Init] Error agregando listener a ${nombre}:`, error);
          return false;
        }
      }
      
      agregarListenerSeguro(elements.cerrarDiaBtn, 'cerrarDiaBtn', cerrarDia);
      agregarListenerSeguro(elements.generarPdfBtn, 'generarPdfBtn', generarPDF);
      agregarListenerSeguro(elements.cierreSemanaBtn, 'cierreSemanaBtn', generarPDFSemanal);
      agregarListenerSeguro(elements.reporteRangoBtn, 'reporteRangoBtn', generarReportePorRango);
      agregarListenerSeguro(elements.configuracionBtn, 'configuracionBtn', mostrarConfiguracion);
      agregarListenerSeguro(elements.gestionarEmpleadosBtn, 'gestionarEmpleadosBtn', mostrarGestionEmpleados);
      agregarListenerSeguro(elements.verificarCredencialBtn, 'verificarCredencialBtn', mostrarVerificarCredencial);
      
      if (elements.empleadosCerrarBtn) {
        elements.empleadosCerrarBtn.addEventListener('click', () => {
          if (elements.empleadosModal) {
            elements.empleadosModal.style.display = 'none';
          }
        });
      }
      
      if (elements.empleadosGenerarTodosBtn) {
        elements.empleadosGenerarTodosBtn.addEventListener('click', generarCredencialesTodos);
      }
      
      if (elements.empleadosNuevoBtn) {
        elements.empleadosNuevoBtn.addEventListener('click', () => {
          if (elements.nuevoEmpleadoModal) {
            elements.nuevoEmpleadoModal.style.display = 'flex';
            // Limpiar formulario
            if (elements.nuevoEmpleadoForm) {
              elements.nuevoEmpleadoForm.reset();
            }
            if (elements.nuevoEmpleadoError) {
              elements.nuevoEmpleadoError.style.display = 'none';
            }
          }
        });
      }
      
      if (elements.nuevoEmpleadoCancelBtn) {
        elements.nuevoEmpleadoCancelBtn.addEventListener('click', () => {
          if (elements.nuevoEmpleadoModal) {
            elements.nuevoEmpleadoModal.style.display = 'none';
          }
        });
      }
      
      if (elements.nuevoEmpleadoForm) {
        elements.nuevoEmpleadoForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          await crearNuevoEmpleado();
        });
      }
      
      // Event listeners para verificar credencial
      if (elements.verificarCredencialCerrarBtn) {
        elements.verificarCredencialCerrarBtn.addEventListener('click', () => {
          if (elements.verificarCredencialModal) {
            elements.verificarCredencialModal.style.display = 'none';
            if (elements.verificarCredencialInput) {
              elements.verificarCredencialInput.value = '';
            }
            if (elements.verificarCredencialResultado) {
              elements.verificarCredencialResultado.innerHTML = '';
            }
          }
        });
      }
      
      if (elements.verificarCredencialBtnVerificar) {
        elements.verificarCredencialBtnVerificar.addEventListener('click', async () => {
          await verificarCredencial();
        });
      }
      
      if (elements.verificarCredencialInput) {
        elements.verificarCredencialInput.addEventListener('keypress', async (e) => {
          if (e.key === 'Enter') {
            await verificarCredencial();
          }
        });
      }
      
      console.log('[Init] Todos los event listeners configurados');
    } catch (error) {
      console.error('[Init] Error configurando event listeners:', error);
    }
  
    // Mostrar fecha actual
    mostrarFechaActual();
  
    // Verificar estado del día
    await verificarEstadoDia();
  
    // Verificar cambio de día cada minuto
    setInterval(async () => {
      const ahora = new Date();
      if (ahora.getHours() === 0 && ahora.getMinutes() === 0) {
        await verificarEstadoDia();
      }
    }, 60000);
  }
  
  // Escuchar eventos de inicio/cierre automático
  if (window.electronAPI && window.electronAPI.onDiaIniciadoAutomatico) {
    window.electronAPI.onDiaIniciadoAutomatico((data) => {
      console.log('Día iniciado automáticamente:', data);
      mostrarResultado({
        tipo: 'success',
        titulo: 'DÍA INICIADO AUTOMÁTICAMENTE',
        mensaje: `El día ha sido iniciado automáticamente a las ${data.hora}`
      });
      verificarEstadoDia();
    });
  }
  
  if (window.electronAPI && window.electronAPI.onDiaCerradoAutomatico) {
    window.electronAPI.onDiaCerradoAutomatico((data) => {
      console.log('Día cerrado automáticamente:', data);
      mostrarResultado({
        tipo: 'success',
        titulo: 'DÍA CERRADO AUTOMÁTICAMENTE',
        mensaje: `El día ha sido cerrado automáticamente a las ${data.hora}`
      });
      verificarEstadoDia();
    });
  }
  
  // Verificar que window.electronAPI esté disponible
  if (typeof window === 'undefined' || !window.electronAPI) {
    console.error('[Init] ERROR CRÍTICO: window.electronAPI no está disponible');
    alert('Error: No se pudo conectar con el sistema. Por favor, recarga la aplicación.');
  } else {
    console.log('[Init] window.electronAPI disponible');
  }

  // Función para verificar y reinicializar si es necesario
  function verificarInicializacion() {
    console.log('[Init] Verificando inicialización...');
    console.log('[Init] Elementos encontrados:', {
      iniciarDiaBtn: !!elements.iniciarDiaBtn,
      cerrarDiaBtn: !!elements.cerrarDiaBtn,
      generarPdfBtn: !!elements.generarPdfBtn,
      electronAPI: !!window.electronAPI
    });
    
    // Verificar si los botones tienen event listeners
    if (elements.iniciarDiaBtn) {
      const tieneListener = elements.iniciarDiaBtn.onclick !== null || 
                           elements.iniciarDiaBtn.getAttribute('data-listener') === 'true';
      if (!tieneListener) {
        console.warn('[Init] Botones no tienen listeners, reinicializando...');
        initializeApp();
      }
    }
  }

  // Iniciar cuando el DOM esté listo
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      console.log('[Init] DOMContentLoaded disparado');
      setTimeout(initializeApp, 100);
    });
  } else {
    // DOM ya está listo, ejecutar inmediatamente
    console.log('[Init] DOM ya está listo, inicializando...');
    setTimeout(initializeApp, 100);
  }
  
  // También intentar inicializar cuando la ventana esté completamente cargada
  window.addEventListener('load', () => {
    console.log('[Init] Window loaded');
    setTimeout(() => {
      verificarInicializacion();
    }, 500);
  });
  
  // Exponer función de reinicialización globalmente para debugging
  window.reinicializarApp = initializeApp;
  window.verificarInicializacion = verificarInicializacion;
  
  // Limpiar al cerrar la ventana
  window.addEventListener('beforeunload', () => {
    if (barcodeTimeout) {
      clearTimeout(barcodeTimeout);
    }
  });
  
  // Asegurar que el input tenga foco cuando se carga la página (solo si no hay modales)
  window.addEventListener('load', () => {
    setTimeout(() => {
      if (elements.barcodeInput && !hayModalesAbiertos()) {
        elements.barcodeInput.focus();
        console.log('[Barcode] Foco restaurado en load');
      }
    }, 500);
  });
  
  // Función para restaurar el foco del escáner (puede ser llamada manualmente)
  function restaurarFocoEscanner() {
    if (elements.barcodeInput && !hayModalesAbiertos()) {
      elements.barcodeInput.focus();
      console.log('[Barcode] Foco restaurado manualmente');
      return true;
    }
    return false;
  }
  
  // Exponer función globalmente para debugging
  window.restaurarFocoEscanner = restaurarFocoEscanner;