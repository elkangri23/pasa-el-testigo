# Acta T29 · Landing, ayuda, privacidad y cookies

**Estado:** implementación integrada en `main`.

**Entrega:** [PR #53](https://github.com/elkangri23/pasa-el-testigo/pull/53), commit funcional `ff5097a`, merge `d3d923a`. GitGuardian: correcto, sin secretos detectados.

## Alcance comprobado

- Landing pública con ejemplo familiar, pasos del relevo y dos acciones: preparar el primer relevo (`/crear-cuenta`) y abrir una invitación recibida (`/invitacion`). El flujo del destinatario no requiere cuenta.
- Páginas públicas de ayuda, preguntas frecuentes, primera capa de privacidad e inventario de cookies, enlazadas desde un pie común.
- Ayuda y landing tienen enlace de salto al contenido, jerarquía de encabezados, enlaces nombrados y controles con foco visible. En teclado, Tab enfoca primero «Saltar al contenido».
- Privacidad describe las categorías de datos y el alcance del software sin inventar el responsable ni los proveedores de una instancia. Indica como condición de publicación completar identidad, contacto, alojamiento, proveedores y plazos reales. Expone la decisión de no usar copias de seguridad y sus consecuencias.
- No se afirma que la aplicación sea un servicio de emergencias, asesoramiento profesional o una solución legalmente certificada.

## Inventario contrastado

| Mecanismo | Uso | Caducidad y alcance observados en el código |
|---|---|---|
| `pasa_sesion` | Sesión autenticada de cuenta | 30 días; `Path=/api/v1` |
| `pasa_mfa` | Reto MFA temporal | 5 minutos; `Path=/api/v1` |
| `pasa_invitacion` | Sesión verificada de invitación | 7 días; `Path=/api/v1/invitation` |
| `sessionStorage` | Clave de idempotencia para reintento de creación | Pestaña actual; no es cookie y no se usa para seguimiento |

Las tres cookies están marcadas `HttpOnly`, `SameSite=Lax` y `Secure` en producción. En el contexto limpio, antes de autenticarse, `document.cookie` estaba vacío. No hay analítica, publicidad ni almacenamiento opcional en el cliente actual. La página explica que si se añade seguimiento o una cookie no esencial, habrá que actualizar información y controles antes de activarla.

## Verificación ejecutada

| Comprobación | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, Next.js y API. Next prerenderizó `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad` y `/cookies`. |
| Navegador limpio: rutas y contenido | Las cinco rutas devolvieron título y un H1; el pie mostró los cuatro enlaces públicos en cada ruta. |
| Navegación con teclado | Tab llegó al enlace «Saltar al contenido»; el árbol accesible expuso los dos CTA, pasos y navegación del pie con nombres comprensibles. |
| CTA «Preparar mi primer relevo» | Abrió `/crear-cuenta`; no se creó una cuenta ni se enviaron datos. |
| CTA «Abrir un enlace recibido» | Abrió `/invitacion` y presentó «Abre tu invitación». |
| Vista móvil aislada | Se solicitó 390×844; el navegador impuso un mínimo de 500×844. No hubo desbordamiento horizontal y ambos CTA ocuparon el ancho disponible. |
| Cookies en sesión limpia | Ninguna cookie visible antes de autenticación; nombres, opciones, rutas y duración cotejados con los controladores de API. |
| `git diff --check` | Correcto. |

## Pendiente antes de publicar una instancia

T30 debe completar y verificar los datos reales del operador, canal de derechos y soporte, alojamiento, proveedores de correo/almacenamiento, conservación y exposición de HTTPS. La implementación de estas páginas no constituye una revisión jurídica ni sustituye la auditoría de privacidad, seguridad y accesibilidad de T31. No se generaron cuentas ni se introdujeron datos personales durante esta verificación.
