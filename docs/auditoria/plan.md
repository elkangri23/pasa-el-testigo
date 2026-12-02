# Plan de auditoría de la candidata

El alcance de seguridad independiente, sus límites operativos y la plantilla de informe están en [encargo de revisión independiente](revision-independiente-seguridad.md). La revisión real y la identificación de una persona revisora siguen pendientes.

**Estado inicial.** Controles pendientes de ejecutar. La auditoría trabaja con una versión identificada y datos ficticios. El informe debe poder reproducirse sin acceso a un buzón o a datos personales reales.

## Preparar la sesión

1. Registrar revisión de código, migración, navegador, entorno, zona y reloj de prueba. Identificar a quien ejecuta y a quien revisa.
2. Crear dos cuentas titulares independientes, un colaborador lector y otro editor, dos invitaciones con selecciones distintas, una ficha de Lilo, una vivienda con dato de entrada ficticio, una foto sintética y dos versiones. Usar buzón de ensayo.
3. Recorrer cada control de la matriz. Anotar resultado esperado y observado, evidencia depurada y versión. Si falta una funcionalidad, indicar «bloqueado» y vincular su tarea.
4. Cubrir los trece criterios de aceptación y los cinco ejemplos de §18. Revisar el alcance de seguridad contra los requisitos aplicables de ASVS 5.0 y usar OWASP Top 10:2025 para orientar la revisión de riesgos. Registrar versión y requisito de ASVS en cada evidencia técnica que lo invoque. [ASVS](https://asvs.owasp.org/) · [OWASP Top 10](https://owasp.org/Top10/2025/)
5. Para la publicación completar la matriz de criterios **A y AA** aplicables a cada flujo, incluidas autenticación y recuperación. Para cada criterio no aplicable, justificar el motivo. Las comprobaciones de ejemplo de A09 son una muestra inicial. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

| ID | Qué hacer en el entorno de ensayo | Criterio de aceptación y material que guardar |
|---|---|---|
| A01 · Cuenta | Registrar, reenviar PIN, consumirlo dos veces, activar MFA y recuperar acceso. Cerrar una de dos sesiones. | Código anterior inválido, MFA sigue activo, sesión cerrada deja de funcionar. Guardar secuencia y estados sin credenciales. |
| A02 · Fichas | Crear las diez con nombre mínimo. Reproducir apoyos de persona mayor, mochila de dos viernes, modos del vehículo y dos plantas con cuidados distintos. | Formularios y resúmenes coinciden con §4 y §18. Guardar tabla plantilla/condición/resultado. |
| A03 · Autorización | Comparar A/B, colaborador lector/editor y otro titular. Repetir consulta de resumen y foto al retirar sesión. | La API omite campos no autorizados, los vínculos no amplían permisos y solo titular publica. Guardar comparativa de claves de respuesta y resultados HTTP sin enlaces. |
| A04 · Tiempo | Leer a inicio menos un segundo, al inicio, a fin menos un segundo y al fin. Sustituir a B y ampliar una ocurrencia vigente. | Solo campos permitidos en cada momento, sesiones antiguas inválidas, A independiente. Adjuntar línea temporal y dos vistas previas. |
| A05 · Recepción | Abrir y salir, confirmar dos veces, publicar cambio importante y confirmar nueva versión. | Solo el botón genera recepción, cada versión conserva fecha y solo el destinatario afectado recibe aviso. Guardar historial ficticio. |
| A06 · Datos y borrado | Exportar, archivar, recuperar y borrar una de dos fichas y después la última. Simular cierre, cancelación y vencimiento de plazos con reloj de ensayo. | Desaparecen originales y derivados según política, historial y logs respetan plazos y exportaciones quedan restringidas. Inventario antes/después. |
| A07 · Exposición y abuso | Revisar configuración de secretos, cifrado, filtros de logs/errores, cookies y plantillas de correo con marcadores sintéticos. Revisar denuncia, bloqueo y límites. | Los marcadores privados no aparecen en correo, logs ni errores. Respuestas genéricas y esperas consistentes. Adjuntar resultados depurados y referencia al ADR. |
| A08 · Uso familiar | Probar contacto por llamada/correo, desactivar recordatorio, abrir listas y revisar estados como creador. | El móvil propone la herramienta externa. No existe seguimiento de lectura o ejecución de tareas. Capturar resumen, controles disponibles y confirmaciones. |
| A09 · Accesibilidad | Por teclado y lector de pantalla recorrer landing → registro, formulario → error → corrección, invitación → código → recepción. Revisar foco visible, nombres, anuncios, ampliación, contraste y navegación móvil conforme al [protocolo por criterio y flujo](accesibilidad.md). | Se completa cada flujo, se entiende el estado y se puede recuperar del error. Anotar navegador/lector, pasos manuales y resultados automáticos por criterio WCAG. |
| A10 · Operación | Revisar exposición del VPS, TLS, rotación, purgas, apagado de servicios, inventario de copias del proveedor y licencia. | Acta de operación reproducible. El titular revisa el riesgo de pérdida irreversible y los textos públicos corresponden a la instancia. |
| A11 · Rendimiento | Ejecutar perfiles API, móvil y trabajos en segundo plano. | Guardar percentiles por operación, errores, recursos y comparación con presupuestos. [Protocolo](rendimiento.md) |

## Decidir y cerrar

Quien ejecuta marca «cumple», «falla», «bloqueado» o «no aplica justificado». Un hallazgo describe efecto, pasos con datos ficticios, revisión afectada, responsable y condición de cierre. Propuesta de severidad: **crítica** para acceso ajeno, exposición de llaves o pérdida no prevista de datos, **alta** si un flujo principal queda inutilizable, **media/baja** para impacto acotado. El responsable de publicación decide sobre el riesgo residual y registra los bloqueos abiertos. Un fallo de acceso entre destinatarios impide dar por cumplido el requisito afectado.

La revisión previa de privacidad cubre responsable real, proveedores, datos de menores y salud, ejercicio de derechos, conservación, cookies y alcance de la decisión sin copias. Adjuntar el dictamen de quien corresponda una vez exista. Guardar evidencias sensibles en ubicación restringida y enlazar desde el backlog solo versiones saneadas. [Plantilla de informe](plantilla-informe.md) · [Trazabilidad](../entrega/trazabilidad.md)
