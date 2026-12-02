# Decisiones de arquitectura

Los acuerdos recogidos en v1.2 remiten al texto aprobado. Una propuesta permite preparar y comparar opciones. Para aceptarla, registrar quién decidió, fecha, alcance y evidencia. Si cambia una decisión aceptada, crear otro ADR e indicar cuál sustituye. [Plantilla ADR](plantilla.md)

| ADR | Estado | Materia |
|---|---|---|
| [ADR-001](001-arquitectura.md) | Recogida en v1.2 §12 | Arquitectura para el autoalojamiento |
| [ADR-002](002-versiones.md) | Aceptada en T07; emisión T08–T11 | Proyección y versión inmutable por destinatario |
| [ADR-003](003-sin-copias.md) | Recogida en v1.2 §§9, 14, 17 con revisión pendiente para publicar | Operar la instancia oficial sin copias |
| [ADR-004](004-claves.md) | Aceptada en T03 | Custodia y rotación de claves |
| [ADR-005](005-fotos.md) | Aceptada · 30-11-2026 | Almacenamiento privado de fotos |
| [ADR-006](006-calendario.md) | Aceptada para puntuales en T06 y recurrencias en T19 | Zona y límites temporales |
| [ADR-007](007-verificacion.md) | Aceptada para T09; límites por origen pendientes de topología real (ADR-021) | Desafíos y límites del destinatario |
| [ADR-008](008-avisos.md) | Aceptada para T08; T20 amplía avisos | Publicación y reintento de correo |
| [ADR-009](009-registro-y-sesion.md) | Aceptada en T04 | Registro del creador y sesión |
| [ADR-010](010-persistencia-de-fichas.md) | Aceptada en T05 | Contenido JSON cifrado y revisión optimista |
| [ADR-011](011-sustitucion-de-destinatario.md) | Aceptada en T11 | Versionar una invitación corregida conservando su historial |
| [ADR-012](012-intercambios-por-ocasion.md) | Aceptada en T16 | Mantener pertenencias en el relevo concreto |
| [ADR-013](013-espacios-y-zonas.md) | Aceptada en T17 | Proyectar zonas por identificador y tratar los vínculos como referencias organizativas |
| [ADR-014](014-prestamos-por-ocasion.md) | Aceptada en T18 | Separar los datos de préstamo del vehículo/objeto de su ficha reusable |
| [ADR-015](015-passkeys-y-google.md) | Aceptada para T23 | Autenticación con passkeys y Google OIDC |
| [ADR-016](016-totp-y-recuperacion.md) | Aceptada para T24 | Segundo factor TOTP, códigos de recuperación y avisos |
| [ADR-017](017-recuperacion-y-sesiones.md) | Aceptada para T25 | Recuperación de cuenta, cambios sensibles y sesiones revocables |
| [ADR-018](018-exportaciones.md) | Aceptada para T26 | Exportación regenerada bajo demanda y autorizada por propiedad |
| [ADR-019](019-cierre-y-retencion.md) | Aceptada para T27 | Cierre cancelable, supresión inmediata y purga en lotes |
| [ADR-020](020-denuncias-bloqueo-y-limites.md) | Aceptada para T28 | Privacidad de reportes, bloqueo por buzón y límites distribuidos configurables |
| [ADR-021](021-limites-en-proxy-de-borde.md) | Propuesta de ensayo T30; topología real pendiente | Límite por IP en el proxy y rechazo de cabeceras reenviadas no confiables |
| [ADR-022](022-token-invitacion-fragmento.md) | Aceptada · 01-12-2026 | Evitar exposición del token de invitación en la petición HTTP inicial |
| [ADR-023](023-espera-reenvio-registro.md) | Aceptada; PR #185 y ajuste en PR #188 | Mantener la espera de 60 segundos al reenviar códigos de registro |
| [ADR-024](024-tokens-fragmento-enlaces-cuenta.md) | Propuesta implementada en T31-07q | Evitar exponer tokens de recuperación y confirmación en el GET inicial |
