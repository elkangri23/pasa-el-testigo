# Acta T23 · Passkeys y Google OIDC

**Estado:** implementación verificada en la rama `feat/t23-passkeys-google-v2`; pendiente de PR, revisión automática de secretos y merge a `main`.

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

## Alcance de esta evidencia

La prueba automatizada usa la configuración ficticia de Google y no realiza una autorización real contra Google. Tampoco completa la ceremonia criptográfica con un autenticador físico o virtual: verifica la generación y consumo del desafío, así como el rechazo de replay. Antes de habilitar Google en una instancia hay que configurar su cliente OAuth y URI de retorno propios; antes de publicar passkeys hay que servir la aplicación con HTTPS y el RP ID definitivo.
