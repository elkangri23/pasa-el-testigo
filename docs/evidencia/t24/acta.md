# Acta T24 · Segundo factor TOTP y recuperación

**Estado:** integrada en `main` mediante la [PR #43](https://github.com/elkangri23/pasa-el-testigo/pull/43). Commit de funcionalidad: `017f77c`; merge: `1068ba6`.

**Control del repositorio:** GitGuardian terminó correctamente con «No secrets detected» en el commit integrado.

**ADR:** [ADR-016 · Segundo factor TOTP y recuperación](../../adr/016-totp-y-recuperacion.md).

## Resultado observado

- Se cifra la semilla TOTP pendiente y activa; una configuración se puede reanudar desde la misma sesión sin cambiar de clave y caduca a los diez minutos.
- Activar exige un código válido. La prueba usa un vector conocido de RFC 6238 y diez códigos sintéticos de recuperación que solo se entregan una vez.
- Con MFA activo, contraseña seguida de un código forma una sesión; un segundo paso incompleto no emite la cookie de sesión.
- Se verifica el consumo simultáneo del mismo código de recuperación en dos desafíos: exactamente una solicitud lo consume. El replay del desafío, un código TOTP ya utilizado, cinco intentos fallidos y el bloqueo temporal se rechazan.
- TOTP puede renovar la autenticación reciente de una sesión activa; contraseña por sí sola no la renueva mientras el factor está activo. Desactivar exige esa reautenticación y elimina factor, códigos y desafíos.
- Mailpit recibe avisos de activación, uso de recuperación y retirada. El aviso no contiene la semilla ni el código de recuperación.

## Comprobaciones

| Comando o recorrido | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, web y API. |
| `docker compose -f compose.example.yaml up -d --build --wait api` | Correcto; API saludable y migración 0024 aplicada. |
| `pnpm auth:verify` | Correcto: vector TOTP, setup/activación, MFA de contraseña, consumo de recuperación concurrente, replay, bloqueo, reautenticación, retirada, correo y recorridos existentes. |
| `git diff --check` | Sin errores de formato. |

## Alcance

El recorrido automatizado genera un TOTP compatible con RFC 6238 y lo verifica contra la API. No se enlaza un proveedor Google real ni se completa una ceremonia con un autenticador físico. La API aplica el mismo segundo paso después de contraseña, passkey y Google; la prueba automatizada de la ceremonia WebAuthn y el intercambio OAuth siguen documentados en el acta T23 como límites de este entorno local.
