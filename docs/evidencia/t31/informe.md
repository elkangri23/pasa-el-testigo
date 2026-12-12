# Informe T31 · Auditoría de producto, privacidad, seguridad y accesibilidad

**Fecha:** 30-11-2026  
**Código revisado:** `main` en `fd61cd3` y los cambios de auditoría de la rama `feat/t31-auditoria`.  
**Entorno:** Windows, Node 24, pnpm 12, navegador Chromium y Docker Compose local.  
**Datos:** buzones, cuentas, contraseñas, fotos, direcciones y claves generadas para prueba; sin usuarios ni proveedores reales.  
**Resultado:** **no apto para abrir una instancia pública todavía**. La auditoría encontró y corrigió tres defectos de interfaz/cabeceras. Faltan revisiones manuales especializadas y comprobar el entorno real de publicación.

## Alcance y método

Se revisaron las once áreas A01–A11 del [plan de auditoría](../../auditoria/plan.md), las trece CA de v1.2 y los cinco ejemplos de §18 mediante lectura de código/configuración, evidencias previas de T04–T30, comprobaciones automatizadas y una exploración manual limitada con teclado y árbol de accesibilidad. La matriz no es un certificado de conformidad ni un pentest.

Como referencias de seguridad se usaron [OWASP ASVS 5.0.0](https://asvs.owasp.org/) y [OWASP Top 10:2025](https://owasp.org/Top10/2025/). Para accesibilidad se tomó [WCAG 2.2](https://www.w3.org/TR/WCAG22/), criterios aplicables de nivel A y AA. Estas versiones sirven para orientar controles; no se declara que cada requisito haya sido verificado.

La prueba integral `pnpm auth:verify` corrió en una instancia Compose nueva, con PostgreSQL y Mailpit propios, claves aleatorias en memoria y puertos distintos a los del entorno local existente. Se eliminaron sus contenedores, red y volumen al finalizar. No se conectó esa prueba ni el navegador a la base de datos habitual. Google real, correo externo, autenticador físico y VPS no participaron.

## Evidencia ejecutada en T31

| Comprobación | Resultado observado |
|---|---|
| `pnpm build` | Correcto después de los cambios; compilan contratos, Next.js y API. |
| `pnpm auth:verify` | Correcto en el stack sintético. Recorre registro, cierre/cancelación/supresión, retención, denuncias y bloqueos, exportaciones, recuperación, sesiones, MFA/TOTP, passkeys, colaboración, fichas, fotos, cambios, recepciones, invitaciones, vencimiento y revocación. |
| `pnpm crypto:verify` | Correcto en el stack sintético: cifrado de campos y fotos, asociación a contexto, persistencia y rotación reanudable. |
| `pnpm calendar:verify` | Correcto: reglas civiles, cambio estacional, hora local, hora inexistente o ambigua y límite de serie. |
| `pnpm audit --prod` | «No known vulnerabilities found» en las dependencias de producción del lockfile consultado. No sustituye SAST, DAST ni una revisión del proveedor. |
| Cabeceras de Next.js | `/`, `/privacidad` y `/cuenta` devolvieron `nosniff`, `no-referrer`, `X-Frame-Options: DENY`, `frame-ancestors 'none'` y `Permissions-Policy` restrictiva; no se expuso `X-Powered-By`. |
| Cabeceras de API | `/api/v1/health/live` respondió `200`, con `nosniff`, `no-referrer`, `DENY` y `frame-ancestors 'none'`; `X-Powered-By` ausente. Stack y credenciales sintéticos eliminados al acabar. |
| Landing y registro | El árbol expone H1, acciones y enlaces con nombre; el primer Tab de la landing llega a «Saltar al contenido». Los campos de correo y contraseña de registro tienen etiquetas asociadas. No se envió el formulario. |
| Fichas y teclado | En `/fichas`, Tab enfoca «Saltar al contenido» antes de la navegación repetida; Enter desplaza el foco al elemento principal `#workspace-main`. El árbol nombra los cuatro enlaces de navegación, filtros, selector y acción de creación. |
| Error de red | Al desconectar deliberadamente el API sintético, el árbol expuso un mensaje genérico en español, no el texto del navegador. Se comprobaron también el salto y el foco en este estado. |
| `git diff --check` | Sin errores. Las advertencias de conversión LF/CRLF de Windows no alteran el contenido. |

La PR #57 se integró con GitGuardian correcto. `.env` permanece ignorado; la auditoría no leyó ni copió sus valores.

## Actualización T31-06c · foco y reflow en rutas públicas

**Fecha:** 01-12-2026. **Revisión base:** `81a227eeb5927a7d3da0730ed28876586cad011b` (`main`). **Entorno:** Chromium DevTools, viewport emulado de 320 × 800 píxeles CSS.

Se revisaron `/`, `/crear-cuenta`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad` y `/cookies`. En todas, `document.documentElement.scrollWidth` fue 320 px: no apareció desplazamiento horizontal de página. En `/cookies`, la tabla conserva su ancho de datos (672 px) dentro de una región con desplazamiento horizontal propio (286 px visibles), `tabIndex=0` y nombre accesible «Inventario de cookies necesarias».

Una lectura exploratoria de colores calculados en texto visible encontró mínimos de 4,5236:1 para `#54766d` sobre `#f6f3ec` en la landing, 4,5439:1 para `#60736d` sobre `#f6f3ec` en páginas informativas y 4,97:1 en registro. La muestra no incluye de forma exhaustiva bordes, iconos, contenido dinámico, estados de error ni imágenes.

En el registro, el foco por teclado del campo de correo usaba `#d38b38`: 2,5200:1 contra `#f6f3ec` y 2,77:1 contra el interior blanco del campo. No alcanzaba el umbral 3:1 para información visual del estado de foco según [WCAG 2.2, criterio 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast). Los selectores de foco del sitio usaban el mismo tono. Se reemplazó por `#a65c13`, que mide 4,5535:1 contra `#f6f3ec` y 5,00:1 contra `#fffefa`; en Chromium el campo enfocado mostró contorno sólido de 3 px y desplazamiento de 2 px.

**Comprobaciones:** `pnpm --filter @relevame/web build` correcto; `git diff --check` sin errores. El viewport estrecho no sustituye la prueba de ampliación del navegador al 400 % ni el ajuste de texto al 200 %. Lector de pantalla, criterios restantes, contenido dinámico y contraste no textual completo siguen pendientes; T31-06/A09 continúa parcial.

## Actualización T31-06d · reflow en acceso y destinatario

**Fecha:** 01-12-2026. **Revisión:** `ada576c87af0ca1a637bbfc8e03b11a5d76a2743` (`main`). **Entorno:** Chromium DevTools, viewport de escritorio emulado de 320 × 800 píxeles CSS.

Se revisaron `/acceso`, `/recuperar`, `/restablecer` sin token, `/confirmar-correo` sin token y `/invitacion`. En las cinco rutas el ancho de viewport, documento y cuerpo fue 320 px; no hubo elementos visibles que salieran del viewport por la derecha. En `/restablecer`, el árbol de accesibilidad expuso los campos «Nueva contraseña» y «Repite la contraseña» como cuadros de texto con nombre y requeridos, junto con el enlace para solicitar otro código.

La comprobación cubre el diseño inicial a 320 px CSS, no una operación completa de recuperación ni estados de envío/error, tecnología de apoyo o ampliación real de navegador. Es evidencia adicional de A09, no una conclusión sobre conformidad ni cierre de T31-06.

## Actualización T31-06e · errores y foco en acceso/recuperación

**Fecha:** 01-12-2026. **Revisión base:** `main` tras PR #69. **Entorno:** Chromium DevTools, viewport de 320 × 800 píxeles CSS y red emulada Slow 3G; API/PostgreSQL/Mailpit de ensayo aislados. **Datos:** cuenta inexistente `no-existe-t31-06e@example.test` y contraseña ficticia; no se usaron cuentas reales.

En `/acceso`, un login fallido mostró «No se ha podido iniciar sesión con esos datos.» en `role=alert` y no distinguió si el correo estaba registrado. Antes del cambio, el botón de envío deshabilitado mientras se esperaba la respuesta perdía el foco y el foco activo terminaba en `body`. Se cambió el envío para conservar el botón enfocable con `aria-disabled` durante la petición y evitar dobles envíos; al resolverse el error, el árbol mantuvo el foco en «Entrar» y expuso el mensaje de alerta.

En `/recuperar`, el correo sintético recibió la respuesta neutral «Si la dirección corresponde a una cuenta, recibirás un enlace para continuar…» en `role=status`. El botón «Enviar enlace» mantuvo el foco y no se reveló la existencia de la cuenta.

**Comprobaciones:** `pnpm --filter @relevame/web build` terminó correctamente y `git diff --check` no detectó errores. La inspección del árbol accesible y del foco activo no es una prueba con lector de pantalla. No cubre los formularios de alta/MFA/restablecimiento, errores de validación, ampliación real ni conformidad WCAG; T31-06/A09 sigue parcial.

## Actualización T31-06f · instrucciones y validación del registro

**Fecha:** 01-12-2026. **Revisión base:** `main` tras PR #71. **Entorno:** Chromium DevTools, teclado Tab/Enter; viewport final de 320 × 800 píxeles CSS. **Datos:** correo ficticio `t31-06f@example.test` y contraseña corta de prueba; no se envió ningún registro.

En `/crear-cuenta`, el árbol mostraba las instrucciones de contraseña junto al campo, pero no como descripción asociada. Se añadió `aria-describedby="password-help"`; después del cambio, el árbol expuso ese texto en la propiedad `description` de la contraseña. A 320 px CSS el documento y el cuerpo midieron 320 px de ancho, sin desbordamiento horizontal.

Con Tab/Enter se probaron el envío vacío, un correo mal formado y una contraseña de cinco caracteres. El navegador enfocó el primer campo inválido y anunció el error correspondiente; al seguir la corrección del correo, el envío detuvo el foco en la contraseña y anunció el mínimo de 15 caracteres. No se llegó a enviar información al API.

**Comprobaciones:** `pnpm --filter @relevame/web build` terminó correctamente y `git diff --check` no detectó errores. La evidencia proviene del árbol de Chromium y su validación nativa; no es una prueba con lector de pantalla. No cubre el paso del código, mensajes del servidor, zoom real, ni auditoría completa WCAG; T31-06/A09 permanece parcial.

## Actualización T31-06g · cribado Lighthouse móvil de rutas de cuenta

**Fecha:** 01-12-2026. **Revisión base:** `main` `a026ccf86ad2e610a68944959e1473ed845a7709`. **Entorno:** build de producción local, Chromium/Lighthouse en modo móvil, viewport emulado de 320 × 800 píxeles CSS, sin iniciar sesión ni enviar formularios.

Se revisaron `/crear-cuenta`, `/acceso`, `/recuperar`, `/restablecer`, `/confirmar-correo` e `/invitacion`. En las seis rutas Lighthouse asignó **100 a Accesibilidad** y no señaló auditorías de accesibilidad fallidas. El resultado es un cribado automatizado por ruta/estado inicial, no una evaluación WCAG completa ni un sustituto de teclado manual, lector de pantalla, zoom o inspección de contenido dinámico.

Lighthouse registró **96 en Buenas prácticas** por errores de consola: `/favicon.ico` devuelve 404 en el entorno ensayado; `/invitacion` además genera 401 al consultar datos sin sesión, condición esperada en la ruta anónima. En `/invitacion`, SEO obtuvo 60 porque la pantalla establece `noindex, nofollow`; se conserva así por tratarse de una ruta de invitación privada. Estos diagnósticos no reducen la puntuación automática de accesibilidad y no se interpretan como conformidad general.

**Límites:** el 404 de favicon merece seguimiento de producto; revisar solo el HTML inicial no cubre todos los estados, tecnologías de apoyo ni rutas autenticadas. T31-06/A09 permanece parcial. Los informes detallados de Lighthouse se generaron en directorios temporales locales; esta tabla resume los resultados reproducibles de la sesión.

## Actualización T31-06h · tamaño y separación de objetivos de cuenta

**Fecha:** 01-12-2026. **Revisión base:** `main` `2cc85d05f273ff1da22cbd2f12f1e82477e1e920`. **Entorno:** Chromium DevTools, viewport de 320 × 800 píxeles CSS, escala 1, estados iniciales sin sesión.

Se midieron los rectángulos visibles de enlaces, botones e inputs en `/acceso`, `/crear-cuenta` y `/recuperar`, como muestra del criterio WCAG 2.2 2.5.8. En las tres rutas, inputs y botones principales midieron 222 × 48 px CSS. Los enlaces secundarios/retorno midieron entre 115 × 17 y 208 × 16 px en acceso, 115 × 17 px en registro y 124 × 17 px en recuperación; son menores de 24 px de alto, pero no se encontraron objetivos adyacentes dentro del umbral de separación. El espacio vertical entre los controles principales fue suficiente y no se observó solapamiento.

Esta medición de cajas DOM no incluye todas las áreas de hit testing, gestos en dispositivos físicos, espaciado completo de texto, ni las otras rutas privadas. La excepción de separación se examinó solo en la muestra indicada. No sustituye una prueba táctil real ni acredita el criterio para el producto completo; T31-06/A09 sigue parcial.

**Comprobaciones:** viewport 320 × 800 CSS en cada ruta; sin datos de usuario ni acciones de envío. La compilación no fue necesaria porque el cambio de esta tarea es documental.

## Actualización T31-06i · conservar foco al solicitar el código de registro

**Fecha:** 01-12-2026. **Revisión base:** `main` `5584697506206e7248aad73a6b8131007636fc87`. **Entorno:** Chromium DevTools, `/crear-cuenta`, viewport 320 × 800 píxeles CSS, red Slow 3G y API configurada a un puerto local no disponible. **Datos:** correo `t31-06i@example.test` y contraseña sintética; no se alcanzó ninguna API ni se creó cuenta.

Antes de la corrección, Tab/Enter inició la petición y, al fallar la conexión, la alerta «No se ha podido conectar…» apareció con el foco activo en `body`: el botón `disabled` había salido del orden de foco. Se cambió el control a `aria-disabled` con guardas de ocupado; tras repetir Enter, la alerta seguía expuesta mediante `role=alert` y el foco permanecía en «Enviar código».

El mismo patrón con guardas se aplicó al envío y reenvío del código y al retorno al formulario mientras está ocupado. Como el API local no estaba disponible, no se pudo abrir la fase de verificación para probarla de extremo a extremo. No se midió una doble solicitud concurrente ni se usó lector de pantalla; esos controles siguen pendientes de retest en la fase con código.

**Comprobaciones:** `pnpm --filter @relevame/web build` terminó correctamente y `git diff --check` no detectó errores. T31-06/A09 permanece parcial.

## Actualización T31-06j · solicitud, error y reenvío del código de registro

**Fecha:** 01-12-2026. **Revisión base:** `main` `71552809252da86a9d9e732f385a6196fc3a8caf`. **Entorno:** Chromium DevTools a 320 × 800 píxeles CSS, red Slow 3G; Next local y Compose aislado `pasa-t31-06j` con API/PostgreSQL/Mailpit en puertos de loopback. **Datos:** buzón `.test`, contraseña y códigos generados para esta prueba; no se usó correo externo.

El registro solicitó el código desde teclado y abrió la fase «Verifica tu correo». Un PIN incorrecto produjo «El código no es válido o ha caducado. Solicita uno nuevo.» en `role=alert`; el foco permaneció en «Verificar y crear cuenta». Al reenvío, la interfaz vació el código previo, conservó el foco en «Enviar otro código» y reemplazó el PIN. El mensaje de reenvío ahora aparece como `role=status`/`aria-live=polite`, relación que faltaba antes del cambio. El PIN nuevo verificado completó el registro y abrió `/cuenta` con sesión sintética.

Se cerró la sesión por la interfaz antes de retirar API, Mailpit, PostgreSQL, volumen y red del proyecto Compose de prueba. La contraseña y los PIN no se guardaron en la evidencia ni en el repositorio. La ruta comprobada incluyó un fallo y la recuperación por reenvío; no constituye prueba con lector de pantalla ni validación integral WCAG.

**Comprobaciones:** `pnpm --filter @relevame/web build` terminó correctamente y `git diff --check` no detectó errores. T31-06/A09 permanece parcial.

## Actualización T31-06k · enlace para saltar al contenido en rutas públicas

**Fecha:** 01-12-2026. **Revisión base:** `main` `7033624`. **Entorno:** Chromium DevTools, teclado Tab/Enter, viewport 320 × 800 píxeles CSS, servidor de producción local de Next.js; cinco rutas públicas sin datos de usuario.

Antes de corregirlo, en `/ayuda` el primer Tab enfocaba «Saltar al contenido» y Enter cambiaba la URL a `#contenido`, pero `document.activeElement` quedaba en `body`; el siguiente Tab avanzaba al primer enlace de la página sin dejar el foco en el destino de salto. Se añadió `tabIndex={-1}` a los cinco destinos `#contenido` de `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad` y `/cookies`.

Tras el cambio, en las cinco rutas Tab/Enter enfocó el elemento de contenido (div en la landing y article en las páginas informativas); el siguiente Tab avanzó a la primera acción o enlace dentro del contenido. `document.documentElement.scrollWidth` y `clientWidth` midieron ambos 305 px en el viewport de 320 px CSS y `scrollX` quedó en 0. La medición excluye la barra vertical del viewport. El build de producción completó compilación, TypeScript y generación estática.

**Límites:** se comprobó navegación real por teclado y el destino del foco mediante Chromium, no el anuncio con lector de pantalla. No cubre las rutas autenticadas, ampliación al 200/400 %, contraste completo ni criterios WCAG restantes; T31-06/A09 sigue parcial.

**Comprobaciones:** `pnpm --filter @relevame/web build` correcto; `git diff --check` correcto.

## Actualización T31-06l · desplazamiento horizontal de la tabla con teclado

**Fecha:** 01-12-2026. **Revisión base:** `main` `bfd5be8`. **Entorno:** Chromium DevTools, build de desarrollo y producción local, teclado Tab/flechas, viewport 320 × 800 píxeles CSS, `/cookies` sin sesión.

La tabla de cookies mide 672 px de ancho; su región visible mide 271 px y permite 401 px de desplazamiento horizontal. El documento mide 305 px de ancho de layout dentro del viewport de 320 px CSS. Tab enfoca la región con `role=region`, nombre «Inventario de cookies necesarias» e indicador de foco sólido de 3 px. Antes del cambio, `ArrowRight` no alteraba `scrollLeft` aunque la región tuviera el foco. Se añadió manejo de `ArrowLeft` y `ArrowRight` en un componente cliente; cada pulsación desplaza 48 px y evita que el navegador aplique otro movimiento al documento.

En desarrollo y en el build servido en producción, el recorrido de teclado llevó `scrollLeft` de 0 a 48 px con flecha derecha y de 48 a 0 con flecha izquierda. El foco permaneció en la región y `scrollY` permaneció en 0. No se produjo desplazamiento horizontal de página (`scrollX=0`).

**Límites:** solo se revisó la región tabular de cookies en Chromium; no hubo prueba con lector de pantalla, tecnología móvil ni evaluación de otros controles o criterios WCAG. T31-06/A09 sigue parcial.

**Comprobaciones:** `pnpm --filter @relevame/web build` correcto; `git diff --check` correcto.

## Actualización T31-06m · contenido temporal, movimiento y aviso de retirada

**Fecha:** 01-12-2026. **Revisión base:** `main` `5cbc2cc`. **Alcance:** componentes, estilos y carga/procesamiento de fotos del frontend/API.

La búsqueda del frontend en `apps/web/src` no encontró elementos `<audio>`, `<video>`, `<iframe>` ni `<canvas>`, reglas `@keyframes`, propiedades CSS `animation`, `transition` o `scroll-behavior`, ni llamadas a Web Animations o `requestAnimationFrame`. Los `setTimeout` de 700 ms en el editor de fichas y el asistente de relevos son debounce de autoguardado. La interfaz tenía otro temporizador de 1,2 s que redirigía después de denunciar o bloquear una invitación. Además de hacer el mensaje demasiado breve para algunas personas, dejaba los datos de la invitación en el DOM durante ese plazo, aunque el servidor ya había revocado la sesión. Se eliminó el temporizador: al aceptar la denuncia o el bloqueo, la vista de instrucciones se elimina inmediatamente y se anuncia el resultado con `role="status"`; el mensaje persiste hasta que la persona activa «Volver a verificar».

Los intervalos restantes no son movimiento visual: el API ejecuta el despacho de recordatorios y el trabajo de retención; los intervalos en `scripts/` miden recursos durante pruebas de rendimiento. El producto no contiene controles de inicio/reproducción multimedia ni movimiento automático dentro del código inspeccionado.

La ficha técnica admite fotos JPEG, PNG y WebP. Para comprobar si una foto con movimiento podría introducir animación, generé en memoria un WebP sintético de dos fotogramas y lo pasé por la misma secuencia de Sharp de `PhotoStorageService.process`: validar, orientar, redimensionar y volver a codificar como WebP. `metadata` del archivo de entrada con `animated: true` confirmó 2 fotogramas; el resultado recodificado no expuso `pages`/`pageHeight` y midió 10 × 10 px, una imagen estática. La prueba no escribió archivos ni cambió datos. Sharp documenta que la lectura animada requiere `animated: true` (equivalente a `pages: -1`); la aplicación usa el constructor por defecto, que toma un fotograma. [Documentación oficial de Sharp](https://sharp.pixelplumbing.com/api-constructor/).

**Resultado acotado:** los criterios WCAG 1.2.1–1.2.5 de medios temporales y 2.2.2/2.3.1 de movimiento o destellos no encuentran contenido aplicable en el alcance revisado. Esta justificación deja de ser válida si se incorporan audio/vídeo, embeds, animaciones o avisos que se actualicen automáticamente. No verifica el resto de criterios ni rutas con tecnología de apoyo; A09 sigue parcial.

**Comprobaciones:** inventario fuente con `rg`; reproducción de transformación sintética con Sharp 0.35.6; compilación web de producción y `git diff --check` correctos.

## Actualización T31-06n · ampliación de texto y reflow público

**Fecha:** 01-12-2026. **Revisión base:** `main` `62ef29a`. **Entorno:** Chromium DevTools sobre `http://127.0.0.1:3000`, viewport base 1280 × 900 CSS px.

Se revisaron `/`, `/crear-cuenta`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad` y `/cookies`. Para la prueba de texto al 200 %, se duplicó mediante una modificación temporal en DevTools el `font-size` calculado en nodos con texto y controles de formulario, conservando el viewport de 1280 px. No se hallaron recortes por `overflow: hidden`, elipsis o límite de líneas; todos los controles visibles permanecieron dentro del viewport. Esta técnica comprueba si el contenido admite texto ampliado, pero no sustituye usar el control de texto o zoom del navegador.

Como comprobación de reflow, se emularon viewports de 640 px CSS (equivalente de distribución a 200 % desde 1280 px) y 320 px CSS (equivalente a 400 %). En las seis rutas, `documentElement.scrollWidth` coincidió con `clientWidth` y no se detectaron controles fuera del viewport ni recortes. La cantidad de enlaces/controles visibles fue 7 en `/`, 5 en `/crear-cuenta`, 7 en `/ayuda`, 8 en `/preguntas-frecuentes`, 9 en `/privacidad` y 8 en `/cookies`.

La tabla de cookies conserva intencionalmente sus 672 px de ancho dentro de la región desplazable con nombre «Inventario de cookies necesarias»: el ancho visible de la región fue 583 px a 640 CSS px y 271 px a 320 CSS px, con rangos de desplazamiento de 89 y 401 px, respectivamente. El resto del documento no desborda horizontalmente. La captura visual de `/cookies` a 320 CSS px confirmó que la tabla queda confinada a su región y no ensancha la página; la operabilidad por teclado se verificó previamente en T31-06l.

**Límites:** se usó viewport emulado y escala tipográfica CSS, no zoom nativo de Chromium a 200/400 %; no se recorrió cada ruta con teclado en esta subtarea ni se usó lector de pantalla. Por ello, es evidencia de reflow y ampliación en las condiciones descritas, no una declaración completa sobre WCAG 1.4.4/1.4.10 ni sobre conformidad global. T31-06/A09 sigue parcial.

**Comprobaciones:** Chromium DevTools; seis rutas × tres condiciones (texto CSS 200 %, viewport 640 CSS px y 320 CSS px); captura visual de `/cookies` a 320 CSS px.

## Actualización T31-06o · teclado en rutas públicas

**Fecha:** 01-12-2026. **Revisión:** `main` `7e81596`. **Entorno:** build de producción local de Next.js; Chromium DevTools; viewport 500 × 800 CSS px.

Se usó Tab real sobre el navegador, sin activar enlaces, envíos ni controles. El orden observado fue:

| Ruta | Orden de foco observado | Indicador |
|---|---|---|
| `/` | Saltar al contenido → Preparar mi primer relevo → Abrir un enlace recibido → Ayuda → Preguntas frecuentes → Privacidad → Cookies | Contorno sólido de 3 px en cada parada. |
| `/crear-cuenta` | Marca → Correo electrónico → Contraseña → Enviar código → Inicia sesión | Campos y botón: contorno sólido de 3 px; enlaces de marca e inicio de sesión: contorno nativo `1px auto`. |
| `/ayuda` | Saltar al contenido → Marca → enlace contextual a privacidad → Ayuda → Preguntas frecuentes → Privacidad → Cookies | Contorno sólido de 3 px. |
| `/preguntas-frecuentes` | Saltar al contenido → Marca → enlace contextual a Ayuda → enlace contextual a Privacidad → Ayuda → Preguntas frecuentes → Privacidad → Cookies | Contorno sólido de 3 px. |
| `/privacidad` | Saltar al contenido → Marca → Cookies y almacenamiento local → Preguntas frecuentes → Ayuda → Ayuda → Preguntas frecuentes → Privacidad → Cookies | Contorno sólido de 3 px. |
| `/cookies` | Saltar al contenido → Marca → región «Inventario de cookies necesarias» → enlace a privacidad → enlace a Ayuda → Ayuda → Preguntas frecuentes → Privacidad → Cookies | Contorno sólido de 3 px, también en la región tabulable. |

El foco se desplazó para mantener el objetivo visible mientras avanzaba por las páginas largas. En las rutas informativas, «Saltar al contenido» fue la primera parada y enfocó el área principal en la implementación ya verificada por T31-06k. `/crear-cuenta` no presenta bloques de navegación repetidos; su primer control fue el enlace de marca. El build de producción no incluye el elemento de herramientas de desarrollo de Next.js que había aparecido durante la exploración inicial en modo dev. No se observó trampa de teclado ni foco fuera del viewport en los recorridos descritos.

**Límites:** solo se recorrió la navegación pública y el formulario de alta, a un viewport de 500 × 800 CSS px. No se inspeccionó la operación inversa con Mayús+Tab, activación de controles, estados de error, otras áreas autenticadas, contraste cuantitativo de cada foco ni anuncio mediante lector de pantalla. No se infiere conformidad WCAG global; T31-06/A09 permanece parcial.

**Comprobaciones:** `pnpm --filter @relevame/web build` correcto; `pnpm start:web`; Tab secuencial en seis rutas en producción.

## Actualización T31-06p · teclado en acceso y destinatario

**Fecha:** 01-12-2026. **Revisión:** `main` `01ca5d4`. **Entorno:** build de producción de Next.js; Chromium DevTools; viewports 1280 × 900 y 320 × 800 CSS px.

Se recorrieron con Tab, sin activar controles ni enviar datos, estas rutas y estados anónimos:

| Ruta/estado | Orden de foco observado | Resultado a 320 px CSS |
|---|---|---|
| `/acceso` | Marca → Correo electrónico → Contraseña → Entrar → Entrar con passkey → ¿Has olvidado la contraseña? → Crea una cuenta | Sin desbordamiento; todas las paradas dentro del viewport. |
| `/recuperar` | Volver al acceso → Correo electrónico → Enviar enlace | Sin desbordamiento; todas las paradas dentro del viewport. |
| `/restablecer` sin token | Volver al acceso → Nueva contraseña → Repite la contraseña → Solicita otro | Sin desbordamiento; todas las paradas dentro del viewport. |
| `/confirmar-correo` sin token | Volver al acceso → Ir al acceso | Sin desbordamiento; todas las paradas dentro del viewport. |
| `/invitacion` sin sesión | Marca → Volver al inicio | Sin desbordamiento; todas las paradas dentro del viewport. |

En los dos viewports, cada parada activa coincidió con `:focus-visible`. Los campos y botones mostraron un contorno sólido de 3 px (`#a65c13`); los enlaces usaron el contorno nativo del navegador (`1px auto`, color calculado `rgb(16, 16, 16)`). A 320 px CSS los objetivos de foco quedaron dentro del viewport; `documentElement.scrollWidth` fue igual a `clientWidth` (320 px) en todas las rutas. No se observó trampa ni pérdida de foco.

**Límites:** `/restablecer` y `/confirmar-correo` se abrieron sin token; `/invitacion` sin sesión. No se probó autenticación real, MFA, envío, validación posterior al envío, navegación con Mayús+Tab, zoom nativo ni lector de pantalla. Estos resultados no sustituyen la revisión de estados autenticados y no implican conformidad WCAG; T31-06/A09 sigue parcial.

**Comprobaciones:** `pnpm --filter @relevame/web build` correcto; `pnpm start:web`; Tab secuencial en cinco rutas a dos viewports.

## Actualización T31-06q · árbol accesible de cuenta

**Fecha:** 01-12-2026. **Revisión:** `main` `b922ae2`. **Entorno:** build de producción local de Next.js; Chromium DevTools; estado anónimo.

Se inspeccionó el árbol de accesibilidad sin enviar formularios, activar passkey ni introducir datos:

| Ruta/estado | Resultado observado |
|---|---|
| `/acceso` | Región «Inicia sesión», encabezado de nivel 1, campos «Correo electrónico» y «Contraseña» requeridos, botones «Entrar» y «Entrar con passkey», y enlaces de recuperación/registro con nombres visibles. |
| `/crear-cuenta` | Región y encabezado «Crea tu cuenta»; correo requerido; contraseña requerida con la descripción de longitud, composición y frases largas asociada; botón «Enviar código» y enlace «Inicia sesión». |
| `/recuperar` | Región y encabezado «Restablece tu contraseña»; instrucciones de recuperación; correo requerido y botón «Enviar enlace». |
| `/restablecer` sin token | Región y encabezado «Elige una contraseña nueva»; ambos campos requeridos; «Cambiar contraseña» deshabilitado; alerta textual sobre el enlace y enlace «Solicita otro». |
| `/confirmar-correo` sin token | Región y encabezado «Confirmar correo»; alerta «El enlace no es válido o ha caducado» y enlace «Ir al acceso». |

Los nombres expuestos coinciden con las etiquetas visibles y los controles mostraron roles y estados útiles en el árbol. No se observó contenido de cuenta ni se transmitieron datos. Chromium también expuso una región global de alerta vacía en estas páginas; esta inspección no permite concluir si una combinación concreta de navegador/lector la anuncia.

**Límites:** un árbol de accesibilidad inspeccionado en DevTools no equivale a escuchar y navegar la interfaz con Narrador, NVDA o VoiceOver. No se comprobaron anuncios reales, orden de lectura, foco hablado, estados tras interacción ni rutas autenticadas. Esto no cierra T31-06/A09 ni acredita WCAG; se necesita una sesión con lector de pantalla para completar esos puntos.

**Comprobaciones:** `pnpm start:web` con el build de producción disponible; snapshots detallados del árbol de Chromium DevTools en las cinco rutas; ningún envío de formulario. La página produjo además un 404 de recurso estático durante la navegación, sin afectar a los árboles observados.

## Actualización T31-06r · contraste de texto en cuenta

**Fecha:** 01-12-2026. **Revisión:** `main` `3ea2680`. **Entorno:** build de producción local de Next.js; Chromium DevTools; estado anónimo; viewports 1280 × 900 y 320 × 800 CSS px.

Se recorrieron los nodos de texto visibles en cinco rutas, sin enviar formularios ni introducir datos:

| Ruta | Nodos | Contraste mínimo | Nodo de menor contraste | Fallos bajo umbral |
|---|---:|---:|---|---:|
| `/acceso` | 10 | 4,97:1 | «Cuenta del creador», texto normal de 14 px | 0 |
| `/crear-cuenta` | 9 | 4,97:1 | «Cuenta del creador», texto normal de 14 px | 0 |
| `/recuperar` | 6 | 4,97:1 | «Recuperación segura», texto normal de 14 px | 0 |
| `/restablecer` sin token | 9 | 4,97:1 | «Recuperación segura», texto normal de 14 px | 0 |
| `/confirmar-correo` sin token | 5 | 4,97:1 | «Seguridad de la cuenta», texto normal de 14 px | 0 |

Para cada nodo se leyó el color de texto calculado y se compusieron los fondos calculados de sus ancestros sobre el fondo opaco más próximo. Se aplicó la relación de luminancia WCAG: 4,5:1 para texto normal y 3:1 para texto grande (24 px regular o 18,66 px en negrita). El mínimo repetido corresponde a `#54766d` sobre `#fffefa`. Las etiquetas de campos y botones, instrucciones y el aviso de enlace inválido también quedaron por encima del umbral. El tamaño móvil se configuró como viewport emulado de 320 × 800 CSS px; `documentElement.scrollWidth` fue 320 px en las cinco rutas.

**Límites:** inspección automática de texto DOM visible en estados anónimos. No mide bordes de controles, indicadores de foco, iconos, contenido CSS generado, transparencia por `opacity`, imágenes, estados interactivos ni pantallas autenticadas. Tampoco sustituye la evaluación manual. No se encontraron contrastes de texto por debajo de umbral en la muestra; A09 permanece parcial.

**Comprobaciones:** Chromium DevTools y build de producción disponible; cinco rutas × dos viewports; 39 nodos visibles de texto por viewport agregados; cero envíos de formulario.

## Actualización T31-06s · contraste de texto público

**Fecha:** 01-12-2026. **Revisión:** `main` `6515af0`. **Entorno:** build de producción local de Next.js; Chromium DevTools; viewports 1280 × 900 y 320 × 800 CSS px.

Se recorrieron los nodos de texto visibles en seis rutas públicas, sin interactuar ni enviar datos:

| Ruta/estado | Nodos | Contraste mínimo | Fallos bajo umbral |
|---|---:|---:|---:|
| `/` | 21 | 4,52:1 | 0 |
| `/ayuda` | 26 | 4,54:1 | 0 |
| `/preguntas-frecuentes` | 32 | 4,54:1 | 0 |
| `/privacidad` | 36 | 4,54:1 | 0 |
| `/cookies` | 44 | 4,54:1 | 0 |
| `/invitacion` sin sesión | 5 | 4,97:1 | 0 |

Se leyó el color calculado de cada texto y se compusieron los fondos calculados de los ancestros; se aplicó 4,5:1 para texto normal y 3:1 para texto grande. El mínimo aparece en el texto de marca de la landing, con 4,52:1 frente al mínimo de 4,5:1. En el viewport emulado de 320 × 800 CSS px, `documentElement.scrollWidth` fue 320 px en las seis rutas. En `/invitacion`, la solicitud de estado anónimo devolvió 401 y, tras resolver la carga, se midió el mensaje final «Abre tu invitación», no el texto transitorio «Comprobando tu sesión…».

**Límites:** inspección automática de texto DOM visible. No mide bordes de controles, indicadores de foco, iconos, contenido CSS generado, transparencia por `opacity`, imágenes, estados interactivos ni pantallas autenticadas; no sustituye evaluación manual. No se hallaron textos bajo umbral en la muestra; A09 permanece parcial.

**Comprobaciones:** Chromium DevTools y build de producción disponible; seis rutas × dos viewports; 164 nodos visibles de texto por viewport agregados; cero envíos de formulario.

## Actualización T31-06t · contraste del foco en cuenta

**Fecha:** 01-12-2026. **Revisión:** `main` `d0446a4`. **Entorno:** build de producción local de Next.js; Chromium DevTools; viewports 1280 × 900 y 320 × 800 CSS px.

Se recorrieron con Tab las rutas anónimas de cuenta, sin activar controles ni enviar formularios:

| Ruta | Paradas | Foco visible | Indicadores observados |
|---|---:|---|---|
| `/acceso` | 7 | Sí en todas | Enlaces: 1 px `auto`, `rgb(16, 16, 16)`, 18,86:1. Campos/botones: sólido de 3 px, `#a65c13`, 5,00:1. |
| `/crear-cuenta` | 5 | Sí en todas | Mismos dos estilos. |
| `/recuperar` | 3 | Sí en todas | Mismos dos estilos. |
| `/restablecer` sin token | 4 | Sí en todas | Mismos dos estilos. |
| `/confirmar-correo` sin token | 2 | Sí en todas | Enlaces nativos 1 px salvo «Ir al acceso», que usa el contorno sólido de 3 px. |

Las 21 paradas por viewport mantuvieron `:focus-visible`. El indicador naranja de 3 px contrastó 5,00:1 frente al fondo opaco de la tarjeta `#fffefa`; el contorno nativo oscuro de los enlaces contrastó 18,86:1 frente al mismo fondo. Ambos superan 3:1. No hubo envíos ni activaciones.

**Límites:** se probaron cinco rutas y sus controles en estado anónimo; no se inspeccionaron estados autenticados, otros fondos, foco superpuesto, zoom nativo ni uso con lector de pantalla. La medida compara el color calculado del indicador con el primer fondo opaco calculado en sus ancestros; no sustituye evaluación de capturas a nivel de píxel. A09 permanece parcial.

**Comprobaciones:** Chromium DevTools; Tab secuencial en cinco rutas × dos viewports; 21 paradas por viewport.

## Actualización T31-06u · contraste del foco en rutas públicas

**Fecha:** 01-12-2026. **Revisión del código:** `main` `7faaaf8` (sin cambios de interfaz desde `f4c487b`). **Entorno:** salida de producción local de Next.js (`apps/web/.next`); Chromium DevTools; viewports 1280 × 900 y 320 × 800 CSS px.

Se recorrieron con Tab las rutas públicas, sin activar controles ni enviar datos. Se midió el contorno calculado contra el fondo compuesto del contenedor que queda alrededor del indicador (los contornos usan `outline-offset` positivo):

| Ruta/estado | Paradas a 1280 × 900 | Paradas a 320 × 800 | Contraste mínimo | Foco visible |
|---|---:|---:|---:|---|
| `/` | 7 | 7 | 4,55:1 | Sí en todas |
| `/ayuda` | 7 | 7 | 4,55:1 | Sí en todas |
| `/preguntas-frecuentes` | 8 | 8 | 4,55:1 | Sí en todas |
| `/privacidad` | 9 | 9 | 4,55:1 | Sí en todas |
| `/cookies` | 9 | 9 | 4,55:1 | Sí en todas |
| `/invitacion` sin sesión | 2 | 2 | 5,00:1 | Sí en todas |

En las cinco rutas públicas informativas, los enlaces y el enlace para saltar al contenido usan contorno sólido de 3 px en `#a65c13`, separado 3 px del control. El fondo compuesto alrededor fue `#f6f3ec`, con mínimo 4,55:1. En `/cookies`, la región desplazable conserva foco visible y contraste de 5,00:1 sobre `#fffefa`. En `/invitacion` anónima, el enlace de marca conserva el contorno nativo oscuro y el enlace «Volver al inicio» el contorno de 3 px; ambos superan 3:1. Las 42 paradas de cada viewport coincidieron con `:focus-visible`; el ancho del documento fue 320 px en los seis casos móviles.

**Límites:** inspección de estilos calculados y fondo del contenedor en seis rutas públicas y estados anónimos; no cubre foco superpuesto, todos los estados interactivos, otras familias de rutas, cambios de tema, capturas medidas por píxel, ampliación nativa ni lector de pantalla. No se activaron enlaces ni controles. El resultado no certifica WCAG y A09 permanece parcial.

**Comprobaciones:** salida local de producción y Chromium DevTools; seis rutas × dos viewports; 42 paradas por viewport; cero paradas sin `:focus-visible`; cero mediciones bajo 3:1; documento de ancho 320 px en viewport móvil.

## Actualización T31-06v · navegación inversa en rutas públicas

**Fecha:** 01-12-2026. **Revisión del código:** `main` `e614114` (sin cambios de interfaz desde `f4c487b`). **Entorno:** salida de producción local de Next.js (`apps/web/.next`); Chromium DevTools; viewports 1280 × 900 y 320 × 800 CSS px.

Se recorrieron con Tab y después con Mayús+Tab `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies` e `/invitacion` sin sesión. No se activaron controles ni se enviaron datos:

| Ruta/estado | Paradas a 1280 × 900 | Paradas a 320 × 800 | Orden inverso coincide | Trampa/salto inesperado |
|---|---:|---:|---|---|
| `/` | 7 | 7 | Sí | Ninguno |
| `/ayuda` | 7 | 7 | Sí | Ninguno |
| `/preguntas-frecuentes` | 8 | 8 | Sí | Ninguno |
| `/privacidad` | 9 | 9 | Sí | Ninguno |
| `/cookies` | 9 | 9 | Sí | Ninguno |
| `/invitacion` sin sesión | 2 | 2 | Sí | Ninguno |

En cada ruta, las paradas de Mayús+Tab fueron exactamente el orden inverso de las observadas con Tab. La región desplazable de `/cookies` se incluyó como parada de teclado. En viewport móvil emulado, `documentElement.scrollWidth` fue 320 px en todas las rutas.

**Límites:** verificación de secuencia de foco por teclado en seis rutas públicas y estados anónimos; no cubre rutas autenticadas, lector de pantalla, activación de controles, zoom nativo ni todo el contenido dinámico. No certifica WCAG; A09 permanece parcial.

**Comprobaciones:** salida local de producción y Chromium DevTools; seis rutas × dos viewports; 42 paradas por viewport recorridas hacia delante y atrás; el orden inverso coincidió en las doce combinaciones; cero trampas o saltos inesperados.

## Actualización T31-06w · objetivos táctiles en rutas públicas

**Fecha:** 01-12-2026. **Revisión del código:** `main` `cf950e5` (sin cambios de interfaz desde `f4c487b`). **Entorno:** salida de producción local de Next.js (`apps/web/.next`); Chromium DevTools con viewport móvil emulado de 320 × 800 CSS px.

Se midieron las cajas de enlaces y controles de `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies` e `/invitacion` sin sesión. Las cajas de menos de 24 × 24 px quedaron en dos grupos: enlaces inline dentro de texto y enlaces pequeños independientes (marca o pie de página). En estos últimos se comprobó la excepción de espaciado de WCAG 2.5.8: el círculo de 24 px de diámetro centrado en cada objetivo pequeño no intersectó otro objetivo ni otro círculo de excepción.

| Ruta/estado | Objetivos medidos | Bajo 24 × 24 px | Excepción observada | Objetivos pequeños sin excepción |
|---|---:|---:|---|---:|
| `/` | 7 | 4 | Espaciado del pie de página | 0 |
| `/ayuda` | 7 | 6 | Enlace de marca y pie por espaciado; enlace en párrafo inline | 0 |
| `/preguntas-frecuentes` | 8 | 7 | Enlace de marca y pie por espaciado; dos enlaces inline | 0 |
| `/privacidad` | 9 | 7 | Enlace de marca y pie por espaciado; dos enlaces inline | 0 |
| `/cookies` | 8 | 7 | Enlace de marca y pie por espaciado; dos enlaces inline | 0 |
| `/invitacion` sin sesión | 2 | 1 | Enlace de marca por espaciado | 0 |

Los botones principales de la landing midieron 288 × 48 px; el enlace «Saltar al contenido» midió 175,1 × 42 px. En el resto, se registraron los cuadros DOM calculados, su contexto inline y la separación respecto a los demás objetivos del mismo viewport. No se hallaron objetivos pequeños sin una excepción identificable en esta muestra.

**Límites:** inspección geométrica de objetivos DOM en seis rutas públicas, solo estado anónimo y viewport de 320 px CSS. No cubre controles que aparezcan tras interacción, pantallas autenticadas, gestos táctiles reales ni toda la aplicación. La comprobación no equivale a evaluación completa de WCAG; A09 permanece parcial.

**Comprobaciones:** salida local de producción y Chromium DevTools; seis rutas × un viewport; 41 objetivos DOM medidos; 32 cajas menores de 24 × 24 px revisadas, todas con excepción inline o de espaciado; cero casos pequeños sin excepción.

## Actualización T31-06x · árbol accesible público

**Fecha:** 01-12-2026. **Revisión:** `main` `bc1f8a5`. **Entorno:** salida de producción local de Next.js (`apps/web/.next`); snapshots verbose del árbol accesible de Chromium DevTools; rutas públicas sin sesión.

Las seis páginas expusieron título de documento, un encabezado de nivel 1, jerarquía de encabezados descendente y un landmark `main`. Los enlaces observados tenían nombres legibles; el enlace «Saltar al contenido» aparece primero en las páginas informativas. La página de privacidad incluye el complemento nombrado «Información de esta instancia». En `/cookies`, Chromium expuso la región «Inventario de cookies necesarias», una tabla con caption descriptivo, cuatro encabezados de columna y tres encabezados de fila. `/invitacion` anónima mostró el encabezado «Abre tu invitación» y la región con el mismo nombre tras resolver el estado de sesión.

Se encontró una diferencia semántica para corregir: `PublicFooter` está anidado dentro de `main` en las cinco páginas informativas. Chromium lo expone como `sectionfooter` con nombre «Información del servicio», no como landmark global `contentinfo`. La [T31-06y](../../entrega/tareas-h4.md#t31-06y) separa el pie y requiere confirmar el árbol tras el cambio. El árbol también contiene una región `alert` global vacía; no se infirió cómo la anunciaría una combinación real de navegador y lector.

**Límites:** inspección del árbol de Chromium, no escucha ni navegación con lector de pantalla. No cubre anuncios reales, orden hablado, estados tras interacción ni vistas autenticadas. No se activaron controles ni se enviaron datos. A09 permanece parcial.

**Comprobaciones:** seis snapshots de producción; seis títulos y seis encabezados de nivel 1; seis landmarks `main`; tabla de cookies con estructura de encabezados expuesta; se registró un follow-up semántico para el landmark del pie.

## Actualización T31-06y · landmark del pie público

**Fecha:** 01-12-2026. **Revisión:** `main` `41377fd` y rama `fix/t31-06y-pie-publico`. **Entorno:** build de producción Next.js; Chromium DevTools; viewports 1280 × 900 y 320 × 800 CSS px.

Se movió `PublicFooter` fuera de `main` en `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad` y `/cookies`. El árbol de Chromium expuso en cada una un landmark `main` y otro `contentinfo` con el nombre «Información del servicio»; el pie ya no es descendiente de `main`. `/invitacion` no utiliza este pie y no se modificó.

En las cinco rutas y ambos viewports, Tab enfocó primero «Saltar al contenido». Enter trasladó el foco a `main#contenido` y el siguiente Tab avanzó al primer enlace del contenido. El ancho del documento fue 320 px en los cinco viewports móviles. La caja de contenido y el pie midieron ambos 288 px en móvil y 864 px en escritorio, manteniendo su alineación.

**Comprobaciones:** `pnpm --filter @relevame/web build` correcto; `git diff --check` correcto; snapshots de producción y recorrido de teclado en cinco rutas × dos viewports; 10 de 10 estados expusieron `contentinfo` fuera de `main`; 10 de 10 recorridos de salto conservaron el comportamiento; cero desbordamientos a 320 px.

**Límites:** inspección de árbol y teclado en páginas informativas anónimas. No es una prueba con lector de pantalla ni cubre estados autenticados. A09 permanece parcial.

## Actualización T31-07a · avisos conocidos de dependencias

**Fecha:** 01-12-2026. **Revisión:** `e9fd78453fab5d5a57e7bb10580d2baa8077315f` (`main`). **Herramienta:** pnpm 12.16.1.
**Comando:** `pnpm audit --prod`. **Resultado:** `No known vulnerabilities found`.

El comando consultó avisos conocidos para las dependencias de producción declaradas en el lockfile de esa revisión. El resultado solo describe la base de avisos disponible al ejecutarlo y no verifica código propio, configuración de despliegue, paquetes de desarrollo, explotabilidad ni controles ASVS; T31-07 sigue abierto a revisión independiente SAST/DAST/ASVS y ejercicio de autenticadores reales.

## Estado de controles A01–A11

«Parcial» significa que hay evidencia automática o previa, pero falta al menos un paso de la matriz o una comprobación manual actual. «Bloqueado» indica que el control depende de un entorno o decisión aún no disponible.

| Control | Estado | Evidencia y límite concreto |
|---|---|---|
| A01 · Cuenta | Parcial | `pnpm auth:verify`, actas [T23](../t23/acta.md), [T24](../t24/acta.md) y [T25](../t25/acta.md) cubren MFA, recuperación y cierre de sesiones. No se hizo login Google real ni ceremonia con autenticador físico. |
| A02 · Fichas | Parcial | Actas [T15](../t15/acta.md)–[T18](../t18/acta.md) y la verificación integral cubren tipos y datos sintéticos. Falta comparar manualmente los diez tipos, los campos mínimos y cada ejemplo de §18 en pantallas. |
| A03 · Autorización | Parcial | La verificación cubre colaboración, exportación autorizada, fotos compartidas y exclusión después de revocar/borrar. Falta completar y archivar la comparativa manual titular A/titular B/lector/editor en todas las rutas. |
| A04 · Tiempo | Parcial | Hay cobertura de expiración, renovación y revocación en las actas T10, T11 y T19 y en `auth:verify`. No se repitieron manualmente todos los instantes inicio−1 s, inicio, fin−1 s y fin con reloj controlado. |
| A05 · Recepción | Parcial | T20 y `auth:verify` verifican cambios, versiones, avisos y recepción. Falta revisar manualmente el historial con dos destinatarios y el contenido de cada correo usando el proveedor final. |
| A06 · Datos y borrado | Parcial | T26, T27 y `auth:verify` verifican exportación, supresión, retención, purga y reintento de fotos. No se verificaron los logs, snapshots o retención del proveedor real. |
| A07 · Exposición y abuso | Parcial | Revisión de configuración, límites de abuso de T28/T30, `pnpm audit --prod` y cabeceras nuevas. No se hizo SAST/DAST, pentest ni un recorrido completo de logs en el alojamiento real. |
| A08 · Uso familiar | Parcial | El código y el acta T22 cubren navegación y contacto externo; la ayuda pública se inspeccionó en T29. No hubo prueba moderada con personas cuidadoras ni validación de comprensión. |
| A09 · Accesibilidad | Parcial | Árbol y teclado comprobados en landing, registro, fichas y rutas públicas; se corrigieron el salto de navegación, el foco de destino y el desplazamiento horizontal de la tabla. T31-06m inventarió medios temporales; T31-06n comprobó ampliación CSS y viewports equivalentes a 640/320 px; T31-06o recorrió seis rutas públicas y T31-06p cinco rutas de acceso/destinatario con Tab en producción; T31-06q inspeccionó nombres, descripciones y estados del árbol de Chromium en cinco rutas de cuenta; T31-06r midió contraste del texto en cinco rutas de cuenta a 1280 y 320 px CSS, con mínimo 4,97:1; T31-06s hizo lo mismo en seis rutas públicas, con mínimo 4,52:1; T31-06t midió foco visible en cinco rutas de cuenta en dos viewports, con mínimo 5,00:1; T31-06aa cribó texto y bordes de acciones públicas; T31-06ab recorrió con teclado `/cuenta` autenticada a 320 px y obtuvo Lighthouse 100; T31-06ac comprobó el reflow de `/cuenta` a 640 px; T31-06an midió texto autenticado en siete rutas a 320 y 1280 px CSS y corrigió la combinación de 4,45:1 del resumen; T31-06ao corrigió estados gráficos de controles autenticados con bordes de 3,77:1 y un indicador de página actual de 7,39:1. Ver evidencias y límites. La escucha con lector de pantalla, navegación inversa, activación de controles, zoom nativo, reflow de otras familias, iconos e inspección exhaustiva de estados alternativos siguen pendientes. |
| A10 · Operación | Bloqueado para publicación | [Acta T30](../t30/acta.md) verifica un ensayo de loopback. No hay VPS, dominio, TLS, firewall, proveedor real, política de logs ni inventario de copias del proveedor que auditar. |
| A11 · Rendimiento | Pendiente de T32 | El [informe T32](../t32/informe.md) contiene perfiles locales por ruta, percentiles, recursos y pruebas de saturación, además de correcciones T32-03/04. Falta repetir el protocolo y emitir dictamen con cuotas y topología de una instancia representativa. Los perfiles locales no certifican capacidad de producción. |

## Trazabilidad de criterios de aceptación y ejemplos de §18

| Criterio | Estado | Control principal y evidencia |
|---|---|---|
| CA01 · Cuenta verificada y categorías | Parcial | A01–A02; T04–T05, T15–T18. |
| CA02 · Formularios progresivos y opcionales | Parcial | A02/A09; falta recorrido manual de los formularios y los diez tipos. |
| CA03 · Varias fichas, fechas y permisos | Parcial | A03–A04; T06–T07, T13 y verificación integral. |
| CA04 · Vista previa individual exacta | Parcial | A03; T07 y pruebas de proyección en `auth:verify`. |
| CA05 · Destinatario sin cuenta | Parcial | A01/A03; T08–T10 y pruebas de verificación de invitación. |
| CA06 · Recepción explícita por versión | Parcial | A05; T10/T20 y verificación de recepciones. |
| CA07 · Sin seguimiento ni chat | Parcial | A05/A08; inspección estática y T22/T29. |
| CA08 · Contactos externos | Parcial | A08/A09; T22 y revisión del marcado de enlaces `tel:`/`mailto:`. |
| CA09 · Vencimiento y revocación | Parcial | A03/A04; T11/T14 y verificación integral. |
| CA10 · Aviso y confirmación de cambios | Parcial | A05; T20 y verificación integral. |
| CA11 · Vacíos, correos y logs | Parcial | A02/A03/A07; T07/T08/T20/T28/T30; falta proveedor real y escaneo independiente. |
| CA12 · Responsive y accesibilidad | Parcial | A09; T12/T22/T29 y retest limitado de teclado. |
| CA13 · Instancia oficial, gratuita, sin anuncios ni copias | Bloqueado para apertura | A07/A10; el software no incluye analítica/ads y la decisión sin copias está documentada, pero identidad, alojamiento, política y responsable reales aún no existen en esta auditoría. |

| Ejemplo de §18 | Estado | Referencia |
|---|---|---|
| Dos viernes entre hogares | Parcial | T16; no se repitió la revisión visual completa en T31. |
| Dos receptores de apoyos | Parcial | T14–T15 y A03; falta el recorrido manual titular/receptor. |
| Custodia o conducción | Parcial | T18; falta cotejo manual con la proyección compartida. |
| Cambio importante | Parcial | T20 y `auth:verify`; falta inspección final de los dos historiales de recepción. |
| Apertura sin pulsar y retirada | Parcial | T10–T11/T14; la prueba cubre revocación y foto, pero no se archivó el recorrido manual completo solicitado por A03–A05. |

## Hallazgos

| ID / prioridad | Hallazgo e impacto | Responsable | Criterio de cierre | Estado y evidencia |
|---|---|---|---|---|
| T31-01 · P2 | Las respuestas web/API carecían de una base común de protección de contenido, referencia y encuadre; la API revelaba además `X-Powered-By`. Elevaba exposición a encuadre y filtración de rutas al navegar fuera del sitio. | Desarrollo | Respuestas cubiertas por `nosniff`, `no-referrer`, bloqueo de iframe y política de funciones; sin marca de framework. | Corregido en esta rama. Comprobados Next y API en local sintético. HSTS queda en el borde TLS de T33. |
| T31-02 · P2 | Las pantallas con navegación persistente no permitían saltar directamente al contenido. Perjudicaba teclado y tecnología de apoyo al repetir bloques de navegación. | Desarrollo | Primer Tab ofrece salto, activarlo enfoca el elemento principal en cada ruta con `WorkspaceNavigation`. | Corregido; retest manual aprobado en `/fichas`. El build cubre las demás rutas que asignan `#workspace-main`. |
| T31-03 · P2 | Los errores de transporte nativos podían aparecer en inglés como «Failed to fetch», sin una acción útil. | Desarrollo | Todos los `catch` de interfaz normalizan errores de red a un mensaje breve en español y mantienen mensajes de validación del API. | Corregido en 62 manejadores. Retest del estado offline sintético aprobado con árbol accesible. |
| T31-04 · P1 · bloquea apertura | La página informa que faltan identidad, contacto/derechos, alojamiento y proveedores de la instancia. Sin esos datos no se puede evaluar responsable, destinatarios, conservación ni ejercicio de derechos. | Responsable de instancia, aún por nombrar; especialista de privacidad | Completar avisos reales y revisar el flujo de datos, menores/salud, derechos, cookies y retención con quien corresponda antes de aceptar datos reales. | Abierto; la página actual se identifica como primera capa genérica y declara expresamente su límite. |
| T31-05 · P1 · bloquea apertura | No existe evidencia sobre TLS, HSTS, firewall, red real, logs, backups del proveedor, correo ni permisos del VPS. Una configuración local de loopback no acredita el despliegue. | Operación de la instancia | Completar inventario y ensayo en el VPS/proveedor elegidos, revisar el borde y las políticas de logs, y registrar riesgo de pérdida según T30/T33. | Abierto; depende de seleccionar el entorno. |
| T31-06 · P2 | La revisión manual WCAG no cubrió errores/correcciones de todos los flujos ni lector de pantalla, zoom/reflow, contraste completo o prueba con participantes. No se debe declarar conformidad WCAG. | Responsable de accesibilidad/QA | Ejecutar WCAG 2.2 A/AA aplicable sobre la versión candidata en teclado, lector, ampliación, móvil y contenido dinámico; justificar no aplicables y cerrar fallos. | Abierto; A09 parcial. |
| T31-07 · P2 | `pnpm audit --prod` no encontró avisos conocidos, pero no hay evidencia de análisis estático/dinámico exhaustivo ni revisión independiente con ASVS. Google y autenticadores reales tampoco fueron ejercitados. | Revisor/a de seguridad independiente | Definir alcance/versión ASVS para la publicación, revisar abuso, excepciones y flujos OAuth/WebAuthn configurados; registrar pruebas y retests. | Abierto; la auditoría actual es revisión asistida, no certificación. |
| T31-08 · P2 | No hay medida de capacidad ni prueba con carga, requisito separado en A11. | Desarrollo/operación | Completar las tres corridas, percentiles, errores y recursos conforme al [protocolo T32](../../auditoria/rendimiento.md). | Pendiente de T32. |
| T31-09 · P2 | La autorización de subida de fotos ocurría en el controlador después de que `FileInterceptor` almacenara en memoria el archivo. Una petición anónima podía consumir hasta 5 MiB por solicitud antes del rechazo, y el parser no fijaba límites explícitos de campos/partes. | Desarrollo | Ejecutar autorización de sesión y edición en un guard antes del interceptor; limitar el multipart y conservar la comprobación dentro de la persistencia. | Mitigado localmente en T31-07b; build correcto. Falta verificación dinámica con API y servicios locales. |
| T31-10 · P2 | El token bearer de invitación se insertaba en la ruta y llegaba en el GET inicial a servidores, herramientas de borde y registros que conservasen la URL. Aunque se exigía un código enviado al buzón, esa exposición era evitable. | Desarrollo y operación | Los enlaces nuevos usan fragmento no enviado en HTTP; la página lo consume y limpia; respuestas privadas no se almacenan; proxy/APM excluyen rutas antiguas con token y cuerpos de desafío/verificación. | Mitigación de aplicación implementada y verificada en `audit/tokens-datos-salud`: pruebas integrales y de cifrado correctas; logs del despliegue no disponibles. Los enlaces antiguos todavía producen un primer GET con token en ruta. |

## Actualización T31-07b · autorización previa en subida de fotos

**Fecha y revisión.** 2026-12-01 · rama `audit/t34-revision-seguridad`, basada en `main` (`874c8ee`). Revisión asistida del código local; no es una revisión independiente, certificación ASVS ni pentest.

**Alcance.** Se revisaron el endpoint `POST /api/v1/cards/:id/photo`, el guard, `PhotoStorageService`, sus límites de imagen y el ciclo de vida de peticiones documentado por NestJS 12.6.3. La documentación oficial confirma que los guards se ejecutan antes de interceptores; `FileInterceptor` usa Multer. Referencia: [ciclo de vida de peticiones](https://docs.nestjs.com/faq/request-lifecycle) y [subida de archivos](https://docs.nestjs.com/techniques/file-upload).

**Hallazgo T31-09 · P2.** Antes del cambio, `FileInterceptor` almacenaba el archivo en memoria antes de llegar al método del controlador, donde `PhotoStorageService` autenticaba y comprobaba el permiso. Así, una solicitud sin sesión podía hacer que el servidor recibiera y retuviera hasta 5 MiB por archivo antes de rechazarla. Además, el interceptor no declaraba límites explícitos para campos multipart y partes adicionales. Con solicitudes concurrentes, eso aumentaba el riesgo de consumo de memoria/CPU sin autenticar.

**Corrección aplicada.** `CardPhotoUploadGuard` obtiene la sesión y comprueba el permiso de edición antes de invocar el interceptor. `FileInterceptor` limita la petición a 5 MiB, un archivo, cero campos de texto y una parte. `uploadForCard` mantiene sus propias comprobaciones antes del procesado y vuelve a bloquear/verificar la ficha en la transacción antes de guardar. La autorización se repite intencionadamente para cubrir revocaciones o cambios concurrentes entre el guard y la persistencia.

**Verificación.** `pnpm --filter @relevame/api build`: correcto. `pnpm audit --prod`: «No known vulnerabilities found». `pnpm auth:verify`: correcto tras reconstruir y reiniciar la API con PostgreSQL y Mailpit locales; la ejecución inicial, hecha durante el reinicio, falló y la segunda completó el recorrido. Una subida multipart sintética sin cookie de sesión a una ficha UUID sintética recibió HTTP 401. El orden guard/interceptor se apoya también en el ciclo de vida documentado de NestJS 12.6.3. `git diff --check`: correcto. La verificación no afirma una prueba de carga concurrente ni sustituye SAST/DAST o revisión independiente.

**Estado y límites.** Mitigación implementada y verificada localmente; integrada mediante [PR #112](https://github.com/elkangri23/pasa-el-testigo/pull/112), merge `1441275`. T31-07 continúa abierto para análisis independiente SAST/DAST/ASVS y ejercicio de autenticadores reales. Esta revisión tampoco evalúa la configuración de un VPS real, TLS, firewall, logs ni la autorización de publicación.

## Decisión y acciones para salida

La cobertura automatizada existente ofrece evidencia sólida de comportamiento de varios flujos y no observó una regresión en autenticación/autorización durante `auth:verify`. La cobertura manual actual es estrecha y el entorno de despliegue todavía no está definido. Por ello, **este informe no autoriza la publicación ni afirma conformidad legal, WCAG o ASVS**.

Antes de una apertura pública deben cerrarse T31-04 a T31-07 con evidencia, completar rendimiento en T32 y someter la candidata a la decisión de T33. Las cabeceras HSTS y cualquier CSP de recursos completa se concretarán con dominio/TLS y el comportamiento real de la instancia; esta rama solo bloquea encuadre y endurece políticas comunes sin fijar datos de un proveedor.

## Actualización T31-06z · auditoría WCAG sobre `main`

**Fecha y revisión.** 2026-12-01 · revisión sobre `main` en `2c6bcd0`; rama de trabajo `audit/t31-06z-auditoria-wcag`. Aplicación asistida y evidencia local con datos sintéticos. Esta revisión no es una evaluación independiente ni una declaración de conformidad.

**Alcance.** Build de producción de Next.js y auditorías Lighthouse móviles sobre la landing, ayuda, cookies, acceso, creación de cuenta, recuperación, restablecimiento, confirmación de correo, invitación anónima y rutas autenticadas de cuenta, inicio, fichas, edición/creación y relevos. Se inspeccionaron además el paso 3 del asistente de relevo (error, selección corregida y vista previa), navegación por teclado en el formulario de relevo y reflow a 320 px CSS. Las rutas privadas se visitaron en una cuenta y fichas sintéticas; la cuenta, sesiones y datos creados para la prueba se suprimieron al terminar.

**Cribado automatizado.** Las rutas Lighthouse recorridas obtuvieron 100 en accesibilidad en el build de producción, incluidas las vistas autenticadas y el estado dinámico del paso 3. La primera pasada detectó que faltaba `/favicon.ico` (Buenas prácticas 96); se añadió `apps/web/src/app/icon.svg`, Next sirvió el icono y las rutas inspeccionadas pasaron a 100 en Buenas prácticas, salvo `/invitacion`, donde el 401 anónimo y `noindex` son propios del estado protegido. Esa excepción no representa un fallo de accesibilidad. La puntuación automatizada es solo un cribado: no demuestra que se cumplan todos los criterios WCAG.

**Incidencia y corrección.** En el paso 3, intentar generar la vista previa sin campos muestra el error «Elige al menos un campo para cada destinatario». Al seleccionar un campo para cada destinatario, la selección ya es válida y el botón se activa; antes de esta revisión, sin embargo, el error permanecía visible y expuesto como `alert`. Se corrigió `apps/web/src/app/relevos/wizard.tsx`: el aviso se limpia al quedar al menos un campo seleccionado para cada destinatario, y se conserva mientras todavía haya destinatarios sin selección. Retest en producción: el error se anuncia al intentar continuar sin selección, desaparece al corregir la última selección y el resultado de vista previa se anuncia mediante `status` cortés.

**Comprobaciones manuales limitadas.** Con Chromium y viewport móvil emulado de 320 × 800 px CSS, `/relevos/nuevo` no presentó desbordamiento horizontal. La navegación inicial con Tab mostró enlace de salto, enlaces, botón de volver e inputs con foco visible y dentro del viewport. Se emuló `prefers-reduced-motion: reduce`; la inspección de estilos del producto no encontró animaciones, transiciones ni desplazamiento suave persistentes que requirieran una variante. Estas comprobaciones cubren una ruta/estado concreto, no todo el producto.

**Verificación de implementación.** `pnpm --filter @relevame/web build` finalizó correctamente después de los cambios; Lighthouse volvió a dar 100 en accesibilidad para la vista dinámica corregida y `git diff --check` no detectó errores de whitespace.

**Pendiente y límites.** T31-06 y A09 continúan parciales. No se realizó escucha con lector de pantalla, prueba con personas, zoom nativo al 200/400 %, reflow de todas las familias, inspección exhaustiva de contraste para controles/iconos ni recorrido de cada criterio aplicable en cada estado. Lighthouse no comprueba de forma suficiente anuncios reales, orden útil de foco, comprensión, recuperación ni ampliación. Por tanto, no se afirma conformidad WCAG 2.2 A/AA; quedan vigentes los pendientes registrados en el [protocolo](../../auditoria/accesibilidad.md) y en T31-06.

## Actualización T31-10 · proteger tokens de invitación y datos de salud

**Fecha y revisión.** 2026-12-01 · rama `audit/tokens-datos-salud`, basada en `main`. Revisión asistida de código y pruebas con datos ficticios. No es pentest, revisión independiente ASVS ni validación del VPS real.

**Hallazgos comprobados.** Las fichas (`cards.payload_ciphertext`), vistas previas y versiones de invitación se cifran con AES-256-GCM; el AAD incluye contexto de ficha/campo o invitación/versión. Una copia aislada de PostgreSQL no muestra los valores en claro, pero quien comprometa el proceso de aplicación o el host con `.env` puede usar las claves y leerlos. No es cifrado de extremo a extremo. Los tokens de invitación son 32 bytes aleatorios, guardados como SHA-256 para búsqueda y con una copia cifrada por necesidad de reentregar el mismo enlace; el receptor verifica además el buzón con un código aleatorio de 8 cifras, hasta 5 intentos por desafío y 10 por invitación. El límite por IP depende del proxy del despliegue. La auditoría no halló una forma de adivinar tokens por fuerza bruta que resulte práctica frente a 256 bits y los controles descritos.

**Exposición reproducible.** `InvitationMailer.invitationUrl` incorporaba el token en `/invitacion/{token}`. El primer GET entregaba esa ruta al servidor web y podía incluirla en sus registros/configuración de telemetría. La ruta dinámica también hidrataba el token a la aplicación. La cabecera global `no-referrer` reduce filtraciones al navegar desde la página, pero no evita los registros del primer request.

**Mitigación aplicada.** Los enlaces nuevos llevan el token en `#token=…`. El navegador lee el fragmento, sustituye la dirección por `/invitacion` y solo después permite pedir el código; el fragmento no se envía en el GET HTTP inicial. La URL privada declara `Cache-Control: private, no-store, max-age=0` y `X-Robots-Tag: noindex, nofollow`; la ruta SSR antigua ya tenía `noindex`/`no-referrer` y conserva compatibilidad. Se amplió `auth:verify` para exigir una ruta `/invitacion` fija, sin consulta y con un token de formato válido en fragmento, y para comprobar que la respuesta del desafío no refleja el token. Se añadió ADR-022 y se documentó que no deben capturarse tokens ni cuerpos de verificación.

**Verificación.** `pnpm build` compiló contratos y web; la API compiló dentro de `pnpm auth:verify` y `pnpm crypto:verify`. El recorrido integral `pnpm auth:verify` terminó correctamente en una base y Mailpit efímeros aislados: incluye snapshots con datos de salud seleccionados/no seleccionados, almacenamiento cifrado, correo con enlace nuevo, verificación, cookies HttpOnly/SameSite, revocación y sustitución. `pnpm crypto:verify` confirmó cifrado, enlace al contexto/campo, persistencia y rotación reanudable. Chromium sobre el build de producción abrió un enlace sintético nuevo con fragmento y un enlace sintético antiguo de ruta; en ambos casos la barra quedó en `/invitacion` sin query ni fragmento y apareció la verificación. `HEAD` a las rutas base y antigua comprobó `private, no-store`, `noindex, nofollow` y `no-referrer`. `node --check` y `git diff --check` terminaron sin errores.

**Riesgo residual.** Los enlaces antiguos todavía incluyen el token en el primer GET; su cliente lo quita al inicializar, demasiado tarde para impedir que el servidor receptor haya visto la ruta. El operador debe desactivar o redactar ese segmento en access logs/APM durante la vida de los enlaces existentes. El proveedor SMTP/correo y los logs de producción no se pudieron inspeccionar. La aplicación necesita descifrar el snapshot autorizado; protección de host, `.env`, claves y TLS en instancia real sigue bajo T31-04/T31-05/T33. Estas pruebas locales no sustituyen un pentest ni demuestran que los controles de la instancia real estén activos.

## Actualización T31-10a · vigencia y exposición de enlaces heredados

**Revisión estática.** El 2026-12-02 se contrastaron las reglas de invitación de `requestChallenge` y `verify` en `apps/api/src/invitations/invitations.service.ts`, además de la autorización de las operaciones posteriores, con la especificación de destinatario y ADR-022. El token debe corresponder a una invitación no revocada; su relevo debe tener estado `published` y `ends_at` posterior al instante actual. La autorización de la sesión también queda ligada a que el relevo siga publicado y vigente. Estas condiciones limitan el acceso de la aplicación una vez revocado, cerrado o vencido el relevo.

**Aclaración de exposición.** La comprobación de vigencia no cambia el hecho de que un enlace antiguo `/invitacion/{token}` envía el token en su primer GET al servidor receptor. La limpieza de la barra ocurre en el cliente, después de esa petición; el vencimiento o revocación no demuestran que la URL no haya quedado en access logs, APM u otros sistemas. Se conserva la compatibilidad porque no hay inventario de enlaces emitidos que permita afirmar que ya no se usan.

**Límites.** Revisión documental y estática del código del repositorio. No se consultó una base de datos, correo, infraestructura, proxy, APM ni logs reales; tampoco se retiraron rutas o enlaces. Esta actualización no acredita ausencia de tokens en registros de producción ni modifica controles de ejecución. [ADR-022](../../adr/022-token-invitacion-fragmento.md) · [spec de destinatario](../../specs/destinatario.md) · [T31-10a](../../entrega/tareas-h4.md#t31-10a-precisar-vigencia-y-exposicion-de-enlaces-heredados).

## Actualización T31-07c · actualización de parches

**Fecha y revisión.** 2026-12-01 · base `main` `866eced526387b6b9401f7d2db509bf270fa26db`; rama `chore/actualiza-parches-dependencias`. Auditoría de dependencias de producción en el checkout actualizado.

**Cambio.** `pnpm outdated -r` identificó dos parches directos del API: `@types/express` 5.0.3 → 5.0.6 y `nodemailer` 10.6.1 → 10.6.2. Se actualizaron ambas dependencias y el lockfile. TypeScript 5.9.3 → 7.0.2 se dejó fuera por ser una actualización mayor, con alcance separado de migración y compatibilidad.

**Verificación.** La imagen del API se reconstruyó desde el código actual mediante `docker compose -f compose.example.yaml build api`; la instalación dentro de la imagen usó `pnpm install --frozen-lockfile` y comprobó el lockfile de 321 entradas. `pnpm build` y `pnpm auth:verify` terminaron correctamente. El primer intento de `auth:verify` contra la imagen que ya estaba ejecutándose falló porque esta servía un enlace antiguo `/invitacion/{token}`; tras reconstruir y reiniciar solo el servicio API, el recorrido integral pasó. PostgreSQL y Mailpit conservaron sus contenedores/volúmenes. `pnpm audit --prod` informó «No known vulnerabilities found».

**Deuda aún visible.** La instalación avisa que `node-domexception@1.0.0` está obsoleta. `pnpm why` la sitúa en la cadena transitiva `google-auth-library → gaxios → node-fetch/formdata-polyfill → fetch-blob`. No es un aviso de vulnerabilidad del audit. No se aplicó `pnpm.overrides`, porque no se validó que sustituirla sea compatible con las dependencias ascendentes. La actualización mayor de TypeScript también sigue pendiente de una tarea con migración y validación propias. La auditoría `pnpm audit --prod` no sustituye la revisión independiente de seguridad T31-07.

## Actualización T31-07d · migración a TypeScript 6

**Fecha y revisión.** 2026-12-01 · base `main` `209f90cb94b67b63967bd28e44ba6572a28077c8`; rama de trabajo `chore/actualiza-typescript-6`.

**Cambio.** TypeScript se actualizó de 5.9.3 a 6.0.3 en API, web y contratos, con lockfile congelado. La web conserva `moduleResolution: bundler` y declara `types: ["node"]`. Contratos utiliza `module`/`moduleResolution` `Node16`. La API mantiene CommonJS, declara `rootDir: ./src` y los tipos de Node, y elimina el `baseUrl` no utilizado. TypeScript 6 depreca `node10`; Nest CLI 12.0.15 todavía compila la API como CommonJS sin errores bajo este resolver cuando `ignoreDeprecations: "6.0"` está configurado.

**Compatibilidad evaluada.** TypeScript 7.0.2 se probó antes del cambio final: los contratos y la web compilaron, pero `nest build` falló porque TS 7.0 no ofrece la API programática que Nest CLI necesita (el propio error recomienda TypeScript 6 hasta que esa API vuelva). Cambiar también la API a `Node16` con TS 6 produjo incompatibilidades ESM en Nest y una incompatibilidad de tipos de Sharp; por eso no se cambió su formato de módulos. No se alteró la salida de ejecución del API.

**Verificación.** `pnpm install --frozen-lockfile` terminó correctamente. `pnpm build` pasó en contratos, Next.js y Nest. `pnpm auth:verify` completó el recorrido sintético integral de autenticación y relevos con Compose local. `pnpm crypto:verify` confirmó cifrado, vinculación de campos, almacenamiento en base y rotación reanudable. `pnpm audit --prod` informó «No known vulnerabilities found».

**Deuda aún visible.** `pnpm outdated -r` muestra TypeScript 7.0.2 como versión más reciente, pero no es instalable sin romper el build de Nest. La resolución `node10` de la API está deprecada y se mantiene con una supresión temporal de TS 6; eliminarla requiere validar una versión compatible de Nest CLI, una estrategia de módulos para dependencias ESM y el arranque en la imagen de producción. `pnpm audit --prod` no cubre vulnerabilidades en dependencias de desarrollo ni sustituye SAST/DAST/ASVS o la revisión independiente T31-07. Esta actualización no cambia el estado de `node-domexception` transitivo ni lo convierte en vulnerabilidad conocida.

**Integración.** PR [#121](https://github.com/elkangri23/pasa-el-testigo/pull/121), merge `665975c0e589ca3f5edfefa277749a603b6cb02e`; rama de trabajo eliminada tras integrar.

## Actualización T31-07e · auditoría del árbol completo

**Fecha y revisión.** 2026-12-01 · `main` `b6172afdffaf5dd4ee9618d79b2b61726b3eb37e`; pnpm 12.16.1.

**Comprobación.** Se ejecutó `pnpm audit` sin `--prod`, sobre el lockfile completo. Resultado: «No known vulnerabilities found», código de salida 0. La consulta incluye dependencias de desarrollo del monorepo, como TypeScript y las herramientas de build.

**Alcance y límites.** El resultado refleja los avisos conocidos por el registro consultado en la fecha de ejecución. No analiza código propio, configuración de contenedores, infraestructura, explotabilidad ni dependencias/servicios fuera del lockfile. No sustituye SAST/DAST, revisión independiente ASVS ni pentest. T31-07 permanece abierto hasta completar la revisión independiente de seguridad y autenticadores reales.

## Actualización T31-07f · análisis estático CodeQL

**Fecha y revisión.** 2026-12-01 · rama `security/t31-07f-codeql`, basada en `main` `80113d3777cf818aa02e918291a08922b5459eb0`.

**Estado inicial del repositorio.** La API de GitHub no devolvió análisis CodeQL registrados para el repositorio. El endpoint de alertas de vulnerabilidades informó que Dependabot está desactivado. La consulta de configuración confirmó que el repositorio es público. No se pudo cambiar la configuración de Dependabot: la credencial de GitHub conectada carece del alcance administrativo que solicita la API.

**Cambio preparado.** `.github/workflows/analisis-codeql.yml` ejecuta CodeQL para JavaScript/TypeScript al abrir/actualizar PR dirigida a `main`, al cambiar `main`, semanalmente (lunes 04:31 UTC) y bajo petición manual. Las acciones `checkout` v7.0.1 y CodeQL v4 están fijadas a SHA completos; `checkout` no conserva sus credenciales. Los permisos globales están vacíos y el job concede `contents: read`, `actions: read` y `security-events: write`. La configuración usa `build-mode: none`, que analiza JS/TS sin compilar. El workflow no lee secretos ni publica artefactos.

**Verificación.** La ejecución en la PR [#126](https://github.com/elkangri23/pasa-el-testigo/pull/126) terminó correctamente en 1 min 7 s: [run de GitHub Actions](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46653339558). Tras el merge `11af5d87ea0bfa58730b567bc7b5299b64b97bfd`, la ejecución del evento `push` en `main` también terminó correctamente en 1 min: [run de `main`](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46653975103). La primera consulta inmediata a alertas devolvió 0; una consulta posterior, una vez procesados los resultados del push, reveló dos alertas abiertas. Se corrige así el registro inicial incompleto y se trian las alertas en [T31-07g](#actualizacion-t31-07g-triage-de-hallazgos-codeql).

**Límites y pendientes.** El resultado describe únicamente los hallazgos que las consultas configuradas por CodeQL identifican en esta revisión; cero alertas no equivale a ausencia de vulnerabilidades. CodeQL no sustituye DAST, revisión independiente ASVS, pentest ni revisión de la configuración operativa. En el momento de esta revisión Dependabot seguía desactivado y requería permisos administrativos; el estado cambió después en T31-07k. T31-07 permanece abierto para revisión independiente y validación de la instancia real.

## Actualización T31-07g · triage de hallazgos CodeQL

**Fecha y revisión.** 2026-12-01 · rama `fix/t31-07g-codeql-alertas`, basada en `main` `11af5d87ea0bfa58730b567bc7b5299b64b97bfd`.

**Hallazgo `js/polynomial-redos` (`cards.service.ts`).** CodeQL informó que la regex de correo usada al agregar un colaborador podía tener coste polinómico sobre entrada controlada por quien solicita. La expresión ejecutaba antes de comprobar el límite de 254 caracteres. Se reemplaza por comprobaciones deterministas de longitud, espacios, posición del `@`, unicidad del separador y punto del dominio; primero se rechaza toda cadena superior a 254. La validación no usa cuantificadores regex sobre la entrada.

**Hallazgo `js/insufficient-password-hash` (`totp.service.ts`).** El dato señalado es la cookie del desafío MFA, no la contraseña de la cuenta. El token se genera con `randomBytes(32)` codificado en base64url (256 bits aleatorios), se almacena solo como SHA-256, caduca a los cinco minutos y se consume o bloquea tras cinco intentos. Para este bearer de alta entropía, SHA-256 evita recuperar el valor de la base de datos sin imponer el KDF adecuado a passwords humanos. Se añadió esta justificación junto a la función; no se cambia a un hash de password que aumentaría coste sin mitigar una búsqueda práctica del token.

**Hallazgo adicional durante la verificación.** La primera ejecución contra el contenedor reconstruido reveló que `photo-storage.service.ts` y `exports.service.ts` trataban el namespace importado de Sharp como función. En CommonJS compilado, eso produce `TypeError: sharp is not a function`, que bloqueaba las subidas y exportaciones a PDF. Se reemplazó en ambos servicios por `require("sharp")` con el tipo de la exportación predeterminada. Se amplió la prueba integral con seis correos inválidos (incluida una entrada de 10 000 caracteres) antes de conceder permisos a colaboradores.

**Verificación.** `pnpm --filter @relevame/api build` terminó correctamente. `docker compose -f compose.example.yaml build api` instaló el lockfile con `pnpm install --frozen-lockfile`; el contenedor se reinició saludable. `pnpm auth:verify` terminó correctamente con datos sintéticos: incluye los seis correos inválidos, la entrada de 10 000 caracteres, colaboración, MFA, fotos, PDF, revocación y retención. La ejecución CodeQL de la PR [#127](https://github.com/elkangri23/pasa-el-testigo/pull/127) pasó y publicó 0 resultados nuevos; la ejecución de `main` tras el merge pasó y publicó 1 resultado, la advertencia MFA ya triada. [Run CodeQL de `main`](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46660319627).

**Resolución en GitHub.** La alerta `js/polynomial-redos` (#1) aparece como `fixed`. La alerta `js/insufficient-password-hash` (#2) aparece como `dismissed` con motivo `false positive`; GitHub conserva el comentario: «Falso positivo: readCookie contiene un token MFA, no una contraseña. Se crea con randomBytes(32) (256 bits), caduca en 5 min y se bloquea tras 5 intentos. SHA-256 evita guardar el bearer en claro; Argon2id aplica a contraseñas humanas de baja entropía.»

**Límites.** La justificación se limita al token MFA de alta entropía. El resultado CodeQL no sustituye DAST, revisión independiente ASVS, pentest ni revisión de la configuración operativa. T31-07 permanece abierto para esos controles.

## Actualización T31-07h · actualizaciones programadas de Dependabot

**Fecha y revisión.** 2026-12-01 · configuración integrada por PR [#130](https://github.com/elkangri23/pasa-el-testigo/pull/130), merge `2faa01d17dbd359250d9ca36054e043926e6194c`; cambios documentales posteriores sobre `main`.

**Cambio preparado.** `.github/dependabot.yml` define actualizaciones semanales del workspace pnpm mediante el ecosistema `npm` y de GitHub Actions. Los cambios menores/parche se agrupan para limitar el volumen de PR; los mayores quedan individuales. Los ciclos se programan los lunes a las 07:30 y 07:45 en `Europe/Madrid`, con un máximo de cinco PR npm y tres de Actions abiertos.

**Estado de plataforma.** El archivo configura actualizaciones de versión en la rama predeterminada. No activa Dependabot alerts, dependency graph ni security updates: estas funciones dependen de ajustes independientes del repositorio/organización. La conexión disponible no cuenta con permisos administrativos para habilitarlos. El `pnpm-lock.yaml` actual tiene dos documentos YAML; GitHub indica que el grafo no detecta dependencias de lockfiles pnpm escritos en ese formato, habitual en proyectos que fijan pnpm 12 ([documentación oficial](https://docs.github.com/en/code-security/reference/supply-chain-security/dependency-graph-supported-package-ecosystems)). Esta limitación del grafo no impidió a la actualización de versiones leer el workspace.

**Verificación.** Tras el merge, las dos ejecuciones dinámicas generadas por GitHub terminaron correctamente: npm/pnpm [run 46664108054](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46664108054) y GitHub Actions [run 46664107760](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46664107760). El primer ciclo de npm identificó versiones y abrió la PR mayor [#131](https://github.com/elkangri23/pasa-el-testigo/pull/131), TypeScript 6.0.3 → 7.0.2. En un worktree limpio, la instalación congelada pasó, la web y los contratos compilaron, y el build de la API falló en `nest build` por falta de la API programática de TypeScript 7.0.2; se cerró la PR sin integrar el cambio. CodeQL y GitGuardian habían pasado, lo que confirmó que sus análisis no cubrían compilación.

**Límites y acciones abiertas.** Revisar cada PR de actualización y ejecutar las comprobaciones del proyecto antes de integrar. La PR #131 de TypeScript 7 se cerró tras reproducir el fallo conocido de Nest CLI; se añade un check de compilación en T31-07i. Su título automático estaba en inglés, por lo que las actualizaciones de bot requieren ajustar los commits al formato Conventional Commits en español antes de integrarlos, según `CONTRIBUTING.md`. Al cierre de T31-07h las alertas y actualizaciones de seguridad automáticas aún no estaban habilitadas; el estado de plataforma se completó después en T31-07k. Investigar cómo generar el lockfile de pnpm 12 en un formato que permita al grafo identificar dependencias sin romper la instalación congelada. T31-07 sigue abierto para revisión independiente, y T31-05/T33 para controles del entorno real.

## Actualización T31-07i · validación de compilación en PR

**Motivo.** La PR automática [#131](https://github.com/elkangri23/pasa-el-testigo/pull/131) actualizó TypeScript 6.0.3 a 7.0.2. CodeQL y GitGuardian pasaron, pero esos checks no compilan el proyecto. En un worktree limpio, `pnpm install --frozen-lockfile` terminó correctamente y `pnpm build` compiló contratos y web, pero falló en `apps/api` al ejecutar `nest build`: TypeScript 7.0.2 no ofrece la API de compilador programática que requiere Nest CLI 12. La PR se cerró sin integrar el cambio.

**Cambio preparado.** `.github/workflows/validar-compilacion.yml` añade un check de instalación congelada y `pnpm build` para PR hacia `main`, push a `main` y ejecución manual. Usa Node 24, pnpm 12.16.1, acciones fijadas por SHA, permisos de solo lectura, `persist-credentials: false` y sin caché/secretos.

**Verificación.** En el workspace vigente, Windows, Node 24.22.1 y pnpm 12.16.1: `pnpm install --frozen-lockfile` y `pnpm build` terminaron correctamente para contratos, web y API. En GitHub también pasó en la PR [#133 run #46666755337](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46666755337) y en `main` tras el merge [run #46667192881](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46667192881). La PR superó CodeQL y GitGuardian. El fallo de TypeScript 7 quedó reproducido localmente en un worktree limpio: la instalación congelada pasó, contratos y web compilaron, y el build de la API falló en `nest build`.

**Alcance y pendiente.** Este check garantiza compilación, no pruebas funcionales, integración con servicios, seguridad independiente ni comportamiento en producción. `pnpm build` no sustituye `auth:verify`, `crypto:verify` ni las comprobaciones de cada tarea. Al integrar T31-07i todavía no se había configurado como check requerido; la protección de rama se actualizó después en T31-07k.

## Actualización T31-07j · auditoría automatizada de dependencias

**Fecha y revisión.** 2026-12-01 · integrada mediante PR [#135](https://github.com/elkangri23/pasa-el-testigo/pull/135), merge `fa88e4a1e97865507f829260eff8dd3917414406`.

**Motivo.** Las actualizaciones semanales de versión ya funcionan, pero no hay Dependabot alerts/security updates habilitadas. Además, el grafo de GitHub no lee actualmente el formato de dos documentos del lockfile pnpm 12. `pnpm audit` sí procesa los dos documentos del lockfile en pnpm 12 y cubre la dependencia del proyecto.

**Cambio preparado.** El workflow `.github/workflows/validar-compilacion.yml` añade `pnpm audit` después del build y una ejecución semanal los martes a las 05:13 UTC. También se ejecutará en PR a `main`, push a `main` y bajo petición manual. Si el registro informa una vulnerabilidad, el job debe fallar para iniciar triage; la pipeline no modifica dependencias ni genera PR de reparación.

**Verificación.** En Windows, Node 24.22.1 y pnpm 12.16.1, `pnpm audit` terminó correctamente con «No known vulnerabilities found». El check de build + audit pasó en la PR [run #46669345699](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46669345699) y, tras integrar, en `main` [run #46669912666](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46669912666). CodeQL pasó en `main` [run #46669912682](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46669912682). El primer ciclo semanal todavía no ha llegado.

**Límites.** El resultado depende del registro de avisos disponible al ejecutarse; no detecta defectos del código propio, no configura alertas persistentes ni abre PR de remediación. No sustituye CodeQL, revisión ASVS, DAST ni pentest. En el momento de la PR #135 las alertas de Dependabot y el ajuste de check requerido seguían pendientes; se habilitaron después en T31-07k.

## Actualización T31-06aa · contraste de controles públicos

**Fecha y revisión.** 2026-12-01 · fuente `main` `5803bc3a0634ce0dd0a02dd463f72311b061a5a5`; último cambio de la aplicación web `d8ebbd505a6b37ab7e2184ea512f6be6076ae33f`. Build local de producción, Next.js 16.4.6; recorrido anónimo en Chromium integrado, viewport de 1280 × 720 CSS px. No se usaron cuentas, fichas, tokens ni datos personales.

**Alcance y método.** Se ejecutó `pnpm --filter @relevame/web build` y se abrió el build con `pnpm --filter @relevame/web start --hostname 127.0.0.1`. En `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies` e `/invitacion` se inspeccionaron los estilos computados de una muestra de elementos semánticos visibles de texto, considerando el fondo opaco de los ancestros y los umbrales de contraste WCAG 2.x según tamaño/peso. En la landing y en el estado estable de invitación anónima se midió además el contorno de las acciones frente a la superficie adyacente. El contraste del texto se toma como cribado automatizado, no exhaustivo; el detalle y la cobertura previa a 320 px están en [T31-06s](#actualizacion-t31-06s-contraste-de-texto-publico).

**Resultado.** No se detectaron nodos de texto por debajo del umbral aplicable en las seis rutas; el valor mínimo observado fue 4,52:1 en la landing. La ruta de invitación se evaluó después de estabilizarse en el estado anónimo «Abre tu invitación», sin token. Los bordes de las acciones contorneadas y el fondo de la acción principal obtuvieron entre 7,68:1 y 8,43:1 frente a la superficie contenedora; el mínimo fue 7,68:1. Las páginas públicas restantes no muestran controles con contorno/fondo propio en el estado visitado; los enlaces de texto quedan cubiertos por el cribado de texto, no por una inspección de estilos de icono. `git diff --check` no detectó errores de formato.

**Límites y acciones abiertas.** La comprobación no incluye iconos informativos, estados `hover`/`focus`/`disabled`, colores de controles autenticados, temas alternativos ni contraste exhaustivo por cada combinación criterio/ruta. Tampoco es inspección manual completa ni revisión con tecnología de apoyo. No se encontraron fallos dentro de la muestra que justificaran cambios de código; T31-06/A09 sigue parcial. El lector de pantalla, el zoom nativo, los formularios y los estados privados permanecen pendientes según el hallazgo T31-06.

## Actualización T31-06ab · teclado y reflow en cuenta autenticada

**Fecha y revisión.** 2026-12-01 · build de producción de `main` `4809e5668e28c8e68fd8effbe43c9659bfc4eea8`; Windows, Chrome 158.0.0.0; viewport móvil emulado de 320 × 800 CSS px.

**Alcance y método.** Se creó una cuenta sintética mediante `/crear-cuenta`, se abrió `/cuenta` y se recorrieron los controles con Tab real en Chromium. Se midieron el ancho disponible y `scrollWidth` del documento y se ejecutó Lighthouse en modo de instantánea móvil, sin recargar la sesión. No se activaron botones de autenticación, cambios de credenciales, cierre ni supresión.

**Resultado.** Tab alcanzó los 19 controles interactivos en secuencia DOM: salto al contenido, navegación, enlaces de cuenta, campos y botones de métodos de acceso, correo/contraseña, sesiones y acciones de cuenta. Todos estaban habilitados y enfocados secuencialmente. El viewport midió 320 px disponibles, `scrollWidth` del documento 320 px y `scrollX` 0. Lighthouse obtuvo 100 en accesibilidad, con 34 auditorías aprobadas y ninguna fallida. No se observó un fallo que justificara cambiar código en esta ruta y estado.

**Limpieza y límites.** Se cerró sesión, se eliminó la cuenta sintética de la base local y se borró su único mensaje de Mailpit. Esta muestra no cubre foco inverso, activación de controles, estados de error/carga, lector de pantalla, zoom nativo, contraste exhaustivo ni otras rutas autenticadas. Lighthouse y el árbol de accesibilidad no prueban anuncios reales ni conformidad WCAG. T31-06/A09 permanece parcial.

## Actualización T31-06ac · reflow de cuenta a 640 px

**Fecha y revisión.** 2026-12-01 · build de producción de `main` `c71996538e3ab1a6768895d5629aed657628cfb8`; Windows, Chrome 158.0.0.0; viewport móvil emulado de 640 × 800 CSS px.

**Alcance y método.** Se abrió `/cuenta` con una cuenta sintética, se emuló el viewport de 640 px y se midió el ancho del documento. Este ancho equivale al área CSS que cabría en un viewport de 1280 px al reducirlo a la mitad, pero la emulación no cambia el zoom real del navegador. Se intentó enviar el atajo de ampliación del navegador mediante la herramienta de automatización; la lectura de `devicePixelRatio` no cambió de 1 y el viewport permaneció igual, así que no se registra como prueba de zoom nativo.

**Resultado y limpieza.** `documentElement.clientWidth` y `scrollWidth` midieron 640 px; `body.scrollWidth` también fue 640 px y `scrollX` fue 0. No se observó desbordamiento horizontal en esta ruta y ancho. Se cerró sesión, se eliminó la cuenta sintética y se retiró su único mensaje de Mailpit. T31-06ab contiene la medición a 320 px de la misma página. No se halló un motivo para cambiar código.

**Límites.** Esto solo comprueba reflow de `/cuenta` en un viewport emulado; no verifica ampliación nativa, 200 % de texto, lector de pantalla, estados internos tras interacción ni otras familias de páginas. No certifica WCAG y A09 continúa parcial.

## Actualización T31-07k · alertas y checks obligatorios

**Fecha y revisión.** 2026-12-01 · revisión del estado de GitHub sobre el commit `37a877f4516c2d0f989b15f7e7f2a45d2b50f456`, seguida de configuración administrativa del repositorio.

**Cambio de plataforma.** Se activaron Dependabot vulnerability alerts y automated security fixes. Se protegió `main` con required status checks estrictos: `Analizar JavaScript y TypeScript` y `Instalar y compilar el monorepo`. La regla se aplica también a administradores; force-push y borrado de la rama están deshabilitados. No se impuso revisión humana obligatoria, para no hacer depender la integración de un número de revisores que no se ha acordado.

**Verificación.** La API de GitHub confirmó `vulnerability-alerts: enabled`, `automated-security-fixes: enabled`, y la regla de protección con ambos contextos y `strict: true`. La PR #137 pasó CodeQL [run #46671679316](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46671679316) y compilación más `pnpm audit` [run #46671679278](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46671679278) antes de integrarse. Tras la integración, ambos checks volvieron a pasar en `main`: CodeQL [run #46672012344](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46672012344) y compilación más audit [run #46672012410](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46672012410).

**Alcance y límites.** La configuración habilita alertas y PR automatizadas para avisos que GitHub pueda asociar; no corrige todas las vulnerabilidades ni sustituye revisión humana de esas PR. Los checks no son pruebas de integración completas ni revisión independiente; la protección no establece un mínimo de revisores. GitHub documenta que su grafo no detecta dependencias en un `pnpm-lock.yaml` de dos documentos, que es la forma actual del proyecto; por tanto, el ajuste activo no genera alertas ni actualizaciones de seguridad para esos paquetes. Los cero avisos consultados no constituyen evidencia de que el lockfile esté libre de vulnerabilidades. `pnpm audit` lee ambos documentos y permanece como control compensatorio en CI. T31-07l registra el trabajo restante; T31-07 también sigue abierto para revisión independiente, y T33 no queda autorizado para publicación.

## Actualización T31-07l · grafo de dependencias pnpm 12

**Situación previa.** El `pnpm-lock.yaml` comenzaba con un documento de arranque (`packageManagerDependencies` para pnpm 12.16.1) y seguía con el documento del grafo del workspace. La documentación de GitHub advertía que el dependency graph no detectaba dependencias cuando pnpm escribía ambos documentos. Por tanto, las alertas habilitadas en T31-07k no cubrían el árbol pnpm y las consultas anteriores con cero alertas no aseguraban que estuviera libre de vulnerabilidades.

**Comprobación compensatoria vigente.** El workflow `validar-compilacion.yml` ejecuta `pnpm audit` después del build y en una ejecución semanal. La documentación oficial de pnpm confirma que `pnpm audit` lee el lockfile en sus dos formatos. Este control consulta avisos del registro al ejecutarse y no aporta el grafo de GitHub ni abre por sí mismo PR de remediación.

**Vía elegida.** GitHub ofrece una API de dependency submission y pnpm documenta el formato multi-documento. La solución usa `pnpm ls --lockfile-only` para que el propio pnpm interprete el lockfile; no se añade un parser YAML ni se cambia el pin o la instalación congelada.

**Fuentes.** [Limitación de pnpm en la documentación de GitHub](https://docs.github.com/en/code-security/reference/supply-chain-security/supported-ecosystems-and-repositories) · [formato pnpm multi-documento y lectura del grafo](https://github.com/pnpm/pnpm/blob/main/pnpm/docs/lockfile.md) · [API de dependency submission de GitHub](https://docs.github.com/en/rest/dependency-graph/dependency-submission).

## Actualización T31-07l · publicación del grafo desde pnpm

**Implementación.** PR [#141](https://github.com/elkangri23/pasa-el-testigo/pull/141) añade `scripts/submit-pnpm-dependency-graph.mjs`. La generación usa el árbol JSON que pnpm 12.16.1 obtiene mediante `pnpm ls -r --depth Infinity --json --lockfile-only`; no requiere instalar paquetes ni analizar directamente el YAML. El snapshot incluye los PURL npm, relaciones y alcance runtime/desarrollo para paquetes directos y transitivos de todos los proyectos del workspace. Une los contextos peer del mismo PURL y usa el nombre real informado por pnpm para alias. Los enlaces workspace se omiten como nodos npm y sus dependencias se recogen desde los proyectos workspace. Las entradas locales ajenas al workspace, nodos incompletos y formas inesperadas detienen la publicación.

**Control del token.** `.github/workflows/publicar-grafo-dependencias.yml` se ejecuta en `main` al integrar cambios, semanalmente y por despacho manual solo si `github.ref` es `refs/heads/main`. El job que genera/valida tiene `contents: read`; `contents: write` se limita a un segundo job sin checkout ni dependencias, y `GITHUB_TOKEN` se inyecta únicamente en el paso que llama al API. Tras observar que Actions volcaba en logs un output de job con el grafo público (sin credenciales) en PR #141, el seguimiento [#142](https://github.com/elkangri23/pasa-el-testigo/pull/142) cambió el transporte a un artefacto temporal de un día. La ejecución final `#46682404107` terminó sin imprimir PURL ni contenido del snapshot. No hay trigger de PR ni token estático.

**Pruebas y resultado.** `pnpm test:dependency-graph` pasa 7 pruebas, incluidas lecturas reales de lockfiles sintéticos de uno y dos documentos por pnpm 12.16.1, sin instalar dependencias. `node scripts/submit-pnpm-dependency-graph.mjs --dry-run` validó 320 paquetes en cuatro proyectos. `pnpm install --frozen-lockfile`, `pnpm build` y `pnpm audit` finalizaron correctamente; el audit no encontró vulnerabilidades conocidas. PR #142 se integró en `7d4a7533e3967d131200ac74541c62212a15428a`. El workflow [#46682404107](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46682404107) recibió HTTP 201 para ese SHA y 320 paquetes. GraphQL devuelve `pnpm-lock.yaml`, `parseable: true` y `dependenciesCount: 320`; el SBOM contiene versiones esperadas de `next`, `react`, `@nestjs/core` y `typescript`. En el log final, `pkg:npm/` no aparece y `GITHUB_TOKEN` está enmascarado. GitHub documenta que dependencias enviadas reciben alertas y actualizaciones para vulnerabilidades conocidas; para transitivas, Dependabot puede abrir una PR de actualización del padre si hay una actualización disponible. Esto no sustituye `pnpm audit` ni la revisión independiente de seguridad T31.

## Actualización T31-07m · espera para reenvío de registro

**Hallazgo y cambio.** La revisión estática interna encontró que `POST /api/v1/accounts` reemplazaba inmediatamente el reto vigente y enviaba otro correo en cada solicitud. El cambio usa el `sent_at` ya almacenado: el `INSERT ... ON CONFLICT` solo actualiza si han pasado al menos 60 segundos y devuelve el identificador insertado o actualizado. Si PostgreSQL no devuelve fila, se consulta el identificador del reto no caducado y se devuelve sin llamar al transporte de correo; así una repetición no invalida el código del primer correo ni hace perder al cliente el identificador asociado. La condición se evalúa dentro de la operación de conflicto, por lo que solicitudes concurrentes para el mismo correo se serializan sobre la fila única.

**Alcance de seguridad.** Esto reduce abuso de correo y evita que una repetición inmediata invalide un código recién emitido. No implementa límite por IP, no controla la reputación ni cuotas del proveedor de correo y no demuestra resistencia ante tráfico distribuido. La respuesta mantiene el mismo texto para direcciones inválidas, cuentas existentes y solicitudes limitadas; no se añade una señal de existencia de cuenta.

**Comprobación y estado.** Revisión manual del diff y de la migración existente: `sent_at` es `timestamptz NOT NULL DEFAULT now()` y el correo tiene índice único. PR [#185](https://github.com/elkangri23/pasa-el-testigo/pull/185), merge `80923d7`; la compilación, CodeQL y GitGuardian pasaron en CI. No se ejecutó suite local. Es una revisión estática interna asistida, no una auditoría independiente ni una declaración de conformidad ASVS. T31-07 sigue abierto para revisión independiente, validación dinámica y límites operativos.

## Actualización T31-07n · conservar la espera ante fallos SMTP

**Hallazgo y cambio.** La inspección del manejo de fallo de `sendMail` mostró que borraba `registration_challenges`, incluida la marca `sent_at` que impone el cooldown. Se retiró ese borrado: el fallo conserva la fila por hasta 10 minutos y una solicitud nueva no enviará otro mensaje durante los 60 segundos. Después de la espera, el desafío puede reemplazarse y el envío puede reintentarse. El error SMTP sigue registrándose sin incluir correo, código ni credenciales.

**Decisión y contrato.** [ADR-023](../../adr/023-espera-reenvio-registro.md) registra el motivo, las alternativas y los límites; [S1 · Cuentas](../../specs/cuentas.md) y el [contrato API](../../specs/contratos-api.md) ya describen el estado vigente. ADR-009 mantiene su historial e indica que la política de reenvío fue sustituida. No se añade esquema ni se accede a proveedores reales.

**Comprobación y límites.** Revisión manual del diff: el camino de excepción ya no borra el reto. `git diff --check` correcto. PR [#188](https://github.com/elkangri23/pasa-el-testigo/pull/188), merge `6ab9541`; compilación, análisis, CodeQL y GitGuardian pasaron en CI. No se ejecutó suite local ni se verificó recepción efectiva con un proveedor SMTP real. No hay límites por IP y la revisión independiente T31-07 permanece abierta.

## Actualización T31-07o · revisión estática de fallos SMTP

**Alcance.** El 2026-12-02 se revisaron las ramas de error de envío y el estado SQL de cuatro flujos: alta (`AuthService.requestRegistration`), recuperación (`requestPasswordReset`), cambio de correo (`requestEmailChange`) y desafío del destinatario (`InvitationsService.requestChallenge`). No se usaron cuentas, direcciones o proveedores reales.

**Resultado por flujo.** Registro: T31-07n conserva `registration_challenges.sent_at`; una solicitud durante 60 segundos no reemplaza el desafío ni vuelve a enviar correo. Recuperación: `account_password_resets.last_sent_at` se escribe antes del envío y el `catch` solo emite un mensaje fijo; el siguiente enlace no puede solicitarse durante un minuto. Cambio de correo: `account_email_changes.last_sent_at` también se persiste antes del envío, y el fallo no borra la marca; la ruta exige sesión reciente. Invitación: el cooldown `sent_at` y el cupo diario cifrado por HMAC se confirman antes del envío; si falla, el desafío se marca usado, mientras permanecen el cooldown y el contador diario. El log de cada excepción usa texto fijo sin correo, código, enlace, token o credencial.

**Dictamen y límites.** No se detectó otro camino donde el fallo SMTP borre la marca de espera o el cupo. PR [#190](https://github.com/elkangri23/pasa-el-testigo/pull/190), merge `2d43e3e`; compilación, análisis, CodeQL y GitGuardian pasaron en CI. Esta inspección del código no valida respuestas del proveedor, entrega efectiva, límites por IP ni configuración de logs del despliegue. No se ejecutaron pruebas ni una auditoría independiente; T31-07 permanece abierta para revisión externa y validación dinámica/operativa.

## Actualización T31-07p · encargo de revisión independiente preparado

**Entrega.** Se añadió el [encargo de revisión independiente](../../auditoria/revision-independiente-seguridad.md) y se enlazó desde el [plan de auditoría de la candidata](../../auditoria/plan.md). El paquete describe objetivo, independencia, datos sintéticos, cobertura, límites de pruebas dinámicas, autorización del despliegue, formato de hallazgos y condición de cierre; remite a la matriz y especificaciones existentes.

**Estado y límites.** Preparación documental solamente. PR [#192](https://github.com/elkangri23/pasa-el-testigo/pull/192), merge `0fd6794`; compilación, análisis, CodeQL y GitGuardian pasaron en CI. No hay persona revisora, SHA candidato ni entorno real seleccionado; no se ejecutó revisión ASVS, DAST, pentest o prueba sobre proveedores. T31-07 y la autorización de T33 permanecen abiertas.

## Actualización T31-07q · tokens de recuperación fuera del GET

**Hallazgo.** `requestPasswordReset` y `requestEmailChange` incluían sus tokens portadores en la query del primer GET. Las páginas limpiaban la barra tras iniciar, pero no podían impedir que la URL completa llegara primero a logs del servidor/proxy.

**Corrección.** Ambos enlaces usan ahora el fragmento (`#token=`), que el navegador no envía por HTTP. Las páginas cliente leen el fragmento y ejecutan `history.replaceState` antes del POST con el token en el cuerpo. `/restablecer` y `/confirmar-correo` agregan `Cache-Control: private, no-store, max-age=0` y `X-Robots-Tag: noindex, nofollow`; la API ya responde `no-store` y la política global usa `Referrer-Policy: no-referrer`. ADR-024 conserva el alcance y las limitaciones; expiración, un solo uso, MFA y revocación no cambian.

**Comprobación y límites.** Revisión manual de los constructores de correo, las dos páginas cliente y las cabeceras Next/API; `git diff --check` correcto. PR [#194](https://github.com/elkangri23/pasa-el-testigo/pull/194), merge `10de4c5` (02-12-2026). Compilación del monorepo, análisis de JavaScript/TypeScript, CodeQL y GitGuardian pasaron en CI. No se ejecutó suite local ni se usaron tokens reales. No se verifica la configuración de logs del proveedor ni buzones reales.

## Actualización T31-04a · primera capa de privacidad

**Hallazgo.** La página de privacidad describía categorías de datos y la dependencia de cada instancia, pero no explicaba el cifrado en almacenamiento, el acceso del servidor, los plazos de retención implementados ni que los registros del borde pueden tratar IPs y dependen de configuración externa.

**Corrección.** La página aclara que fichas, fotos y versiones compartidas usan AES-256-GCM y que el servidor descifra el contenido autorizado para mostrarlo; también distingue los metadatos consultables. Resume el cierre cancelable a 30 días, la purga de relevos a 90 días, informes de abuso a 180 días y bloqueos a 90 días. Explica que la API no conserva registros operativos en su base de datos, que la política prevé un máximo de 90 días y excluir secretos/contenido, y que proxy, alojamiento, correo e IP requieren verificación por la persona operadora. No afirma que los proveedores eliminen copias ni presenta la página como dictamen legal.

**Comprobación y límites.** Afirmaciones contrastadas con `RetentionService`, migraciones y S5; `git diff --check` correcto. PR [#197](https://github.com/elkangri23/pasa-el-testigo/pull/197), merge `487cd57`. Compilación, análisis, CodeQL y GitGuardian pasaron en CI; no se ejecutó suite local. La identidad legal, contactos, proveedores, bases aplicables y revisión de salud/menores continúan pendientes, por lo que T31-04 permanece abierta.

## Actualización T31-07r · encargo independiente actualizado

**Cambio.** El encargo [revision-independiente-seguridad.md](../../auditoria/revision-independiente-seguridad.md) incluye las PR #194, #197 y #198 y registra `90d6089` como referencia informativa integrada en `main`, no como candidata de salida ni SHA autorizado de pruebas. Antes de empezar, el responsable y la persona revisora deben elegir el objetivo exacto y completar edición/nivel ASVS, alcance, fecha e instancia.

**Comprobación y límites.** PR [#199](https://github.com/elkangri23/pasa-el-testigo/pull/199), merge `3d073ea`; compilación, análisis, CodeQL y GitGuardian pasaron en CI. Se verificó manualmente el SHA de referencia `90d6089` y los enlaces a PR; `git diff --check` correcto. No se ejecutó revisión de seguridad, pruebas dinámicas ni suite local. Revisor/a, candidata, entorno y autorización permanecen pendientes; T31-07 sigue abierta.

## Actualización T31-07s · alcance del límite por IP

La revisión del paquete documental detectó que las referencias a «límite por IP pendiente» podían leerse como si el repositorio no tuviera ningún ejemplo. El perfil local de T30 sí aplica `limit_req` en Nginx con clave `$binary_remote_addr`, sobrescribe XFF y tiene un ensayo que varía la cabecera sin cambiar el origen TCP (véase [ADR-021](../../adr/021-limites-en-proxy-de-borde.md)). Las tareas T31-07m/n/o describen cambios en los cooldowns de correo y correctamente indican que dichos cambios de aplicación no añaden limitador por IP.

Se sincronizaron el encargo de revisión y las tareas para exigir que una revisión autorizada compruebe origen, XFF, respuesta `429`, acceso directo al API, cuotas y configuración de rangos confiables si hay CDN/balanceador. La instancia real y su topología aún no están elegidas; por tanto, el límite por IP en producción sigue **sin validar**. No se realizaron solicitudes de red ni pruebas dinámicas.

**Comprobación y límites.** Revisión documental de ADR-021, procedimiento operativo, plantilla Nginx de ensayo y referencias T31/T33. `git diff --check` correcto. No se ejecutó suite local, prueba de red ni revisión independiente; esta aclaración no acredita el VPS ni cierra T31-07.

## Actualización T31-07t · respuestas HTTP en operaciones sensibles de cuenta

**Alcance.** El 2026-12-02 se revisó estáticamente `apps/web/src/app/cuenta/page.tsx` sobre `main` `bab4684`: cierre de sesión actual, revocación individual y global, reautenticación, alta/retirada de passkeys, activación/desactivación TOTP, cambio de correo y contraseña, cierre aplazado y supresión inmediata.

**Resultado.** En las mutaciones examinadas, la interfaz comprueba `response.ok` antes de redirigir, presentar éxito o cambiar el estado local. Las retiradas de sesión/métodos refrescan sus listas tras el `2xx`; un fallo de lectura se muestra como error de consulta, no se usa como prueba de que el endpoint de mutación haya fallado. Las funciones de lectura de cuenta/sesiones gestionan `401` con redirección al acceso y rechazan otros estados no exitosos. No se encontró una transición que anuncie éxito ante `4xx`/`5xx`.

**Comprobación y límites.** Revisión de código sin modificación; `git diff --check` correcto. No se ejecutó suite ni se simularon respuestas HTTP/red. El resultado no valida comportamiento de navegador, logs, configuración de instancia ni controles de infraestructura; no cierra T31-07 ni sustituye una revisión independiente.

## Actualización T31-07u · baseline del encargo independiente

**Cambio.** Se refrescó [el encargo](../../auditoria/revision-independiente-seguridad.md) para usar `50a683f0d2f90ed387e95b6bcf6ecf6e926fa77b` (`main`) como referencia informativa, conservando `90d6089` en el historial T31-07r. Se añadieron y describieron las PR #208–#211: delimitación de tasa por IP local frente a producción, manejo correcto del cierre de sesión de destinatario y revisión estática de acciones sensibles de cuenta. Cada entrada mantiene sus límites.

**Comprobación y límites.** Se contrastaron el SHA de `main`, los commits de merge y los enlaces a PR. `git diff --check` correcto. No se inició revisión independiente ni pruebas de infraestructura. El titular y revisor aún deben acordar la candidata/SHA, alcance ASVS, fecha y entorno; la referencia no aprueba publicar ni autoriza pruebas.

## Actualización T31-06ar · resultado del cierre de sesión destinataria

**Hallazgo.** En `RecipientInvitation.closeSession`, la interfaz ignoraba el estado HTTP y navegaba fuera de la vista al resolverse `fetch`, incluso para un `4xx` o `5xx`. El fallo de red sí se mostraba, pero no había anuncio de éxito y la transición ocultaba si el servidor había revocado la sesión.

**Cambio.** La UI ahora comprueba `response.ok`: solo tras la respuesta exitosa de `DELETE /invitation/session` elimina la vista privada del DOM y muestra el mensaje `role="status"`. Si la solicitud falla, conserva la invitación y presenta el error con `role="alert"`, para permitir reintentar sin declarar un cierre que no se confirmó.

**Comprobación y límites.** Revisión estática del flujo y del contrato API: el controlador responde `204` después de que `revokeSession` termine y limpia la cookie. `pnpm --filter @relevame/web build` y `git diff --check` finalizaron correctamente. No se añadió ni ejecutó una prueba de integración, no se simuló fallo HTTP/red y no se obtuvo salida de lector de pantalla. La CI de la PR compilará y analizará el cambio; T31-06aq y la evaluación WCAG completa permanecen abiertas.

## Actualización T31-06as · cierre seguro del fallback de verificación

**Hallazgo.** `RecipientVerification` conserva una comprobación de sesión propia como fallback de `/invitacion`, además del estado que resuelve `RecipientSession`. En ese camino, el cierre ignoraba el estado HTTP y cambiaba `sessionActive` dentro de `finally`; un `401`/`500` o una excepción de red podía mostrar el estado «Abre tu invitación» aunque el servidor no hubiese revocado la sesión.

**Cambio.** El fallback ahora comprueba `response.ok`, deja el estado activo si falla y muestra el error en `role="alert"`. Solo tras una respuesta satisfactoria cierra el estado y muestra `role="status"`. También evita lanzar otra petición mientras el cierre está ocupado.

**Comprobación y límites.** Revisión estática del flujo; `pnpm --filter @relevame/web build` y `git diff --check` finalizaron correctamente. No se ejecutó prueba de integración, no se simuló fallo HTTP/red ni se observó un lector de pantalla. La compilación/CI no cierra T31-06aq; la verificación hablada y WCAG completa siguen pendientes.

## Actualización T31-06ad · grupo de filtros de relevos

**Hallazgo y cambio.** El contenedor de los filtros de `/relevos` tenía `aria-label="Filtrar relevos"`, pero no declaraba un rol que expusiera ese nombre como agrupación. Se añadió `role="group"`; las etiquetas visibles y el `aria-pressed` de cada botón no cambiaron.

**Comprobación.** El build web pasó en la PR [#149](https://github.com/elkangri23/pasa-el-testigo/pull/149). La comprobación de runtime se repitió el 2026-12-01 sobre `main` `b21a401`, en Chromium 158 para Windows, en `/relevos`, con una cuenta sintética sin relevos y viewport 1249 × 1221 CSS px. El snapshot completo de accesibilidad expuso `group "Filtrar relevos"` con cinco botones. «Borradores (0)» comenzó con `aria-pressed=true`; al seleccionar «Todos (0)», ese botón pasó a `true` y los otros cuatro a `false`. Lighthouse móvil sobre la instantánea del servidor de desarrollo puntuó accesibilidad 100 (32 comprobaciones aprobadas, 0 fallidas). La cuenta se suprimió y se eliminó su mensaje sintético de Mailpit.

**Límites.** El Lighthouse se ejecutó sobre servidor de desarrollo y no equivale a revisión de producción. No se usó lector de pantalla, no se evaluaron anuncios hablados ni se cubrieron otras rutas o estados. La evidencia valida esta agrupación y estos controles, no la conformidad del producto. T31-06/A09 permanece parcial.

## Actualización T31-06ae · reflow y teclado en filtros de relevos

**Alcance y entorno.** El 2026-12-01 se compiló y sirvió el build de producción de `main` `8fcdfd8`; la API local existente se usó con una cuenta sintética verificada y sin relevos. Chromium 158 en Windows emuló un viewport de 320 × 800 px CSS, escala 1, sin emular pantalla táctil. La revisión se limitó a `/relevos`, su navegación y sus filtros.

**Reflow y objetivos.** `innerWidth` fue 320 px; `documentElement.clientWidth`, `documentElement.scrollWidth` y `body.scrollWidth` fueron 305 px por la barra vertical. `scrollX` se mantuvo en 0. El grupo de filtros quedó dentro del área visible, ocupó tres filas y los cinco botones midieron 48 px de alto. No se observó desbordamiento horizontal.

**Teclado y estados.** Desde el cuerpo, Tab recorrió «Saltar al contenido», Inicio, Fichas, Relevos, Cuenta, Borradores, Próximos, Activos, Completados, Todos y Nuevo relevo puntual. Mayús+Tab recorrió los filtros en el orden inverso. El foco de cada filtro se calculó como contorno sólido de 3 px. Enter y Espacio activaron «Próximos»; después de cada activación fue el único botón con `aria-pressed=true`.

**Resultado adicional.** Lighthouse móvil en modo snapshot del build de producción puntuó accesibilidad 100 (32 comprobaciones aprobadas, 0 fallidas). No aparecieron fallos que requirieran cambios de código en este alcance.

**Limpieza y límites.** Se suprimió la cuenta sintética, se eliminó su mensaje de Mailpit y se detuvo el servidor web local. La emulación no es una prueba en dispositivo físico y no cambia el zoom nativo; no se usó lector de pantalla ni se revisaron las demás rutas/estados de A09. T31-06/A09 continúa parcial y no se declara conformidad WCAG.

## Actualización T31-06af · formulario de ficha nueva

**Hallazgo.** El 2026-12-01, en Chromium 158 para Windows, el build de producción de `main` `ac3c82f` mostró desbordamiento en `/fichas/nueva` a 320 × 800 px CSS: `documentElement.scrollWidth` y `body.scrollWidth` eran 342 px frente a un `clientWidth` de 305 px, con `scrollX=12`. El contenedor `.auth-card` se ampliaba por el ancho mínimo de la columna automática de `.auth-form`; sus campos sobresalían de la tarjeta.

**Corrección.** `apps/web/src/app/styles.css` define ahora `grid-template-columns: minmax(0, 1fr)` en `.auth-form`. La columna puede reducirse al ancho disponible y sus controles ya no imponen un mínimo mayor que el formulario.

**Comprobación de producción.** `pnpm --filter @relevame/web build` terminó correctamente. En el build reconstruido, `innerWidth` fue 320 px; `clientWidth`, `scrollWidth` y `body.scrollWidth` fueron 305 px por la barra vertical, con `scrollX=0`. La tarjeta ocupó 257 px y los controles Nombre, Tipo de ficha, Plantilla y Crear ficha quedaron en 207 × 48 px. El snapshot completo expuso los nombres de las etiquetas y controles. Tab recorrió Tipo de ficha, Plantilla y Crear ficha desde Nombre; los tres mostraron foco visible sólido de 3 px. Lighthouse móvil obtuvo 100 en accesibilidad (35 comprobaciones aprobadas, 0 fallidas). No se activó Crear ficha ni se guardaron datos.

**Limpieza y límites.** Se suprimió la cuenta sintética, se eliminó su correo de Mailpit y se detuvo el servidor local. La revisión cubre el formulario inicial en viewport emulado, no dispositivo físico, zoom nativo, lector de pantalla, selección de cada plantilla ni todos los estados del editor. No declara conformidad global; T31-06/A09 sigue parcial.

## Actualización T31-06ag · categorías y plantillas de ficha nueva

**Alcance y método.** El 2026-12-01 se revisó `/fichas/nueva` sobre el build de producción de `main` `6d74bf6`, Chromium 158 para Windows, viewport emulado de 320 × 800 px CSS. Con el foco en «Tipo de ficha», tres pulsaciones de flecha abajo recorrieron Mascota, Persona, Espacio y Vehículo, objeto u otro encargo; no se envió el formulario.

**Resultado.** El selector conservó la etiqueta «Tipo de ficha» y el snapshot completo expuso su valor elegido. Las plantillas se actualizaron según la categoría: Perro/Gato/Otra mascota; Persona adulta/Persona mayor/Niño o niña; Plantas y jardín/Vivienda/Local; Vehículo/Objeto o equipo/Otro encargo. En todos los estados, `documentElement.scrollWidth` y `body.scrollWidth` permanecieron en 305 px frente a un `clientWidth` de 305 px, con `scrollX=0`. Lighthouse móvil puntuó accesibilidad 100 (35 comprobaciones aprobadas, 0 fallidas).

**Observación y límites.** A 320 px CSS, el select cerrado recorta visualmente el final de «Vehículo, objeto u otro encargo». Al abrir el menú con Espacio, la opción completa es visible; el árbol accesible conserva el valor íntegro. No se encontró desbordamiento ni pérdida del valor accesible en la muestra. No se usó lector de pantalla ni dispositivo físico y no se probaron todos los estados de plantilla. Se suprimió la cuenta sintética y se eliminó su mensaje de Mailpit. T31-06/A09 sigue parcial.

## Actualización T31-06ah · teclado y reflow del listado de fichas

**Alcance y entorno.** El 2026-12-01 se revisó `/fichas` con el build de producción de `main` `3407259`, Chromium 158 en Windows, viewport emulado de 320 × 800 px CSS y una cuenta sintética verificada sin fichas. Se mantuvo la lista vacía; no se creó ningún registro.

**Teclado y estados.** Tab recorrió «Saltar al contenido», navegación principal, enlace de marca, «Fichas activas», «Archivadas», «Filtrar por tipo» y «Crear ficha». Mayús+Tab permitió regresar por los controles de filtro. Enter activó «Archivadas» y mantuvo el foco en el botón; después, Enter en «Fichas activas» volvió a la lista activa y dejó el botón enfocado. Con el foco en el selector nativo, las flechas recorrieron Todos los tipos, Personas, Mascotas, Espacios y Encargos y préstamos. En activos, cada categoría presentó su encabezado vacío específico; «Crear ficha» apareció como enlace accionable. El árbol completo conservó nombre, rol y valor del selector, así como el estado `aria-pressed` del filtro activo. El foco de los botones fue visible con contorno sólido de 3 px; el selector mostró el indicador de foco nativo de Chromium. Los botones de estado midieron 48 px de alto.

**Reflow y cribado automático.** `innerWidth` fue 320 px; `clientWidth`, `documentElement.scrollWidth` y `body.scrollWidth` fueron 305 px por la barra vertical, con `scrollX=0`. Ningún control ni mensaje vacío provocó desplazamiento horizontal. Lighthouse móvil en la instantánea autenticada puntuó accesibilidad 100 (33 auditorías aprobadas, 0 fallidas).

**Limpieza y límites.** La cuenta sintética se suprimió desde la interfaz, se eliminó su correo de Mailpit y se detuvo el servidor web local. No se usó lector de pantalla ni dispositivo físico. El resultado solo cubre la lista vacía y sus filtros; no incluye fichas activas/archivadas reales, interacciones de gestión, ampliación nativa ni análisis manual completo de contraste. Lighthouse y el árbol de accesibilidad no prueban anuncios hablados ni conformidad WCAG. T31-06/A09 continúa parcial.

## Actualización T31-06ai · listado poblado y foco tras archivar

**Alcance y entorno.** El 2026-12-01 se probó `/fichas` con el build de producción de la rama, derivada de `main` `d1414c9`, Chromium 158 en Windows, viewport emulado de 320 × 800 px CSS y una cuenta sintética. Se crearon cuatro fichas sin datos de cuidado: una por cada categoría del selector.

**Listado y filtros.** El snapshot de accesibilidad expuso cada ficha como enlace con el nombre, su tipo y el permiso «Titular», seguido de los botones «Archivar» y «Eliminar…». Tab recorrió filtros y todas las acciones por fila; los controles enfocados coincidieron con el orden DOM y mostraron el indicador nativo o el contorno definido. Las flechas del selector mostraron la ficha correspondiente al filtrar las categorías activas Personas, Mascotas y Espacios. El elemento del tipo Encargos y préstamos se archivó y, al seleccionar ese tipo en la vista «Archivadas», apareció con la acción «Recuperar».

**Hallazgo y corrección.** Antes del cambio, Enter en «Archivar» quitaba del listado el único elemento del filtro, destruía el botón que tenía el foco y dejaba `document.activeElement` en `body`; el siguiente Tab podía reiniciar la secuencia desde el comienzo de la página. `apps/web/src/app/fichas/page.tsx` ahora guarda un destino de foco y lo aplica después de cargar el nuevo listado: primero la siguiente ficha visible (o la anterior si no hay siguiente), y, cuando el filtro se queda vacío, el selector «Filtrar por tipo». Tras archivar la ficha filtrada, se anunció «Ficha archivada…» en `role=status` y el foco volvió al selector. Tras recuperar la única ficha archivada, «Ficha recuperada.» se anunció y el foco volvió igualmente al selector. En la lista no filtrada, archivar la primera ficha mantuvo la navegación en el listado y enfocó el enlace de la siguiente.

**Reflow y cribado automático.** En el estado con tres fichas activas, `innerWidth` fue 320 px; `clientWidth`, `documentElement.scrollWidth` y `body.scrollWidth` midieron 305 px por la barra vertical, con `scrollX=0`. El enlace de la siguiente ficha recibió foco visible y permaneció dentro de la vista. Lighthouse móvil sobre la instantánea autenticada obtuvo accesibilidad 100 (33 comprobaciones aprobadas, 0 fallidas). `pnpm --filter @relevame/web build` y `git diff --check` finalizaron correctamente; no se ejecutó suite de pruebas automatizadas.

**Limpieza y límites.** Se suprimió la cuenta sintética desde la interfaz, se borraron sus cuatro fichas y se eliminó su correo de Mailpit; el servidor local se detuvo. La muestra no incluye fotos, permisos de colaborador, lector de pantalla, dispositivo físico, zoom nativo ni todos los estados de error. Lighthouse no demuestra conformidad WCAG global; T31-06/A09 sigue parcial.

## Actualización T31-06aj · permisos y árbol accesible del detalle de ficha

**Alcance y entorno.** El 2026-12-01 se probó `/fichas/[id]` con el build de producción local derivado de `main` `1651ff3`, Chromium 158 en Windows, viewport emulado de 320 × 800 px CSS y dos cuentas sintéticas aisladas: titular y colaborador verificado. La ficha y el único valor editado fueron ficticios; no se incorporaron instrucciones ni datos de salud.

**Permiso de consulta.** El titular asignó «Puede consultar». La sesión colaboradora, tras cargar la ficha, anunció «Tienes permiso de consulta. No puedes editar ni compartir esta ficha». Chromium expuso los controles dentro del formulario y sus nombres; el `fieldset` estaba desactivado. No apareció la región «Colaboradores de esta ficha». El titular pudo ver el permiso guardado.

**Permiso de edición.** El titular cambió el permiso a «Puede editar». Tras recargar, la cuenta colaboradora anunció «Puedes editar esta ficha. Solo su titular puede incluirla en un relevo o invitar a otras personas»; el grupo de campos dejó de estar desactivado y no se mostró la gestión de colaboradores. Se modificó el nombre preferido con texto ficticio. El estado `role=status` anunció «Todos los cambios están guardados · revisión 2». Una recarga confirmó la persistencia en la sesión colaboradora; la sesión del titular también mostró el valor actualizado y el permiso vigente.

**Reflow, cribado y consola.** En ambas sesiones y estados inspeccionados, `clientWidth`, `documentElement.scrollWidth` y `body.scrollWidth` midieron 305 px frente a un viewport de 320 px CSS; `scrollX=0`. Lighthouse móvil sobre la sesión autenticada de edición: accesibilidad 100, mejores prácticas 100, SEO 100 y navegación agéntica 100; 33 comprobaciones aprobadas y 0 fallidas. No hubo errores ni advertencias de consola en la sesión colaboradora tras la prueba. `pnpm --filter @relevame/web build` ya había finalizado correctamente antes del recorrido; `git diff --check` se repetirá sobre esta actualización documental. No se ejecutó la suite automatizada.

**Limpieza y límites.** La opción de supresión inmediata de cuenta presentó una advertencia de acción irreversible; se canceló y, por tanto, ambas cuentas sintéticas, la ficha ficticia y el valor de prueba permanecen en la base local. No se suprimieron los mensajes de verificación del Mailpit ni se detuvieron los contenedores compartidos. No se usó lector de pantalla, dispositivo físico, zoom nativo ni una revisión visual completa de contraste; Lighthouse y el árbol de Chromium no prueban anuncios hablados ni conformidad WCAG. T31-06/A09 continúa parcial.

## Actualización T31-06ak · teclado y reflow del asistente de relevo

**Alcance y entorno.** El 2026-12-01 se recorrieron los pasos 1–3 de `/relevos/nuevo` y `/relevos/[id]` con el build de producción local derivado de `main` `cc1b151`, Chromium 158 en Windows y viewport emulado de 320 × 800 px CSS. Se usaron la ficha y las dos cuentas de destinatario sintéticas que ya estaban en la instancia local. No se publicaron relevos ni se enviaron invitaciones.

**Recorrido y hallazgo de foco.** Tab recorrió los enlaces, los dos grupos de campos de destinatarios, sus controles para quitarlos, los botones de los momentos de preview y las acciones del paso. Antes del cambio, Enter en «Volver a destinatarios» cambiaba la vista al paso 2 pero dejaba `document.activeElement` en `body`; el contexto del contenido nuevo no quedaba anunciado por el foco. Se añadió una referencia al encabezado de paso y, al cambiar `step`, este recibe foco programático. El encabezado usa `tabIndex=-1` y un contorno visible de 3 px con separación de 4 px. Tras el cambio, Enter para volver al paso 2 y para avanzar al 3 dejó el foco en el encabezado correspondiente, dentro del viewport.

**Selección y preview.** El árbol accesible expuso los botones de cada destinatario y sus estados `aria-pressed`. Para el primero se seleccionó «Nombre»; para el segundo, «Nombre preferido». Al alternar personas, la selección de cada una se mantuvo independiente. Se generó la vista previa y Espacio cambió entre «Antes del inicio» y «Durante el relevo»; el estado pulsado cambió al botón seleccionado y el foco permaneció en el control. El estado «Vista previa generada con los campos seleccionados» se anunció en `role=status`.

**Reflow, corrección y cribado.** Con la vista previa generada, antes del cambio el documento medía 396 px (`scrollWidth=396`, `scrollX=44`) para un viewport de 320 px CSS. La columna automática del grid permitía que el contenido expandiese `.card-editor`; además, los tres controles de `.wizard-actions` permanecían en una sola fila. Se fijó la columna como `minmax(0, 1fr)` y se habilitó `flex-wrap` en las acciones. Después, a 320 px CSS `clientWidth`, `documentElement.scrollWidth` y `body.scrollWidth` midieron 305 px; `scrollX=0`. Las tres acciones quedaron dentro del área de contenido y envueltas en filas. A 1280 px CSS: `clientWidth=scrollWidth=1265`, `scrollX=0`. Lighthouse móvil sobre el paso 3 con preview: accesibilidad 100, mejores prácticas 100, SEO 100 y navegación agéntica 100; 34 comprobaciones aprobadas y 0 fallidas. `pnpm --filter @relevame/web build` y `git diff --check` finalizaron correctamente. No se ejecutó la suite automatizada.

**Límites y datos locales.** No se usó lector de pantalla, dispositivo físico, ampliación nativa ni contraste exhaustivo; Lighthouse no certifica WCAG. El borrador de ensayo y sus destinatarios ficticios permanecen en la base local para evitar supresión irreversible no autorizada. La cuenta, la ficha y otros valores son sintéticos; no se publicó el relevo, no se enviaron invitaciones y no se añadió información de salud. T31-06/A09 continúa parcial.

## Actualización T31-06al · invitación verificada del destinatario

**Alcance y entorno.** El 2026-12-01 se recorrió una invitación a una ficha sintética de vivienda en el build web de producción local de esta rama, derivada de `main` `7cfb35a`. Se utilizó Chromium 158 en Windows, API y Mailpit locales, destinatario de dominio reservado `.invalid` y viewport móvil emulado de 320 × 800 px CSS con `prefers-reduced-motion: reduce`. No se incluyeron tokens, códigos de verificación, credenciales ni valores protegidos en este informe.

**Hallazgo y corrección.** Al guardar las selecciones, la API rechazaba la petición porque el borrador incluía una selección residual para una ficha retirada del relevo. La pantalla no mostraba esa ficha, pero el cliente reenviaba su identificador oculto junto con la ficha actual. `apps/web/src/app/relevos/wizard.tsx` ahora limita las selecciones cargadas y recuperadas a los `cardIds` del borrador; al deseleccionar una ficha, la retira también de las selecciones de cada destinatario e invalida la vista previa. La vista se generó correctamente después del ajuste. El problema no era un fallo de autenticación ni una vulneración de datos.

**Invitación, disponibilidad y recepción.** El titular publicó el relevo de ensayo; el mensaje quedó en Mailpit y no salió del entorno local. La sesión del destinatario se abrió aislada de la sesión del titular. Tras solicitar el código local y verificar el correo, la página expuso el periodo, las etiquetas de los tres campos protegidos y su hora de disponibilidad; no mostró los valores de acceso antes del inicio. «Confirmo que he recibido esta versión» produjo el estado «Recepción confirmada» y la fecha/hora de recepción. El texto explica que la recepción no significa que se hayan completado las instrucciones. La opción de recordatorio comienza desactivada. El titular retiró después el acceso; la invitación quedó con estado «retirado» y el enlace ya no estuvo disponible en la pantalla de gestión. La recarga de la sesión del destinatario volvió a la pantalla «Abre tu invitación», que requiere abrir el enlace original; no se interpretó esa pantalla sola como una prueba completa de denegación, porque el token del enlace ya había sido consumido y no se repitió la verificación tras la revocación.

**Teclado, reflow y Lighthouse.** El árbol accesible expuso los encabezados de Preparativos del relevo, Ficha compartida, Recepción, Recordatorio y Seguridad y ayuda; el enlace de marca, checkbox de recordatorio, selector de motivo, explicación y acciones de denunciar, bloquear y cerrar sesión aparecieron como controles con nombre. Tab alcanzó los controles en orden DOM; el foco nativo fue visible en campos/selectores y los botones mostraron contorno sólido de 3 px. El ancho del viewport, `clientWidth`, `documentElement.scrollWidth` y `body.scrollWidth` fue 320 px; `scrollX=0`. Lighthouse móvil sobre la vista autenticada: accesibilidad 100, mejores prácticas 100, SEO 100 y navegación agéntica 100; 32 aprobadas y 0 fallidas. `pnpm --filter @relevame/web build` y `git diff --check` finalizaron correctamente. No se ejecutó suite automatizada.

**Límites y estado local.** No se usaron lector de pantalla ni dispositivo físico; el viewport móvil y el movimiento reducido fueron emulados. Lighthouse y el árbol de Chromium son cribados, no certificación WCAG ni evidencia de anuncios hablados. Se revocó el acceso de ensayo; permanecen la cuenta, el borrador/relevo publicado, las fichas y el correo sintético en la base local y Mailpit. No se añadió información de salud ni se envió correo externo. T31-06/A09 continúa parcial.

## Actualización T31-06am · objetivos táctiles autenticados

**Alcance y entorno.** El 2026-12-01 se midieron objetivos de puntero en `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`, `/relevos`, `/relevos/nuevo` y `/cuenta`, con el build de producción local derivado de `main` `6f26815`, Chromium 158 en Windows, cuenta sintética, viewport móvil y táctil emulado de 320 × 800 px CSS y `prefers-reduced-motion: reduce`. Se contó el área de las etiquetas para controles de selección. No se activaron formularios ni acciones de gestión.

**Hallazgo y corrección.** En `/cuenta`, el input «Nombre de esta passkey» medía 177 × 21 px CSS. Su objetivo era menor de 24 px de alto, aunque cumplía la excepción de espaciado: la circunferencia de 24 px centrada en él no intersectaba el botón «Añadir passkey». Se cambió su etiqueta a una cuadrícula de una columna y se aplicó al input estilo de campo de cuenta, `min-height: 3rem`, ancho completo y foco visible. Después midió 222 × 48 px CSS y, con el campo enfocado, mostró contorno sólido de 3 px con separación de 2 px. No se probó el alta real de passkey.

**Resultados por ruta.** Se midieron 85 controles renderizados en las seis rutas distintas de Cuenta: `/inicio` (8), `/fichas` (17), `/fichas/nueva` (10), `/relevos` (11), `/relevos/nuevo` (15) y `/fichas/[id]` (24). En `/cuenta` se midieron 21, 106 controles en total. Los controles no inline cumplieron 24 × 24 px CSS; las acciones de ficha más pequeñas fueron «Archivar» (64,9 × 27,6) y «Eliminar» (79,1 × 27,6). En Cuenta, el campo de passkey quedó por encima del umbral y solo permaneció pequeño el enlace inline de marca (115,3 × 17), dentro de la excepción para enlaces en texto. En todas las rutas `clientWidth=scrollWidth=320` y `scrollX=0`; no se observó overflow horizontal.

**Cribado y comprobaciones.** Lighthouse móvil sobre `/cuenta` obtuvo 100 en accesibilidad, mejores prácticas, SEO y navegación agéntica; 34 comprobaciones aprobadas y 0 fallidas. `pnpm --filter @relevame/web build` y `git diff --check` finalizaron correctamente. No se ejecutó suite automatizada ni se usó lector de pantalla/dispositivo físico.

**Límites.** Se inspeccionaron cajas DOM en una emulación de viewport; no se probó un dispositivo táctil real, zoom nativo, gestos, todos los estados dinámicos ni cada variante de idioma/tema. Lighthouse no certifica WCAG ni reemplaza evaluación manual. La evidencia cubre las rutas y estados citados; T31-06/A09 sigue parcial.

## Actualización T31-06an · contraste de texto autenticado

**Alcance y entorno.** El 2026-12-01 se recorrieron `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`, `/relevos`, `/relevos/nuevo` y `/cuenta`, con sesión sintética y build de producción local derivado de `main` `2f3afbd`. Chromium 158 en Windows; viewports emulados de 320 × 800 y 1280 × 900 px CSS, con movimiento reducido. Se midió solo texto DOM visible; no se registran nombres, correos, valores de fichas ni datos personales.

**Hallazgo y corrección.** En el primer cribado, los textos secundarios de las tarjetas de `/inicio` usaban `#60736d` sobre `#f2f1ec`: 4,45:1, inferior a 4,5:1 para texto normal. En `apps/web/src/app/styles.css`, `.dashboard-list span` pasó a `#576b65`; la relación sobre la misma superficie es 5,02:1.

**Resultados posteriores al cambio.** Se reconstruyó el build con `pnpm build` y se reinició el servidor de producción local. Por cada viewport se contaron 254 nodos de texto visibles en las siete rutas; se calcularon 252 contrastes (dos textos de `/cuenta` quedaron excluidos por opacidad parcial). No se hallaron textos medidos bajo umbral. El mínimo global fue 4,97:1; las rutas midieron: `/inicio` 4,97:1, `/fichas` 4,97:1, `/fichas/nueva` 4,97:1, `/fichas/[id]` 4,97:1, `/relevos` 4,97:1, `/relevos/nuevo` 4,97:1 y `/cuenta` 4,97:1. No hubo scroll horizontal: a 320 px `clientWidth` y `scrollWidth` fueron 320 px; a 1280 px coincidieron en 1265 o 1280 px según apareciera la barra vertical del navegador.

**Método y límites.** Se leyeron los colores CSS calculados de los nodos y se compusieron los fondos calculados de los ancestros desde el fondo exterior hacia el texto. Se aplicó la luminancia relativa WCAG 2.x: 4,5:1 para texto normal y 3:1 para texto grande (24 px regular o 18,66 px en negrita). El cribado excluye dos textos con opacidad parcial y no resuelve efectos de opacidad, fondos con imágenes o gradientes, contenido CSS generado, iconos, bordes, foco, estados transitorios, temas alternativos ni toda combinación de pantalla. No sustituye una inspección visual o manual y no acredita conformidad WCAG; T31-06/A09 sigue parcial.

**Comprobaciones.** `pnpm build` finalizó correctamente para contratos, web y API; `git diff --check` no detectó errores. No se ejecutó la suite automatizada ni se enviaron formularios o modificaron los datos de las fichas y relevos sintéticos usados para conservar la sesión de auditoría.

## Actualización T31-06ao · contraste no textual autenticado

**Alcance y entorno.** El 2026-12-01 se recorrieron `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`, `/relevos`, `/relevos/nuevo` y `/cuenta`, con sesión y datos sintéticos, build de producción local derivado de `main` `487e18e`, Chromium 158 en Windows y viewports emulados de 320 × 800 y 1280 × 900 px CSS. Se inspeccionaron 73 elementos interactivos renderizados y, por separado, las dos tarjetas de selección de ficha; no se incluyen valores ni etiquetas de usuario.

**Hallazgos y correcciones.** El estado actual de navegación se diferenciaba solo con el fondo `#e9f1eb` sobre `#fffefa` (1,14:1). Se añadió una marca interna de 3 px `#245548`, con contraste de 7,39:1 contra el fondo del estado. En `/fichas`, el borde de «Filtrar por tipo» era `#9aaca3` (2,36:1). Las tarjetas `card-link` y las opciones `selection-option` usaban `#d6ded8` (1,36:1) sobre la superficie clara. Sus bordes ahora son `#74877f`, con 3,77:1. El borde hover de las tarjetas se conserva en `#66877b` y contrasta 3,91:1.

**Estados medidos.** Los botones seleccionados de `/fichas` y `/relevos` usan fondo `#245548`, con 8,43:1 contra la superficie clara. En `/relevos/nuevo`, al activar una casilla con Espacio, el navegador conserva `accent-color: #245548` (7,68:1 frente al interior blanco) y mantiene un indicador de foco sólido de 3 px `#a65c13` (5,00:1). Se restauró la casilla a su estado inicial, sin guardar o enviar datos. La marca activa de navegación queda visible tanto en móvil como en escritorio.

**Resultado y comprobaciones.** Después de los cambios se reconstruyó con `pnpm build` (contratos, web y API, código de salida 0) y se repitieron los estilos computados en las siete rutas a ambos tamaños. Los controles medidos alcanzan al menos 3:1 en las superficies aplicables; filtros seleccionados y foco superan sus valores indicados. En viewport de 320 px, `clientWidth` y `scrollWidth` fueron 320 px en las siete rutas. En el viewport de 1280 px coincidieron en 1265 px cuando había barra vertical y 1280 px en las demás rutas; no hubo scroll horizontal. `git diff --check` no detectó errores. No se ejecutó suite automatizada.

**Límites.** Se midieron estilos CSS computados y se comprobó visualmente la marca activa; no se tomó color píxel a píxel de controles nativos, iconos emoji o contenido rasterizado. No se recorrieron todos los estados de error/deshabilitado ni un tema alternativo/colores forzados; no se usó lector de pantalla ni dispositivo físico. Este cribado no acredita conformidad WCAG y T31-06/A09 sigue parcial.

## Actualización T31-06ap · foco y visibilidad del espacio autenticado

**Alcance y entorno.** El 2026-12-01 se recorrieron con teclado las rutas autenticadas `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`, `/relevos`, `/relevos/nuevo` y `/cuenta`, en Chromium 158 sobre Windows, con sesión sintética y build de producción local derivado de `main` `9941145`. Viewports emulados: 320 × 800 y 1280 × 900 px CSS. No se incluyeron nombres, correos, valores de fichas ni otra información de usuario en esta evidencia.

**Hallazgos y cambios.** En móvil, la navegación inferior fija podía cubrir acciones al final del contenido. Se añadió `scroll-padding-bottom: 6rem` al documento cuando está presente `.workspace-nav`. Tras el cambio, se enfocaron los controles distintos de la navegación y del enlace de salto: 12 en `/fichas`, 25 en `/fichas/[id]` y 9 en `/relevos/nuevo`; el hit testing no encontró controles cubiertos por la barra. No hubo overflow horizontal en esas rutas a 320 px.

En los campos nativos `datetime-local`, Chromium puede enfocar subsegmentos internos de fecha/hora mientras `:focus` y `:focus-visible` del `<input>` son falsos en parte del recorrido, aunque el campo sigue activo (`:focus-within`). El contorno de 3 px `#a65c13` se trasladó al `label.datetime-field:focus-within`, que conserva el indicador al recorrer los segmentos de Inicio y Fin con Tab. El mismo tratamiento se aplica al campo de ampliación del relevo. El contraste de `#a65c13` frente a la superficie `#f6f3ec` es 4,55:1, por encima de 3:1 para la información visual de estado del foco.

**Comprobaciones.** Después del cambio se ejecutó `pnpm build` (contratos, web y API, código de salida 0) y se reinició el servidor de producción local. La inspección computada confirmó el contorno sólido de 3 px en cada segmento recorrido de Inicio y Fin, también cuando el `input` no coincidía con `:focus`. `git diff --check` no detectó errores. No se ejecutó suite automatizada ni se enviaron formularios o alteraron fichas/relevos.

**Límites.** Se usaron viewports emulados y estilos/hit testing de Chromium, no un dispositivo físico ni colores forzados. Esta pasada no sustituye pruebas con lector de pantalla, ampliación nativa ni revisión completa de todos los criterios WCAG y estados de interacción. T31-06/A09 continúa parcial; el resultado solo cubre las rutas, tamaños y estados descritos.

## Actualización T31-06aq · bloqueo de observación de Narrador

**Fecha y revisión.** 2026-12-01 · build de desarrollo local ejecutado desde `main` `a306acb` · Windows · navegador integrado de la sesión de revisión. La versión exacta de Windows, del navegador y de Narrador no quedó expuesta y no se infiere.

**Comprobación de disponibilidad y límite.** El inventario del equipo encontró Narrador en `C:\Windows\System32\Narrator.exe`; se lanzó mediante su entrada de aplicación de Windows y quedó en ejecución. La inspección de la ventana devolvió que su nivel de integridad es superior al del asistente de computer use y no permitió leer su árbol de controles. No se cambió ese límite ni se intentó ejecutarlo con más privilegios.

**Reintento independiente de inspección de ventana (2026-12-01).** Desde `main` `4c056c8`, la API de control de Windows `@oai/sky` encontró Narrador en ejecución. `get_window_state` devolvió: «Accessibility is limited because the target window has higher Windows integrity than the Computer Use helper.» No devolvió árbol de controles. No se activó la ventana ni se enviaron teclas; tampoco se observó o capturó voz. Esto reproduce el límite de integridad con una segunda vía de control, pero no aporta evidencia de los anuncios del producto ni satisface la aceptación.

**Observación del sitio.** Se abrió `http://127.0.0.1:3000/` en una pestaña IAB temporal. El árbol de Chromium expuso el título principal, el enlace «Saltar al contenido», las acciones principales y navegación informativa. La pulsación de Tab movió el foco al enlace de salto. El envío del atajo de Speech Recap no se completó desde el navegador integrado y no se obtuvo texto de voz/transcripción. El servidor local y la pestaña temporal se cerraron al terminar; no se enviaron formularios ni se usaron datos personales.

**Estado y siguiente paso.** T31-06aq queda **bloqueada en este entorno**, no aprobada: no se observó salida hablada ni se recorrieron los flujos de cuenta, espacio autenticado e invitación. Retomar en una sesión/equipo de revisión que permita observar la transcripción del lector, o pedir a un revisor humano que registre sistema, navegador, lector/versión, viewport y anuncios efectivamente escuchados. No reducir protecciones de integridad para sortear el bloqueo. A09 sigue parcial y ningún criterio WCAG se marca como cumplido por esta observación.

**Reintento (2026-12-02).** Narrador se inició mediante su ejecutable integrado de Windows. La enumeración encontró su ventana, pero `get_window_state` volvió a devolver que el helper no puede inspeccionar una ventana con mayor nivel de integridad. Se consultó el atajo documentado por Microsoft para abrir Speech Recap (`Narrator key+Alt+X`); al intentar enviarlo, `@oai/sky` devolvió `failed to activate captured window`, por lo que no se pudo abrir ni leer la transcripción. No se observó voz ni se recorrió el producto. No se elevaron privilegios ni se alteraron ajustes del sistema. [Documentación de Speech Recap de Microsoft](https://support.microsoft.com/en-us/accessibility/windows/narrator/chapter-2-narrator-basics). El estado permanece bloqueado y no acredita WCAG.

**Reintento desde una ventana normal.** Para evitar activar la ventana elevada de Narrador, se seleccionó la única ventana de Firefox enumerada, cuyo título indicaba una pestaña nueva. Estaba minimizada y `activate_window` devolvió `failed to activate captured window`; por ello no se enviaron atajos, no se abrió una URL y no se obtuvo Speech Recap. Esto confirma que el límite del helper ocurre antes de interactuar con la aplicación, incluso al intentar activar una ventana de navegador. No se abrió ni modificó otra ventana ni se accedió a su contenido.

## Actualización T31-07v · corregir aviso transitivo de minimatch

**Fecha y revisión.** 2026-12-12 · candidato `19f97d8` integrado en `main` mediante PR [#217](https://github.com/elkangri23/pasa-el-testigo/pull/217), merge `8f48286` · pnpm `12.16.1`.

**Hallazgo.** `pnpm audit` detectó `minimatch@11.0.9` a través de `@nestjs/cli@12.0.15`, que es una dependencia de desarrollo de `@relevame/api`. El aviso [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) afecta las versiones 11.0.6–11.0.9 y fija `11.0.10` como primera versión corregida. `pnpm why minimatch` confirmó que esa era la única versión y ruta afectadas; la consulta del registro mostró que `12.0.15` es la versión disponible de Nest CLI en la línea 12, por lo que no había una actualización de CLI que resolviera el aviso.

**Corrección.** Se añadió en `pnpm-workspace.yaml` un override limitado a `@nestjs/cli>minimatch` en `11.0.10`. La regeneración actualizó únicamente la entrada relacionada en `pnpm-lock.yaml`; no cambió dependencias de producción ni otros paquetes. El override está en el manifiesto raíz del workspace, según la [documentación de pnpm](https://pnpm.io/settings#overrides).

**Comprobación.** `pnpm install --frozen-lockfile` instaló el lockfile actualizado. `pnpm why minimatch` muestra `11.0.10` bajo `@nestjs/cli`; `pnpm audit` informa que no hay vulnerabilidades conocidas. `pnpm test:dependency-graph` pasó 7/7 pruebas y `pnpm build` completó la compilación de contratos, web y API. `git diff --check` terminó correctamente.

**Dictamen y límites.** Este aviso conocido queda corregido e integrado en `main`. Compilación, análisis CodeQL, CodeQL y GitGuardian pasaron en CI para la PR. El hallazgo original era de una herramienta de desarrollo, no de una dependencia de producción. La verificación no sustituye la revisión independiente de T31-07, que continúa abierta, ni acredita controles de producción.

## Actualización T31-07w · escaneo de secretos y protección de push

**Fecha y alcance.** 2026-12-12 · repositorio público `elkangri23/pasa-el-testigo` · estado confirmado mediante GitHub REST API.

**Cambio.** Se activaron `secret_scanning` y `secret_scanning_push_protection` en la configuración administrativa del repositorio. El escaneo de patrones genéricos permanece desactivado; no se habilitaron productos ni opciones adicionales. GitHub documenta estas funciones para repositorios públicos gratuitos y permite configurarlas desde los ajustes del repositorio.

**Comprobación.** La consulta de configuración devolvió ambos estados como `enabled`. Las consultas de alertas abiertas de Secret Scanning, CodeQL y Dependabot devolvieron listas vacías en el momento de la revisión. Secret Scanning no devolvió alertas abiertas; esta respuesta puntual no demuestra que haya terminado un escaneo integral del historial ni detecta secretos que no coincidan con patrones admitidos.

**Dictamen y límites.** La protección de push queda activa para evitar que patrones de secretos compatibles entren en futuros commits, y Secret Scanning puede señalar credenciales admitidas en el repositorio. Se mantienen los requisitos de no almacenar secretos, usar `.env` local y rotar/revocar cualquier credencial real expuesta. Esto no sustituye GitGuardian, la revisión del historial ni los controles del entorno de producción.
