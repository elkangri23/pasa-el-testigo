# Acta T23 · Passkeys y Google OIDC

**Estado:** integrada en `main` mediante [PR #41](https://github.com/elkangri23/pasa-el-testigo/pull/41).

**Commit de la tarea:** `1851beb14cdffef23bcd424aa72c468629d986fc` · **merge:** `c2d0829d4e30a4caedde8b23349c996223c2dc97`.

**Control de secretos:** GitGuardian Security Checks · correcto en PR #41.

**ADR:** [ADR-015 · Passkeys y Google OIDC](../../adr/015-passkeys-y-google.md).

## Resultado observado

- La API publica los flujos de acceso, registro y reautenticación con passkey, y la interfaz presenta la alternativa en Acceso y permite gestionar passkeys en Cuenta.
- La API construye desafíos WebAuthn de un solo uso con verificación de usuario, comprueba origen y RP ID configurados, persiste únicamente la clave pública y rechaza el replay del desafío.
- El flujo Google usa Authorization Code con PKCE, `state` y `nonce` de un solo uso; valida el ID token, el emisor, la audiencia, el correo verificado y la identidad `sub`. La configuración ficticia mantiene el proveedor desactivado.
- La coincidencia de correo no asocia automáticamente una cuenta Google con una cuenta existente. La asociación requiere sesión y reautenticación reciente.
- La cuenta puede tener contraseña, passkeys o identidad Google. La prueba de integración verifica cuentas sin contraseña y que el servidor rechace retirar el último método.
- La verificación de credenciales y la retirada de una passkey se serializan con bloqueo de cuenta para evitar autenticar con una credencial que se retiró concurrentemente.

## Comprobaciones

| Comando o recorrido | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, web y API. |
| `pnpm auth:verify` | Correcto: disponibilidad Google, opciones de registro passkey, rechazo de desafío repetido, reautenticación por contraseña, cuentas sin contraseña, dos retiradas simultáneas con resultado 200/409 y protección del método restante. |
| `git diff --check` | Sin errores de formato; quedan avisos de conversión de fin de línea de Git en archivos LF. |
| GitGuardian Security Checks en PR #41 | Correcto: no se detectaron secretos. |

## Alcance de esta evidencia

La prueba automatizada usa la configuración ficticia de Google y no realiza una autorización real contra Google. Tampoco completa la ceremonia criptográfica con un autenticador físico o virtual: verifica la generación y consumo del desafío, así como el rechazo de replay. Antes de habilitar Google en una instancia hay que configurar su cliente OAuth y URI de retorno propios; antes de publicar passkeys hay que servir la aplicación con HTTPS y el RP ID definitivo.

## Revisión del control de secretos

El primer PR (#40) fue sustituido porque GitGuardian detectó como contraseña genérica el nombre de una cabecera sintética de sesión generada en tiempo de ejecución en la prueba. No era una credencial fija ni real. Se renombró el encabezado en el fixture y se abrió la PR #41 desde `main`, sin reescribir historial compartido. El control pasó en la PR integrada.
