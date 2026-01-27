# Instrucciones para Probar la Configuración Automática

## Problema Común
Si la configuración automática no funciona, puede ser por:
1. El formato de hora no coincide exactamente
2. La verificación solo ocurre cada minuto en el minuto exacto
3. Necesitas reiniciar la aplicación después de cambiar la configuración

## Cómo Probar Rápidamente

### Opción 1: Configurar para el minuto siguiente
1. Abre la aplicación
2. Ve a "Configuración"
3. Configura la hora de inicio para 1 minuto después de la hora actual
   - Ejemplo: Si son las 14:30, configura 14:31
4. Guarda la configuración
5. Espera 1 minuto y verifica en la consola (F12) si aparece el mensaje de inicio automático

### Opción 2: Verificar en la consola
1. Abre la consola de desarrollador (F12 o Ctrl+Shift+I)
2. Verás mensajes como:
   - `[Auto] Hora actual: 14:30, Inicio config: 14:31, Cierre config: 03:00`
   - `[Auto] Verificando inicio automático a las 14:31`
   - `✓ Día iniciado automáticamente a las 14:31`

### Opción 3: Verificar la base de datos
Los resúmenes se guardan en la tabla `resumenes_dias` cuando se cierra el día.

## Formato de Hora
- El sistema usa formato 24 horas (HH:MM)
- Ejemplo: 07:00 (7 AM), 15:30 (3:30 PM), 03:00 (3 AM)

## Notas Importantes
- La verificación se ejecuta cada minuto
- Solo se ejecuta cuando la hora coincide EXACTAMENTE (HH:MM)
- Si cambias la configuración, reinicia la aplicación para asegurar que se cargue correctamente
