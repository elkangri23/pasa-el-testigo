# ADR-020 · Denuncias, bloqueo y límites de abuso

**Estado:** aceptada para T28.

**Contexto.** Una invitación ya verifica el buzón antes de revelar instrucciones. La persona receptora necesita una acción clara para retirar una invitación no deseada, denunciar contenido y reducir futuros contactos. El servidor aún no tiene una política de proxy confiable para usar IP como identidad del límite.

**Decisión.** La sesión verificada permite denunciar con una categoría y una explicación opcional de hasta 1000 caracteres. La denuncia guarda el ID aleatorio de la invitación, la categoría y, si existe, la explicación cifrada con contexto ligado al informe. No guarda correo, dirección IP, agente de usuario ni snapshot. Solo se puede guardar un informe por invitación; la tabla no se expone mediante API. Su lectura queda limitada al acceso operativo a PostgreSQL y su borrado automático ocurre a los 180 días.

La misma persona puede bloquear al remitente. El bloqueo guarda el ID de la cuenta remitente y un HMAC del correo verificado con su ID de clave, vence a los 90 días y retira inmediatamente la invitación actual. Las comprobaciones usan todas las claves aún disponibles para que una rotación no invalide bloqueos activos; el operador conserva claves anteriores hasta que venzan. No revela al remitente qué dirección activó el bloqueo. Publicar un relevo o sustituir un destinatario para el par bloqueado produce un conflicto genérico y no crea ni envía una invitación.

Las denuncias y bloqueos se limitan por HMAC del correo verificado y día UTC, con contadores atómicos en PostgreSQL compartidos por réplicas. Las operaciones de desafío de invitación mantienen sus límites por correo, ahora configurables. No se confía en `X-Forwarded-For` desde la aplicación. La plantilla de proxy de borde de T30 limita las rutas de autenticación por IP TCP observada en ese borde; la configuración efectiva del VPS y cualquier CDN/LB deben verificarse antes de producción según [ADR-021](021-limites-en-proxy-de-borde.md).

| Operación | Variable | Valor inicial | Rango permitido |
|---|---|---:|---:|
| Espera entre códigos de invitación | `ABUSE_INVITATION_COOLDOWN_SECONDS` | 60 s | 1–3600 s |
| Códigos por correo cada 24 h | `ABUSE_INVITATION_EMAIL_DAILY_LIMIT` | 5 | 1–100 |
| Intentos por desafío | `ABUSE_INVITATION_CHALLENGE_ATTEMPTS` | 5 | 1–20 |
| Fallos acumulados por invitación | `ABUSE_INVITATION_FAILURES_LIMIT` | 10 | 1–50 |
| Denuncias por correo y día | `ABUSE_REPORTS_PER_EMAIL_DAILY` | 3 | 1–100 |
| Bloqueos por correo y día | `ABUSE_BLOCKS_PER_EMAIL_DAILY` | 5 | 1–100 |

**Alternativas.** Un bloqueo permanente puede atrapar una dirección equivocada; se elige un vencimiento explícito de 90 días sin requerir una cuenta a la persona receptora. Una bandeja de gestión dentro de la aplicación exigiría identidades y roles administrativos que el MVP no tiene; se conserva un canal de revisión fuera de la API con acceso a base restringido.

**Consecuencias.** Quien supera un límite recibe `429` con una espera genérica, sin confirmar si existe una cuenta. El límite por email protege las acciones de invitación. El límite por IP solo resulta fiable si cada solicitud atraviesa el proxy definido; no persiste IPs en PostgreSQL. Los reportes contienen información potencialmente sensible y no deben copiarse a logs, capturas ni tickets públicos.

**Evidencia.** `pnpm auth:verify` cubre denuncia, bloqueo, revocación de la sesión receptora, conflicto al reintentar el contacto, cifrado de explicación, límites por correo agotados y expiración de registros. El ensayo de IP con proxy queda en [acta T30](../evidencia/t30/acta.md); revisar también que no se guarde IP en registros de producción.

[Registro de decisiones de arquitectura](README.md)
