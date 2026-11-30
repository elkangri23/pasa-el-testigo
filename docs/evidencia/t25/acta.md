# Acta T25 · Recuperación de cuenta y sesiones

**Estado:** integrada en `main` mediante la [PR #45](https://github.com/elkangri23/pasa-el-testigo/pull/45). Commit funcional: `2e2580d`; merge: `78e3db9`.

**Control del repositorio:** GitGuardian terminó con «No secrets detected» en el commit integrado. El primer escaneo de la PR señaló una contraseña sintética de prueba formada parcialmente con un prefijo literal; se cambió por generación íntegra mediante `randomBytes`, se repitió `pnpm auth:verify` y el escaneo final pasó. No se expuso ninguna credencial real.

**ADR:** [ADR-017 · Recuperación de cuenta y sesiones](../../adr/017-recuperacion-y-sesiones.md).

## Alcance implementado

- Recuperación de contraseña por enlace de un uso, hash del token en base de datos, caducidad de 30 minutos, respuesta genérica y espera mínima entre envíos.
- Restablecimiento sin sesión automática; MFA permanece activo y se revocan las sesiones anteriores.
- Cambio de contraseña con política existente y reautenticación reciente; se conserva la sesión actual y se cierran las demás.
- Cambio de correo sujeto a autenticación reciente y confirmación de la dirección nueva; se informa a la dirección anterior y a la nueva.
- Listado de sesiones propias y cierre de una o todas las demás sesiones con autorización verificada en PostgreSQL.
- Vistas para solicitar y completar recuperación, confirmar correo y gestionar sesiones/cambios desde la cuenta.

## Comprobaciones ejecutadas

| Comando o recorrido | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, Next.js y API. |
| `docker compose -f compose.example.yaml up -d --build --wait api` | Correcto; API saludable y migración 0025 aplicada. |
| `pnpm auth:verify` | Correcto: respuesta indistinguible para cuenta inexistente, enlace consumido y caducado, MFA conservado, avisos de seguridad, cambio de contraseña/correo y revocación individual y múltiple de sesiones, además de los recorridos previos. |
| `git diff --check` | Sin errores de formato. |

La prueba usa cuentas y buzón locales sintéticos. No se envían correos a proveedores externos ni se ejecuta Google OIDC real.
