# S1 · Cuenta y autenticación

**Fuente.** §8 y seguridad de cuenta de §18. El registro del creador y la verificación de la invitación son dos propósitos independientes. [v1.2](../../Pasa_el_Testigo_Especificacion.md)

| Flujo | Entrada y comportamiento | Salida o excepción |
|---|---|---|
| Registro | Correo, contraseña y PIN de registro de 8 dígitos. Validez 10 minutos, máximo 5 intentos. Reenvío invalida el anterior. | Verificar antes de continuar e iniciar sesión. Una solicitud repetida no revela si hay cuenta. |
| Contraseña | Al menos 15 caracteres, letras, número y carácter especial. Admitir espacios, Unicode, gestores y al menos 64 caracteres. Rechazar débiles conocidas o comprometidas. | Guardar hash Argon2id. Explicar qué regla necesita corregir quien introduce la contraseña. |
| Acceso | Correo/contraseña, passkey o Google. Cumplir el segundo factor cuando esté activo en el flujo correspondiente. | Sesión revocable en servidor. Vincular credenciales exige demostrar control de la cuenta. |
| Gestión de factores | Reautenticar con método configurado para operaciones sensibles. Al activar TOTP comprobar el código y entregar códigos de recuperación de un uso. | Avisar al correo verificado. Conservar al menos un método configurado. |
| Recuperación | Enlace de un solo uso. Restablecer contraseña mantiene MFA, cierra otras sesiones y envía aviso. | Un enlace ya consumido o caducado ofrece solicitar uno nuevo. Un código de recuperación tampoco puede reutilizarse. |
| Sesiones y cierre | Reautenticar para cambiar correo/contraseña, retirar factor, cerrar otras sesiones o solicitar cierre. | La siguiente operación de una sesión invalidada exige autenticarse. |

**Implementación T04.** El alta solicita el PIN antes de transmitir la contraseña. El formulario la conserva en memoria y la envía al confirmar un PIN válido. El PIN se guarda como HMAC con clave derivada y propósito separado. La sesión inicial y la sesión iniciada con contraseña comparten cookie revocable de 30 días. En desarrollo, el correo SMTP se captura en Mailpit, accesible solo desde la máquina local. [ADR-009](../adr/009-registro-y-sesion.md)

**Implementación T23 · Passkeys y Google.** `POST /accounts/passkeys/login/options` y `/login/verify` permiten acceso sin correo ni contraseña usando una passkey descubrible. Registro (`/register/options`, `/register/verify`) y reautenticación (`/reauth/options`, `/reauth/verify`) exigen sesión; añadir una passkey o retirar un método también requiere prueba reciente de un método ya configurado. La API exige verificación de usuario, valida desafío de un uso, origen exacto y RP ID, y guarda solo identificador, clave pública, contador, transportes y metadatos mínimos.

`GET /accounts/google/start?intent=login|link|reauth` inicia Google OIDC desde el servidor. La vuelta usa `/accounts/google/callback`; la API comprueba `state`, PKCE S256, firma, emisor, audiencia, `nonce`, expiración y correo verificado. Se pide `openid email`, no se guarda token Google y el identificador enlazado es `sub`. Una dirección coincidente no vincula una cuenta automáticamente. Una instancia sin credenciales Google válidas mantiene el proveedor desactivado. `GET /accounts/auth-methods`, `POST /accounts/reauth/password`, `DELETE /accounts/passkeys/{id}` y `DELETE /accounts/google` gestionan los métodos. El backend impide retirar el último método dentro de una transacción.

Google puede crear cuentas sin contraseña, por lo que `accounts.password_hash` admite `NULL`. `account_sessions.reauthenticated_at` permite exigir autenticación reciente durante cinco minutos. Los desafíos, estado y nonce caducan en cinco minutos; el verificador PKCE se cifra ligado al ID del flujo. Configuración: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME` y `WEBAUTHN_ORIGIN`, todos en `.env` privado. [ADR-015](../adr/015-passkeys-y-google.md)

**Aceptación crítica.** Probar registro al quinto fallo y en el instante de caducidad, dos consumos simultáneos, reenvío, recuperación con MFA y retirada del último método. La política de desafíos de invitación tiene su propio ADR. [ADR-007](../adr/007-verificacion.md)
