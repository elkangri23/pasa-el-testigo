# ADR-016 · Segundo factor TOTP y recuperación

**Estado y fecha** — Aceptada para T24, 30 de noviembre de 2026. Decisión de implementación para la especificación de cuentas.

## Contexto y alcance

La spec S1 indica que una cuenta debe poder activar TOTP, recibir códigos de recuperación de un uso y conservar el segundo factor durante el acceso y la recuperación. T23 ya permite contraseña, passkeys y Google como primer factor. Ninguno demuestra por sí mismo la posesión de la semilla TOTP.

## Opciones

| Opción | Beneficio para este caso | Coste y riesgo | Evidencia |
|---|---|---|---|
| TOTP RFC 6238 compatible con autenticadores comunes | Funciona sin un proveedor externo y sin conexión del autenticador | La persona debe guardar la semilla y evitar perder el dispositivo | RFC 6238; prueba de integración de activación y acceso |
| Factor alojado por un proveedor | Delegaría entrega y custodia | Añade dependencia, coste, datos compartidos y un secreto externo | No es parte del modelo autoalojado aprobado |
| Códigos de recuperación aleatorios de un uso | Acceso alternativo si no está disponible el autenticador | Deben guardarse fuera de la cuenta; no se pueden volver a mostrar | Prueba de consumo, repetición y concurrencia |

## Decisión y consecuencias

- Implementar TOTP RFC 6238 con HMAC-SHA1, seis dígitos y paso de 30 segundos. Aceptar un contador a cada lado para tolerar desfase; guardar el último contador aceptado para impedir reutilizar el mismo paso.
- Cifrar la semilla con `FieldEncryption` y contexto ligado al identificador de cuenta. Una configuración pendiente caduca a los diez minutos; activar requiere validar un código reciente. La semilla pendiente también se almacena cifrada.
- Generar diez códigos de recuperación con 80 bits aleatorios cada uno. Mostrarlos únicamente al activar, guardar HMAC con la clave activa y conservar el `key_id` para que la rotación no invalide códigos existentes. Consumirlos bajo bloqueo transaccional.
- Solicitar el segundo paso después de contraseña, passkey o Google. No crear la sesión hasta que el código TOTP o de recuperación se haya validado. Guardar el token del desafío solo como SHA-256; entregarlo en cookie HttpOnly `pasa_mfa`, `SameSite=Lax`, `Secure` en producción y con alcance API; caduca a los cinco minutos.
- Limitar cada desafío a cinco intentos y el factor a cinco fallos consecutivos; un bloqueo temporal dura 15 minutos. Los códigos rechazados no revelan si el código era TOTP o de recuperación.
- Requerir autenticación reciente para activar o retirar TOTP. Mientras está activo, renovar esa autenticación sensible exige otro paso TOTP o un código de recuperación; contraseña, passkey o Google por sí solos no actualizan `reauthenticated_at`. Al retirarlo se borran semilla, códigos sin usar y desafíos pendientes. La acción y el uso de un código de recuperación envían aviso neutro al correo verificado; nunca se incluye la semilla, el código ni el método usado.

El acceso MFA agrega una respuesta `202` con cookie temporal antes de completar la sesión. La interfaz solicita un código de seis dígitos o un código de recuperación. Las credenciales Google permanecen fuera del navegador y las passkeys mantienen la verificación de usuario de T23.

## Comprobación y revisión

Verificar activación válida e inválida, caducidad del secreto pendiente, login MFA con contraseña, consumo de recuperación, rechazo de repetición, login TOTP con contador no reutilizable, retirada con reautenticación y aviso sin secretos. La evidencia queda en el acta T24. Revisar si se añade WebAuthn como segundo factor separado, si cambia la política de recuperación, o si hay una exposición confirmada de una semilla/código.
