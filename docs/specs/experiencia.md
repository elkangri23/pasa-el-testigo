# S6 · Pantallas, accesibilidad y ayuda

| Pantalla | Acción principal y datos | Vacío, error o recuperación |
|---|---|---|
| Landing | Explicar el relevo con un ejemplo familiar, «Preparar mi primer relevo» y «Abrir un enlace recibido». Enlaces a ayuda, FAQ, privacidad y cookies. El primer destino es registro; el segundo abre la sesión de destinatario. | Explicar cómo recuperar el correo de invitación sin revelar si un buzón existe. |
| Inicio | Próximos relevos y confirmaciones pendientes. | Ocultar paneles vacíos y ofrecer crear la primera ficha. |
| Fichas | Filtrar por tipo, crear con subtipo y nombre, añadir bloques opcionales y recuperar archivo. | Mostrar guardando, guardado o fallo con reintento. Asociar el error al campo y preservar contenido. |
| Relevos | Borradores, próximos, activos y completados. Identificar a quién se previsualiza y en qué momento. | Advertir si falta lo marcado importante y volver al paso pertinente. |
| Destinatario | Verificar, leer resumen, contactar, confirmar y elegir si recibe un recordatorio por correo a la hora de inicio. | Mostrar cuándo se habilita un campo seleccionado, cómo renovar código o que el acceso terminó. |
| Cuenta | Gestionar métodos, sesiones, exportación y cierre. | Explicar impacto, plazo y paso de autenticación antes de confirmar una acción sensible. |

**Interacción.** Barra inferior móvil y lateral de escritorio. Cada control tiene etiqueta visible y foco perceptible. El orden de teclado sigue el flujo. Anunciar guardado, errores y confirmación a tecnologías de apoyo. Un estado lleva texto además del color. Recordatorios optativos apagados al inicio. [v1.2 §§6–7, 10–11 y 18](../../Pasa_el_Testigo_Especificacion.md)

El recordatorio empieza desactivado; si se activa, llega por correo a la hora de inicio. El mensaje es genérico y no contiene datos de la ficha. Se puede desactivar antes del envío y se cancela si se retira o termina el acceso.

**Contenido inicial de ayuda.** «¿Necesito una cuenta para recibirlo?» Basta con abrir el enlace y verificar el correo asociado. «¿Qué confirma el botón?» Registra que has recibido esa versión y la fecha. «¿Puedo corregir el correo?» El creador revisa la selección en Cambiar destinatario y envía una invitación nueva. «¿Por qué no veo las llaves?» Su ubicación se muestra al inicio si el creador la compartió. «¿Cómo aviso de un cambio?» Utiliza el contacto compartido de la ficha y la herramienta de llamada o correo del dispositivo.

La ayuda pública también explica que la confirmación no equivale a certificar la lectura de cada instrucción, cómo denunciar o bloquear invitaciones inapropiadas, y que la aplicación no sustituye emergencias ni asesoramiento profesional. No pedir que se publiquen datos sensibles en canales públicos. El enlace de ayuda debe ser alcanzable por teclado desde la landing y desde el pie común de las páginas públicas.

**Cookies actuales.** `pasa_sesion` (hasta 30 días, `/api/v1`), `pasa_mfa` (5 minutos, `/api/v1`) y `pasa_invitacion` (hasta 7 días, `/api/v1/invitation`). Son `HttpOnly`, `SameSite=Lax` y usan `Secure` en producción. `sessionStorage` contiene una clave de idempotencia temporal por pestaña; no es una cookie ni seguimiento. No se configuran analítica, publicidad ni almacenamiento opcional. Si cambia el inventario, revisar aviso y controles antes de activar la tecnología nueva.

**Publicación.** La primera capa de privacidad describe categorías de datos, selección por destinatario, datos opcionales de salud/menores, finalidad, plazos implementados y ausencia de copias de seguridad. Cada despliegue debe completar responsable, proveedores reales, alojamiento, conservación aplicable y canal de contacto/derechos; el software común no puede inventar esos datos ni prometer cumplimiento jurídico. [Auditoría](../auditoria/plan.md)
