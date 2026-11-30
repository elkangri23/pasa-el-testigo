# ADR-008 · Publicación y reintento de correo

**Estado.** Aceptada en T08 y ampliada en T20 para cambios por destinatario.

**Contexto.** La base puede confirmar un envío lógico justo antes de un fallo de red con el proveedor.

**Decisión.** Guardar en la misma transacción de publicación el snapshot cifrado de cada invitación, su enlace opaco, y una intención de correo con clave única por invitación y versión. Tras confirmar la transacción, el monolito intenta entregar el correo mediante SMTP. Guarda `queued`/`sending`/`sent`/`failed`, intentos y un código de error estable; nunca guarda texto del proveedor ni ficha en claro en la cola. Si la respuesta se pierde, repetir la misma clave de idempotencia recupera las mismas invitaciones y enlaces. Los fallos se reintentan desde esa misma acción, con espera creciente, máximo cinco intentos y recuperación de un trabajo `sending` abandonado. Usar Mailpit en desarrollo y SMTP de la instancia en despliegue.

El correo solo contiene una frase genérica y el enlace individual. El titular también puede copiarlo o abrir el menú nativo de compartir. La base guarda el hash del token para su búsqueda y una copia cifrada que solo la API devuelve al titular para recuperar una respuesta perdida. El token tiene 256 bits aleatorios. La aceptación del proveedor no equivale a recepción ni lectura.

Para T20, comparar el snapshot vigente de cada invitación con las fichas actuales y conservar solo los campos que esa persona ya tenía seleccionados. El creador revisa una vista previa por destinatario antes de publicar. Una diferencia no seleccionada no crea versión ni correo. Cada invitación afectada recibe su propia versión cifrada y una fila de aviso genérico en la misma transacción; una clave HMAC del preview liga la revisión al contenido exacto e impide publicar una ficha que haya cambiado desde la comparación. Repetir el mismo preview después de un resultado incierto devuelve la publicación existente.

Todos los cambios compartidos generan un correo de aviso sin contenido privado. Salud de personas (`profile.health`), alergias, indicaciones, medicación y urgencias de mascotas (`care.allergies`, `care.instructions`, `care.medications`, `care.emergency`), contacto o instrucciones de emergencia (`profile.contact`, `profile.emergency`), acceso (`access.*`) y los demás campos marcados como importantes requieren una recepción nueva. Los cambios informativos conservan la última recepción como suficiente. `invitation_receipts` retiene la fecha de cada versión confirmada; el creador puede consultar el historial. El resumen de diferencias persistido solo contiene nombres de campos y el indicador de importancia, nunca valores ni el nombre de la ficha.

Para T22, un destinatario activa de forma voluntaria un correo de recordatorio por invitación; no existe preferencia hasta que la activa y está desactivada al crear la invitación. Se envía a la hora de inicio con una frase genérica y el enlace individual. No incluye instrucciones ni nombre de ficha. Se puede desactivar antes del envío y el despachador cancela el trabajo si la invitación está revocada o vencida. `invitation_reminders` conserva intentos y estado de entrega sin datos del relevo; los fallos se reintentan con espera creciente hasta cinco veces.

Registro e invitaciones comparten SMTP. `SMTP_USER` y `SMTP_PASSWORD` son opcionales, pero se configuran juntos; los destinos SMTP remotos requieren TLS y los valores de autenticación viven solo en el `.env` privado.

**Alternativas y coste.** Envío directo antes de confirmar la transacción puede anunciar un relevo inexistente. Un servicio de mensajería independiente añade operación que el MVP puede evitar.

**Consecuencias.** Separar enviado al proveedor de recibido por el destinatario. SMTP no permite garantizar entrega exactamente una vez: una respuesta incierta puede producir un correo duplicado, pero ambos contienen el mismo enlace lógico. Cuando exista clave idempotente del proveedor, usarla. El cifrado del snapshot publicado queda asociado a invitación y versión, no a la ficha base. Un cambio no modifica ni borra snapshots ni recibos anteriores. Una diferencia crítica pone la versión nueva pendiente sin ocultar la fecha histórica.

**Evidencia para revisión.** T08 verifica invitaciones individuales, texto de correo sin contenido privado, repetición de la misma publicación y reutilización del mismo enlace desde una intención pendiente. T20 comprueba que un campo de acceso y otro marcado manualmente actualizan solo a quien los seleccionó, que los campos informativos no exigen una nueva recepción, que las fechas anteriores siguen consultables y que el correo de cambio no contiene ficha ni valor. SMTP es entrega al menos una vez: ante aceptación del proveedor seguida de pérdida de respuesta puede repetirse el correo, manteniendo la invitación lógica estable.

[Registro de decisiones de arquitectura](README.md)
