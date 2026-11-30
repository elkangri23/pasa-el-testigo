# Acta T27 · Cierre de cuenta y retención

**Estado:** completada e integrada en `main`.

**Entrega:** PR funcional [#49](https://github.com/elkangri23/pasa-el-testigo/pull/49), commit de implementación `ee300dc`, merge `2b80db9`. GitGuardian: correcto, sin secretos detectados.

**ADR:** [ADR-019 · Cierre de cuenta, supresión y retención](../../adr/019-cierre-y-retencion.md).

## Alcance implementado

- Cierre de 30 días con reautenticación de cinco minutos, revocación inmediata de sesiones, enlaces de invitación, retos de acceso pendientes y colaboraciones que la cuenta recibe o concede.
- Enlace de cancelación aleatorio de un solo uso, validado con hash, encolado cifrado hasta que el correo se entrega y transportado en el fragmento `#token`. La prueba confirma que el token cifrado se elimina después de Mailpit aceptar el envío. Cancelar no restaura invitaciones, sesiones ni permisos anteriores.
- Supresión inmediata separada, con reautenticación y confirmación explícita de la interfaz. La cascada SQL elimina los datos y coloca las fotos en una cola de borrado físico.
- Trabajo idempotente por lotes que elimina cuentas con cierre vencido, relevos finalizados hace más de 90 días, registros temporales caducados y archivos de foto sin referencias retenidas. La prueba bloquea temporalmente la ruta del archivo con contenido sintético, comprueba que la cola conserva y cuenta el fallo, despeja el bloqueo y acredita que el siguiente intento elimina el archivo y la fila.
- La política de logs del proveedor de la instancia se documenta como requisito de operación; su verificación del VPS queda pendiente de T30, pues la configuración privada de producción no forma parte del repositorio.

## Comprobaciones ejecutadas

| Comando o recorrido | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, Next.js (incluida la página de cancelación) y API. |
| `docker compose -f compose.example.yaml up -d --build --wait api` | Correcto; aplicó `0026_account_closure_and_retention` y `0027_account_closure_mail_retry`; la API quedó saludable. |
| `pnpm auth:verify` | Correcto: MFA, cierre y bloqueo de acceso, cancelación de un uso, invitación que permanece revocada, supresión inmediata, cuenta vencida, historial de 91 días borrado, historial de 89 días conservado y fallo/reintento del archivo de foto. |
| `git diff --check` | Sin errores de formato en la comprobación final previa a revisión. |

## Límites operativos

La purga se ejecuta en el proceso API cada minuto, por lotes con `SKIP LOCKED`; no hay benchmark de concurrencia en T27. Los logs se emiten sin contenido de usuario y no se guardan en PostgreSQL. El operador debe acreditar antes de desplegar que su proveedor elimina logs a los 90 días como máximo y no captura URLs con tokens, encabezados, cookies ni cuerpos.
