# ADR-008 · Publicación y reintento de correo

**Estado.** Propuesta para T08 y T20.

**Contexto.** La base puede confirmar un envío lógico justo antes de un fallo de red con el proveedor.

**Decisión o propuesta.** Guardar en la transacción de publicación una intención de aviso con identificador lógico único. Un trabajo del monolito procesa reintentos, vuelve a validar vigencia y registra resultado mínimo. Usar buzón local en desarrollo y Resend previsto en la instancia.

**Alternativas y coste.** Envío directo antes de confirmar la transacción puede anunciar un relevo inexistente. Un servicio de mensajería independiente añade operación que el MVP puede evitar.

**Consecuencias.** Separar enviado al proveedor de recibido por el destinatario. En respuestas inciertas deduplicar con el mecanismo del proveedor cuando exista y conservar el mismo enlace lógico. Definir política de caducidad de trabajos.

**Evidencia para revisión.** T08 simula fallo antes y después de la aceptación del proveedor. Un reintento no crea otra invitación y un aviso obsoleto no entrega contenido privado.

[Registro de decisiones de arquitectura](README.md)
