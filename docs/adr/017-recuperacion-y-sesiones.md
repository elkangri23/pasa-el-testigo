# ADR-017 · Recuperación de cuenta y sesiones

- **Estado:** aceptada para T25.
- **Fecha:** 2026-11-30.
- **Transporte de enlaces:** [ADR-024](024-tokens-fragmento-enlaces-cuenta.md) actualiza el transporte de recuperación y confirmación de correo; el resto de esta decisión sigue vigente.
- **Contexto:** las cuentas pueden autenticarse con contraseña, passkeys, Google y TOTP. Recuperar acceso no debe debilitar ni borrar MFA ni permitir sesiones huérfanas.

## Decisión

1. La recuperación de contraseña envía un enlace aleatorio de un solo uso, almacenado solo como SHA-256, con caducidad de 30 minutos y respuesta indistinguible para direcciones desconocidas. La recuperación no inicia sesión, conserva TOTP y revoca todas las sesiones existentes.
2. Cambiar la contraseña desde una sesión requiere reautenticación de menos de cinco minutos. Se conserva la sesión actual y se revocan las demás; la contraseña se valida con la política ya aplicada al registro.
3. Cambiar el correo requiere reautenticación reciente y confirmación de posesión de la nueva dirección. La dirección actual solo cambia al confirmar un enlace de un uso de 30 minutos. Se notifica el correo anterior y el nuevo; se mantienen MFA y métodos de acceso.
4. El usuario puede enumerar sesiones propias y revocar una sesión distinta o todas las demás. La autorización se vuelve a comprobar en base de datos en cada petición; no se confía en el estado del navegador.
5. Los correos no incluyen códigos de segundo factor ni detalles sensibles. Los enlaces salen únicamente del origen web configurado. Errores de entrega no se convierten en éxito de recuperación visible al solicitante.

## Consecuencias

- Se añaden tablas con una fila activa por cuenta para restablecimiento y cambio de correo; el hash único y la caducidad se validan bajo bloqueo transaccional.
- La recuperación exige volver a autenticarse y completar MFA, si está activado.
- La política de limitar solicitudes y no revelar si una dirección existe debe cubrir todos los caminos de respuesta.
- En T25 el correo se confirma mediante enlace; no se ejecuta proveedor externo real en el entorno de verificación local.

## Alternativas descartadas

- Restablecer contraseña y emitir sesión inmediatamente: descartado porque permitiría eludir el segundo factor.
- Guardar el token en claro: descartado porque una filtración de base de datos permitiría robar enlaces aún vigentes.
- Cambiar correo sin validar la dirección destino: descartado porque puede dejar la cuenta inaccesible o asignarla a otra persona.
