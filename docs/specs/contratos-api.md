# Contratos de la API

Borrador de diseño para las rutas bajo `/api/v1`. Implementar y publicar OpenAPI operación por operación. Los nombres y códigos de esta tabla son propuestas. Las reglas de visibilidad y recepción proceden de la v1.2. [Dominio y permisos](../tecnica/dominio.md)

| Método y ruta relativa | Autoridad y entrada mínima | Respuesta y efecto |
|---|---|---|
| POST /accounts | Pública, correo | 202 genérico con referencia de desafío; código de 8 dígitos al correo, vence en 10 minutos. |
| POST /accounts/verification | Referencia de desafío, correo, PIN y contraseña | 204 y cookie de sesión tras verificar; hasta 5 intentos. El reenvío sustituye el desafío previo. |
| POST /sessions y DELETE /sessions/current | Credencial válida y factor cuando proceda, o sesión actual | Cookie de cuenta protegida de 30 días o 204 al cerrar. |
| GET /sessions/current | Cookie de sesión vigente | Correo e identificador de la cuenta; 401 si caducó o se revocó. |
| POST /cards y PATCH /cards/{id} | Cookie de sesión de titular. POST: subtipo y payload; PATCH: payload completo y revisión esperada. El propietario se deriva de sesión. | `201` con id/revisión inicial; `200` con payload/revisión nueva; `401` sesión inválida; `404` ficha ajena/inexistente; `409 REVISION_CHANGED` sin sobrescribir. `Cache-Control: no-store`. |
| GET /cards y GET /cards/{id} | Cookie de sesión. No aceptar propietario en la consulta. | Lista las fichas propias y las asignadas; cada elemento indica `permission: owner|edit|read`. Detalle incluye payload y permiso. `401` sesión inválida y `404` para ficha ajena/inexistente. `Cache-Control: no-store`. |
| GET /cards/{id}/collaborators | Titular de ficha activa. | Lista `{accountId,email,permission,createdAt}` de cada cuenta asignada. No permite enumerar colaboradores de fichas ajenas; `401` sesión inválida, `404` ficha ajena/inexistente. `Cache-Control: no-store`. |
| POST /cards/{id}/collaborators | Titular; `{email,permission}` donde permiso es `read` o `edit`. Correo de una cuenta ya verificada. | `201` con `{accountId,email,permission}`; asignación repetida actualiza el permiso. `400` correo/permisos inválidos o intento de asignarse a sí mismo; `404` ficha ajena/inexistente o cuenta no verificada. `Cache-Control: no-store`. |
| PATCH /cards/{id}/collaborators/{accountId} | Titular; `{permission: "read"|"edit"}`. | `200` con `{accountId,permission}`; `400` permiso inválido; `404` colaboración inexistente o ficha ajena. `Cache-Control: no-store`. |
| DELETE /cards/{id}/collaborators/{accountId} | Titular; sin cuerpo. | `200` con `{removed:true}`; `404` colaboración inexistente o ficha ajena. El acceso de esa cuenta queda revocado en las peticiones siguientes. `Cache-Control: no-store`. |
| PATCH /cards/{id} | Titular o colaborador con permiso `edit`; payload completo y revisión esperada. | `200` con nueva revisión; `403` para colaborador `read`; `404` para ficha no asignada/ajena/inexistente; `409 REVISION_CHANGED` si la revisión quedó obsoleta. Cada escritura autorizada incrementa la revisión. `Cache-Control: no-store`. |
| POST /handoffs y GET /handoffs | Cookie del titular. POST: fichas propias, fecha/hora local de inicio/fin, zona IANA, nota y hasta dos filas de destinatario. GET: sin parámetros de propietario. | `201` borrador inicial; lista de borradores propios; `400` si faltan datos o el periodo es inválido; `401` sesión inválida. Nota, nombre y correo se cifran. `Cache-Control: no-store`. |
| GET /handoffs/{id} y PATCH /handoffs/{id} | Titular del borrador. PATCH: revisión, fichas, periodo, zona, nota y destinatarios. | Recupera el borrador completo; `200` con nueva revisión; `404` si es ajeno o no existe; `409 REVISION_CHANGED` si la revisión quedó obsoleta. `Cache-Control: no-store`. |
| POST /handoffs | Titular, fichas, inicio, fin, zona y selecciones iniciales | 201 con borrador propio y revisión. Validar que las fichas son gestionables por ese creador. |
| GET /handoffs/{id}/fields | Titular del borrador | Catálogo disponible sin valores de la ficha. `404` para titular ajeno/inexistente. `Cache-Control: no-store`. |
| PUT /handoffs/{id}/selections | Titular, revisión esperada y selección completa por destinatario/ficha | `200` con nueva revisión; `400` para campos desconocidos, duplicados o ficha no vinculada; `404` para borrador ajeno; `409 REVISION_CHANGED`. Invalida previews anteriores. |
| POST /handoffs/{id}/preview | Titular, revisión y `recipientId` | `201` guarda snapshot cifrado y devuelve `before`/`during`; bloquea cambios concurrentes de ficha durante la captura. Códigos y llaves no salen en `before`. |
| GET /handoffs/{id}/previews/{recipientId} | Titular del borrador | Devuelve el snapshot guardado y `stale` si cambió la revisión de alguna ficha base. `404` si no existe o pertenece a otra cuenta. `Cache-Control: no-store`. |
| GET /handoffs/{id}/publication | Titular de relevo publicado | Recupera estado de envío, acceso y recepción de la versión vigente, junto con fichas/campos compartidos para revisión. Solo incluye URL cuando el acceso sigue activo; las invitaciones retiradas o vencidas devuelven `url: null`. `404` para otro titular o si no se publicó. `Cache-Control: no-store`. |
| POST /handoffs/{id}/publish | Titular, revisión vista y cabecera `Idempotency-Key` | `201` con invitación y enlace individual por destinatario, snapshot versionado cifrado y estado de correo. Reintento idéntico devuelve la misma invitación y permite reintentar la cola; clave distinta tras publicar: `409 ALREADY_PUBLISHED`; revisión desfasada: `409 REVISION_CHANGED`; falta vista o es obsoleta: `409 PREVIEW_REQUIRED`/`PREVIEW_STALE`. `Cache-Control: no-store`. |
| POST /invitations/challenge | Token opaco en el cuerpo, sin email ni sesión. | `202` con mensaje genérico para token válido o desconocido. Si está vigente, envía el código solo al buzón asociado. `429` para cooldown/límite diario. `Cache-Control: no-store`. |
| POST /invitations/verify | Token opaco, ID del desafío y código de 8 cifras | `204` y cookie separada `pasa_invitacion` al verificar. `400` genérico por código inválido, usado, vencido o de otro token. `Cache-Control: no-store`. |
| GET /invitation/session y DELETE /invitation/session | Cookie de invitación vigente | GET renueva actividad y caduca tras siete días sin uso; DELETE revoca servidor y limpia cookie. No comparte identidad con la cuenta del titular. |
| GET /invitation/view | Cookie de esa invitación, vigente y no revocada | `200` con la versión y selección autorizada, periodo, nota, campos aún bloqueados con hora de disponibilidad y estado de recepción. El servidor elige la proyección temporal y no registra lectura. `401` si la sesión o invitación no está vigente. `Cache-Control: no-store`. |
| GET /invitation/photos/{id} | Sesión de esa invitación | Bytes privados autorizados. Las variantes y miniaturas pasan la misma comprobación. |
| POST /invitation/receipts | Sesión vigente y versión mostrada (`version`) | `201` con fecha al crear, `200` con la misma fecha al repetir. `409 VERSION_CHANGED` si ya se publicó otra versión; `401` sin acceso vigente. Abrir o leer no registra recepción. |
| POST /handoffs/{id}/invitations/{invitationId}/replace | Titular del relevo publicado; `{recipient:{name,email}}`. El creador confirma tras revisar los campos compartidos que devuelve la publicación. | `201` con el resumen actualizado. Si cambia el correo, mantiene el identificador de invitación, conserva recibos históricos, incrementa la versión, vuelve a cifrar el snapshot, rota el token, revoca sesiones/desafíos anteriores y encola correo al nuevo buzón en una transacción. La nueva persona verifica y confirma por separado. Mismo correo no incrementa versión. Rechaza correo duplicado en otra invitación, invitación retirada o relevo vencido; `401` sesión inválida, `404` publicación ajena/inexistente, `409 HANDOFF_EXPIRED` o `INVITATION_REVOKED`. `Cache-Control: no-store`. |
| POST /handoffs/{id}/invitations/{invitationId}/revoke | Titular del relevo publicado; no recibe datos del cliente. | `204`; fija la revocación y corta sesiones/desafíos, impide usar el enlace y detiene envíos aún no reclamados. Es idempotente. Las demás invitaciones no cambian; `401` sesión inválida, `404` publicación/invitación ajena o inexistente. `Cache-Control: no-store`. |
| POST /cards/{id}/archive y DELETE /cards/{id} | Titular, revisión y confirmación de impacto para borrado | Archivo recuperable. Borrado deniega lecturas al confirmar y permite observar progreso de purga al titular. |
| POST /exports y GET /exports/{id} | Titular, formato y alcance | 202 al iniciar. Solo titular vigente descarga contenido que siga autorizado. |
| POST /account/closure | Titular reautenticado | 202 con fin del plazo de 30 días y retirada inmediata de sesiones/enlaces. |

## Ejemplo de selección y vista

Para un relevo ya preparado, A recibe alimentación y B recibe además un teléfono. Las dos respuestas a la consulta verificada, aquí abreviadas, muestran la diferencia. Las etiquetas para personas de prueba son ficticias.

```json
[
  {"version":1,"moment":"before_start","cards":[{"payload":{"name":"Lilo","feeding":[{"quantity":80,"unit":"g"}]},"withheld":[]}],"receipt":{"status":"pending","receivedAt":null}},
  {"version":1,"moment":"before_start","cards":[{"payload":{"name":"Lilo","feeding":[{"quantity":80,"unit":"g"}],"contact":{"label":"Veterinaria de ejemplo","phone":"TEL_FICTICIO"}},"withheld":[]}],"receipt":{"status":"pending","receivedAt":null}}
]
```

Cada respuesta real entrega un solo objeto, el de la invitación en sesión. Un POST de recepción con `{"version":1}` devuelve, por ejemplo, `{"version":1,"receivedAt":"2026-12-03T17:30:00Z"}`. Antes de la hora de inicio un campo de acceso seleccionado puede tener un indicador de disponibilidad y su hora, nunca el valor protegido. La consulta de invitación vuelve a comprobar revocación y fin horario en cada petición, incluidas sesiones ya abiertas.

## Errores y consistencia

Usar código estable, mensaje reparable y campo opcional. Ejemplo de conflicto: `{"code":"VERSION_CHANGED","message":"Hay una actualización. Revísala antes de confirmar."}`. Reservar 401 para sesión ausente o expirada, 403 para operación de rol denegada, respuesta indistinguible para recurso privado ajeno o inexistente, 422 para datos inválidos y 429 con espera para límite. Una clave de idempotencia repetida con contenido distinto produce conflicto. Las respuestas privadas se sirven con caché desactivada. Filtrar errores, trazas y parámetros sensibles también en el proxy.

**Ampliación por tarjeta.** T19 añade operaciones de calendario y T23–T25 operaciones de métodos, sesiones y recuperación. Para cada una especificar autoridad, esquema de entrada y salida, conflictos, efectos de reintento y ejemplo negativo en OpenAPI antes de cerrar su tarjeta.
