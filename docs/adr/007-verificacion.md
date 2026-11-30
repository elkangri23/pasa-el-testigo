# ADR-007 · Desafíos y límites del destinatario

**Estado.** Aceptada para T09. Los límites por origen dependen de la confianza del proxy y se resolverán en T30 antes de publicar.

**Contexto.** La v1.2 fija los parámetros del PIN de registro. La verificación de invitación necesita política propia y límites del entorno.

**Decisión.** Usar un código temporal aleatorio de 8 cifras, válido 10 minutos y con hasta 5 intentos por desafío. Acumular como máximo 10 intentos fallidos por invitación, esperar 60 segundos entre envíos a la misma invitación y limitar cada buzón a 5 códigos en 24 horas, aunque se soliciten desde enlaces distintos. Un reenvío reemplaza el desafío anterior. Asociar desafío y sesión con una invitación concreta; guardar un HMAC del código usando la clave activa y su identificador, sin almacenar ni registrar el código en claro. Las respuestas para tokens desconocidos no revelan si hay una invitación.

La sesión usa una cookie `HttpOnly`, `SameSite=Lax` y `Secure` en producción, separada de la sesión del titular. Caduca después de siete días sin actividad; cada lectura autorizada la renueva. Cerrar sesión revoca el registro del servidor. Antes de T10, todas las lecturas de la invitación deben llamar al mismo validador de sesión y vigencia.

**Alternativas y coste.** Un enlace por sí solo es fácil de reenviar. Un código independiente reduce acceso accidental pero añade fricción y dependencia del buzón. Un límite de IP en la aplicación queda pospuesto hasta que el proxy de producción tenga una política explícita de confianza; no se confiará en `X-Forwarded-For` sin configurarla.

**Consecuencias.** Separar configuración de registro e invitación. Los bloqueos por invitación y buzón reducen fuerza bruta y abuso de correo sin aceptar direcciones introducidas por el cliente. La tolerancia de reloj y límites por origen se revisarán al configurar el proxy en T30; no confiar en `X-Forwarded-For` hasta entonces.

**Evidencia para revisión.** T09 verifica reenvío que invalida el código anterior, cinco fallos por desafío, límite acumulado de diez, cooldown, límite móvil de 24 horas por buzón, consumo de código de un solo uso, cookie aislada, cierre de sesión y expiración por siete días de inactividad con reloj de base de datos controlado. T28 añade controles configurables de denuncias y bloqueo; no se confía en `X-Forwarded-For` hasta verificar el proxy en T30.

[Registro de decisiones de arquitectura](README.md)
