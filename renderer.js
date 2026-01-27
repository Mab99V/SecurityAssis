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
    nuevoEmpleadoCancelBtn: document.getElementById('nuevo-empleado-cancel-btn'),
    // Elementos de horarios
    gestionarHorariosBtn: document.getElementById('gestionar-horarios'),
    horariosModal: document.getElementById('horarios-modal'),
    horariosTabHorarios: document.getElementById('horarios-tab-horarios'),
    horariosTabAsignaciones: document.getElementById('horarios-tab-asignaciones'),
    horariosSeccionHorarios: document.getElementById('horarios-seccion-horarios'),
    horariosSeccionAsignaciones: document.getElementById('horarios-seccion-asignaciones'),
    horariosLista: document.getElementById('horarios-lista'),
    horariosAsignacionesLista: document.getElementById('horarios-asignaciones-lista'),
    horariosNuevoBtn: document.getElementById('horarios-nuevo-btn'),
    horariosNuevaAsignacionBtn: document.getElementById('horarios-nueva-asignacion-btn'),
    horariosCerrarBtn: document.getElementById('horarios-cerrar-btn'),
    horarioFormModal: document.getElementById('horario-form-modal'),
    horarioForm: document.getElementById('horario-form'),
    horarioFormTitle: document.getElementById('horario-form-title'),
    horarioFormError: document.getElementById('horario-form-error'),
    horarioFormCancelBtn: document.getElementById('horario-form-cancel-btn'),
    asignacionFormModal: document.getElementById('asignacion-form-modal'),
    asignacionForm: document.getElementById('asignacion-form'),
    asignacionFormTitle: document.getElementById('asignacion-form-title'),
    asignacionFormError: document.getElementById('asignacion-form-error'),
    asignacionFormCancelBtn: document.getElementById('asignacion-form-cancel-btn')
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
      (elements.horariosModal && elements.horariosModal.style.display === 'flex') ||
      (elements.horarioFormModal && elements.horarioFormModal.style.display === 'flex') ||
      (elements.asignacionFormModal && elements.asignacionFormModal.style.display === 'flex') ||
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
  function mostrarCorrectoModal(empleado, enTolerancia = false, tipo = 'entrada', tipoRegistro = null) {
    const modal = document.getElementById('correcto-modal');
    const empleadoElement = document.getElementById('correcto-empleado');
    const textoElement = document.getElementById('correcto-texto');
    const fotoContainer = document.getElementById('correcto-foto-container');
    const fotoImg = document.getElementById('correcto-foto');
    
    if (!modal || !empleadoElement) return;
    
    empleadoElement.textContent = `${empleado.nombre} ${empleado.apellido} - ${empleado.area}`;
    
    // Configurar el texto según el tipo y estado
    if (textoElement) {
      if (tipoRegistro === 'salida_comida') {
        textoElement.textContent = 'SALIDA A COMER REGISTRADA';
      } else if (tipoRegistro === 'entrada_comida') {
        textoElement.textContent = 'REGRESO DE COMIDA REGISTRADO';
      } else if (tipo === 'salida') {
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
        const tipoRegistro = reg.tipo_registro || 'normal';
        
        // Determinar etiqueta del tipo de registro
        let etiquetaTipo = '';
        if (tipoRegistro === 'entrada_inicial') {
          etiquetaTipo = '<span style="color: #3498db; font-size: 11px;">Entrada</span>';
        } else if (tipoRegistro === 'salida_comida') {
          etiquetaTipo = '<span style="color: #f39c12; font-size: 11px;">Salida Comida</span>';
        } else if (tipoRegistro === 'entrada_comida') {
          etiquetaTipo = '<span style="color: #27ae60; font-size: 11px;">Entrada Comida</span>';
        } else if (tipoRegistro === 'salida_final') {
          etiquetaTipo = '<span style="color: #e74c3c; font-size: 11px;">Salida Final</span>';
        }
        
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
                    <td>${reg.nombre} ${reg.apellido}${etiquetaTipo ? '<br>' + etiquetaTipo : ''}</td>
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
          const tipoRegistro = resultado.tipoRegistro || 'normal';
          
          if (tipoRegistro === 'entrada_comida') {
            // Entrada después de comer - siempre mostrar modal de correcto
            mostrarCorrectoModal(resultado.empleado, false, 'entrada', 'entrada_comida');
          } else if (resultado.minutosRetardo && resultado.minutosRetardo > 0) {
            // Solo mostrar retardo si realmente hay retardo (después de la tolerancia)
            mostrarRetardoModal(resultado.minutosRetardo, resultado.empleado);
          } else {
            // Si está a tiempo, antes de la hora, o dentro de la tolerancia → siempre "Correcto"
            mostrarCorrectoModal(resultado.empleado, false);
          }
        }
        
        // Si es salida
        if (resultado.tipo === 'salida') {
          const tipoRegistro = resultado.tipoRegistro || 'normal';
          
          if (tipoRegistro === 'salida_comida') {
            // Salida a comer - mostrar modal de correcto
            mostrarCorrectoModal(resultado.empleado, false, 'salida', 'salida_comida');
          } else {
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
  
  // ========== FUNCIONES DE GESTIÓN DE HORARIOS Y TURNOS ==========
  
  let horarioEditandoId = null;
  let asignacionEditandoId = null;
  
  // Función para mostrar modal de gestión de horarios
  async function mostrarGestionHorarios() {
    try {
      const usuario = await mostrarAuthModal("Gestión de Horarios y Turnos");
      if (!usuario) {
        console.log('Autenticación cancelada');
        return;
      }
      
      if (elements.horariosModal) {
        elements.horariosModal.style.display = 'flex';
        cambiarTabHorarios('horarios');
        await cargarListaHorarios();
        await cargarListaAsignaciones();
      }
    } catch (error) {
      console.error('Error en mostrarGestionHorarios:', error);
      mostrarError("Error al abrir gestión de horarios", error.message || 'Ocurrió un error');
    }
  }
  
  // Función para cambiar entre pestañas
  function cambiarTabHorarios(tab) {
    if (tab === 'horarios') {
      if (elements.horariosTabHorarios) elements.horariosTabHorarios.classList.add('active');
      if (elements.horariosTabAsignaciones) elements.horariosTabAsignaciones.classList.remove('active');
      if (elements.horariosSeccionHorarios) elements.horariosSeccionHorarios.style.display = 'block';
      if (elements.horariosSeccionAsignaciones) elements.horariosSeccionAsignaciones.style.display = 'none';
    } else {
      if (elements.horariosTabHorarios) elements.horariosTabHorarios.classList.remove('active');
      if (elements.horariosTabAsignaciones) elements.horariosTabAsignaciones.classList.add('active');
      if (elements.horariosSeccionHorarios) elements.horariosSeccionHorarios.style.display = 'none';
      if (elements.horariosSeccionAsignaciones) elements.horariosSeccionAsignaciones.style.display = 'block';
    }
  }
  
  // Función para cargar lista de horarios
  async function cargarListaHorarios() {
    if (!elements.horariosLista) return;
    
    try {
      elements.horariosLista.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Cargando horarios...</div>';
      const horarios = await window.electronAPI.obtenerHorarios();
      
      if (!horarios || horarios.length === 0) {
        elements.horariosLista.innerHTML = '<div class="no-data">No hay horarios registrados. Crea uno nuevo para comenzar.</div>';
        return;
      }
      
      let html = '';
      horarios.forEach(horario => {
        const tieneComida = horario.tiene_comida === 1;
        html += `
          <div class="empleado-item" style="margin-bottom: 15px; padding: 15px; border: 1px solid #ddd; border-radius: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div>
                <h3 style="margin: 0 0 10px 0;">${horario.nombre} ${horario.activo ? '' : '<span style="color: #999;">(Inactivo)</span>'}</h3>
                <p style="margin: 5px 0;"><strong>Entrada:</strong> ${horario.hora_entrada}</p>
                ${tieneComida ? `
                  <p style="margin: 5px 0; color: #f39c12;"><strong>Salida a comer:</strong> ${horario.hora_salida_comida || 'N/A'}</p>
                  <p style="margin: 5px 0; color: #f39c12;"><strong>Entrada después de comer:</strong> ${horario.hora_entrada_comida || 'N/A'}</p>
                ` : ''}
                <p style="margin: 5px 0;"><strong>Salida:</strong> ${horario.hora_salida}</p>
                <p style="margin: 5px 0;"><strong>Tolerancia:</strong> ${horario.tolerancia_minutos} minutos</p>
                ${tieneComida ? `<p style="margin: 5px 0; color: #27ae60;"><strong>✓ Con intervalo de comida</strong> (4 registros por día)</p>` : ''}
                ${horario.descripcion ? `<p style="margin: 5px 0; color: #666;"><em>${horario.descripcion}</em></p>` : ''}
              </div>
              <div style="display: flex; gap: 10px;">
                <button class="btn-secondary" onclick="editarHorario(${horario.id})" style="padding: 8px 12px;">
                  <i class="fas fa-edit"></i> Editar
                </button>
                <button class="btn-danger" onclick="eliminarHorarioConfirmar(${horario.id}, '${horario.nombre}')" style="padding: 8px 12px; background-color: #e74c3c; color: white; border: none; border-radius: 4px; cursor: pointer;">
                  <i class="fas fa-trash"></i> Eliminar
                </button>
              </div>
            </div>
          </div>
        `;
      });
      
      elements.horariosLista.innerHTML = html;
    } catch (error) {
      console.error('Error cargando horarios:', error);
      elements.horariosLista.innerHTML = '<div class="error">Error al cargar horarios</div>';
    }
  }
  
  // Función para cargar lista de asignaciones
  async function cargarListaAsignaciones() {
    if (!elements.horariosAsignacionesLista) return;
    
    try {
      elements.horariosAsignacionesLista.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Cargando asignaciones...</div>';
      const asignaciones = await window.electronAPI.obtenerAsignacionesActivas();
      
      if (!asignaciones || asignaciones.length === 0) {
        elements.horariosAsignacionesLista.innerHTML = '<div class="no-data">No hay asignaciones de turnos activas. Crea una nueva asignación para comenzar.</div>';
        return;
      }
      
      let html = '';
      asignaciones.forEach(asig => {
        const fechaFin = asig.fecha_fin || 'Indefinido';
        html += `
          <div class="empleado-item" style="margin-bottom: 15px; padding: 15px; border: 1px solid #ddd; border-radius: 8px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div>
                <h3 style="margin: 0 0 10px 0;">${asig.empleado_nombre}</h3>
                <p style="margin: 5px 0;"><strong>Horario:</strong> ${asig.horario_nombre} (${asig.hora_entrada} - ${asig.hora_salida})</p>
                <p style="margin: 5px 0;"><strong>Desde:</strong> ${asig.fecha_inicio}</p>
                <p style="margin: 5px 0;"><strong>Hasta:</strong> ${fechaFin}</p>
                ${asig.activo ? '' : '<p style="margin: 5px 0; color: #999;"><em>(Inactiva)</em></p>'}
              </div>
              <div style="display: flex; gap: 10px;">
                <button class="btn-secondary" onclick="editarAsignacion(${asig.id})" style="padding: 8px 12px;">
                  <i class="fas fa-edit"></i> Editar
                </button>
                <button class="btn-danger" onclick="eliminarAsignacionConfirmar(${asig.id})" style="padding: 8px 12px; background-color: #e74c3c; color: white; border: none; border-radius: 4px; cursor: pointer;">
                  <i class="fas fa-trash"></i> Eliminar
                </button>
              </div>
            </div>
          </div>
        `;
      });
      
      elements.horariosAsignacionesLista.innerHTML = html;
    } catch (error) {
      console.error('Error cargando asignaciones:', error);
      elements.horariosAsignacionesLista.innerHTML = '<div class="error">Error al cargar asignaciones</div>';
    }
  }
  
  // Función para mostrar formulario de horario
  async function mostrarFormularioHorario(id = null) {
    horarioEditandoId = id;
    
    if (elements.horarioFormModal) {
      if (id) {
        if (elements.horarioFormTitle) {
          elements.horarioFormTitle.textContent = 'Editar Horario';
        }
        // Cargar datos del horario
        const horarios = await window.electronAPI.obtenerHorarios();
        const horario = horarios.find(h => h.id === id);
        if (horario) {
          document.getElementById('horario-nombre').value = horario.nombre;
          document.getElementById('horario-entrada').value = horario.hora_entrada;
          document.getElementById('horario-salida').value = horario.hora_salida;
          document.getElementById('horario-tolerancia').value = horario.tolerancia_minutos;
          document.getElementById('horario-descripcion').value = horario.descripcion || '';
          
          // Campos de comida
          const tieneComida = horario.tiene_comida === 1;
          document.getElementById('horario-tiene-comida').checked = tieneComida;
          if (tieneComida) {
            document.getElementById('horario-salida-comida').value = horario.hora_salida_comida || '12:30';
            document.getElementById('horario-entrada-comida').value = horario.hora_entrada_comida || '14:30';
          }
          toggleIntervaloComida();
        }
      } else {
        if (elements.horarioFormTitle) {
          elements.horarioFormTitle.textContent = 'Nuevo Horario';
        }
        if (elements.horarioForm) {
          elements.horarioForm.reset();
          document.getElementById('horario-tiene-comida').checked = false;
          toggleIntervaloComida();
        }
      }
      elements.horarioFormModal.style.display = 'flex';
    }
  }
  
  // Función global para toggle intervalo de comida (llamada desde HTML)
  window.toggleIntervaloComida = function() {
    const checkbox = document.getElementById('horario-tiene-comida');
    const intervaloDiv = document.getElementById('horario-intervalo-comida');
    if (checkbox && intervaloDiv) {
      intervaloDiv.style.display = checkbox.checked ? 'block' : 'none';
    }
  };
  
  // Función para guardar horario
  async function guardarHorario() {
    try {
      const nombre = document.getElementById('horario-nombre').value.trim();
      const hora_entrada = document.getElementById('horario-entrada').value;
      const hora_salida = document.getElementById('horario-salida').value;
      const tolerancia_minutos = parseInt(document.getElementById('horario-tolerancia').value, 10);
      const descripcion = document.getElementById('horario-descripcion').value.trim();
      const tiene_comida = document.getElementById('horario-tiene-comida').checked;
      const hora_salida_comida = tiene_comida ? document.getElementById('horario-salida-comida').value : null;
      const hora_entrada_comida = tiene_comida ? document.getElementById('horario-entrada-comida').value : null;
      
      if (!nombre || !hora_entrada || !hora_salida) {
        if (elements.horarioFormError) {
          elements.horarioFormError.textContent = 'Por favor complete todos los campos requeridos';
          elements.horarioFormError.style.display = 'block';
        }
        return;
      }
      
      if (tiene_comida && (!hora_salida_comida || !hora_entrada_comida)) {
        if (elements.horarioFormError) {
          elements.horarioFormError.textContent = 'Si activa el intervalo de comida, debe especificar ambas horas (salida y entrada de comida)';
          elements.horarioFormError.style.display = 'block';
        }
        return;
      }
      
      const datosHorario = {
        nombre,
        hora_entrada,
        hora_salida,
        tolerancia_minutos,
        descripcion,
        activo: 1,
        tiene_comida,
        hora_salida_comida,
        hora_entrada_comida
      };
      
      if (horarioEditandoId) {
        await window.electronAPI.actualizarHorario(horarioEditandoId, datosHorario);
        mostrarResultado({
          tipo: 'success',
          titulo: 'HORARIO ACTUALIZADO',
          mensaje: `El horario "${nombre}" ha sido actualizado correctamente${tiene_comida ? ' (con intervalo de comida)' : ''}`
        });
      } else {
        await window.electronAPI.crearHorario(datosHorario);
        mostrarResultado({
          tipo: 'success',
          titulo: 'HORARIO CREADO',
          mensaje: `El horario "${nombre}" ha sido creado correctamente${tiene_comida ? ' (con intervalo de comida)' : ''}`
        });
      }
      
      if (elements.horarioFormModal) {
        elements.horarioFormModal.style.display = 'none';
      }
      horarioEditandoId = null;
      await cargarListaHorarios();
      
    } catch (error) {
      console.error('Error guardando horario:', error);
      if (elements.horarioFormError) {
        elements.horarioFormError.textContent = error.message || 'Error al guardar horario';
        elements.horarioFormError.style.display = 'block';
      }
    }
  }
  
  // Funciones globales para editar/eliminar horarios
  window.editarHorario = function(id) {
    mostrarFormularioHorario(id);
  };
  
  window.eliminarHorarioConfirmar = async function(id, nombre) {
    if (!confirm(`¿Está seguro de que desea eliminar el horario "${nombre}"?`)) {
      return;
    }
    
    try {
      await window.electronAPI.eliminarHorario(id);
      mostrarResultado({
        tipo: 'success',
        titulo: 'HORARIO ELIMINADO',
        mensaje: `El horario "${nombre}" ha sido eliminado`
      });
      await cargarListaHorarios();
    } catch (error) {
      mostrarError("Error al eliminar horario", error.message || 'Ocurrió un error');
    }
  };
  
  // Función para mostrar formulario de asignación
  async function mostrarFormularioAsignacion(id = null) {
    asignacionEditandoId = id;
    
    // Cargar empleados y horarios
    const empleados = await window.electronAPI.obtenerEmpleados();
    const horarios = await window.electronAPI.obtenerHorarios();
    
    const selectEmpleado = document.getElementById('asignacion-empleado');
    const selectHorario = document.getElementById('asignacion-horario');
    
    if (selectEmpleado) {
      selectEmpleado.innerHTML = '<option value="">Seleccione un empleado</option>';
      empleados.forEach(emp => {
        selectEmpleado.innerHTML += `<option value="${emp.id}">${emp.nombre} ${emp.apellido} - ${emp.area}</option>`;
      });
    }
    
    if (selectHorario) {
      selectHorario.innerHTML = '<option value="">Seleccione un horario</option>';
      horarios.filter(h => h.activo).forEach(hor => {
        selectHorario.innerHTML += `<option value="${hor.id}">${hor.nombre} (${hor.hora_entrada} - ${hor.hora_salida})</option>`;
      });
    }
    
    if (elements.asignacionFormModal) {
      if (id) {
        if (elements.asignacionFormTitle) {
          elements.asignacionFormTitle.textContent = 'Editar Asignación de Turno';
        }
        // Cargar datos de la asignación
        const asignaciones = await window.electronAPI.obtenerAsignacionesActivas();
        const asignacion = asignaciones.find(a => a.id === id);
        if (asignacion) {
          selectEmpleado.value = asignacion.empleado_id;
          selectHorario.value = asignacion.horario_id;
          document.getElementById('asignacion-fecha-inicio').value = asignacion.fecha_inicio;
          document.getElementById('asignacion-fecha-fin').value = asignacion.fecha_fin || '';
        }
      } else {
        if (elements.asignacionFormTitle) {
          elements.asignacionFormTitle.textContent = 'Nueva Asignación de Turno';
        }
        if (elements.asignacionForm) {
          elements.asignacionForm.reset();
        }
        // Establecer fecha de inicio por defecto a hoy
        const hoy = new Date().toISOString().split('T')[0];
        document.getElementById('asignacion-fecha-inicio').value = hoy;
      }
      elements.asignacionFormModal.style.display = 'flex';
    }
  }
  
  // Función para guardar asignación
  async function guardarAsignacion() {
    try {
      const empleado_id = parseInt(document.getElementById('asignacion-empleado').value, 10);
      const horario_id = parseInt(document.getElementById('asignacion-horario').value, 10);
      const fecha_inicio = document.getElementById('asignacion-fecha-inicio').value;
      const fecha_fin = document.getElementById('asignacion-fecha-fin').value || null;
      
      if (!empleado_id || !horario_id || !fecha_inicio) {
        if (elements.asignacionFormError) {
          elements.asignacionFormError.textContent = 'Por favor complete todos los campos requeridos';
          elements.asignacionFormError.style.display = 'block';
        }
        return;
      }
      
      if (asignacionEditandoId) {
        await window.electronAPI.actualizarAsignacionTurno(asignacionEditandoId, {
          horario_id,
          fecha_inicio,
          fecha_fin,
          activo: 1
        });
        mostrarResultado({
          tipo: 'success',
          titulo: 'ASIGNACIÓN ACTUALIZADA',
          mensaje: 'La asignación de turno ha sido actualizada correctamente'
        });
      } else {
        await window.electronAPI.crearAsignacionTurno({
          empleado_id,
          horario_id,
          fecha_inicio,
          fecha_fin
        });
        mostrarResultado({
          tipo: 'success',
          titulo: 'ASIGNACIÓN CREADA',
          mensaje: 'La asignación de turno ha sido creada correctamente'
        });
      }
      
      if (elements.asignacionFormModal) {
        elements.asignacionFormModal.style.display = 'none';
      }
      asignacionEditandoId = null;
      await cargarListaAsignaciones();
      
    } catch (error) {
      console.error('Error guardando asignación:', error);
      if (elements.asignacionFormError) {
        elements.asignacionFormError.textContent = error.message || 'Error al guardar asignación';
        elements.asignacionFormError.style.display = 'block';
      }
    }
  }
  
  // Funciones globales para editar/eliminar asignaciones
  window.editarAsignacion = function(id) {
    mostrarFormularioAsignacion(id);
  };
  
  window.eliminarAsignacionConfirmar = async function(id) {
    if (!confirm('¿Está seguro de que desea eliminar esta asignación de turno?')) {
      return;
    }
    
    try {
      await window.electronAPI.eliminarAsignacionTurno(id);
      mostrarResultado({
        tipo: 'success',
        titulo: 'ASIGNACIÓN ELIMINADA',
        mensaje: 'La asignación de turno ha sido eliminada'
      });
      await cargarListaAsignaciones();
    } catch (error) {
      mostrarError("Error al eliminar asignación", error.message || 'Ocurrió un error');
    }
  };
  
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
  
  // Función para cargar horarios en el selector del formulario de nuevo empleado
  async function cargarHorariosEnSelector() {
    try {
      const selector = document.getElementById('nuevo-empleado-horario');
      if (!selector) return;
      
      selector.innerHTML = '<option value="">Cargando horarios...</option>';
      
      const horarios = await window.electronAPI.obtenerHorarios();
      const horariosActivos = horarios.filter(h => h.activo === 1);
      
      if (horariosActivos.length === 0) {
        selector.innerHTML = '<option value="">No hay horarios disponibles. Crea uno nuevo.</option>';
        return;
      }
      
      selector.innerHTML = '<option value="">Seleccione un horario</option>';
      horariosActivos.forEach(horario => {
        const option = document.createElement('option');
        option.value = horario.id;
        let texto = horario.nombre;
        if (horario.tiene_comida === 1) {
          texto += ` (${horario.hora_entrada} - ${horario.hora_salida_comida} / ${horario.hora_entrada_comida} - ${horario.hora_salida})`;
        } else {
          texto += ` (${horario.hora_entrada} - ${horario.hora_salida})`;
        }
        option.textContent = texto;
        selector.appendChild(option);
      });
    } catch (error) {
      console.error('Error cargando horarios:', error);
      const selector = document.getElementById('nuevo-empleado-horario');
      if (selector) {
        selector.innerHTML = '<option value="">Error al cargar horarios</option>';
      }
    }
  }
  
  // Función para mostrar detalles del horario seleccionado
  function mostrarDetallesHorario(horario) {
    const infoDiv = document.getElementById('nuevo-empleado-horario-info');
    const detallesDiv = document.getElementById('nuevo-empleado-horario-detalles');
    
    if (!infoDiv || !detallesDiv) return;
    
    let detalles = `
      <strong>${horario.nombre}</strong><br>
      Entrada: ${horario.hora_entrada} | Salida: ${horario.hora_salida}<br>
      Tolerancia: ${horario.tolerancia_minutos} minutos
    `;
    
    if (horario.tiene_comida === 1) {
      detalles += `<br><span style="color: #f39c12;">✓ Con intervalo de comida:</span><br>`;
      detalles += `Salida a comer: ${horario.hora_salida_comida || 'N/A'}<br>`;
      detalles += `Entrada después de comer: ${horario.hora_entrada_comida || 'N/A'}`;
    }
    
    if (horario.descripcion) {
      detalles += `<br><em style="color: #666;">${horario.descripcion}</em>`;
    }
    
    detallesDiv.innerHTML = detalles;
    infoDiv.style.display = 'block';
  }
  
  // Función para ocultar detalles del horario
  function ocultarDetallesHorario() {
    const infoDiv = document.getElementById('nuevo-empleado-horario-info');
    if (infoDiv) {
      infoDiv.style.display = 'none';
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
      const horarioId = document.getElementById('nuevo-empleado-horario').value;
      
      if (!nombre || !apellido || !area || !horarioId) {
        if (elements.nuevoEmpleadoError) {
          elements.nuevoEmpleadoError.textContent = 'Por favor complete todos los campos requeridos, incluyendo el horario';
          elements.nuevoEmpleadoError.style.display = 'block';
        }
        return;
      }
      
      // Obtener datos del horario seleccionado
      const horarios = await window.electronAPI.obtenerHorarios();
      const horarioSeleccionado = horarios.find(h => h.id === parseInt(horarioId, 10));
      
      if (!horarioSeleccionado) {
        if (elements.nuevoEmpleadoError) {
          elements.nuevoEmpleadoError.textContent = 'El horario seleccionado no es válido';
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
        horario_id: parseInt(horarioId, 10),
        hora_entrada_esperada: horarioSeleccionado.hora_entrada,
        hora_salida_esperada: horarioSeleccionado.hora_salida,
        tolerancia_minutos: horarioSeleccionado.tolerancia_minutos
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
        mensaje: `${nombre} ${apellido} ha sido registrado con el código: ${resultado.qr_asignado}${horarioSeleccionado ? ` con horario "${horarioSeleccionado.nombre}"` : ''}`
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
      agregarListenerSeguro(elements.gestionarHorariosBtn, 'gestionarHorariosBtn', mostrarGestionHorarios);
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
        elements.empleadosNuevoBtn.addEventListener('click', async () => {
          if (elements.nuevoEmpleadoModal) {
            elements.nuevoEmpleadoModal.style.display = 'flex';
            // Limpiar formulario
            if (elements.nuevoEmpleadoForm) {
              elements.nuevoEmpleadoForm.reset();
            }
            if (elements.nuevoEmpleadoError) {
              elements.nuevoEmpleadoError.style.display = 'none';
            }
            // Cargar horarios en el selector
            await cargarHorariosEnSelector();
          }
        });
      }
      
      // Listener para el botón "Nuevo Horario" en el formulario de nuevo empleado
      const nuevoEmpleadoCrearHorarioBtn = document.getElementById('nuevo-empleado-crear-horario');
      if (nuevoEmpleadoCrearHorarioBtn) {
        nuevoEmpleadoCrearHorarioBtn.addEventListener('click', () => {
          // Cerrar modal de nuevo empleado
          if (elements.nuevoEmpleadoModal) {
            elements.nuevoEmpleadoModal.style.display = 'none';
          }
          // Abrir modal de horarios
          mostrarGestionHorarios();
          // Cambiar a la pestaña de horarios y abrir formulario
          setTimeout(async () => {
            cambiarTabHorarios();
            await mostrarFormularioHorario();
          }, 300);
        });
      }
      
      // Listener para cuando se selecciona un horario
      const nuevoEmpleadoHorarioSelect = document.getElementById('nuevo-empleado-horario');
      if (nuevoEmpleadoHorarioSelect) {
        nuevoEmpleadoHorarioSelect.addEventListener('change', async () => {
          const horarioId = nuevoEmpleadoHorarioSelect.value;
          if (horarioId) {
            const horarios = await window.electronAPI.obtenerHorarios();
            const horario = horarios.find(h => h.id === parseInt(horarioId, 10));
            if (horario) {
              mostrarDetallesHorario(horario);
            }
          } else {
            ocultarDetallesHorario();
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
      
      // Event listeners para horarios
      if (elements.horariosTabHorarios) {
        elements.horariosTabHorarios.addEventListener('click', () => {
          cambiarTabHorarios('horarios');
        });
      }
      if (elements.horariosTabAsignaciones) {
        elements.horariosTabAsignaciones.addEventListener('click', () => {
          cambiarTabHorarios('asignaciones');
        });
      }
      if (elements.horariosCerrarBtn) {
        elements.horariosCerrarBtn.addEventListener('click', () => {
          if (elements.horariosModal) {
            elements.horariosModal.style.display = 'none';
          }
        });
      }
      if (elements.horariosNuevoBtn) {
        elements.horariosNuevoBtn.addEventListener('click', () => {
          mostrarFormularioHorario();
        });
      }
      if (elements.horariosNuevaAsignacionBtn) {
        elements.horariosNuevaAsignacionBtn.addEventListener('click', () => {
          mostrarFormularioAsignacion();
        });
      }
      if (elements.horarioFormCancelBtn) {
        elements.horarioFormCancelBtn.addEventListener('click', () => {
          if (elements.horarioFormModal) {
            elements.horarioFormModal.style.display = 'none';
          }
        });
      }
      if (elements.asignacionFormCancelBtn) {
        elements.asignacionFormCancelBtn.addEventListener('click', () => {
          if (elements.asignacionFormModal) {
            elements.asignacionFormModal.style.display = 'none';
          }
        });
      }
      if (elements.horarioForm) {
        elements.horarioForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          await guardarHorario();
        });
      }
      if (elements.asignacionForm) {
        elements.asignacionForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          await guardarAsignacion();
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