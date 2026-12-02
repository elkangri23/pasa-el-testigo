# ADR-024 · Mantener tokens de cuenta fuera de la petición inicial

**Estado.** Aceptada; PR [#194](https://github.com/elkangri23/pasa-el-testigo/pull/194), merge `10de4c5` (02-12-2026). Afecta al transporte de enlaces definido en [ADR-017](017-recuperacion-y-sesiones.md), sin cambiar su caducidad, uso único ni efecto.

## Contexto y alcance

Los enlaces de restablecimiento de contraseña y confirmación de correo llevaban tokens portadores en la query (`?token=...`). El cliente limpiaba la barra de direcciones después de cargar, pero el primer GET ya incluía el token. Un servidor web, proxy o registro de acceso que conserve la URL podía capturarlo antes de esa limpieza.

## Opciones

| Opción | Beneficio | Coste y riesgo | Evidencia |
|---|---|---|---|
| Mantener el token en la query y limpiar tras hidratar | Implementación directa | El primer GET expone el token a servidores y logs de URL | Código anterior de T25 inspeccionado en T31-07q |
| Mover el token al fragmento | El navegador no envía el fragmento en la petición HTTP; permite conservar el flujo por correo | La página cliente debe leerlo y retirarlo antes de cualquier envío; extensiones del navegador aún pueden observarlo | Misma estrategia ya usada para invitación y cierre de cuenta |
| Pedir el token por un segundo canal | Elimina el bearer de la URL | Añade fricción y una API/flujo adicional fuera del diseño aprobado | No elegido para esta corrección |

## Decisión y consecuencias

Poner los tokens en `#token=...` para `/restablecer` y `/confirmar-correo`. Las páginas cliente leen el fragmento, lo quitan con `history.replaceState` y lo envían solo en el cuerpo de la petición de finalización. Las rutas reciben `Cache-Control: private, no-store` y `X-Robots-Tag: noindex, nofollow`; la política global conserva `Referrer-Policy: no-referrer`. Los endpoints API ya devuelven `Cache-Control: no-store`.

La primera petición deja de transportar el token por HTTP. El token sigue siendo un secreto bearer dentro del correo y del fragmento del navegador; un buzón, dispositivo o extensión comprometidos aún pueden exponerlo. Esta decisión no cambia el hashing en base de datos, la caducidad de 30 minutos, el uso único, MFA ni la revocación de sesiones.

## Comprobación y revisión

T31-07q registra la revisión del código y los controles CI. La comprobación de una candidata debe confirmar que ambos correos contienen el fragmento, que el primer GET carece del token, que la barra se limpia y que el token se envía en el cuerpo solo al confirmar. No usar tokens de cuentas reales en capturas o logs. Revisar la decisión si se sustituye el flujo por enlace de un solo uso que intercambia el secreto por una sesión restringida o si se incorpora una política de CSP más estricta que afecte al cliente.
