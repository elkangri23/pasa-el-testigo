# Acta T28 · Denuncia, bloqueo y límites de abuso

**Estado:** completada e integrada en `main`.

**Entrega:** PR funcional [#51](https://github.com/elkangri23/pasa-el-testigo/pull/51), commit de implementación `7557fb6`, merge `e5f737f`. GitGuardian: correcto, sin secretos detectados.

**Decisión:** [ADR-020 · Denuncias, bloqueo y límites de abuso](../../adr/020-denuncias-bloqueo-y-limites.md). El bloqueo dura 90 días por cuenta remitente y buzón verificado; retira todas las invitaciones activas de ese par. La denuncia retira la invitación actual y conserva la explicación cifrada 180 días. No se usa un límite por IP hasta configurar y verificar el proxy de producción en T30.

## Alcance implementado

- La persona receptora denuncia desde la invitación verificada con una categoría y hasta 1000 caracteres opcionales. Se guarda un único caso por invitación, con el texto cifrado, y se revocan enlace, sesiones, desafíos, correos pendientes y recordatorio.
- La persona bloquea futuras invitaciones del remitente al buzón verificado durante 90 días. El bloqueo revoca todas las invitaciones activas para ese par y no dice al remitente qué buzón lo activó. Publicar o sustituir un destinatario bloqueado devuelve `409 RECIPIENT_BLOCKED` genérico y no encola envíos parciales.
- La publicación, sustitución y bloqueo comparten un bloqueo transaccional por remitente/buzón para serializar una invitación concurrente con el alta del bloqueo. El HMAC del buzón conserva `key_id`; las comprobaciones prueban las claves aún disponibles para que la rotación no borre un bloqueo vigente.
- La API no expone consultas administrativas. `pnpm --filter @relevame/api abuse:reports -- --limit=20` permite a una persona operadora autorizada leer los datos vigentes con las credenciales de PostgreSQL y el `.env` privado. La herramienta es de solo lectura y limita el lote a 100. No guardar su salida en logs ni tickets públicos.
- Los límites se ajustan mediante las seis variables `ABUSE_*` de `.env.example` y `compose.example.yaml`. Los contadores de denuncia/bloqueo son atómicos y compartidos por réplicas mediante PostgreSQL; su ventana es el día UTC. Desafíos mantienen el límite móvil de 24 horas y el cooldown existente.
- `RetentionService` purga informes tras 180 días, bloqueos al vencer 90 días y contadores tras 90 días. La verificación usa solo datos sintéticos y limpia los informes creados por la propia prueba.

## Comprobaciones ejecutadas

| Comando o recorrido | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, Next.js y API. |
| `docker compose -f compose.example.yaml up -d --build --wait api` | Correcto; aplicó `0028_recipient_abuse_controls` y `0029_block_key_rotation`; API saludable. |
| `pnpm auth:verify` | Correcto: `429` con espera, bloqueo y cierre de sesiones, sustitución bloqueada, texto de denuncia cifrado, revocación de invitación, purga de informe/bloqueo/contador y regresiones de autenticación y relevo. |
| `pnpm --filter @relevame/api abuse:reports -- --limit=5` | Correcto; mostró datos sintéticos descifrados y no incluye email, IP ni snapshot. |
| `git diff --check` y `node --check` de scripts | Sin errores. |

## Límite conocido

No se confía en `X-Forwarded-For` ni se simula una IP de cliente. T30 debe fijar el proxy de confianza y la limitación por IP antes de publicar la instancia. T32 medirá coste de las consultas y concurrencia a escala.
