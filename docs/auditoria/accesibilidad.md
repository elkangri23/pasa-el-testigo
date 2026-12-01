# Protocolo de revisión de accesibilidad

**Estado:** protocolo preparado; ejecución completa pendiente.  
**Objetivo de revisión:** criterios WCAG 2.2 de nivel A y AA que resulten aplicables al producto.  
**Versión candidata:** anotar SHA de `main`, versión del navegador y fecha al iniciar cada revisión.

Este documento convierte A09 y el hallazgo T31-06 en una sesión repetible. No es una declaración de conformidad ni sustituye una evaluación especializada. Un criterio solo se marca «no aplica» después de comprobar el inventario de pantallas y justificarlo con evidencia. La lista normativa y sus definiciones se mantienen en la [Recomendación WCAG 2.2 del W3C](https://www.w3.org/TR/WCAG22/) y su [Quick Reference](https://www.w3.org/WAI/WCAG22/quickref/).

## Cobertura de pantallas y estados

Revisar cada familia y registrar las rutas concretas visitadas. Para páginas de datos, usar únicamente fichas, cuentas, buzones y códigos sintéticos.

| Familia | Rutas y estados mínimos |
|---|---|
| Público | `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies`; primer acceso, navegación y enlaces externos `tel:`/`mailto:` si aparecen. |
| Acceso y cuenta | `/crear-cuenta`, `/acceso`, `/confirmar-correo`, `/recuperar`, `/restablecer`, `/cancelar-cierre`, `/cuenta`; formulario inicial, error de validación, error de red, espera, éxito, MFA y recuperación cuando estén disponibles. |
| Espacio autenticado | `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`; carga, lista vacía, ficha completa, foto, errores y controles de colaboración. |
| Relevos | `/relevos`, `/relevos/nuevo` pasos 1–3 y `/relevos/[id]`; borrador, dos destinatarios, selección distinta por destinatario, vistas previas antes/durante, publicación, retirada, estado vacío y errores. |
| Destinatario | `/invitacion`, `/invitacion/[token]`; enlace vencido, verificación de correo, error de código, instrucciones disponibles antes del inicio, datos protegidos hasta el inicio, recepción y cambio de versión. |

La lista del repositorio se obtiene con `rg --files apps/web/src/app`; una ruta nueva o retirada obliga a actualizar esta tabla en la siguiente revisión.

## Método y datos que se registran

1. Identificar SHA, fecha, dispositivo, sistema, navegador, lector de pantalla (si está disponible), escala de zoom y tamaño del viewport en píxeles CSS.
2. Recorrer las rutas con teclado sin ratón. Después repetir los flujos esenciales con lector de pantalla; anotar el orden real de anuncios, no solo el árbol que expone DevTools.
3. Repetir reflow a 320 px CSS de ancho y zoom de texto al 200 % y ampliación del navegador al 400 %. Se permite desplazamiento en dos dimensiones solo cuando el contenido lo requiere por su naturaleza; registrar cada excepción.
4. Medir contraste de texto, estados de controles, foco e iconos informativos en sus combinaciones reales de primer plano/fondo. Una declaración de color en CSS no cuenta como medición.
5. Examinar los estados de error, carga, guardado y éxito. Comprobar si la persona puede entenderlos y recuperarse sin depender de color, posición, sonido o desaparición breve.
6. Asignar a cada criterio y cada ruta uno de estos estados: **cumple**, **falla**, **bloqueado**, **no aplica justificado**. «No revisado» sigue siendo pendiente, nunca equivale a cumple.
7. Registrar incidencias con pasos mínimos, resultado esperado/observado, impacto, URL sin tokens, captura saneada si hace falta, responsable y condición de retest. Nunca incluir códigos de acceso, cookies, secretos ni datos reales.

## Matriz de criterios A/AA

Esta matriz agrupa comprobaciones por objetivo. En la evidencia final se enumerará cada criterio WCAG aplicable de forma individual, incluso cuando varios compartan una misma sesión. El evaluador debe justificar los criterios no aplicables y no deducir conformidad a partir de una inspección automática.

| Criterios WCAG 2.2 | Comprobación en este producto | Resultado observable y evidencia |
|---|---|---|
| 1.1.1 | Inspeccionar fotos, iconos informativos y contenido no textual en landing, fichas, vistas previas e invitación. | Cada imagen informativa tiene alternativa textual equivalente; lo decorativo se omite de tecnología de apoyo. |
| 1.2.1, 1.2.2, 1.2.3, 1.2.4, 1.2.5 | Inventariar vídeo y audio pregrabados o en directo en toda la instancia. | Marcar «no aplica» únicamente si el inventario demuestra que no hay contenido multimedia temporal. Si aparece, verificar cada criterio pertinente y conservar transcripción/subtítulos/audio descripción requeridos. |
| 1.3.1, 1.3.2, 1.3.3, 1.3.4, 1.3.5 | Recorrer formularios, fichas, resumen, invitación, tablas y contenido condicional. Inspeccionar etiquetas, agrupaciones, orden, instrucciones, orientación y propósito de campos. | Etiquetas y relaciones se anuncian; el orden conserva significado; el contenido no depende de la orientación; campos de datos personales usan el propósito/autocomplete cuando corresponde. |
| 1.4.1, 1.4.2, 1.4.3, 1.4.4, 1.4.5, 1.4.10, 1.4.11, 1.4.12, 1.4.13 | Revisar enlaces/estados, audio automático, contraste en todos los temas, zoom, reflow, separación de texto, foco y contenido que aparece al pasar o enfocar. | El color no es el único indicador; el contraste cumple las proporciones normativas aplicables; no se pierde información/función con zoom/reflow; contenido emergente puede descubrirse y descartarse. Guardar medidas y viewport. |
| 2.1.1, 2.1.2, 2.1.4, 2.4.1, 2.4.2, 2.4.3, 2.4.4, 2.4.5, 2.4.6, 2.4.7, 2.4.11 | Completar los flujos con Tab, Mayús+Tab, Enter, Espacio y Escape cuando corresponda. Revisar salto al contenido, título, rutas alternativas, orden, propósito de enlaces, encabezados, foco visible y foco no oculto. | No hay trampas; controles operables; hay más de una forma de localizar páginas cuando aplica; el foco permanece visible y no queda totalmente oculto. Registrar por ruta el orden y las excepciones. |
| 2.2.1, 2.2.2, 2.3.1 | Revisar expiración de código, sesiones/invitaciones, avisos temporizados, animación y actualización automática. | Hay aviso y alternativa suficiente para límites temporales cuando el criterio aplica; se puede pausar/detener/prorrogar lo requerido; no hay destellos prohibidos. Separar expiración de seguridad de temporizadores de interfaz. |
| 2.5.1, 2.5.2, 2.5.3, 2.5.4, 2.5.7, 2.5.8 | Probar gesto simple, cancelación, etiqueta visible y accesible, movimiento, arrastre y tamaño/espaciado de objetivos en móvil. | Funciones complejas tienen alternativa de puntero simple; la acción no ocurre antes de poder cancelar; nombre accesible incluye etiqueta visible; arrastre tiene alternativa; objetivos cumplen el mínimo o excepción documentada. |
| 3.1.1, 3.1.2, 3.2.1, 3.2.2, 3.2.3, 3.2.4, 3.2.6 | Recorrer idioma, cambios al enfocar o modificar campos, navegación repetida, componentes con la misma función y ayuda contextual. | Idioma y cambios de idioma están expuestos; el foco/entrada no producen un cambio inesperado; la navegación y la identificación son consistentes; ayuda repetida se encuentra de forma consistente. |
| 3.3.1, 3.3.2, 3.3.3, 3.3.4, 3.3.5, 3.3.7, 3.3.8 | Introducir valores inválidos en cuenta, fecha/zona, correo, códigos, destinatarios y campos obligatorios. Probar pegar y usar gestores de contraseñas en autenticación. | Error identificado en texto, asociado al campo, con corrección sugerida si se conoce; ayuda contextual disponible cuando corresponde; revisión/confirmación en acciones que cambian o eliminan datos; no se pide de nuevo información ya aportada sin necesidad; autenticación no depende de pruebas cognitivas sin alternativa permitida. |
| 4.1.2, 4.1.3 | Inspeccionar controles nativos y personalizados; observar cambios de carga, error, guardado, vista previa, recepción y MFA con lector de pantalla. | Nombre, rol, valor y estado son correctos; mensajes de estado se anuncian sin mover foco cuando corresponde. Guardar texto y orden de anuncio. |

Los criterios 1.2.x, 2.2.x, 2.5.x y otros condicionales se determinan tras el inventario de contenido y controles. No se asignará «no aplica» al criterio entero si solo una ruta o una instancia concreta carece del contenido correspondiente.

## Recorridos manuales obligatorios

### Cuenta y recuperación

1. Desde `/crear-cuenta`, recorrer campos y enviar datos válidos. Corregir un formato inválido y un error de red.
2. Verificar el código con teclado; revisar expiración, reenvío, estado de espera y código incorrecto.
3. Iniciar sesión con contraseña y, si está activado en el entorno de revisión, con TOTP/passkey. Comprobar que contraseña y PIN se pueden pegar y el gestor puede autocompletar.
4. Completar recuperación de cuenta y cierre de sesiones; inspeccionar confirmaciones y errores.

### Crear y compartir un relevo

1. Crear una ficha sintética, crear relevo puntual y avanzar por los tres pasos con teclado.
2. Añadir dos destinatarios; revisar nombres, correo, errores y eliminación de un destinatario.
3. En el paso de campos, comprobar nombre accesible, selección anunciada y foco de cada destinatario. Marcar un campo para uno, cambiar de persona y comprobar que la selección independiente se anuncia correctamente.
4. Generar vistas antes y durante el relevo; alternarlas con teclado y verificar que cambia el contenido presentado sin perder orientación ni foco.
5. Revisar publicación, confirmación, cambio de versión y retirada. Completar cada operación destructiva y cancelarla una vez.

### Invitación y lectura

1. Abrir invitación en sesión limpia; recorrer verificación y código con lector/teclado.
2. Revisar el mensaje que informa de cuándo empieza el acceso y confirmar que los datos protegidos no se anuncian antes de hora.
3. Confirmar recepción, abrir aviso de cambio y completar nueva recepción; verificar anuncios de éxito/error y foco.

## Registro por criterio y ruta

Copiar este bloque por cada combinación criterio/ruta relevante:

```text
ID WCAG:
Ruta y estado:
SHA y fecha:
Navegador / sistema / viewport / zoom:
Lector de pantalla y versión:
Estado: pendiente | cumple | falla | bloqueado | no aplica justificado
Pasos ejecutados:
Resultado esperado:
Resultado observado:
Evidencia saneada:
Incidencia relacionada / responsable / retest:
Justificación de no aplicación (si procede):
```

## Alcance de herramientas

Una herramienta automatizada puede señalar problemas de nombres, contraste computable o estructura, pero no verifica por sí sola el orden útil del foco, la comprensión, los anuncios reales, la recuperación ni la experiencia con ampliación. Registrar nombre/versión y reglas ejecutadas. Revisar manualmente falsos positivos y criterios que no puede observar. El informe de T31 permanece **parcial** hasta completar las combinaciones pertinentes, resolver fallos y hacer la revisión independiente necesaria.
