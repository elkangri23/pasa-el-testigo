# ADR-022 · Mantener el token de invitación fuera de la petición HTTP

**Estado y fecha** — Aceptada el 1 de diciembre de 2026 a petición de la persona responsable del producto.

## Contexto y alcance

Los enlaces de invitación incluían un token aleatorio de 256 bits en el segmento de ruta `/invitacion/{token}`. Aunque el token no bastaba para consultar los datos —el destinatario también debía verificar el buzón vinculado con un código—, la URL completa llegaba al servidor web y podía quedar en registros de acceso, historial, capturas de telemetría o herramientas de soporte. La vista SSR también recibía el token como propiedad.

Los datos de salud de las fichas y los snapshots compartidos se cifran con AES-256-GCM y AAD ligado al registro/campo. El token y el cifrado son controles distintos: ocultar el token no sustituye el cifrado, la autorización, la verificación del correo ni TLS.

## Opciones

| Opción | Beneficio para este caso | Coste y riesgo | Evidencia |
|---|---|---|---|
| Conservar token en la ruta o moverlo a la consulta | Implementación sin cambios de navegación | El servidor recibe el token en la primera petición; consulta suele acabar en logs y referers | Comportamiento previo de `InvitationMailer.invitationUrl` |
| Poner el token en el fragmento `#token=…` | El navegador no envía el fragmento en la petición HTTP; evita incluirlo en logs de acceso web por URL | Requiere JavaScript, limpieza inmediata y mantener lectura de enlaces antiguos durante transición | Implementación y prueba de integración T31-10 |
| Dejar de incluir token y exigir identificación manual | No hay secreto portador en el enlace | Añade cuenta/proceso que no existe en el flujo actual y reduce facilidad para el destinatario | Fuera del alcance de v1.2 |

## Decisión y consecuencias

Los enlaces nuevos usan `https://…/invitacion#token=…`. La aplicación del navegador extrae el token, sustituye la dirección visible por `/invitacion` y lo envía solo en los cuerpos de las solicitudes API que inician y completan la verificación. La vista del enlace declara `noindex`, `no-referrer` y `private, no-store`; la API conserva `no-store`. El token sigue teniendo 256 bits aleatorios, se busca por SHA-256, y se conserva una copia cifrada en la base solo para recuperar/reintentar el mismo enlace desde el espacio autenticado.

Se mantiene `/invitacion/{token}` para no romper enlaces ya emitidos. El cliente limpia la barra al inicializar, pero el primer GET de un enlace antiguo todavía entrega su ruta al servidor. El operador debe apagar el registro de acceso o redactar ese segmento en proxy/APM hasta que dejen de ser válidos los enlaces antiguos. Las herramientas de captura deben excluir además cuerpos de `/invitations/challenge` y `/invitations/verify`. No hay cambios en los tokens ya emitidos ni en su autorización.

La vigencia de esos tokens continúa sujeta a las reglas ya implementadas por el API: la invitación no puede estar revocada, el relevo debe seguir publicado y `ends_at` debe ser futuro, tanto al solicitar como al verificar el desafío. El vencimiento, cierre o revocación bloquean el uso del token y el acceso de sesiones asociadas al relevo. No eliminan la exposición del token en el primer GET de la ruta heredada ni prueban cómo lo registran los componentes de una instancia real. La compatibilidad se conserva hasta que haya una decisión y evidencia para retirar esos enlaces.

La técnica no protege ante malware/extensiones del navegador, copia manual del enlace, compromiso de la cuenta de correo, XSS, host o proceso de aplicación comprometidos. El cifrado en reposo tampoco es cifrado de extremo a extremo: el servidor debe descifrar el snapshot para mostrarlo a una sesión autorizada.

## Comprobación y revisión

La tarea T31-10 comprobará que la URL de correo y publicación usa la ruta fija `/invitacion`, no contiene consulta, lleva un fragmento con token de formato válido, y que el recorrido cliente limpia el fragmento antes de pedir el código. Ejecutar build, `pnpm auth:verify`, `pnpm crypto:verify` en servicios efímeros y revisar cabeceras; no enviar enlaces reales. Revisar esta decisión si se sustituye el flujo por enlaces de un solo uso, se incorpora un proveedor de telemetría o se retira la compatibilidad con enlaces antiguos. Primera decisión para evitar el token en la petición HTTP; complementa ADR-004, ADR-007, ADR-008 y ADR-021.
