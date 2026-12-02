# ADR-009 · Registro del creador y sesión

**Estado.** Aceptada el 30 de noviembre de 2026 para la primera entrega de cuentas.

**Actualización del reenvío.** La política original de sustitución inmediata quedó sustituida por [ADR-023](023-espera-reenvio-registro.md) el 2 de diciembre de 2026. El resto de esta decisión sigue vigente.

**Contexto.** La cuenta del creador debe exigir control del correo, no almacenar contraseñas recuperables y permitir cerrar una sesión desde el servidor. El código de registro tiene solo ocho dígitos y necesita protección frente a una extracción de la base de datos.

**Decisión.** El registro tiene dos pasos. `POST /accounts` emite un código y responde siempre con el mismo formato genérico; el formulario conserva la contraseña en memoria y solo la envía junto con el código correcto a `POST /accounts/verification`. Un reenvío cambia el identificador y el digest, por lo que el código anterior deja de servir. Los códigos vencen a los 10 minutos y permiten hasta 5 intentos. Se guarda un HMAC-SHA-256 del código con una clave derivada por propósito del conjunto de claves de aplicación, más su identificador para completar desafíos emitidos antes de una rotación.

Las contraseñas válidas deben superar la regla de longitud y caracteres de S1 y el análisis local de patrones y diccionarios en español, inglés y comunes. Se guardan como cadenas PHC Argon2id con salt aleatorio de 16 bytes, memoria de 64 MiB, tres iteraciones y paralelismo uno. La sesión usa un token aleatorio de 256 bits, guarda en PostgreSQL solo su SHA-256, dura 30 días y se revoca en servidor. El navegador recibe una cookie `HttpOnly`, `SameSite=Lax`, `Secure` en producción y limitada a `/api/v1`. El correo se envía por SMTP; Compose local incorpora Mailpit, ligado a loopback, como bandeja de desarrollo.

**Alternativas y coste.** Crear la cuenta antes de verificar permitiría reservas de direcciones y añadiría estados y recuperación. Guardar un hash directo del PIN permite búsqueda exhaustiva de un espacio pequeño si se filtra la base. Un KMS independiente para el PIN no compensa el coste operativo en esta fase. La integración de correo de producción se definirá con el despliegue.

**Consecuencias.** No se imprime el PIN, la contraseña, el token ni el digest en logs. Las respuestas de solicitud y acceso no confirman si una cuenta existe. Las cookies exigen TLS en producción. La evaluación de contraseña es local y no consulta bases de contraseñas comprometidas en línea; una integración privada de comprobación remota requiere una decisión específica. Google y passkeys se incorporan en [ADR-015](015-passkeys-y-google.md); TOTP, recuperación y protección antiabuso por IP siguen en sus tarjetas correspondientes.

**Evidencia para revisión.** T04 verifica PIN correcto e incorrecto, expiración, quinto intento, sustitución por reenvío, creación única, inicio de sesión, cookie de sesión, consulta actual y revocación.

[Registro de decisiones de arquitectura](README.md)
