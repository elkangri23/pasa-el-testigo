# ADR-008 · Publicación y reintento de correo

**Estado.** Aceptada para publicación inicial T08. T20 deberá ampliarla para avisos de cambios.

**Contexto.** La base puede confirmar un envío lógico justo antes de un fallo de red con el proveedor.

**Decisión.** Guardar en la misma transacción de publicación el snapshot cifrado de cada invitación, su enlace opaco, y una intención de correo con clave única por invitación y versión. Tras confirmar la transacción, el monolito intenta entregar el correo mediante SMTP. Guarda `queued`/`sending`/`sent`/`failed`, intentos y un código de error estable; nunca guarda texto del proveedor ni ficha en claro en la cola. Si la respuesta se pierde, repetir la misma clave de idempotencia recupera las mismas invitaciones y enlaces. Los fallos se reintentan desde esa misma acción, con espera creciente, máximo cinco intentos y recuperación de un trabajo `sending` abandonado. Usar Mailpit en desarrollo y SMTP de la instancia en despliegue.

El correo solo contiene una frase genérica y el enlace individual. El titular también puede copiarlo o abrir el menú nativo de compartir. La base guarda el hash del token para su búsqueda y una copia cifrada que solo la API devuelve al titular para recuperar una respuesta perdida. El token tiene 256 bits aleatorios. La aceptación del proveedor no equivale a recepción ni lectura.

Registro e invitaciones comparten SMTP. `SMTP_USER` y `SMTP_PASSWORD` son opcionales, pero se configuran juntos; los destinos SMTP remotos requieren TLS y los valores de autenticación viven solo en el `.env` privado.

**Alternativas y coste.** Envío directo antes de confirmar la transacción puede anunciar un relevo inexistente. Un servicio de mensajería independiente añade operación que el MVP puede evitar.

**Consecuencias.** Separar enviado al proveedor de recibido por el destinatario. SMTP no permite garantizar entrega exactamente una vez: una respuesta incierta puede producir un correo duplicado, pero ambos contienen el mismo enlace lógico. Cuando exista clave idempotente del proveedor, usarla. El cifrado del snapshot publicado queda asociado a invitación y versión, no a la ficha base.

**Evidencia para revisión.** T08 verifica invitaciones individuales, texto de correo sin contenido privado, repetición de la misma publicación y reutilización del mismo enlace desde una intención pendiente. SMTP es entrega al menos una vez: ante aceptación del proveedor seguida de pérdida de respuesta puede repetirse el correo, manteniendo la invitación lógica estable.

[Registro de decisiones de arquitectura](README.md)
