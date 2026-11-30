# S4 · Invitación, consulta y recepción

**Precondición.** Existe una invitación individual vigente. El enlace identifica la invitación. El código temporal acredita el buzón asociado. El destinatario consulta por navegador sin registro ni instalación. [v1.2 §§5–7 y 18](../../Pasa_el_Testigo_Especificacion.md)

`POST /invitations/challenge` acepta el token del enlace y devuelve el mismo mensaje genérico si es válido o desconocido; nunca acepta un correo indicado por el cliente. Si está vigente, remite un código de 8 cifras al buzón cifrado asignado. Caduca en 10 minutos; permite 5 intentos por desafío, 10 fallidos acumulados por invitación, espera 60 segundos entre envíos y 5 envíos por buzón en 24 horas. Reenviar invalida el desafío anterior. `POST /invitations/verify` consume el código una vez y emite una cookie `HttpOnly` de sesión de invitación, distinta a la cuenta del titular. Cada solicitud posterior renueva la expiración hasta 7 días desde la última actividad. `DELETE /invitation/session` revoca la sesión en el servidor.

`GET /invitation/view` lee el snapshot cifrado de la versión actual, proyecta en el servidor los campos seleccionados y decide si corresponde la vista previa al inicio o la vista durante el relevo. Devuelve los campos protegidos como «disponible» con su hora hasta el inicio, nunca sus valores antes. No registra que se haya abierto ni leído. `POST /invitation/receipts` guarda una sola recepción por invitación y versión; el servidor conserva la primera fecha aunque se repita la solicitud. La versión enviada debe seguir siendo la vigente. En `GET /handoffs/{id}/publication`, cada destinatario mantiene su propio estado y fecha de recepción.

| Momento | Comportamiento del servicio | Qué ve la persona |
|---|---|---|
| Antes de verificar | Ofrecer código únicamente al buzón asignado. Controlar reenvíos e intentos por propósito. | Pantalla breve de verificación y recuperación si caducó el código. |
| Verificado antes del inicio | Devolver solo selección autorizada. Omitir valores de códigos, alarmas y localización de llaves de vivienda/local. | Instrucciones, contacto, botón de recepción y momento de disponibilidad para un campo seleccionado bloqueado. |
| Durante | Aplicar vigencia en cada lectura, descarga y confirmación. | Urgencias y contacto arriba, después resumen y detalles. Llamada y correo abren la herramienta del dispositivo. |
| Pulsación explícita | Registrar una recepción para invitación, versión y fecha. Duplicados conservan la primera. | «Recepción confirmada». Visitar la pantalla mantiene la recepción pendiente. |
| Cambio importante | Entregar diferencias visibles y versión vigente. | Solicitud de confirmar la versión nueva. El creador conserva ambas fechas. |
| Fin, sustitución o revocación | Invalidar consulta incluso con sesión abierta. La sesión inactiva caduca como máximo a los 7 días. Cierre manual disponible. | Acceso terminado o nueva verificación si solo expiró la sesión y la invitación aún es válida. |

**Denuncia y bloqueo.** Ofrecer acceso localizable desde invitación y ayuda. Propuesta para T28: permitir bloquear futuras invitaciones de ese creador al buzón verificado y retirar la invitación denunciada a petición del receptor. El responsable debe cerrar alcance, visibilidad y retención del caso antes de aplicar esa política. La denuncia transmite el identificador mínimo y una explicación opcional.

**Fallo de correo o red.** Ante un fallo temporal, permitir reintento controlado. Si se pierde la respuesta al confirmar, recuperar la misma recepción. Los correos de invitación, recepción, cambio y retirada omiten contenido de ficha, direcciones de vivienda y datos de salud. [Política de verificación propuesta](../adr/007-verificacion.md)
