# H4 · Candidata a publicación

El [backlog](backlog.md) mantiene el estado de cada tarea. Para trabajar en una, abre solo su sección y las referencias indicadas. El resultado esperado describe el comportamiento que debe poderse observar al cerrar la tarea.

<a id="t30"></a>
## T30 · Preparar operación y despliegue

**Entrada.** [T03](../entrega/tareas-h0.md#t03), [T14](../entrega/tareas-h2.md#t14), [T27](../entrega/tareas-h3.md#t27), [T28](../entrega/tareas-h3.md#t28). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §9–10, 12–13, 16–17](../../Pasa_el_Testigo_Especificacion.md) · [CU19](../producto/casos-de-uso.md#cu19) · [CU20](../producto/casos-de-uso.md#cu20).

**Lectura específica.** [Procedimiento de operación](../auditoria/operacion.md) · [ADR-003](../adr/003-sin-copias.md).

**Entrega.** Proveer un perfil local de ensayo con proxy de borde, límites por IP, readiness y servicios privados; ejecutar con datos ficticios el procedimiento de despliegue, migración, verificación de claves y recuperación ante un fallo simulado. Mantener el inventario real del VPS separado del repositorio.

**Aceptación.** (1) El ensayo publica solo el proxy en loopback; API, PostgreSQL y Mailpit no reciben puertos públicos. El ejemplo de desarrollo puede mantener puertos de loopback para depuración y no se presenta como despliegue real. (2) La limitación usa la IP de conexión observada por Nginx, no `X-Forwarded-For` aportado por el cliente; el upstream sobrescribe esa cabecera. (3) Readiness espera por PostgreSQL y queda fuera de las rutas públicas del proxy. (4) Un fallo simulado se detecta y el servicio vuelve a estado saludable tras reiniciar. (5) La secuencia de versión anterior/nueva explica compatibilidad de esquema y migración hacia delante; no se promete rollback de datos. (6) Se conserva la decisión de no tener copias y se registra su pérdida irreversible. Configuración de dominio, TLS, alojamiento, política de logs y proveedores efectivos se completan y revisan al preparar el VPS real.

**Evidencia.** [Acta T30](../evidencia/t30/acta.md), configuración de ensayo con valores ficticios y revisión de que `.env`, claves y ficheros privados de producción permanecen fuera de Git. La ejecución local no sustituye el ensayo contra el proveedor/VPS elegido.

<a id="t31"></a>
## T31 · Auditar producto, privacidad, seguridad y accesibilidad

**Entrada.** [T12](../entrega/tareas-h1.md#t12), [T15](../entrega/tareas-h2.md#t15), [T16](../entrega/tareas-h2.md#t16), [T17](../entrega/tareas-h2.md#t17), [T18](../entrega/tareas-h2.md#t18), [T19](../entrega/tareas-h2.md#t19), [T20](../entrega/tareas-h2.md#t20), [T21](../entrega/tareas-h2.md#t21), [T22](../entrega/tareas-h2.md#t22), [T25](../entrega/tareas-h3.md#t25), [T26](../entrega/tareas-h3.md#t26), [T27](../entrega/tareas-h3.md#t27), [T28](../entrega/tareas-h3.md#t28), [T29](../entrega/tareas-h3.md#t29), [T30](../entrega/tareas-h4.md#t30). [Spec de trabajo](../specs/experiencia.md) · [v1.2 §9–11, 14, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU04](../producto/casos-de-uso.md#cu04) · [CU06](../producto/casos-de-uso.md#cu06) · [CU07](../producto/casos-de-uso.md#cu07) · [CU19](../producto/casos-de-uso.md#cu19) · [CU21](../producto/casos-de-uso.md#cu21).

**Lectura específica.** [Matriz de auditoría](../auditoria/plan.md) · [Trazabilidad](../entrega/trazabilidad.md).

**Entrega.** Ejecutar la matriz de auditoría contra la candidata. Registrar por separado evidencia automática, comprobación manual y revisión especializada pendiente.

**Aceptación.** Cada control tiene estado, evidencia o motivo de bloqueo. Los hallazgos incluyen impacto, responsable y criterio de cierre.

**Evidencia.** Informe fechado y matriz de cobertura.

### T31-04a · Alinear la primera capa de privacidad con el software

**Entrada.** T31-04, [ADR-004 · Claves](../adr/004-claves.md), [inventario técnico T33-03](../evidencia/t33/inventario-tecnico-datos.md), [S5 · Datos, exportación y operación](../specs/datos-y-operacion.md) y la primera capa de [privacidad](../../apps/web/src/app/privacidad/page.tsx).

**Entrega.** Explicar en la página los hechos verificables de cifrado en almacenamiento, acceso del servidor, plazos implementados y límites de los registros técnicos, distinguiendo siempre las reglas del software de la configuración real de cada instancia.

**Aceptación.** Las afirmaciones se contrastan con código, migraciones y ADR; no se inventan responsable, proveedores ni ubicación. La página aclara que no hay cifrado de extremo a extremo, que los plazos no acreditan el borrado de copias del proveedor y que los registros reales dependen de quien opera la instancia. No declara cumplimiento jurídico ni cierra T31-04.

**Estado.** Hecha; PR [#197](https://github.com/elkangri23/pasa-el-testigo/pull/197), merge `487cd57`. Compilación, análisis, CodeQL y GitGuardian pasaron en CI. No se ejecutó suite local.

**Evidencia.** [Actualización T31-04a](../evidencia/t31/informe.md#actualizacion-t31-04a-primera-capa-de-privacidad).

### T31-06a · Hacer accesible la selección de destinatario

**Entrada.** Hallazgo T31-06 de [accesibilidad](../evidencia/t31/informe.md#hallazgos). En el paso de selección de campos, cada destinatario cambia qué campos y vista previa se muestran.

**Entrega.** Expresar la selección como un grupo de botones con estado pulsado, sin usar el patrón ARIA de pestañas si no se implementa su navegación por flechas y panel asociado. Mostrar foco visible en teclado.

**Aceptación.** Cada destinatario conserva un nombre accesible, el seleccionado se anuncia con `aria-pressed`, Tab y Mayús+Tab alcanzan los controles y todos los botones muestran un foco visible. La selección de campos y las vistas previas continúan asociadas al destinatario activo.

**Estado actual.** Corregido en `feat/t31-06-accesibilidad-flujos`. La compilación de producción terminó correctamente. En Chromium, con una cuenta, ficha y dos destinatarios sintéticos, Tab alcanzó ambos botones; el árbol anunció el nombre y el estado «pulsado», y los estilos calculados mostraron un contorno de foco visible de 3 px. Al seleccionar el campo «Nombre» solo para el segundo destinatario y volver al primero, ese campo continuó desmarcado. No cierra T31-06 ni acredita conformidad WCAG; siguen pendientes lector de pantalla, ampliación/reflow, contraste exhaustivo y recorridos completos.

**Evidencia.** Cambio en `wizard.tsx` y `styles.css`; `pnpm --filter @relevame/web build` correcto, `git diff --check` sin errores y recorrido manual del flujo real en `http://127.0.0.1:3000/relevos/...?...paso=3`, 01-12-2026. Los datos se generaron en un stack Compose aislado y se eliminarán al terminar la sesión.

### T31-06b · Desglosar la revisión WCAG por flujo

**Entrada.** Hallazgo T31-06 y control A09 del [plan de auditoría](../auditoria/plan.md).

**Entrega.** Mantener una matriz que conecte familias de rutas y estados con criterios WCAG 2.2 A/AA, recorridos manuales, prueba de zoom/reflow, lector de pantalla, contraste y un formato uniforme de evidencia.

**Aceptación.** El protocolo permite que otra persona identifique cobertura pendiente, reproduzca los flujos con datos sintéticos, registre cada criterio como cumple/falla/bloqueado/no aplica justificado y abra incidencias sin afirmar conformidad por resultado automatizado.

**Estado actual.** Protocolo preparado en `docs/auditoria/accesibilidad.md`; pendiente integrar y ejecutar la evaluación. Esta subtarea organiza el trabajo y no cambia el estado parcial de T31-06.

**Evidencia.** Protocolo vinculado desde A09 en `docs/auditoria/plan.md`.

### T31-06c · Mejorar contraste del foco y revisar reflow público

**Entrada.** Hallazgo T31-06 y criterios 1.4.10/1.4.11 de [accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** Inspeccionar rutas públicas con datos ficticios a 320 px CSS, registrar desbordamientos y medir contraste de texto y foco. Corregir cualquier indicador de foco por debajo de 3:1 en las superficies revisadas.

**Aceptación.** Las rutas revisadas no causan desbordamiento de página; el contenido tabular que necesite anchura conserva un contenedor desplazable, enfocable y con nombre; el foco visible alcanza al menos 3:1 frente a su color adyacente. El informe acota claramente lo que no se midió.

**Estado actual.** Se corrigió el indicador de foco de `#d38b38` (2,52:1 frente al fondo de la landing) a `#a65c13` (4,55:1). El build de producción y la comprobación de formato pasaron; la revisión de las seis rutas y sus límites está registrada. No cierra T31-06 ni la auditoría WCAG integral.

**Evidencia.** [Actualización T31-06c](../evidencia/t31/informe.md#actualizacion-t31-06c-foco-y-reflow-en-rutas-publicas).

### T31-06d · Revisar reflow en acceso y destinatario

**Entrada.** Hallazgo T31-06 y control A09 del [plan de auditoría](../auditoria/plan.md).

**Entrega.** Inspeccionar a 320 px CSS las rutas de acceso, recuperación, restablecimiento, confirmación de correo e invitación; comprobar desbordamiento de página y nombres visibles de los campos del formulario de restablecimiento.

**Aceptación.** Las cinco rutas no presentan desbordamiento horizontal de página y los campos inspeccionados tienen nombres y estados requeridos expuestos al árbol de accesibilidad. La evidencia distingue esta revisión inicial de los flujos de envío, error, zoom y lector de pantalla.

**Estado actual.** Comprobación hecha en Chromium sobre `main` `ada576c`; ninguna ruta excede 320 px y los dos campos de restablecimiento aparecen con nombre y estado requerido. No cierra T31-06/A09.

**Evidencia.** [Actualización T31-06d](../evidencia/t31/informe.md#actualizacion-t31-06d-reflow-en-acceso-y-destinatario).

### T31-06e · Conservar foco y anunciar resultados de acceso/recuperación

**Entrada.** Hallazgo T31-06 y control A09 del [plan de auditoría](../auditoria/plan.md).

**Entrega.** Recorrer con datos sintéticos el rechazo de credenciales en `/acceso` y la solicitud en `/recuperar`. Verificar privacidad de la respuesta, rol de anuncio y foco durante y después de la operación. Corregir pérdidas de foco observables sin introducir dobles envíos.

**Aceptación.** El rechazo de login mantiene mensaje genérico en `role=alert`; recuperación responde con el mismo estado neutral para correo existente o inexistente mediante `role=status`. El control de envío no desaparece del orden de foco mientras está ocupado, y el estado de ocupado impide duplicar solicitudes. Documentar navegador, viewport, condiciones de red y datos sintéticos; no presentar el árbol accesible como sustituto de un lector de pantalla.

**Estado actual.** Corregido en [PR #70](https://github.com/elkangri23/pasa-el-testigo/pull/70), merge `e1cec4f`: los botones de envío conservan el foco con `aria-disabled` y los manejadores ignoran otro envío mientras están ocupados. Chromium, viewport 320 × 800 y Slow 3G confirmaron foco en el botón y el anuncio genérico/neutro correspondiente. El build de producción y `git diff --check` terminaron correctamente; T31-06/A09 permanece parcial.

**Evidencia.** [Actualización T31-06e](../evidencia/t31/informe.md#actualizacion-t31-06e-errores-y-foco-en-accesorecuperacion).

### T31-06f · Asociar instrucciones y verificar validación del registro

**Entrada.** Hallazgo T31-06 y criterios 1.3.1 y 3.3.1 de la [matriz de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** Inspeccionar `/crear-cuenta` con teclado y datos sintéticos. Asociar de forma programática al campo de contraseña sus instrucciones visibles; comprobar envío vacío, correo mal formado y contraseña por debajo del mínimo, y registrar foco y mensaje observado.

**Aceptación.** Las instrucciones forman parte de la descripción accesible del campo de contraseña; los errores de restricción identifican y enfocan el campo que debe corregirse; el usuario puede completar la corrección sin ratón. La evidencia no debe enviar una cuenta real ni declarar que el árbol accesible equivale a lector de pantalla.

**Estado actual.** Corregido en [PR #72](https://github.com/elkangri23/pasa-el-testigo/pull/72), merge `1b40843`, con `aria-describedby="password-help"`. Chromium expuso las instrucciones como descripción; Tab/Enter enfocó correo y contraseña en los errores respectivos y anunció la validación nativa. El formulario no se envió; a 320 px CSS no hubo desbordamiento. El build de producción y `git diff --check` terminaron correctamente; T31-06/A09 sigue parcial.

**Evidencia.** [Actualización T31-06f](../evidencia/t31/informe.md#actualizacion-t31-06f-instrucciones-y-validacion-del-registro).

### T31-06g · Ejecutar cribado automatizado móvil de accesibilidad

**Entrada.** Control A09 del [plan de auditoría](../auditoria/plan.md) y familias de cuenta/invitación del [protocolo WCAG](../auditoria/accesibilidad.md).

**Entrega.** Ejecutar Lighthouse en modo móvil sobre el estado inicial de registro, acceso, recuperación, restablecimiento, confirmación de correo e invitación; registrar puntuación, auditorías fallidas, viewport, estado de sesión y límites de la herramienta.

**Aceptación.** Las seis rutas tienen resultado documentado. Cada hallazgo se clasifica como problema real, condición esperada por privacidad o limitación del entorno; no se afirma conformidad WCAG a partir de Lighthouse.

**Estado actual.** Integrado en [PR #74](https://github.com/elkangri23/pasa-el-testigo/pull/74), merge `b7dcfe9`. Chromium/Lighthouse asignó 100 en accesibilidad a cada ruta y ninguna auditoría de accesibilidad falló. Anotados el 404 de favicon, el 401 esperado en invitación anónima y el `noindex` esperado de esa ruta. T31-06/A09 permanece parcial.

**Evidencia.** [Actualización T31-06g](../evidencia/t31/informe.md#actualizacion-t31-06g-cribado-lighthouse-movil-de-rutas-de-cuenta).

### T31-06h · Revisar tamaño y separación de objetivos en cuenta

**Entrada.** Criterio 2.5.8 de la [matriz de accesibilidad](../auditoria/accesibilidad.md) y rutas de autenticación de T31-06.

**Entrega.** Medir con viewport de 320 px CSS los botones, campos y enlaces de `/acceso`, `/crear-cuenta` y `/recuperar`. Anotar dimensiones y comprobar que cualquier objetivo inferior a 24 × 24 px CSS dispone de separación suficiente según la excepción normativa.

**Aceptación.** Las mediciones corresponden a cajas visibles del DOM, incluyen el viewport y rutas, identifican objetivos pequeños y documentan la separación observada sin generalizar a rutas o dispositivos no revisados.

**Estado actual.** Integrado en [PR #76](https://github.com/elkangri23/pasa-el-testigo/pull/76), merge `f8817bb`. Inputs y botones midieron 222 × 48 px CSS. Enlaces secundarios de 16–17 px de alto quedaron aislados, sin otros objetivos dentro de la separación mínima; no se observó solapamiento. Solo es una muestra de tres rutas, no un dictamen global del criterio. La evidencia es de escritorio emulado, no de dispositivo táctil real.

**Evidencia.** [Actualización T31-06h](../evidencia/t31/informe.md#actualizacion-t31-06h-tamano-y-separacion-de-objetivos-de-cuenta).

### T31-06i · Conservar el foco al solicitar el código de registro

**Entrada.** T31-06/A09 y recorrido de registro en `/crear-cuenta`.

**Entrega.** Enviar una solicitud sintética en un entorno donde la API no esté disponible; comprobar alerta, foco al finalizar y posibilidad de corregir/reintentar con teclado. Corregir la pérdida de foco durante la espera sin permitir una segunda solicitud o navegación mientras haya una operación pendiente.

**Aceptación.** El error de transporte sigue anunciado en `role=alert` y el foco no cae a `body` cuando termina la solicitud. El control permanece en el orden de tabulación durante el estado ocupado y el manejador ignora nuevos envíos. No se contacta una API real ni se conserva credencial de prueba.

**Estado actual.** Corregido en [PR #78](https://github.com/elkangri23/pasa-el-testigo/pull/78), merge `b87757d`: `aria-disabled` conserva el foco del botón «Enviar código» y las guardas cubren los manejadores de solicitud, verificación y reenvío. Con API configurada a un puerto local no disponible, Chromium confirmó el foco en el botón y la alerta genérica tras Enter. El paso de verificación no pudo recorrerse sin el API; el build de producción y `git diff --check` terminaron correctamente.

**Evidencia.** [Actualización T31-06i](../evidencia/t31/informe.md#actualizacion-t31-06i-conservar-foco-al-solicitar-el-codigo-de-registro).

### T31-06j · Recorrer error, reenvío y verificación del código

**Entrada.** T31-06/A09, T04 y recuperación de registro en `/crear-cuenta`.

**Entrega.** Con datos sintéticos y Mailpit local, recorrer solicitud de código, error de PIN, reenvío y verificación del PIN nuevo por teclado. Confirmar anuncios, foco, invalidación del código anterior, transición de éxito y eliminación del stack de ensayo.

**Aceptación.** El PIN incorrecto produce un error anunciado con foco recuperable; el reenvío vacía la entrada anterior, mantiene el foco y anuncia el nuevo estado de forma cortés; el PIN vigente permite completar el alta. Documentar ruta y límites sin registrar contraseña, código, enlace ni buzón real. Destruir el entorno y revocar la sesión sintética al terminar.

**Estado actual.** Corregido e integrado mediante PR [#80](https://github.com/elkangri23/pasa-el-testigo/pull/80), merge `b90f32d`: el mensaje del reenvío usa `role=status`. Chromium confirmó alerta/foco con PIN incorrecto, anuncio cortés y foco conservado tras reenvío, y alta correcta con el nuevo PIN. Sesión cerrada y stack/volumen temporal eliminados. El build de producción y `git diff --check` terminaron correctamente; no hubo checks CI asociados a la PR. T31-06/A09 sigue parcial.

**Evidencia.** [Actualización T31-06j](../evidencia/t31/informe.md#actualizacion-t31-06j-solicitud-error-y-reenvio-del-codigo-de-registro).

### T31-06k · Enfocar el contenido desde el enlace para saltar

**Entrada.** T31-06/A09, criterio WCAG 2.4.1 y enlaces de salto en las rutas públicas.

**Entrega.** En `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad` y `/cookies`, activar «Saltar al contenido» con teclado y comprobar que el foco llega al destino y continúa dentro del contenido. Revisar a 320 px CSS que el documento no desborde horizontalmente.

**Aceptación.** En cada ruta, Tab enfoca primero el enlace de salto; Enter coloca el foco en `#contenido`; el siguiente Tab avanza al primer control dentro de ese contenido. Registrar las rutas, el viewport, el comportamiento previo/posterior y las limitaciones sin presentar esta revisión como evaluación integral WCAG.

**Estado actual.** Corregido e integrado mediante PR [#82](https://github.com/elkangri23/pasa-el-testigo/pull/82), merge `f855255`, añadiendo `tabIndex={-1}` a los destinos `#contenido` de las cinco rutas. Chromium confirmó el destino enfocado y la continuación de Tab dentro del contenido en las cinco rutas; el ancho de documento coincidió con el área visible a 320 px CSS. Build de producción y `git diff --check` correctos; no hubo checks CI asociados a la PR. No se usó lector de pantalla; T31-06/A09 sigue parcial.

**Evidencia.** [Actualización T31-06k](../evidencia/t31/informe.md#actualizacion-t31-06k-enlace-para-saltar-al-contenido-en-rutas-publicas).

### T31-06l · Desplazar la tabla de cookies con teclado

**Entrada.** T31-06/A09, criterio WCAG 2.1.1 y región desplazable de `/cookies`.

**Entrega.** Enfocar la región «Inventario de cookies necesarias» con Tab y recorrer su contenido horizontal con flecha izquierda y derecha, conservando el foco dentro de la región y sin desplazar horizontalmente la página.

**Aceptación.** La región tiene nombre accesible y foco visible; las flechas desplazan la tabla en su contenedor; la flecha opuesta permite volver; `scrollX` permanece en cero y el documento no excede el ancho visible. Registrar tamaño de viewport y medidas del contenedor/tabla.

**Estado actual.** Corregido e integrado mediante PR [#84](https://github.com/elkangri23/pasa-el-testigo/pull/84), merge `e7db8f7`: el contenedor tenía `tabIndex=0`, nombre y foco visible, pero las flechas no cambiaban su `scrollLeft`. Un componente cliente ahora maneja las flechas izquierda/derecha con pasos de 48 px. Chromium confirmó en desarrollo y producción el avance de 0 a 48 px y el regreso a 0 sin mover el foco ni la página. Build y `git diff --check` correctos; no hubo checks CI asociados a la PR. T31-06/A09 sigue parcial.

**Evidencia.** [Actualización T31-06l](../evidencia/t31/informe.md#actualizacion-t31-06l-desplazamiento-horizontal-de-la-tabla-con-teclado).

### T31-06m · Revisar contenido temporal, movimiento y avisos de retirada

**Entrada.** T31-06/A09, criterios WCAG 1.2.1–1.2.5, 2.2.2 y 2.3.1; interfaz y fotos cargadas por usuarios.

**Entrega.** Inspeccionar componentes y estilos del frontend en busca de audio/vídeo, contenido animado, destellos, desplazamiento automático, movimiento persistente y mensajes que desaparezcan por temporizador. Confirmar si las fotos aceptadas pueden conservar animación después del procesamiento; corregir cualquier aviso de seguridad que se oculte antes de poder leerlo.

**Aceptación.** Registrar la evidencia de inventario y los formatos revisados. Un aviso sobre denuncia o retirada permanece disponible hasta que la persona elija cómo continuar, y los datos de la invitación desaparecen de la vista al revocarse. Justificar «no aplica» solo para el alcance sin contenido temporal encontrado; dejar explícitos los contenidos y estados no cubiertos y no inferir conformidad WCAG global.

**Estado actual.** Hecha e integrada mediante PR [#86](https://github.com/elkangri23/pasa-el-testigo/pull/86), merge `7ee6cab`. El inventario del frontend no encontró elementos de audio/vídeo, animaciones CSS/Web Animations, destellos ni movimiento automático. Los temporizadores de autoguardado son debounce; los temporizadores del servidor ejecutan recordatorios/retención y los del directorio `scripts/` son instrumentación de rendimiento. Se retiró el temporizador de 1,2 s que redirigía después de denunciar o bloquear: ahora la aplicación elimina inmediatamente las instrucciones de la vista y mantiene el resultado hasta que la persona activa «Volver a verificar». La carga acepta JPEG/PNG/WebP; una entrada WebP animada sintética de dos fotogramas, procesada con el pipeline de fotos de la API, salió como WebP estática de un fotograma. Los criterios de audio/vídeo y movimiento no aplican a la interfaz actual según esta inspección. No cubre contenido externo que se añada en el futuro ni prueba integral WCAG; A09 sigue parcial.

**Evidencia.** [Actualización T31-06m](../evidencia/t31/informe.md#actualizacion-t31-06m-contenido-temporal-movimiento-y-aviso-de-retirada).

### T31-06n · Evaluar ampliación de texto y reflow público

**Entrada.** T31-06/A09, criterios WCAG 1.4.4 y 1.4.10; protocolo de [accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** Revisar `/`, `/crear-cuenta`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad` y `/cookies` con texto al 200 %, un viewport de 640 px CSS (equivalente a una ventana de 1280 px ampliada al 200 %) y 320 px CSS (equivalente al 400 %). Registrar desbordamiento horizontal, contenido recortado y controles que salgan del viewport. Comprobar y justificar las regiones que requieren desplazamiento bidimensional.

**Aceptación.** Las seis rutas conservan contenido y controles sin desbordamiento horizontal del documento en las vistas de 640 y 320 px CSS. Cualquier excepción se limita al contenido que necesita dos dimensiones y queda dentro de una región accesible. La evidencia distingue simulación de texto/viewport de un cambio de zoom real del navegador; no se presenta como revisión completa de 1.4.4 ni como conformidad WCAG.

**Estado actual.** Hecha e integrada mediante PR [#88](https://github.com/elkangri23/pasa-el-testigo/pull/88), merge `baa7c2a`. A 200 % de texto simulado, viewport 1280 px, no se detectaron recortes CSS ni controles fuera de vista. A 640 y 320 px CSS, `documentElement.scrollWidth` coincide con `clientWidth` en las seis rutas. En `/cookies`, la tabla de 672 px sigue dentro de la región accesible «Inventario de cookies necesarias»; su rango de desplazamiento fue 89 px a 640 y 401 px a 320. La prueba no cambia el zoom nativo del navegador ni usa lector de pantalla; A09 sigue parcial.

**Evidencia.** [Actualización T31-06n](../evidencia/t31/informe.md#actualizacion-t31-06n-ampliacion-de-texto-y-reflow-publico).

### T31-06o · Recorrer con teclado las rutas públicas

**Entrada.** T31-06/A09, criterios WCAG 2.1.1, 2.1.2, 2.4.3, 2.4.7 y 2.4.11; protocolo de [accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** En el build de producción, recorrer con Tab seis páginas públicas y formulario de alta; registrar el orden de foco, controles fuera de vista, indicadores visibles, trampas o saltos inesperados. Incluir `Saltar al contenido`, navegación de pie y región tabular de cookies, sin activar envíos ni enviar datos.

**Aceptación.** Cada control alcanzado recibe foco visible y el orden sigue la lectura esperada; no hay trampas. El enlace para saltar evita los bloques repetidos donde existen; componentes tabulables distintos de enlaces y controles quedan identificados y nombrados. Los resultados se acotan a las páginas y condiciones recorridas, sin sustituir el lector de pantalla.

**Estado actual.** Hecha e integrada mediante PR [#90](https://github.com/elkangri23/pasa-el-testigo/pull/90), merge `6e2ef12`. Revisión local sobre `main` `7e81596`, build de producción de Next.js, Chromium DevTools a 500 × 800 CSS px. Tab recorrió los enlaces, campos, botón y región de tabla en las seis rutas. Las páginas informativas comienzan por el enlace para saltar; `/crear-cuenta` no tiene navegación repetida y comienza por la marca, seguida de correo, contraseña, envío e inicio de sesión. El foco permaneció visible; no se observó trampa ni elemento fuera del viewport. En `/cookies`, la región «Inventario de cookies necesarias» aparece en el orden de Tab. Lector de pantalla y navegación de rutas no públicas quedan pendientes; A09 sigue parcial.

**Evidencia.** [Actualización T31-06o](../evidencia/t31/informe.md#actualizacion-t31-06o-teclado-en-rutas-publicas).

### T31-06p · Recorrer con teclado acceso y destinatario

**Entrada.** T31-06/A09, criterios WCAG 2.1.1, 2.4.3, 2.4.7 y 2.4.11; rutas de acceso/recuperación del [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** En el build de producción, recorrer con Tab `/acceso`, `/recuperar`, `/restablecer` sin token, `/confirmar-correo` sin token y `/invitacion` sin sesión. Registrar orden, nombre del control, foco visible, elementos fuera del viewport y trampas a 1280 × 900 y 320 × 800 CSS px. No enviar formularios ni usar credenciales reales.

**Aceptación.** En cada estado ensayado, la secuencia respeta el orden de lectura, todos los controles alcanzados muestran foco visible y permanecen dentro del viewport a 320 px CSS. No se observa una trampa ni desbordamiento de página. Las limitaciones de estado anónimo y de lector de pantalla quedan registradas.

**Estado actual.** Hecha e integrada mediante PR [#92](https://github.com/elkangri23/pasa-el-testigo/pull/92), merge `b65cb27`. Revisión local sobre `main` `01ca5d4`, build de producción de Next.js, Chromium DevTools a 1280 × 900 y 320 × 800 CSS px. En las cinco rutas el orden fue estable y cada parada cumplió `:focus-visible`. A 320 px, todos los objetivos enfocados quedaron dentro del viewport y `documentElement.scrollWidth` coincidió con `clientWidth` (320 px). Los enlaces usan foco nativo `1px auto`; campos y botones, contorno sólido de 3 px. No se activaron botones ni se introdujeron datos. Lector de pantalla, navegación inversa y estados autenticados siguen pendientes; A09 permanece parcial.

**Evidencia.** [Actualización T31-06p](../evidencia/t31/informe.md#actualizacion-t31-06p-teclado-en-acceso-y-destinatario).

### T31-06q · Verificar nombres y estados en el árbol accesible de cuenta

**Entrada.** T31-06/A09, criterios WCAG 1.3.1, 3.3.2, 4.1.2 y 4.1.3; vistas anónimas de acceso y recuperación del [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** Inspeccionar en el build de producción el árbol de accesibilidad de `/acceso`, `/crear-cuenta`, `/recuperar`, `/restablecer` sin token y `/confirmar-correo` sin token. Registrar roles, nombres, descripciones, estados requeridos/deshabilitados y el aviso visible. No enviar formularios ni usar credenciales reales.

**Aceptación.** Los controles ensayados exponen nombres y roles coherentes con sus etiquetas visibles; la ayuda de contraseña de registro y los estados de campos/botones aparecen asociados; el error de enlace ausente se expone como alerta. La evidencia distingue el árbol de Chromium de la escucha con un lector de pantalla y no afirma conformidad.

**Estado actual.** Hecha e integrada mediante PR [#94](https://github.com/elkangri23/pasa-el-testigo/pull/94), merge `30c2488`. La revisión de producción sobre `main` `b922ae2` mostró los nombres esperados para enlaces, títulos, campos y botones. La contraseña de registro incluye su descripción y requisito; el botón de cambio de contraseña aparece deshabilitado sin token; el enlace ausente se presenta como alerta. No se enviaron formularios ni datos. No se utilizó un lector de pantalla; A09 permanece parcial.

**Evidencia.** [Actualización T31-06q](../evidencia/t31/informe.md#actualizacion-t31-06q-arbol-accesible-de-cuenta).

### T31-06r · Medir contraste de texto en formularios de cuenta

**Entrada.** T31-06/A09, criterio WCAG 1.4.3 y estados públicos de autenticación del [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** En producción, medir el contraste de los textos visibles —incluidas etiquetas, instrucciones, acciones y alertas— en `/acceso`, `/crear-cuenta`, `/recuperar`, `/restablecer` sin token y `/confirmar-correo` sin token, en viewports 1280 × 900 y 320 × 800 CSS px. Registrar mínimo por ruta, umbral y excepciones.

**Aceptación.** El texto normal alcanza 4,5:1 y el texto grande 3:1. Se informa el número de nodos recorridos, el método y los límites: esta tarea no mide bordes/indicadores de controles, foco, iconos, contenido generado ni estados autenticados.

**Estado actual.** Hecha e integrada mediante PR [#96](https://github.com/elkangri23/pasa-el-testigo/pull/96), merge `9ae25be`. En `main` `3ea2680`, build de producción de Next.js y Chromium DevTools, se recorrieron 39 nodos de texto visible entre las cinco rutas en ambos viewports. No hubo resultados por debajo de umbral; el mínimo fue 4,97:1 para «Cuenta del creador» / «Recuperación segura», texto normal de 14 px en `#54766d` sobre `#fffefa`. A 320 px CSS, `documentElement.scrollWidth` coincidió con 320 px en las cinco rutas. El tamaño 320 × 800 se configuró como viewport móvil emulado. No acredita contraste completo del producto ni cierra A09.

**Evidencia.** [Actualización T31-06r](../evidencia/t31/informe.md#actualizacion-t31-06r-contraste-de-texto-en-cuenta).

### T31-06s · Medir contraste de texto en rutas públicas

**Entrada.** T31-06/A09, criterio WCAG 1.4.3 y páginas informativas/de destinatario del [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** En producción, medir el contraste del texto visible en `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies` e `/invitacion` sin sesión, en viewports 1280 × 900 y 320 × 800 CSS px. Registrar mínimo por ruta, cantidad de nodos, umbral y excepciones.

**Aceptación.** El texto normal alcanza 4,5:1 y el texto grande 3:1. Registrar el método y acotar que no mide bordes/indicadores de controles, foco, iconos, contenido generado ni estados autenticados.

**Estado actual.** Hecha e integrada mediante PR [#98](https://github.com/elkangri23/pasa-el-testigo/pull/98), merge `6e96896`. En `main` `6515af0`, build de producción de Next.js y Chromium DevTools, se recorrieron 164 nodos de texto visibles en seis rutas y dos viewports; no hubo resultados por debajo del umbral. El mínimo fue 4,52:1 en la frase de marca de la landing, texto normal sobre su fondo. A 320 px CSS, el ancho del documento coincidió con 320 px en las seis rutas. La ruta de invitación se evaluó después de resolver el estado anónimo; la solicitud de sesión devolvió el 401 esperado. A09 permanece parcial.

**Evidencia.** [Actualización T31-06s](../evidencia/t31/informe.md#actualizacion-t31-06s-contraste-de-texto-publico).

### T31-06t · Medir contraste del foco en rutas de cuenta

**Entrada.** T31-06/A09, criterios WCAG 1.4.11, 2.4.7 y 2.4.11; recorrido de teclado de acceso/recuperación del [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** En producción, recorrer con Tab `/acceso`, `/crear-cuenta`, `/recuperar`, `/restablecer` sin token y `/confirmar-correo` sin token a 1280 × 900 y 320 × 800 CSS px. Registrar paradas, estilo/color del indicador de foco y contraste contra el fondo adyacente. No activar ni enviar controles.

**Aceptación.** Las paradas ensayadas mantienen `:focus-visible`; el indicador no se oculta y alcanza 3:1 contra su fondo adyacente. Registrar método y limitar el resultado a las rutas/estados recorridos.

**Estado actual.** Hecha e integrada mediante PR [#100](https://github.com/elkangri23/pasa-el-testigo/pull/100), merge `f4c487b`. En `main` `d0446a4`, build de producción de Next.js y Chromium DevTools, se recorrieron 21 paradas (7, 5, 3, 4 y 2) en cada viewport; todas coincidieron con `:focus-visible`. Los campos y botones usan contorno sólido de 3 px en `#a65c13`, con 5,00:1 respecto a `#fffefa`; los enlaces usan el contorno nativo de 1 px `rgb(16, 16, 16)`, con 18,86:1. No se enviaron formularios. A09 permanece parcial.

**Evidencia.** [Actualización T31-06t](../evidencia/t31/informe.md#actualizacion-t31-06t-contraste-del-foco-en-cuenta).

### T31-06u · Medir contraste del foco en rutas públicas

**Entrada.** T31-06/A09, criterios WCAG 1.4.11, 2.4.7 y 2.4.11; rutas públicas del [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** En producción, recorrer con Tab `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies` e `/invitacion` sin sesión a 1280 × 900 y 320 × 800 CSS px. Registrar paradas, estilo/color del indicador de foco y contraste contra el fondo adyacente. No activar ni enviar controles.

**Aceptación.** Las paradas ensayadas mantienen `:focus-visible`; el indicador no se oculta y alcanza 3:1 contra su fondo adyacente. Registrar método, ruta y estado; limitar la conclusión a la muestra recorrida.

**Estado actual.** Hecha e integrada mediante PR [#102](https://github.com/elkangri23/pasa-el-testigo/pull/102), merge `913d4b3`. En la salida de producción local, 42 paradas de Tab en seis rutas y dos viewports mantuvieron `:focus-visible`. El mínimo medido fue 4,55:1; el documento midió 320 px de ancho en el viewport móvil. No se activaron controles ni se enviaron datos. A09 permanece parcial.

**Evidencia.** [Actualización T31-06u](../evidencia/t31/informe.md#actualizacion-t31-06u-contraste-del-foco-en-rutas-publicas).

### T31-06v · Recorrer en sentido inverso las rutas públicas

**Entrada.** T31-06/A09, criterios WCAG 2.1.1, 2.1.2 y 2.4.3; orden de teclado de las rutas públicas en el [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** En producción, recorrer con Tab y Mayús+Tab `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies` e `/invitacion` sin sesión en 1280 × 900 y 320 × 800 CSS px. Registrar paradas, orden inverso y cualquier trampa. No activar ni enviar controles.

**Aceptación.** Mayús+Tab permite volver por cada parada en orden inverso al recorrido con Tab, sin saltos inesperados ni trampas en los estados ensayados. Registrar método, ruta y viewport; limitar el resultado a la muestra recorrida.

**Estado actual.** Hecha e integrada mediante PR [#104](https://github.com/elkangri23/pasa-el-testigo/pull/104), merge `8272e3a`. En la salida de producción local, Mayús+Tab reprodujo en orden inverso las mismas 42 paradas de Tab en seis rutas y dos viewports. No se observaron trampas ni saltos inesperados. A09 permanece parcial.

**Evidencia.** [Actualización T31-06v](../evidencia/t31/informe.md#actualizacion-t31-06v-navegacion-inversa-en-rutas-publicas).

### T31-06w · Revisar objetivos táctiles en rutas públicas

**Entrada.** T31-06/A09, criterio WCAG 2.5.8 y rutas públicas del [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** En producción, medir enlaces y controles de `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies` e `/invitacion` sin sesión en viewport móvil de 320 × 800 CSS px. Para cada objetivo bajo 24 × 24 px, verificar si aplica una excepción de WCAG 2.5.8, incluida la separación de objetivos adyacentes. Registrar cajas, distancias, excepción y resultado.

**Aceptación.** Cada objetivo de puntero medido cumple 24 × 24 CSS px o tiene una excepción aplicable y demostrada; no se interpreta la mera separación visual como cumplimiento. Limitar el resultado a las rutas/estados recorridos.

**Estado actual.** Hecha e integrada mediante PR [#106](https://github.com/elkangri23/pasa-el-testigo/pull/106), merge `dfed078`. En la salida de producción local, a 320 × 800 CSS px, no se hallaron objetivos pequeños sin excepción aplicable: los enlaces dentro de texto son inline y los enlaces pequeños del pie/encabezado superaron la comprobación de separación de 24 px. A09 permanece parcial.

**Evidencia.** [Actualización T31-06w](../evidencia/t31/informe.md#actualizacion-t31-06w-objetivos-tactiles-en-rutas-publicas).

### T31-06x · Inspeccionar el árbol accesible de páginas públicas

**Entrada.** T31-06/A09, criterios WCAG 1.3.1, 2.4.2, 2.4.6 y 4.1.2; páginas públicas del [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** Inspeccionar el árbol de accesibilidad de producción en `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad`, `/cookies` e `/invitacion` sin sesión. Registrar títulos, encabezados, landmarks, nombres de enlaces, estado de invitación y región nombrada de desplazamiento de cookies. No activar ni enviar datos.

**Aceptación.** La revisión registra por página título, encabezados, roles, landmarks y nombres de enlaces; cualquier diferencia semántica observada queda descrita con una tarjeta de corrección. La tabla de cookies permanece en una región nombrada. La evidencia distingue el árbol de Chromium de la escucha con lector de pantalla y no afirma conformidad.

**Estado actual.** Hecha e integrada mediante PR [#108](https://github.com/elkangri23/pasa-el-testigo/pull/108), merge `b81d9a7`. Las seis páginas exponen título, encabezado de nivel 1 y `main`; se detectó que el pie global está dentro de `main` y Chromium lo expone como `sectionfooter`. La corrección semántica queda en T31-06y. No se usó lector de pantalla; A09 permanece parcial.

**Evidencia.** [Actualización T31-06x](../evidencia/t31/informe.md#actualizacion-t31-06x-arbol-accesible-publico).

### T31-06y · Exponer el pie público como información del sitio

**Entrada.** Hallazgo de landmarks de T31-06x y criterio WCAG 1.3.1.

**Entrega.** Reestructurar `/`, `/ayuda`, `/preguntas-frecuentes`, `/privacidad` y `/cookies` para que `PublicFooter` quede fuera del elemento `main` y se exponga como landmark de información del sitio (`contentinfo`) con nombre. Mantener el enlace «Saltar al contenido» como primera parada y preservar el diseño. `/invitacion` queda fuera porque usa una página de destinatario con navegación propia.

**Aceptación.** En el árbol de producción, las cinco páginas exponen un `main` y un `contentinfo` con el nombre «Información del servicio»; el pie no está anidado en `main`. El enlace de salto enfoca el contenido principal y el siguiente Tab avanza dentro de este. Reflow a 320 px CSS sin desbordamiento; no se afirma conformidad completa.

**Estado actual.** Hecha e integrada mediante PR [#110](https://github.com/elkangri23/pasa-el-testigo/pull/110), merge `806ac0b`. `PublicFooter` quedó fuera de `main` en las cinco rutas y el árbol de producción expuso `contentinfo` con el nombre esperado. El enlace de salto conservó el foco y el documento no excedió 320 px CSS. Build de Next.js correcto.

**Evidencia.** [Actualización T31-06y](../evidencia/t31/informe.md#actualizacion-t31-06y-landmark-del-pie-publico).

### T31-06z · Auditar estados WCAG y corregir el aviso de selección

**Entrada.** T31-06/A09, revisión de rutas sobre `main` `2c6bcd0`, criterios WCAG 3.3.1 y 4.1.3 y [protocolo de accesibilidad](../auditoria/accesibilidad.md).

**Entrega.** Repetir Lighthouse móvil sobre build de producción para rutas públicas, de cuenta y de trabajo; revisar un flujo dinámico de relevo con error, corrección y éxito; solucionar hallazgos reproducibles; añadir evidencia y límites. Usar únicamente datos sintéticos y retirar la cuenta temporal al terminar.

**Aceptación.** El build de producción compila; las rutas seleccionadas no presentan fallos Lighthouse de accesibilidad; un error corregido ya no permanece expuesto como alerta; el estado exitoso se anuncia sin mover el foco; la vista de relevo no produce desbordamiento horizontal a 320 px CSS; el informe identifica expresamente lo que no se ha probado y mantiene T31-06/A09 parcial.

**Estado actual.** Aceptación completada en la rama `audit/t31-06z-auditoria-wcag`, PR [#116](https://github.com/elkangri23/pasa-el-testigo/pull/116). El build terminó correctamente, `git diff --check` no encontró errores y Lighthouse dio 100 en accesibilidad en las rutas seleccionadas y en la auditoría dinámica repetida. La evidencia mantiene explícitos los recorridos no realizados; esta subtarea no cierra T31-06/A09.

**Evidencia.** [Actualización T31-06z](../evidencia/t31/informe.md#actualizacion-t31-06z-auditoria-wcag-sobre-main).

### T31-06aa · Revisar el contraste de controles públicos

**Entrada.** T31-06/A09, criterio WCAG 1.4.11 y contraste de texto de [T31-06s](../evidencia/t31/informe.md#actualizacion-t31-06s-contraste-de-texto-publico).

**Entrega.** En el build de producción local, revisar las páginas públicas sin sesión. Cribar una muestra de elementos semánticos de texto con el cálculo WCAG 2.x y medir el contraste entre fondo/borde y superficie para los enlaces que se presentan visualmente como acciones. Registrar rutas, viewport, estado y limitaciones. No deducir cumplimiento para iconos, componentes privados o estados que no se hayan recorrido.

**Aceptación.** Las seis rutas públicas tienen un resultado documentado del cribado de texto; las acciones con contorno/fondo visibles cumplen 3:1 contra su superficie adyacente o se abre una corrección. La evidencia distingue cribado por estilos computados de revisión visual completa y deja pendientes explícitos.

**Estado actual.** Verificada en la rama `audit/t31-06aa-contraste-no-textual`, con build de producción completado. En las seis rutas públicas no se detectó texto por debajo del umbral aplicable; el mínimo observado fue 4,52:1. En las acciones contorneadas de la landing y de la invitación anónima, el borde/fondo frente a la superficie obtuvo 7,68:1. No se hallaron motivos para cambiar el código en este alcance. La tarea no revisa iconos ni estados privados y no cierra T31-06/A09.

**Evidencia.** [Actualización T31-06aa](../evidencia/t31/informe.md#actualizacion-t31-06aa-contraste-de-controles-publicos).

### T31-06ab · Verificar teclado y reflow en cuenta autenticada

**Entrada.** T31-06/A09 y protocolo de [accesibilidad](../auditoria/accesibilidad.md). Los cribados públicos previos no cubren la pantalla autenticada de cuenta.

**Entrega.** En build de producción local y con una cuenta sintética, recorrer `/cuenta` mediante Tab en viewport móvil de 320 × 800 CSS px. Registrar el orden de los controles, el ancho de documento y un cribado Lighthouse móvil. No activar operaciones de seguridad o borrado.

**Aceptación.** Todos los controles visibles se alcanzan con Tab en una secuencia comprensible; el documento no presenta desbordamiento horizontal a 320 px; Lighthouse no registra fallos de accesibilidad en el estado medido. La evidencia aclara que no sustituye lector de pantalla, zoom nativo, contraste exhaustivo ni evaluación WCAG completa. El usuario y sus mensajes sintéticos deben eliminarse tras la prueba.

**Estado actual.** Verificada en producción local sobre `main` `4809e5668e28c8e68fd8effbe43c9659bfc4eea8`, Windows y Chrome 158.0.0.0. Con viewport 320 × 800 CSS px se recorrieron 19 controles mediante Tab; todos recibieron foco en secuencia DOM y el documento midió 320 px de ancho frente a 320 px disponibles, con `scrollX` 0. Lighthouse móvil en la instantánea autenticada obtuvo 100 en accesibilidad, con 34 auditorías aprobadas y 0 fallidas. No se activaron formularios, TOTP, passkeys, cambios de correo/contraseña ni cierre/supresión. Se cerró sesión, se borró la cuenta sintética de la base local y se eliminó su mensaje de Mailpit. No se justificó un cambio de código; T31-06/A09 sigue parcial.

**Evidencia.** [Actualización T31-06ab](../evidencia/t31/informe.md#actualizacion-t31-06ab-teclado-y-reflow-en-cuenta-autenticada).

### T31-06ac · Revisar reflow de cuenta a 640 px

**Entrada.** T31-06/A09, criterios 1.4.4 y 1.4.10 de [accesibilidad](../auditoria/accesibilidad.md), y resultado a 320 px de [T31-06ab](../evidencia/t31/informe.md#actualizacion-t31-06ab-teclado-y-reflow-en-cuenta-autenticada).

**Entrega.** Inspeccionar `/cuenta` con datos sintéticos en un viewport emulado de 640 × 800 CSS px, equivalente al ancho de disposición esperado si un viewport de 1280 px se reduce a la mitad. Registrar ancho y desplazamiento horizontal; no describirlo como zoom nativo.

**Aceptación.** El documento no excede el ancho disponible ni requiere desplazamiento horizontal a 640 px. La evidencia distingue el reflow del viewport emulado de una prueba real de ampliación del navegador y mantiene los pendientes generales de A09.

**Estado actual.** Comprobada localmente sobre el build de producción de `main` `c71996538e3ab1a6768895d5629aed657628cfb8`, con cuenta sintética, Chrome 158.0.0.0 y viewport emulado móvil 640 × 800 CSS px. `clientWidth` y `scrollWidth` midieron 640 px y `scrollX` quedó en 0. El atajo enviado para ampliar el navegador no alteró su zoom (`devicePixelRatio` siguió en 1), por lo que la ampliación nativa no se considera probada. T31-06ab recoge la medición independiente a 320 px. Se cerró sesión, se borró la cuenta y se retiró el mensaje de prueba. No se encontró un motivo para cambiar código.

**Evidencia.** [Actualización T31-06ac](../evidencia/t31/informe.md#actualizacion-t31-06ac-reflow-de-cuenta-a-640-px).

### T31-06ad · Nombrar el grupo de filtros de relevos

**Entrada.** T31-06/A09, WCAG 2.2 criterios 1.3.1 y 4.1.2, y los controles de filtro de la ruta `/relevos`.

**Entrega.** Exponer los filtros de estado como un grupo con nombre accesible, conservando el nombre visible y el estado seleccionado de cada botón.

**Aceptación.** El contenedor usa semántica de grupo y el nombre «Filtrar relevos»; cada botón mantiene su etiqueta y estado `aria-pressed`. El cambio no se presenta como cierre de A09.

**Estado actual.** Implementada en la PR [#149](https://github.com/elkangri23/pasa-el-testigo/pull/149) y verificada en navegador con una cuenta sintética el 2026-12-01. El snapshot completo expone el grupo «Filtrar relevos» y los cinco filtros; al cambiar de «Borradores» a «Todos», `aria-pressed` queda verdadero solo en el seleccionado. Lighthouse móvil en la instantánea de desarrollo puntuó 100 en accesibilidad (32 aprobadas, 0 fallidas). La comprobación no usó lector de pantalla ni servidor de producción; A09 sigue parcial.

**Evidencia.** [Actualización T31-06ad](../evidencia/t31/informe.md#actualizacion-t31-06ad-grupo-de-filtros-de-relevos).

### T31-06ae · Revisar reflow y teclado en los filtros de relevos

**Entrada.** T31-06/A09, criterios WCAG 2.2 1.4.10, 2.1.1, 2.4.3, 2.4.7 y 2.5.8; ruta autenticada `/relevos` y filtros registrados en [T31-06ad](#t31-06ad).

**Entrega.** En el build de producción y con una cuenta sin datos de relevo, revisar `/relevos` a 320 × 800 px CSS. Medir reflow y desbordamiento, recorrer controles con Tab y Mayús+Tab, inspeccionar foco visible y activar filtros con Enter y Espacio. No probar acciones destructivas ni usar datos reales.

**Aceptación.** El documento no tiene desbordamiento horizontal; el foco sigue el orden del DOM y queda visible en todos los controles comprobados; los filtros se ajustan al ancho disponible, conservan un objetivo táctil de al menos 24 × 24 px CSS y al activar un filtro con teclado solo ese botón expone `aria-pressed=true`. Registrar navegador, viewport, build, resultado y limitaciones.

**Estado actual.** Completada el 2026-12-01 sobre el build de producción de `main` `8fcdfd8`, Chromium 158 en Windows. A 320 × 800 px CSS, `clientWidth`, `scrollWidth` y `body.scrollWidth` midieron 305 px por la barra vertical; `scrollX` fue 0. Los cinco filtros ocuparon tres filas y midieron 48 px de alto. Tab recorrió salto al contenido, navegación, filtros y acción; Mayús+Tab recorrió los filtros en orden inverso. Enter y Espacio cambiaron el filtro y su estado exclusivo. El foco de los filtros fue visible con contorno sólido de 3 px. Lighthouse móvil obtuvo 100 en accesibilidad (32 aprobadas, 0 fallidas). Sin hallazgos que requirieran cambio de código; T31-06/A09 continúa parcial.

**Evidencia.** [Actualización T31-06ae](../evidencia/t31/informe.md#actualizacion-t31-06ae-reflow-y-teclado-en-filtros-de-relevos).

### T31-06af · Corregir reflow del formulario de ficha nueva

**Entrada.** T31-06/A09, WCAG 2.2 criterios 1.3.1, 1.4.10, 2.1.1 y 2.4.7; formulario autenticado `/fichas/nueva`.

**Entrega.** Revisar nombres accesibles, orden de teclado y reflow a 320 × 800 px CSS sobre el build de producción, con una cuenta sintética. Corregir cualquier desbordamiento sin guardar una ficha ni usar datos reales.

**Aceptación.** El documento no desborda horizontalmente; nombre, tipo, plantilla y acción quedan dentro del viewport, con etiquetas asociadas y foco visible; el orden de Tab sigue el formulario y la acción no se envía durante la comprobación. Registrar hallazgo, cambio y resultado en producción.

**Estado actual.** Completada el 2026-12-01 sobre `main` `ac3c82f`, Chromium 158 en Windows. Antes del cambio, el documento medía 342 px de ancho en un viewport de 320 px y `scrollX` era 12; la columna automática de `.auth-form` conservaba el ancho mínimo intrínseco de los controles. Se fijó una sola columna flexible con mínimo cero. Tras reconstruir producción, `clientWidth`, `scrollWidth` y `body.scrollWidth` midieron 305 px por la barra vertical; `scrollX` fue 0. Nombre, Tipo de ficha, Plantilla y Crear ficha quedaron en 207 × 48 px, con etiquetas accesibles y foco visible en Tab. Lighthouse móvil: 100, 35 aprobadas y 0 fallidas. No se guardó una ficha; se suprimió la cuenta y se retiró su correo de Mailpit. A09 sigue parcial.

**Evidencia.** [Actualización T31-06af](../evidencia/t31/informe.md#actualizacion-t31-06af-formulario-de-ficha-nueva).

### T31-06ag · Revisar categorías y plantillas de ficha nueva

**Entrada.** T31-06/A09, criterios WCAG 2.2 1.3.1, 1.4.10, 2.1.1, 2.4.7 y 4.1.2; controles «Tipo de ficha» y «Plantilla» de `/fichas/nueva`.

**Entrega.** En el build de producción y a 320 × 800 px CSS, recorrer por teclado las cuatro categorías disponibles y confirmar que cada cambio actualiza las plantillas. Inspeccionar etiqueta, rol, valor y límites del layout en cada estado. No crear ni guardar ninguna ficha.

**Aceptación.** Las cuatro categorías mantienen su nombre y valor en el árbol accesible; cada una muestra las plantillas correspondientes, el foco permanece en el selector y el documento no desborda horizontalmente. Registrar la opción larga y cualquier límite de representación visual. No declarar conformidad WCAG global.

**Estado actual.** Completada el 2026-12-01 sobre `main` `6d74bf6`, Chromium 158, 320 × 800 px CSS. Con flecha abajo se recorrieron Mascota, Persona, Espacio y «Vehículo, objeto u otro encargo»; las plantillas se actualizaron en cada caso y `scrollWidth` permaneció en 305 px, `scrollX=0`. El snapshot completo conservó nombre «Tipo de ficha» y expuso el valor completo de la última opción. El menú nativo abierto también mostró el texto completo; cerrado, recorta visualmente «encargo» al ancho del control. Lighthouse móvil: 100, 35 aprobadas y 0 fallidas. No se guardó una ficha; A09 sigue parcial.

**Evidencia.** [Actualización T31-06ag](../evidencia/t31/informe.md#actualizacion-t31-06ag-categorias-y-plantillas-de-ficha-nueva).

### T31-06ah · Revisar teclado y reflow del listado de fichas

**Entrada.** T31-06/A09, criterios WCAG 2.2 1.3.1, 1.4.10, 2.1.1, 2.4.3, 2.4.7, 2.5.8 y 4.1.2; estado vacío de `/fichas` y controles de filtro.

**Entrega.** En el build de producción y con una cuenta sintética sin fichas, revisar a 320 × 800 px CSS el orden de Tab, activación por teclado de «Fichas activas»/«Archivadas», selección de cada tipo y sus mensajes vacíos. Medir ancho del documento y foco visible; ejecutar Lighthouse móvil sobre la página. No crear fichas ni ejecutar acciones destructivas.

**Aceptación.** El teclado alcanza los controles visibles en orden comprensible; Enter activa los filtros de estado y conserva el foco; las flechas del selector cambian su valor y el estado vacío; el ancho del documento no supera el área visible. Registrar tamaño/estados de foco y el cribado automático sin presentarlo como prueba de lector de pantalla o conformidad global.

**Estado actual.** Verificada el 2026-12-01 sobre el build de producción de `main` `3407259`, Chromium 158 en Windows, viewport 320 × 800 px CSS y cuenta sintética sin fichas. Tab recorrió salto al contenido, navegación, enlace de marca, filtros de estado, tipo y enlace «Crear ficha»; Mayús+Tab regresó por los filtros. Enter cambió de activos a archivadas manteniendo el foco; las flechas del selector actualizaron el valor y, para fichas activas, el encabezado vacío específico de cada tipo. Los botones miden 48 px de alto; el documento mide 305 px para un área visible de 305 px y `scrollX=0`. El indicador del botón enfocado es sólido de 3 px; el select usa el foco nativo del navegador. Lighthouse móvil: 100, 33 aprobadas y 0 fallidas. No se usó lector de pantalla ni se revisó un listado con fichas. Se suprimió la cuenta y se retiró su correo de Mailpit; A09 sigue parcial.

**Evidencia.** [Actualización T31-06ah](../evidencia/t31/informe.md#actualizacion-t31-06ah-teclado-y-reflow-del-listado-de-fichas).

### T31-06ai · Revisar listado poblado y conservar foco al archivar

**Entrada.** T31-06/A09, criterios WCAG 2.2 1.3.1, 1.4.10, 2.1.1, 2.4.3, 2.4.7 y 4.1.3; listado autenticado `/fichas` con acciones por ficha.

**Entrega.** Con una cuenta y cuatro fichas sintéticas (una por categoría), revisar en producción local el orden de teclado, nombres de enlaces/acciones, resultado de cada filtro y reflow a 320 × 800 px CSS. Activar por teclado Archivar y Recuperar y comprobar foco y anuncio posterior. Corregir la pérdida de foco si el control desaparece al cambiar de lista. No incorporar datos reales.

**Aceptación.** Las fichas visibles exponen nombres y tipos distinguibles y los filtros muestran las fichas que coinciden. Al archivar o recuperar desde teclado, el mensaje de resultado se expone y el foco se mueve a la siguiente ficha visible; si no hay otra, vuelve al selector de tipo. El documento no desborda horizontalmente. Registrar la muestra, build y límites; no declarar conformidad WCAG global.

**Estado actual.** Completada sobre el build de producción de la rama de trabajo, derivado de `main` `d1414c9`, Chromium 158 para Windows, 320 × 800 px CSS. Cuatro fichas sintéticas (mascota, persona, espacio y encargo) aparecieron con nombre, categoría y permiso; las flechas del selector actualizaron el resultado del filtro. Antes de corregir, archivar por teclado el único elemento del filtro quitó el botón y dejó `document.activeElement` en `body`. Se cambió el listado para restablecer el foco en la siguiente ficha tras archivar/recuperar, o en el selector cuando el filtro queda vacío. Después, Enter en Archivar enfocó el enlace de la siguiente ficha; Enter en Recuperar para la única ficha archivada enfocó el selector. El estado se anunció en `role=status`. A 320 px, `scrollWidth`, `body.scrollWidth` y `clientWidth` midieron 305 px, `scrollX=0`; Lighthouse móvil obtuvo 100 (33 aprobadas, 0 fallidas). Build web y `git diff --check` correctos; no se ejecutó suite automatizada. Cuenta y correo sintéticos eliminados. Sin lector de pantalla, dispositivo físico ni inspección de todos los permisos; A09 sigue parcial.

**Evidencia.** [Actualización T31-06ai](../evidencia/t31/informe.md#actualizacion-t31-06ai-listado-poblado-y-foco-tras-archivar).

### T31-06aj · Revisar permisos y árbol accesible del detalle de ficha

**Entrada.** T31-06/A09, criterios WCAG 2.2 1.3.1, 1.4.10, 2.1.1, 2.4.3, 2.4.7 y 4.1.3; detalle autenticado `/fichas/[id]`; permisos por ficha de T13.

**Entrega.** En build de producción local, con dos cuentas sintéticas aisladas y viewport de 320 × 800 px CSS, comprobar la vista de consulta y edición del colaborador, el límite de acciones reservadas al titular, guardado y persistencia tras recarga, orden/nombres del árbol accesible, reflow y cribado Lighthouse móvil. No usar datos de salud reales ni intentar acciones de borrado permanente.

**Aceptación.** En consulta se comunica el permiso, los campos quedan desactivados y no aparece la gestión de colaboradores. En edición se anuncian los campos y su estado guardado; los cambios persisten tras recarga. Compartir e invitar siguen reservados al titular. La vista no desborda horizontalmente a 320 px CSS. Registrar el resultado automático con sus límites y no declarar conformidad WCAG global.

**Estado actual.** Completada el 2026-12-01 sobre build de producción local derivado de `main` `1651ff3`, Chromium 158 en Windows y viewport emulado 320 × 800 px CSS. En consulta, el aviso y los campos desactivados aparecieron en el árbol accesible y no se expuso la región de gestión de colaboradores. En edición, el colaborador vio el aviso de alcance, modificó un valor sintético de presentación y el guardado anunció «Todos los cambios están guardados · revisión 2»; tras recargar, tanto el colaborador como el titular vieron el mismo valor. La sesión de edición no expuso gestión de colaboradores. En ambas vistas, `clientWidth`, `scrollWidth` y `body.scrollWidth` midieron 305 px, sin desplazamiento horizontal. Lighthouse móvil sobre la sesión de edición: 100 en accesibilidad, mejores prácticas, SEO y navegación agéntica; 33 comprobaciones aprobadas y 0 fallidas. No se ejecutó suite automatizada ni se usó lector de pantalla o dispositivo físico. Se canceló la supresión inmediata de las cuentas de ensayo ante la confirmación de irreversibilidad; las dos cuentas y el dato sintético siguen en la base local. A09 continúa parcial.

**Evidencia.** [Actualización T31-06aj](../evidencia/t31/informe.md#actualizacion-t31-06aj-permisos-y-arbol-accesible-del-detalle-de-ficha).

### T31-06ak · Verificar teclado y reflow del asistente de relevo

**Entrada.** T31-06/A09, criterios WCAG 2.2 1.3.1, 1.4.10, 2.1.1, 2.4.3, 2.4.7 y 4.1.3; pasos 1–3 de `/relevos/nuevo` y `/relevos/[id]`; selección independiente de T31-06a.

**Entrega.** Con datos sintéticos, recorrer los tres pasos y su preview con teclado en viewport de 320 × 800 px CSS. Comprobar foco al cambiar de paso, activación de los controles de destinatario y momento de preview, selección distinta para cada persona, ancho del documento y Lighthouse móvil. No publicar ni enviar invitaciones.

**Aceptación.** Tab alcanza los controles en orden comprensible; Enter permite avanzar y volver; cada transición lleva el foco al título visible del nuevo paso; Espacio cambia el momento de la preview y actualiza `aria-pressed`. Las elecciones de una persona no se trasladan a la otra. El documento no desborda horizontalmente a 320 px CSS. Registrar la evidencia automatizada y manual sin declarar conformidad WCAG global.

**Estado actual.** Completada el 2026-12-01 sobre build de producción local, derivado de `main` `cc1b151`, Chromium 158 en Windows. En los pasos 1 y 2, el ancho fue 305 px para un viewport de 320 px CSS y `scrollX=0`. En el paso 3 con vista previa, se reprodujo un ancho de documento de 396 px y pérdida del foco a `body` al regresar al paso 2. Se corrigieron la columna implícita de `.card-editor`, el ajuste de línea de `.wizard-actions` y el foco de transición: ahora los botones se envuelven, y el encabezado del paso nuevo recibe un contorno de 3 px y `outline-offset` de 4 px. Tras el cambio, Tab recorrió los campos y acciones de destinatarios y el paso 3; Enter avanzó y volvió, dejando el foco visible en el encabezado del paso destino. Espacio cambió «Antes del inicio»/«Durante el relevo» y el estado `aria-pressed`. Las selecciones de «Nombre» y «Nombre preferido» permanecieron independientes entre dos destinatarios. Después de generar la vista, el documento midió 305 px (`clientWidth=305`, `scrollWidth=305`, `body.scrollWidth=305`, `scrollX=0`); a 1280 px CSS tampoco hubo overflow. Lighthouse móvil en el paso 3: accesibilidad, mejores prácticas, SEO y navegación agéntica 100; 34 comprobaciones aprobadas y 0 fallidas. `pnpm --filter @relevame/web build` y `git diff --check` correctos; no se ejecutó suite automatizada ni se usó lector de pantalla o dispositivo físico. El borrador y los destinatarios ficticios permanecen en la base local; no se publicó y no se enviaron invitaciones. A09 continúa parcial.

**Evidencia.** [Actualización T31-06ak](../evidencia/t31/informe.md#actualizacion-t31-06ak-teclado-y-reflow-del-asistente-de-relevo).

### T31-06al · Auditar invitación verificada antes del inicio

**Entrada.** T31-06/A09, criterios WCAG 2.2 1.3.1, 1.4.10, 2.1.1, 2.4.3, 2.4.7 y 4.1.3; flujo de invitación verificada de [CU19](../producto/casos-de-uso.md#cu19), datos protegidos hasta el inicio de la v1.2 y estado de acceso de T31-10.

**Entrega.** Con una ficha y una dirección `.invalid` sintéticas, revisar invitación, verificación por correo local, vista previa antes del inicio, confirmación de recepción y retirada de acceso. Comprobar el árbol accesible, reflow a 320 × 800 px CSS, teclado y Lighthouse móvil. No incluir tokens, códigos, direcciones personales ni valores de campos protegidos en el informe. Retirar el acceso de ensayo al terminar.

**Aceptación.** El flujo no revela los valores protegidos antes de la hora configurada; anuncia sus etiquetas y disponibilidad. La recepción es voluntaria, tiene un estado accesible y no afirma que la persona haya completado instrucciones. La retirada impide reabrir el acceso. A 320 px CSS no hay overflow horizontal y Lighthouse registra los hallazgos sin presentarlo como certificación WCAG. Si la selección del relevo contiene referencias a fichas ya retiradas, el cliente no las reenvía al servidor.

**Estado actual.** Completada el 2026-12-01 en Chromium 158 para Windows, build de producción local derivado de `main` `7cfb35a`, API y Mailpit locales, viewport móvil emulado de 320 × 800 px CSS y preferencia de movimiento reducido. Se encontró un `400` al generar la vista: el estado del cliente conservaba una selección de una ficha que ya no formaba parte del relevo. La carga, el paso de destinatarios y la retirada de ficha ahora filtran selecciones por `cardIds`; al retirar una ficha también se invalida la vista previa. El build web terminó correctamente. Se generó la vista de tres campos protegidos: antes del inicio solo mostró etiquetas y hora de disponibilidad. El destinatario `.invalid` verificó el correo localmente, confirmó voluntariamente la recepción y vio el estado actualizado. La retirada del acceso se confirmó desde el titular. Lighthouse móvil en la vista autenticada del destinatario: 100 en accesibilidad, mejores prácticas, SEO y navegación agéntica; 32 comprobaciones aprobadas, 0 fallidas. El ancho documentado fue 320 px, sin overflow ni desplazamiento horizontal. No se ejecutó suite automatizada ni se usó lector de pantalla o dispositivo físico. El relevo, las fichas y cuentas sintéticas permanecen en la base local; el enlace probado quedó revocado y no se envió correo externo. A09 continúa parcial.

**Evidencia.** [Actualización T31-06al](../evidencia/t31/informe.md#actualizacion-t31-06al-invitacion-verificada-del-destinatario).

### T31-06am · Medir objetivos táctiles del espacio autenticado

**Entrada.** T31-06/A09, WCAG 2.2 2.5.8; controles de `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`, `/relevos`, `/relevos/nuevo` y `/cuenta`. Complementa T31-06h (solo acceso/registro/recuperación) y T31-06w (solo páginas públicas).

**Entrega.** En el build de producción local, con sesión sintética y viewport móvil emulado de 320 × 800 px CSS, medir controles renderizados de estas rutas y el área real del `label` en casillas/radios. Para objetivos inferiores a 24 × 24 px CSS, comprobar y registrar la excepción aplicable y el espacio respecto a objetivos vecinos. Verificar el reflow del documento y el foco del control que se corrija. No activar cambios de cuenta, compartir ni borrar fichas.

**Aceptación.** Cada objetivo no inline mide al menos 24 × 24 px CSS o cumple una excepción aplicable demostrada; ningún estado crea desbordamiento horizontal. La medición identifica ruta, dimensiones y método sin equiparar el viewport emulado con un dispositivo físico. Se corrigen las cajas submínimas que no necesiten conservar su tamaño y se limita el resultado a las rutas recorridas.

**Estado actual.** Completada el 2026-12-01 sobre build de producción local derivado de `main` `6f26815`, Chromium 158 en Windows, sesión sintética, viewport móvil/táctil emulado de 320 × 800 px CSS y movimiento reducido. Se midieron 85 controles en seis rutas autenticadas y 21 en `/cuenta`, 106 en total. Los controles no inline cumplen el umbral de 24 × 24 px o son mayores; los botones de gestión de ficha miden 64,9 × 27,6 y 79,1 × 27,6 px. El campo «Nombre de esta passkey» medía 177 × 21 px; aunque estaba separado del botón siguiente (la circunferencia de 24 px centrada en el campo no lo intersectaba), se amplió a 222 × 48 px, con foco sólido de 3 px y separación de 2 px. En `/cuenta` solo quedó por debajo del umbral un enlace inline de marca, excluido por la excepción de WCAG 2.5.8 para enlaces dentro de texto. En todas las rutas `clientWidth` y `scrollWidth` fueron 320 px y `scrollX=0`. Lighthouse móvil sobre `/cuenta`: 100 en accesibilidad, mejores prácticas, SEO y navegación agéntica; 34 aprobadas, 0 fallidas. `pnpm --filter @relevame/web build` y `git diff --check` correctos; no se ejecutó suite automatizada ni se usó lector de pantalla o dispositivo físico. No se modificaron datos de cuenta ni fichas. A09 continúa parcial.

**Evidencia.** [Actualización T31-06am](../evidencia/t31/informe.md#actualizacion-t31-06am-objetivos-tactiles-autenticados).

### T31-06an · Medir contraste de texto autenticado

**Entrada.** T31-06/A09, WCAG 2.2 criterio 1.4.3 y cribados anteriores de contraste que no cubrían los estados autenticados. Rutas: `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`, `/relevos`, `/relevos/nuevo` y `/cuenta`.

**Entrega.** Inspeccionar en build de producción local, con sesión y datos sintéticos, texto DOM visible en viewport emulado de 320 × 800 y 1280 × 900 px CSS. Calcular el contraste con luminancia relativa, componer fondos opacos del ancestro en orden visual y aplicar 4,5:1 a texto normal y 3:1 a texto grande. Medir el ancho del documento para detectar scroll horizontal. Corregir todo hallazgo reproducible y repetir ambas resoluciones. No mostrar datos personales en la evidencia.

**Aceptación.** Las siete rutas cargan autenticadas en ambas resoluciones; todo texto computable supera el umbral aplicable o queda corregido, el documento no desborda horizontalmente y la evidencia registra muestra, mínimo, omisiones, entorno y limitaciones. El informe no presenta este cribado como certificación WCAG.

**Estado actual.** Hallazgo corregido en `apps/web/src/app/styles.css`: el texto de las listas del resumen usaba `#60736d` sobre `#f2f1ec` y obtenía 4,45:1. Cambiarlo a `#576b65` elevó esa combinación a 5,02:1. Tras reconstruir el build, las siete rutas quedaron sin textos bajo umbral; mínimo observado 4,97:1 en ambas resoluciones. No hubo overflow horizontal.

**Evidencia.** [Actualización T31-06an](../evidencia/t31/informe.md#actualizacion-t31-06an-contraste-de-texto-autenticado).

### T31-06ao · Contrastar controles no textuales autenticados

**Entrada.** T31-06/A09, WCAG 2.2 criterio 1.4.11, controles del espacio autenticado y cribado público de [T31-06aa](../evidencia/t31/informe.md#actualizacion-t31-06aa-contraste-de-controles-publicos). Complementa el contraste de texto autenticado de [T31-06an](../evidencia/t31/informe.md#actualizacion-t31-06an-contraste-de-texto-autenticado).

**Entrega.** En build de producción local, inspeccionar bordes, fondos y señales de estado de controles visibles en `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`, `/relevos`, `/relevos/nuevo` y `/cuenta`, con sesión sintética y viewports de 320 × 800 y 1280 × 900 px CSS. Medir combinaciones de superficie adyacente y estados visitados; aplicar 3:1 a información gráfica necesaria para identificar controles o estados. Comprobar foco visible, filtro pulsado, selección de casilla y hover representativos. Evitar envíos, publicación, cambios de cuenta y borrado.

**Aceptación.** Las combinaciones gráficas medidas alcanzan 3:1 o se corrigen y retestean; el estado actual y el foco conservan una señal distinguible; no hay overflow horizontal. Registrar rutas, tamaños, estados, método y limitaciones, sin declarar conformidad WCAG completa.

**Estado actual.** Se corrigieron cuatro combinaciones observadas en producción: `.workspace-nav a[aria-current="page"]` ahora añade una marca interna de 3 px; `.card-type-filter select`, `.card-link` y `.selection-option` usan borde `#74877f`. En el build nuevo el indicador activo contrasta 7,39:1 con su fondo; los tres bordes, 3,77:1. El foco de casilla (`#a65c13`) midió 5,00:1; el check activado (`#245548`), 7,68:1; el filtro seleccionado, 8,43:1. El borde hover existente de tarjeta midió 3,91:1. Siete rutas sin overflow en ambos viewports.

**Evidencia.** [Actualización T31-06ao](../evidencia/t31/informe.md#actualizacion-t31-06ao-contraste-no-textual-autenticado).

### T31-06ap · Verificar foco y visibilidad del espacio autenticado

**Entrada.** T31-06/A09, WCAG 2.2 criterios 2.4.7 (foco visible), 2.4.11 (foco no oculto, mínimo) y 1.4.11 (contraste no textual del indicador). Complementa los recorridos de teclado previos y el cribado de contraste autenticado de [T31-06ao](../evidencia/t31/informe.md#actualizacion-t31-06ao-contraste-no-textual-autenticado).

**Entrega.** En build de producción local, recorrer con Tab el espacio autenticado en `/inicio`, `/fichas`, `/fichas/nueva`, `/fichas/[id]`, `/relevos`, `/relevos/nuevo` y `/cuenta`, con 320 × 800 y 1280 × 900 px CSS. Comprobar el foco computado y la visibilidad de controles frente a la navegación fija inferior. Recorrer también los segmentos internos de los campos `datetime-local`, comprobar que el indicador permanece visible y que no hay desbordamiento horizontal. No enviar formularios ni alterar datos.

**Aceptación.** Cada control visitado por teclado tiene indicador visible; el indicador de foco alcanza 3:1 frente a la superficie adyacente cuando es necesario identificar el estado; ningún control queda completamente oculto detrás de la navegación fija y no hay desplazamiento horizontal en la muestra. Registrar los tamaños, rutas, hallazgos y límites sin declarar conformidad WCAG completa.

**Estado actual.** Corregido en `apps/web/src/app/styles.css` y `apps/web/src/app/relevos/wizard.tsx`: el contorno `#a65c13` de 3 px se dibuja en el `label` mediante `:focus-within`, para que el foco se mantenga visible al avanzar por los segmentos nativos de Inicio y Fin; el mismo patrón se aplica a «Ampliar hasta». En móvil se añadió `scroll-padding-bottom: 6rem` al documento que contiene la navegación fija. En Chromium, viewport emulado de 320 × 800 px, se recorrieron los segmentos de Inicio/Fin y el contorno permaneció activo; al enfocar controles no pertenecientes a la navegación en `/fichas` (12), `/fichas/[id]` (25) y `/relevos/nuevo` (9), ninguno quedó cubierto. No hubo overflow horizontal. `pnpm build` y `git diff --check` correctos. A09 permanece parcial.

**Evidencia.** [Actualización T31-06ap](../evidencia/t31/informe.md#actualizacion-t31-06ap-foco-y-visibilidad-del-espacio-autenticado).

### T31-06aq · Verificar flujos esenciales con lector de pantalla

**Entrada.** T31-06/A09 sigue parcial. El [protocolo WCAG](../auditoria/accesibilidad.md) exige verificar los anuncios reales de tecnología de apoyo; los snapshots del árbol accesible y Lighthouse no permiten inferirlos.

**Entrega.** Con una versión local identificada y datos sintéticos, recorrer la landing y su navegación, validación y errores de cuenta, ficha/relevo autenticados y la vista de destinatario antes del inicio. Usar al menos un lector de pantalla de escritorio y el navegador de referencia instalado en el entorno de revisión. Registrar sistema operativo, navegador, lector/versión, viewport, escala, modo de navegación y texto efectivamente anunciado al enfocar, recorrer, provocar errores y recibir cambios de estado. Mailpit debe capturar cualquier correo de prueba; no publicar relevos ni usar datos reales.

**Aceptación.** En cada ruta, títulos/encabezados, controles, etiquetas, instrucciones, nombres/roles/estados, mensajes de error y estados dinámicos se anuncian en orden comprensible y permiten completar o corregir el flujo sin trampas de teclado. Cada desviación incluye pasos, anuncio observado, resultado esperado y retest; no se marca «no aplica» sin justificarlo. Si el lector no está instalado o no se puede escuchar/observar su salida, registrar el bloqueo y no atribuir cumplimiento a partir del árbol de Chromium.

**Estado actual.** Bloqueada para esta sesión de revisión: Windows tiene Narrador instalado y el proceso se inició, pero la herramienta de revisión no puede inspeccionar la ventana por su nivel de integridad superior. El reintento del 2026-12-02 confirmó el límite; `@oai/sky` no pudo activar Narrador para abrir Speech Recap. Un intento posterior de activar Firefox, la ventana normal desde la que se habría enviado el atajo, devolvió el mismo error antes de enviar teclas. No se obtuvo transcripción ni salida de voz. La landing local expuso el título principal y el enlace «Saltar al contenido»; al pulsar Tab, el foco llegó a ese enlace. No se ha recorrido el resto de flujos ni se satisface la aceptación. Retomar en una sesión/equipo donde se pueda observar la salida real o con un revisor humano que registre los anuncios; no reducir protecciones de integridad para sortear este límite. [Evidencia](../evidencia/t31/informe.md#actualizacion-t31-06aq-bloqueo-de-observacion-de-narrador).

**Evidencia.** [Protocolo de accesibilidad](../auditoria/accesibilidad.md) · [Informe T31, alcance y método](../evidencia/t31/informe.md#alcance-y-metodo).

### T31-06ar · Informar el resultado del cierre de sesión de destinatario

**Entrada.** T31-06aq, [S4 · Destinatario](../specs/destinatario.md), contrato `DELETE /invitation/session` y WCAG 2.2, criterio 4.1.3.

**Entrega.** En `RecipientInvitation`, comprobar el resultado HTTP al cerrar sesión. Solo una respuesta satisfactoria retira del DOM la vista privada y muestra confirmación; un error HTTP o de red conserva la invitación y presenta un error recuperable.

**Aceptación.** El API solo devuelve éxito tras revocar la sesión y limpiar la cookie. La interfaz no informa un cierre falso: presenta éxito con `role="status"`, fallo con `role="alert"` y retira los datos privados del DOM al cerrar. La comprobación estática/CI no se presenta como verificación hablada; T31-06aq continúa bloqueada hasta observar el lector de pantalla.

**Estado.** Hecha mediante la PR [#209](https://github.com/elkangri23/pasa-el-testigo/pull/209); corrección del flujo de `RecipientInvitation` y anuncios declarativos. La observación de anuncios reales sigue pendiente.

**Evidencia.** [Actualización T31-06ar](../evidencia/t31/informe.md#actualizacion-t31-06ar-resultado-del-cierre-de-sesion-destinataria) · [protocolo A09](../auditoria/accesibilidad.md).

### T31-06as · Alinear cierre de sesión en el fallback de verificación

**Entrada.** T31-06ar y `RecipientVerification`, usado por `/invitacion` y el enlace heredado `/invitacion/[token]`.

**Entrega.** Asegurar que el camino de fallback que detecta una sesión activa solo la cierre tras una respuesta HTTP satisfactoria. Si la petición falla, conserva la sesión activa y permite reintentar; comunica los resultados con las regiones accesibles correspondientes.

**Aceptación.** Las respuestas no exitosas y los errores de red no cambian el estado de sesión. El éxito muestra `role="status"`; el fallo, `role="alert"`. La tarea no se usa para declarar conformidad hablada: T31-06aq sigue pendiente de revisión con lector de pantalla.

**Estado.** Hecha mediante la PR [#210](https://github.com/elkangri23/pasa-el-testigo/pull/210); cambio en el camino de fallback. Sin prueba manual de lector de pantalla.

**Evidencia.** [Actualización T31-06as](../evidencia/t31/informe.md#actualizacion-t31-06as-cierre-seguro-del-fallback-de-verificacion).

### T31-07a · Refrescar avisos conocidos de dependencias

**Entrada.** Hallazgo T31-07 de [auditoría de seguridad](../evidencia/t31/informe.md#hallazgos).

**Entrega.** Consultar el registro de avisos para dependencias de producción en la revisión de `main` y dejar fecha, SHA, herramienta, comando, resultado y límites en el informe T31.

**Aceptación.** El resultado se reproduce con el comando documentado, identifica exactamente la revisión y aclara que no sustituye SAST/DAST, revisión ASVS ni análisis de configuración/explotabilidad.

**Estado actual.** Comprobación hecha localmente en `e9fd78453fab5d5a57e7bb10580d2baa8077315f` y registrada en el informe. No cierra el hallazgo de revisión independiente T31-07.

**Evidencia.** [Actualización T31-07a](../evidencia/t31/informe.md#actualizacion-t31-07a-avisos-conocidos-de-dependencias): `pnpm audit --prod`, pnpm 12.16.1, «No known vulnerabilities found».

### T31-07b · Autorizar antes de procesar fotos

**Entrada.** Hallazgo T31-07 de [auditoría de seguridad](../evidencia/t31/informe.md#hallazgos), endpoint `POST /api/v1/cards/:id/photo`.

**Entrega.** Comprobar la sesión y el permiso de edición en un guard que se ejecute antes de `FileInterceptor`; limitar el multipart a un archivo, cero campos y una parte. Mantener la autorización dentro del servicio de subida para volver a comprobar el permiso antes de persistir.

**Aceptación.** El flujo de Nest ejecuta el guard antes del interceptor, el parser rechaza partes adicionales, la API compila y el recorrido integral de autorización termina correctamente. Registrar expresamente que no se ha hecho una prueba de carga concurrente. No declarar cerrada la revisión independiente de T31-07.

**Estado actual.** Completada en [PR #112](https://github.com/elkangri23/pasa-el-testigo/pull/112), merge `1441275`. `pnpm --filter @relevame/api build` y `pnpm auth:verify` terminaron correctamente con los servicios locales activos. Una subida multipart sintética sin cookie de sesión recibió HTTP 401. La primera ejecución de `auth:verify`, hecha durante el reinicio de la API, falló; la segunda finalizó correctamente. La comprobación de orden se apoya además en el ciclo de vida documentado de NestJS v12.

**Evidencia.** [Actualización T31-07b](../evidencia/t31/informe.md#actualizacion-t31-07b-autorizacion-previa-en-subida-de-fotos).

### T31-07c · Actualizar parches directos y refrescar el inventario

**Entrada.** T31-07 y la comprobación anterior de dependencias de [T31-07a](../evidencia/t31/informe.md#actualizacion-t31-07a-avisos-conocidos-de-dependencias).

**Entrega.** Consultar `pnpm outdated -r`, actualizar solo los parches directos del API que no cambien la versión mayor, y revisar el lockfile, la compilación, la verificación integral de autenticación y `pnpm audit --prod`. Registrar por separado actualizaciones mayores y avisos de obsolescencia transitiva; no introducir overrides sin comprobar compatibilidad.

**Aceptación.** Las dependencias directas de parche quedan al día; `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm auth:verify` y `pnpm audit --prod` terminan correctamente. Las dependencias mayores pendientes y las obsolescencias transitivas quedan identificadas sin presentarlas como vulnerabilidades.

**Estado actual.** Completada en la rama `chore/actualiza-parches-dependencias`. `@types/express` pasó de 5.0.3 a 5.0.6 y `nodemailer` de 10.6.1 a 10.6.2. La imagen local de API se reconstruyó desde el código actual antes de repetir la verificación, que terminó correctamente. `pnpm build`, la instalación congelada de la imagen, `pnpm auth:verify` y `pnpm audit --prod` pasaron. TypeScript 5.9.3 → 7.0.2 es una actualización mayor separada. La instalación advierte que `node-domexception@1.0.0` es una dependencia transitiva obsoleta en la cadena de Google Auth; no se fuerza un override.

**Evidencia.** [Actualización T31-07c](../evidencia/t31/informe.md#actualizacion-t31-07c-actualizacion-de-parches).

### T31-07d · Migrar el monorepo a TypeScript 6

**Entrada.** T31-07c dejó TypeScript 5.9.3 como actualización mayor pendiente. El monorepo compila API NestJS, web Next.js y contratos compartidos.

**Entrega.** Actualizar TypeScript de forma unificada en los tres paquetes, adaptar las opciones de configuración retiradas/deprecadas, mantener la API CommonJS y documentar las restricciones de compatibilidad que impidan una migración posterior.

**Aceptación.** `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm auth:verify`, `pnpm crypto:verify` y `pnpm audit --prod` terminan correctamente. README, backlog e informe T31 indican la versión; la tarea no presenta la migración como cierre de la revisión de seguridad independiente.

**Estado actual.** Completada e integrada mediante PR [#121](https://github.com/elkangri23/pasa-el-testigo/pull/121), merge `665975c`. TypeScript 6.0.3 está fijado en API, web y contratos. API mantiene CommonJS y fija `rootDir` y los tipos de Node; web declara los tipos de Node explícitamente y conserva `bundler`; contratos cambia a resolución `Node16`. TypeScript 7.0.2 no es compatible con la API programática que necesita Nest CLI 12.0.15. En TypeScript 6, la API aún usa la resolución `node10` con `ignoreDeprecations: "6.0"`: se difiere su sustitución hasta validar una combinación compatible de Nest, dependencias ESM y salida de producción.

**Evidencia.** [Actualización T31-07d](../evidencia/t31/informe.md#actualizacion-t31-07d-migracion-a-typescript-6).

### T31-07e · Auditar el árbol completo de dependencias

**Entrada.** T31-07 sigue abierto para revisión independiente. Las comprobaciones anteriores consultaron solo dependencias de producción; el monorepo también usa herramientas de desarrollo para compilar y generar la aplicación.

**Entrega.** Ejecutar `pnpm audit` sobre el lockfile completo después de la migración a TypeScript 6 y registrar fecha, revisión, versión de pnpm, resultado y límites en el informe T31.

**Aceptación.** El comando termina sin avisos conocidos o los avisos se registran con dependencias afectadas y mitigación. Dejar claro que el resultado depende de la base de avisos del registro al ejecutar y no reemplaza análisis de código, revisión ASVS, análisis dinámico o pentest independiente.

**Estado actual.** Completada en `main` `b6172afdffaf5dd4ee9618d79b2b61726b3eb37e`: `pnpm audit` con pnpm 12.16.1 informó «No known vulnerabilities found» para el árbol completo, incluidas dependencias de desarrollo. No cierra T31-07 ni certifica que el código o la configuración operativa sean seguros.

**Evidencia.** [Actualización T31-07e](../evidencia/t31/informe.md#actualizacion-t31-07e-auditoria-del-arbol-completo).

### T31-07f · Automatizar análisis estático con CodeQL

**Entrada.** Al iniciar T31-07f, el repositorio público no tenía un análisis CodeQL registrado y las alertas de Dependabot aparecían desactivadas. La cuenta de GitHub disponible permitía leer el repositorio y gestionar workflows, pero no administrar esos ajustes.

**Entrega.** Añadir un workflow de CodeQL para JavaScript y TypeScript que se ejecute en pull requests a `main`, cambios en `main`, una vez por semana y bajo petición manual. Fijar las acciones a SHA completos, conceder solo los permisos requeridos y desactivar la persistencia de credenciales de `checkout`.

**Aceptación.** El workflow es válido, no usa secretos ni construye/publica artefactos, ejecuta CodeQL con `build-mode: none` para JavaScript/TypeScript y sube SARIF solo con permiso `security-events: write`. La primera ejecución en GitHub termina correctamente y su resultado (hallazgos o ausencia de hallazgos) se registra sin presentar CodeQL como pentest, DAST, ASVS o revisión independiente. El estado de Dependabot y la limitación de permisos quedan documentados.

**Estado al completar T31-07f.** El workflow quedó integrado mediante PR [#126](https://github.com/elkangri23/pasa-el-testigo/pull/126). La ejecución de la PR y la primera ejecución en `main` terminaron correctamente; la consulta inicial de alertas fue prematura y después se registraron dos hallazgos, que se trian en T31-07g. Entonces la API confirmó que las alertas de Dependabot estaban desactivadas y la credencial disponible no permitía activarlas. Las actualizaciones de versiones semanales se configuraron y validaron aparte en T31-07h. El estado actual de alertas y protección de `main` se registra en T31-07k.

**Evidencia.** [Actualización T31-07f](../evidencia/t31/informe.md#actualizacion-t31-07f-analisis-estatico-codeql).

### T31-07g · Triage de hallazgos CodeQL iniciales

**Entrada.** Primera corrida de CodeQL integrada en `main`, que registró `js/polynomial-redos` en la validación del correo de colaboración y `js/insufficient-password-hash` en el token de desafío MFA.

**Entrega.** Sustituir la regex de validación por verificaciones lineales y acotar primero el tamaño del correo. Revisar la clasificación de SHA-256 para el token MFA con el generador, la vigencia y los intentos; conservar el esquema que corresponda a un token aleatorio y documentar por qué no es un password hash. Repetir build y verificación integral de autenticación; corregir defectos preexistentes que bloqueen el recorrido; comprobar el nuevo análisis y registrar el estado de cada alerta.

**Aceptación.** La regex vulnerable se elimina, casos válidos e inválidos (incluida una entrada de 10 000 caracteres) se comportan correctamente, `pnpm --filter @relevame/api build` y `pnpm auth:verify` pasan. El hallazgo MFA solo se marca como falso positivo si su entropía de 256 bits, caducidad de cinco minutos y límite de cinco intentos se verifican en el código; la justificación queda asociada al alert. El análisis nuevo no presenta hallazgos abiertos de código sin triage.

**Estado actual.** Completada e integrada mediante [PR #127](https://github.com/elkangri23/pasa-el-testigo/pull/127), merge `ecf52377189dae471d598d7bbfd65d6578dff724`. El patrón vulnerable se sustituyó por validación acotada y lineal. CodeQL fijó `js/polynomial-redos`; la advertencia `js/insufficient-password-hash` del token MFA se marcó como falso positivo en GitHub con la justificación registrada. `pnpm --filter @relevame/api build` y `pnpm auth:verify` pasaron contra la imagen reconstruida, incluidos seis correos inválidos (uno de 10 000 caracteres), colaboración, TOTP, subida de fotos y exportaciones PDF. La revisión encontró y corrigió importaciones CommonJS de Sharp que rompían fotos y PDF.

**Evidencia.** [Actualización T31-07g](../evidencia/t31/informe.md#actualizacion-t31-07g-triage-de-hallazgos-codeql).

### T31-07h · Programar actualizaciones de dependencias

**Entrada.** T31-07f/g: CodeQL está activo, pero al inicio de esta tarea el repositorio público tenía desactivadas las alertas de Dependabot y la conexión no tenía permiso administrativo para cambiarlas.

**Entrega.** Añadir `.github/dependabot.yml` para revisar semanalmente el workspace pnpm (ecosistema npm) y GitHub Actions. Agrupar cambios menores y de parche; mantener las versiones mayores en PR separadas. No incluir configuración Docker de producción ni credenciales.

**Aceptación.** La configuración es YAML válido, identifica el directorio raíz de cada ecosistema, limita los PR abiertos y establece calendario Europe/Madrid. Documentar la diferencia entre actualizaciones de versiones (configuradas por archivo) y alertas/PR de seguridad (ajuste independiente de GitHub), además de comprobar la compatibilidad del lockfile pnpm con el grafo de dependencias. Tras integrar en la rama predeterminada, observar y registrar el primer ciclo o indicar explícitamente que aún no ha ocurrido. No afirmar que las alertas estén activas sin comprobarlo en GitHub.

**Estado actual.** Integrada en `main` mediante PR [#130](https://github.com/elkangri23/pasa-el-testigo/pull/130), merge `2faa01d`. Los ciclos iniciales de npm/pnpm y GitHub Actions finalizaron correctamente. Dependabot abrió la PR mayor [#131](https://github.com/elkangri23/pasa-el-testigo/pull/131) de TypeScript 7. Se reprodujo el fallo de `pnpm build` en Nest CLI, por lo que la PR se cerró y T31-07i añade compilación automática en PR. El archivo por sí solo no habilita alertas de seguridad; el estado del repositorio se actualizó después en T31-07k. El lockfile está escrito en dos documentos YAML; GitHub documenta que el dependency graph no detecta dependencias en este formato, aunque no impidió el ciclo de actualización de versiones. Estudiar una alternativa sin afectar `pnpm install --frozen-lockfile`.

**Evidencia.** [Actualización T31-07h](../evidencia/t31/informe.md#actualizacion-t31-07h-actualizaciones-programadas-dependabot).

### T31-07i · Validar compilación en cada PR

**Entrada.** T31-07h y revisión de la actualización mayor generada por Dependabot: la PR [#131](https://github.com/elkangri23/pasa-el-testigo/pull/131) pasó CodeQL, pero el repositorio no ejecuta compilación automática en PR; `pnpm build` reveló una incompatibilidad de TypeScript 7 con Nest CLI.

**Entrega.** Añadir un workflow que se ejecute en PR hacia `main`, push a `main` y bajo petición manual. Fijar checkout y Node setup a SHA completos, preparar Node 24 y pnpm 12.16.1, instalar con lockfile congelado y compilar contratos, web y API. No usar secretos ni permisos de escritura.

**Aceptación.** En GitHub debe ejecutarse un check de compilación en cada PR dirigida a `main` y en cada push a `main`, y debe terminar correctamente para el código vigente. El pipeline debe fallar ante una incompatibilidad como TypeScript 7, limitar permisos a lectura, deshabilitar persistencia de credenciales de checkout y registrar resultados sin afirmar que compilar equivale a pasar pruebas funcionales. Marcar el check como requisito de protección de rama depende de permisos administrativos y queda fuera de esta tarjeta.

**Estado al completar T31-07i.** Integrado mediante PR [#133](https://github.com/elkangri23/pasa-el-testigo/pull/133), merge `e66ccfb`. El check pasó en la PR y volvió a pasar en `main`. En ese momento aún no era obligatorio; quedó requerido posteriormente por T31-07k.

**Evidencia.** [Actualización T31-07i](../evidencia/t31/informe.md#actualizacion-t31-07i-validacion-de-compilacion-en-pr).

### T31-07j · Auditar dependencias en CI

**Entrada.** Al iniciar T31-07j, Dependabot programaba actualizaciones de versión, pero sus alertas de seguridad no estaban habilitadas; el dependency graph tampoco extraía el lockfile pnpm 12 de dos documentos.

**Entrega.** Añadir `pnpm audit` al workflow de calidad para cada PR hacia `main`, cada push a `main`, petición manual y ejecución semanal. Conservar pnpm 12.16.1 y el lockfile congelado del job; no aplicar cambios automáticos ni ignorar avisos sin una justificación registrada.

**Aceptación.** El audit inspecciona el árbol de producción y desarrollo, termina con cero vulnerabilidades conocidas o falla el check y muestra el aviso que requiere triage. Registrar que depende del registro consultado, no sustituye CodeQL/revisión independiente y no crea PR de remediación. No requiere secretos ni permisos de escritura.

**Estado actual.** Integrada mediante PR [#135](https://github.com/elkangri23/pasa-el-testigo/pull/135), merge `fa88e4a`. El workflow pasó en la PR y volvió a pasar en `main`, incluida la auditoría sin vulnerabilidades conocidas.

**Evidencia.** [Actualización T31-07j](../evidencia/t31/informe.md#actualizacion-t31-07j-auditoria-automatizada-de-dependencias).

### T31-07k · Activar alertas y exigir checks de seguridad en `main`

**Entrada.** T31-07f–j. CodeQL, build y audit ya se ejecutan en GitHub, pero las alertas de Dependabot y sus actualizaciones de seguridad estaban deshabilitadas y `main` no exigía checks aprobados.

**Entrega.** Activar las alertas de vulnerabilidades y las actualizaciones de seguridad de Dependabot; proteger `main` para requerir CodeQL y la instalación/build congelados antes de integrar, sin permitir force-push ni borrado de la rama.

**Aceptación.** La API de GitHub confirma ambas funciones de Dependabot habilitadas; la protección de `main` aplica estrictamente los checks con sus nombres reales, también a administradores; una PR integrada posterior pasa ambos checks. Registrar las reglas configuradas y no declarar revisión de código humano, DAST, pentest o conformidad por este cambio.

**Estado actual.** Completada el 2026-12-01. La API confirmó `vulnerability-alerts: enabled`, `automated-security-fixes: enabled` y protección estricta de `main` con los checks `Analizar JavaScript y TypeScript` y `Instalar y compilar el monorepo`; no se permite force-push ni borrado y la regla aplica a administradores. La PR [#137](https://github.com/elkangri23/pasa-el-testigo/pull/137) pasó CodeQL [run #46671679316](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46671679316) y compilación más audit [run #46671679278](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46671679278) antes de integrarse; las ejecuciones en `main` tras la integración también pasaron (CodeQL [run #46672012344](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46672012344), build y audit [run #46672012410](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46672012410)). Las alertas no sustituyen triage ni revisión independiente; la protección no exige aprobación humana.

**Evidencia.** [Actualización T31-07k](../evidencia/t31/informe.md#actualizacion-t31-07k-alertas-y-checks-obligatorios).

### T31-07l · Restaurar cobertura del grafo para pnpm 12

**Entrada.** T31-07h–k. El repositorio tiene Dependabot alerts/security updates habilitados, pero GitHub documenta que su dependency graph no detecta las dependencias de `pnpm-lock.yaml` cuando este contiene dos documentos YAML, formato que pnpm 12 genera al fijar su versión. La ausencia actual de alertas no demuestra que los paquetes estén libres de vulnerabilidades.

**Entrega.** Enviar a GitHub una instantánea del grafo npm leída por pnpm desde el lockfile (incluidos paquetes transitivos y relaciones). El conversor consume la salida JSON oficial de `pnpm ls --lockfile-only`, sin interpretar YAML. Conservar la fijación de pnpm 12.16.1, la instalación congelada y `pnpm audit`; mantener `contents: write` en un job de publicación aislado y exponer `GITHUB_TOKEN` solo en el paso de envío. No incluir tokens estáticos ni cambiar el lockfile a una forma que deje de validar la versión de pnpm.

**Aceptación.** El grafo publicado coincide con las dependencias directas y transitivas del lockfile, incluidos alias, paquetes con peers y dependencias de desarrollo; los casos no representables fallan explícitamente o quedan documentados, nunca se omiten en silencio. La generación se prueba contra fixtures de uno y dos documentos y contra el lockfile real. La integración ocurre solo tras `main` protegido o con un flujo seguro equivalente; la API confirma la instantánea del SHA vigente, y la vista de GitHub muestra el manifiesto y paquetes esperados. `pnpm install --frozen-lockfile`, build y `pnpm audit` siguen pasando. Documentar las limitaciones de alertas/PR de seguridad para dependencias transitivas enviadas manualmente.

**Estado actual.** Completada mediante PR [#141](https://github.com/elkangri23/pasa-el-testigo/pull/141) y seguimiento [#142](https://github.com/elkangri23/pasa-el-testigo/pull/142), merges `e634c22` y `7d4a753`. El workflow [#46682404107](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46682404107) publicó el SHA `7d4a7533e3967d131200ac74541c62212a15428a`; GitHub aceptó 320 paquetes y la consulta GraphQL devolvió el manifiesto `pnpm-lock.yaml` con `parseable: true` y `dependenciesCount: 320`. También aparecen versiones esperadas de `next`, `react`, `@nestjs/core` y `typescript` en el SBOM. La inspección de logs confirmó que no aparece `pkg:npm/`; el token quedó enmascarado. La prueba de PR #142 pasó con build, audit, CodeQL y análisis.

El workflow solo corre en `main`; genera/valida en un job de solo lectura y limita `contents: write` a un segundo job sin checkout ni dependencias, que inyecta `GITHUB_TOKEN` únicamente al paso de envío. El snapshot se transfiere como artefacto temporal con retención de un día. Las pruebas cubren lockfiles de uno y dos documentos, alias, peers, dependencias transitivas y el archivo de transferencia. `pnpm install --frozen-lockfile`, `pnpm build` y `pnpm audit` pasan. GitHub documenta que las dependencias enviadas reciben alertas y actualizaciones de seguridad para avisos conocidos; para transitivas, Dependabot puede abrir una PR para actualizar la dependencia padre cuando exista una actualización. El audit pnpm sigue como control independiente. No se declaran vulnerabilidades ausentes para el futuro ni se sustituye la revisión de seguridad independiente de T31.

**Evidencia.** [Actualización T31-07l](../evidencia/t31/informe.md#actualizacion-t31-07l-grafo-de-dependencias-pnpm-12) · [documentación GitHub sobre dependencia enviada y alertas](https://docs.github.com/en/rest/dependency-graph/dependency-submission) · [formato pnpm multi-documento](https://github.com/pnpm/pnpm/blob/main/pnpm/docs/lockfile.md).

### T31-07m · Limitar el reenvío de códigos de registro

**Entrada.** Revisión estática interna T31-07: cada solicitud de registro sustituía el reto vigente y enviaba un nuevo correo, sin una espera por dirección. Los retos ya guardan `sent_at`; el envío repetido podía generar correo no deseado e invalidar códigos recién solicitados.

**Entrega.** Aplicar una espera mínima de 60 segundos por correo usando `sent_at` persistido y una operación atómica en PostgreSQL. Mantener el mismo mensaje genérico, no enviar correo cuando el reto esté dentro de la espera, devolver el identificador del reto vigente no caducado para que el código recibido siga siendo verificable y conservar los límites de intentos y caducidad.

**Aceptación.** Una solicitud inicial o posterior a 60 segundos guarda el reto y puede enviar un correo; las solicitudes dentro de la ventana no reemplazan el reto ni envían correo y conservan el identificador de un reto aún vigente. La concurrencia no permite saltarse el límite. La respuesta no revela si existe una cuenta ni si el correo está limitado. La implementación no añade credenciales ni datos de producción.

**Estado.** Completada mediante PR [#185](https://github.com/elkangri23/pasa-el-testigo/pull/185), merge `80923d7`. Build, CodeQL y GitGuardian pasaron en CI. No se ejecutó suite local. No sustituye rate limiting por IP, controles del proveedor de correo ni revisión independiente; T31-07 permanece abierto.

**Evidencia.** [Actualización T31-07m](../evidencia/t31/informe.md#actualizacion-t31-07m-espera-para-reenvio-de-registro).

### T31-07n · Conservar el límite si falla SMTP durante el registro

**Entrada.** T31-07m y [ADR-009](../adr/009-registro-y-sesion.md). El bloque de error de SMTP eliminaba el desafío que acababa de guardar; eso también borraba `sent_at` y permitía solicitar otro mensaje sin esperar.

**Entrega.** Conservar el desafío y su marca temporal cuando el transporte de correo falla. Alinear la spec de cuenta, el contrato de `POST /accounts` y [ADR-023](../adr/023-espera-reenvio-registro.md). El usuario mantiene el mensaje genérico y puede volver a solicitar el código después de 60 segundos.

**Aceptación.** El manejo de error no elimina ni modifica `sent_at`; una solicitud durante la espera no envía correo ni reemplaza el desafío; la compilación y los checks obligatorios de CI pasan. Registrar que esto no verifica entrega SMTP ni añade límites por IP. No ejecutar pruebas contra proveedores reales.

**Estado.** Completada mediante PR [#188](https://github.com/elkangri23/pasa-el-testigo/pull/188), merge `6ab9541`. Build, análisis, CodeQL y GitGuardian pasaron en CI. No se ejecutó suite local; no se ejercitó un proveedor SMTP real.

**Evidencia.** [Actualización T31-07n](../evidencia/t31/informe.md#actualizacion-t31-07n-conservar-la-espera-ante-fallos-smtp).

### T31-07o · Revisar límites de correo ante errores SMTP

**Entrada.** T31-07m/n, [ADR-008](../adr/008-avisos.md), [ADR-017](../adr/017-recuperacion-y-sesiones.md), [ADR-020](../adr/020-denuncias-bloqueo-y-limites.md) y los flujos de registro, recuperación, cambio de correo y verificación de invitaciones.

**Entrega.** Inspeccionar qué estado persiste si falla el envío SMTP en cada flujo con límite de reintentos. Confirmar que no se borran marcas que permitan saltarse el cooldown, documentar si los desafíos afectados siguen siendo verificables y revisar que los registros de error no incluyan correo, enlace, código, token ni credenciales.

**Aceptación.** Registrar por flujo qué marca/cupo persiste, qué pasa con el desafío si el transporte falla y qué respuesta recibe el cliente. Corregir cualquier bypass reproducible. Separar revisión estática del ensayo con un proveedor SMTP real. No incluir direcciones reales, enlaces, tokens o contenido de mensajes.

**Estado.** Completada mediante PR [#190](https://github.com/elkangri23/pasa-el-testigo/pull/190), merge `2d43e3e`. La revisión estática interna no encontró bypasses adicionales en recuperación de contraseña, cambio de correo o verificación de invitaciones. Build, análisis, CodeQL y GitGuardian pasaron en CI. T31-07 sigue abierto para revisión independiente, pruebas dinámicas y validación operativa.

**Evidencia.** [Actualización T31-07o](../evidencia/t31/informe.md#actualizacion-t31-07o-revision-estatica-de-fallos-smtp).

### T31-07p · Preparar el encargo de revisión independiente

**Entrada.** T31-07 y los hallazgos/evidencias del [informe T31](../evidencia/t31/informe.md), [ASVS 5.0](../auditoria/plan.md), el [índice de especificaciones](../README.md), ADR y la política del repositorio.

**Entrega.** Preparar un paquete que permita cotizar, autorizar y ejecutar una revisión independiente de una candidata identificada, sin exponer credenciales ni datos de personas. Definir superficie de código, preparación de entorno sintético, límites de pruebas dinámicas, revisión de despliegue, formato del informe y condiciones de retest.

**Aceptación.** El encargo distingue revisión de código y despliegue real; exige SHA, edición/nivel ASVS justificado, independencia declarada, alcance, exclusiones, datos de prueba, canal privado, hallazgos reproducibles y retest. Prohíbe pruebas destructivas o sobre producción sin autorización separada. No inventa revisor, candidata, entorno ni resultado.

**Estado.** Completada mediante PR [#192](https://github.com/elkangri23/pasa-el-testigo/pull/192), merge `0fd6794`. Paquete preparado y enlazado desde el plan de auditoría; build, análisis, CodeQL y GitGuardian pasaron en CI. T31-07 continúa abierta hasta identificar revisor/candidata y ejecutar la revisión independiente.

**Evidencia.** [Encargo](../auditoria/revision-independiente-seguridad.md) · [plan de auditoría](../auditoria/plan.md).

### T31-07q · Evitar exponer tokens de cuenta en el GET inicial

**Entrada.** T31-07, [ADR-017](../adr/017-recuperacion-y-sesiones.md), rutas de recuperación y confirmación de correo.

**Entrega.** Mover los tokens portadores de los enlaces de recuperación de contraseña y confirmación de correo desde la query al fragmento. Limpiar la barra antes de enviarlos en el cuerpo del endpoint de finalización y evitar caché/indexación de ambas páginas.

**Aceptación.** Los correos usan `#token=...`; el navegador obtiene el secreto del fragmento y limpia la URL antes del POST; el token no está en la primera petición HTTP ni en `Referer`; las páginas responden con `private, no-store` y `noindex, nofollow`; las APIs continúan usando `no-store`. Mantener caducidad, uso único, MFA y revocación de sesiones. No poner tokens reales en capturas/logs.

**Estado.** Hecha; PR [#194](https://github.com/elkangri23/pasa-el-testigo/pull/194), merge `10de4c5`. Compilación, análisis de JavaScript/TypeScript, CodeQL y GitGuardian pasaron en CI. No se ejecutó suite local. El cambio no valida logs de proxy reales ni buzones de producción.

**Evidencia.** [Actualización T31-07q](../evidencia/t31/informe.md#actualizacion-t31-07q-tokens-de-recuperacion-fuera-del-get) · [ADR-024](../adr/024-tokens-fragmento-enlaces-cuenta.md).

### T31-07r · Sincronizar el encargo de revisión independiente

**Entrada.** T31-07p, T31-07q, [T31-04a](#t31-04a-alinear-la-primera-capa-de-privacidad-con-el-software) y el estado integrado de `main`.

**Entrega.** Añadir al encargo de seguridad los cambios recientes de transporte de tokens y transparencia de privacidad, enlazar sus PR y controles CI, y registrar una referencia SHA de código integrada para facilitar la cotización.

**Aceptación.** La referencia se etiqueta como base informativa, no como candidata aprobada. El encargo mantiene pendiente que el responsable y el revisor acuerden SHA/candidata, alcance ASVS, fecha y entorno. No afirma que la revisión haya comenzado ni que los hallazgos estén cerrados.

**Estado.** Hecha; PR [#199](https://github.com/elkangri23/pasa-el-testigo/pull/199), merge `3d073ea`. Compilación, análisis, CodeQL y GitGuardian pasaron en CI. No se ejecutó suite local ni revisión independiente.

**Evidencia.** [Actualización T31-07r](../evidencia/t31/informe.md#actualizacion-t31-07r-encargo-independiente-actualizado) · [encargo](../auditoria/revision-independiente-seguridad.md).

### T31-07s · Precisar el límite por IP en el encargo de auditoría

**Entrada.** T31-07m/n/o, T31-07r, [ADR-021](../adr/021-limites-en-proxy-de-borde.md), perfil local T30 y [encargo de revisión independiente](../auditoria/revision-independiente-seguridad.md).

**Entrega.** Diferenciar el cooldown por correo de aplicación, el límite por IP del proxy local de ensayo y la validación aún pendiente del despliegue real. Dar a la persona revisora una secuencia segura para verificar la clave de origen, la falsificación de XFF, el `429`, las rutas que podrían evitar el proxy y, si existe, la confianza en CDN/balanceador.

**Aceptación.** Las referencias de código/evidencia no afirman que falte el ejemplo local ni que el despliegue real esté protegido. El procedimiento usa datos sintéticos, requiere autorización y no presupone una topología. El acta de salida conserva el bloqueo de validación operativa. No se toca configuración de producción ni se ejecutan pruebas de red.

**Estado.** Hecha mediante la PR [#208](https://github.com/elkangri23/pasa-el-testigo/pull/208); cambio documental. No ejecuta la revisión independiente ni valida la instancia real.

**Evidencia.** [Actualización T31-07s](../evidencia/t31/informe.md#actualizacion-t31-07s-alcance-del-limite-por-ip) · [encargo](../auditoria/revision-independiente-seguridad.md) · [ADR-021](../adr/021-limites-en-proxy-de-borde.md).

### T31-07t · Revisar respuestas HTTP de acciones sensibles de cuenta

**Entrada.** T31-07s, [S1 · Cuentas](../specs/cuentas.md), [S4 · Destinatario](../specs/destinatario.md), contrato de API y componente `apps/web/src/app/cuenta/page.tsx`.

**Entrega.** Revisar estáticamente cierre/revocación de sesiones, métodos de autenticación, segundo factor, cambio de correo/contraseña, cierre y supresión de cuenta. Confirmar que el cliente evalúa el estado HTTP antes de mostrar éxito, actualizar estado local o redirigir y que los mensajes no revelan detalles internos.

**Aceptación.** Registrar operaciones y rutas cubiertas, resultado por familia, SHA, método y límites. Corregir cualquier transición que anuncie éxito ante HTTP no exitoso. Separar errores del endpoint de errores al refrescar la vista; no presentar revisión estática como DAST, pentest o revisión independiente.

**Estado.** Hecha mediante la PR [#211](https://github.com/elkangri23/pasa-el-testigo/pull/211); revisión estática sin defectos en las transiciones HTTP cubiertas. No equivale a prueba dinámica ni cierra T31-07.

**Evidencia.** [Actualización T31-07t](../evidencia/t31/informe.md#actualizacion-t31-07t-respuestas-http-en-operaciones-sensibles-de-cuenta).

### T31-07u · Refrescar la referencia del encargo independiente

**Entrada.** T31-07r/s/t y el estado integrado de `main`; [encargo de revisión independiente](../auditoria/revision-independiente-seguridad.md).

**Entrega.** Actualizar la referencia SHA informativa del encargo y añadir los cambios de frontera por IP, cierre de sesión destinataria y revisión estática de cuenta. Mantener el histórico de la referencia anterior y distinguir claramente el baseline informativo de la candidata que debe acordarse con la persona revisora.

**Aceptación.** El SHA actual se comprueba en `main`; la referencia no se presenta como candidata, autorización de pruebas ni informe. Los enlaces a PR reflejan el alcance y las limitaciones reales. La persona responsable y el revisor siguen debiendo completar candidata, fecha, ASVS, entorno y autorización. No se ejecutan pruebas sobre una instancia ni se declara cerrada T31-07.

**Estado.** Hecha mediante la PR [#212](https://github.com/elkangri23/pasa-el-testigo/pull/212); actualización documental. No ejecuta la revisión independiente.

**Evidencia.** [Actualización T31-07u](../evidencia/t31/informe.md#actualizacion-t31-07u-baseline-del-encargo-independiente) · [encargo](../auditoria/revision-independiente-seguridad.md) · [acta T33](../evidencia/t33/acta.md).

### T31-07v · Corregir el aviso transitivo de minimatch

**Entrada.** T31-07a, T31-07u, el `pnpm audit` de la rama `main` y el aviso [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w).

**Entrega.** Sustituir solo la dependencia vulnerable `minimatch@11.0.9` que llega por `@nestjs/cli` por la versión corregida `11.0.10`, usando el mecanismo de override del workspace. Mantener el lockfile reproducible y evitar cambios no relacionados.

**Aceptación.** `pnpm install --frozen-lockfile` completa; `pnpm why minimatch` muestra la versión corregida bajo Nest CLI; `pnpm audit` no informa vulnerabilidades conocidas; pasan la prueba existente `pnpm test:dependency-graph` y `pnpm build`. La evidencia identifica que la dependencia es de desarrollo y mantiene abierta la revisión independiente T31-07.

**Estado.** Hecha mediante la PR [#217](https://github.com/elkangri23/pasa-el-testigo/pull/217), merge `8f48286`. Instalación congelada, `pnpm audit`, prueba de grafo (7/7) y build pasaron localmente; compilación, análisis CodeQL, CodeQL y GitGuardian pasaron en CI.

**Evidencia.** [Actualización T31-07v](../evidencia/t31/informe.md#actualizacion-t31-07v-corregir-aviso-transitivo-de-minimatch) · [aviso GHSA](https://github.com/advisories/GHSA-3924-r96c-gp9w).

### T31-07w · Activar escaneo de secretos y protección de push

**Entrada.** Repositorio público, regla prioritaria de credenciales de [AGENTS.md](../../AGENTS.md) y controles de seguridad T31-07.

**Entrega.** Habilitar el escaneo de secretos de GitHub y push protection en el repositorio. Mantener el escaneo de patrones genéricos desactivado; no ampliar funciones que puedan requerir un producto o coste adicional.

**Aceptación.** La configuración del repositorio informa `secret_scanning=enabled` y `secret_scanning_push_protection=enabled`. La consulta de alertas abiertas no devuelve hallazgos en el momento registrado. La evidencia distingue ese resultado puntual de una validación independiente de todo el historial; no se incluyen valores de secretos.

**Estado.** Hecha el 2026-12-12 mediante la configuración administrativa del repositorio. La API confirma ambos controles activos; las consultas devolvieron cero alertas abiertas de secretos, CodeQL y Dependabot. La revisión de alertas es una observación puntual y no acredita que haya concluido un escaneo integral del historial.

**Evidencia.** [Actualización T31-07w](../evidencia/t31/informe.md#actualizacion-t31-07w-escaneo-de-secretos-y-proteccion-de-push) · [configuración de seguridad de GitHub](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-security-and-analysis-settings-for-your-repository).

### T31-10 · Auditar tokens de invitación y acceso a datos de salud

**Entrada.** T31-07 y T31-05; [ADR-004](../adr/004-claves.md), [ADR-007](../adr/007-verificacion.md), [ADR-008](../adr/008-avisos.md), [ADR-022](../adr/022-token-invitacion-fragmento.md); flujo de publicación, verificación y consulta de [destinatario](../specs/destinatario.md).

**Entrega.** Seguir datos de salud y tokens desde almacenamiento hasta proyección al destinatario. Revisar cifrado y contexto, generación/almacenamiento de tokens, verificación del correo, límites de intentos, cookies, logs, caché y exposición de URL. Retirar hallazgos de exposición evitable sin debilitar compatibilidad de enlaces activos.

**Aceptación.** Enlaces nuevos llevan token en fragmento de URL, el navegador lo limpia antes de solicitar el código y se verifica el flujo integral; URL SSR antiguas no se indexan ni almacenan en caché; el API no refleja tokens/códigos en respuesta; `auth:verify` y `crypto:verify` funcionan con datos sintéticos. El informe separa fuga de base de datos, compromiso de host, fuga de enlace y riesgos del proveedor; nunca declara cifrado de extremo a extremo. Registrar límites que dependen de la instancia real.

**Estado actual.** Criterio de aplicación completado en la rama `audit/tokens-datos-salud`, PR [#117](https://github.com/elkangri23/pasa-el-testigo/pull/117). `pnpm build`, `pnpm auth:verify` y `pnpm crypto:verify` finalizaron correctamente con servicios y datos efímeros. Chromium verificó fragmento nuevo, limpieza de barra para enlaces nuevos y antiguos, y respuesta con cabeceras `private, no-store`, `noindex, nofollow` y `no-referrer`. Los logs, TLS y custodia de claves del VPS real continúan como bloqueos operativos de T31-04/T31-05/T33.

**Evidencia.** [Actualización T31-10](../evidencia/t31/informe.md#actualizacion-t31-10-proteger-tokens-de-invitacion-y-datos-de-salud).

### T31-10a · Precisar vigencia y exposición de enlaces heredados

**Entrada.** T31-10, [ADR-022](../adr/022-token-invitacion-fragmento.md), [spec de destinatario](../specs/destinatario.md) e implementación de `requestChallenge`, `verify` y autorización de sesión de invitación.

**Entrega.** Documentar por separado la autorización del token y la exposición de transporte de la URL heredada. Explicitar las condiciones comprobadas por el API (invitación no revocada, relevo publicado y `ends_at` futuro), el efecto de expiración/cierre/revocación sobre las sesiones y el hecho de que la primera petición HTTP a `/invitacion/{token}` aún lleva el token.

**Aceptación.** Las especificaciones y ADR distinguen el rechazo de uso vencido/revocado del posible registro del token en el primer GET; no afirman que no existan enlaces antiguos ni que sus URL estén ausentes de logs reales. Se conserva la compatibilidad hasta una decisión respaldada por inventario/evidencia. La tarea no inspecciona bases de datos, correo, proxy ni APM reales y no cambia el comportamiento de ejecución.

**Estado.** Hecha; PR [#201](https://github.com/elkangri23/pasa-el-testigo/pull/201), merge `07fbd14`. Build, análisis de JavaScript/TypeScript, CodeQL y GitGuardian pasaron en CI. `git diff --check` fue correcto; no se ejecutó suite local. La comprobación de código es estática y no sustituye la verificación de una instancia desplegada.

**Evidencia.** [Actualización T31-10a](../evidencia/t31/informe.md#actualizacion-t31-10a-vigencia-y-exposicion-de-enlaces-heredados).

<a id="t32"></a>
## T32 · Medir rendimiento y capacidad

**Entrada.** [T30](../entrega/tareas-h4.md#t30). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §7, 10, 12](../../Pasa_el_Testigo_Especificacion.md) · [CU03](../producto/casos-de-uso.md#cu03) · [CU05](../producto/casos-de-uso.md#cu05) · [CU06](../producto/casos-de-uso.md#cu06).

**Lectura específica.** [Protocolo de rendimiento](../auditoria/rendimiento.md) · [Plantilla de informe](../auditoria/plantilla-informe.md).

**Entrega.** Ejecutar el protocolo de rendimiento en el entorno declarado. Medir por ruta y perfil, investigar desviaciones y repetir con la misma carga.

**Aceptación.** Las tres repeticiones tienen métricas por operación, volumen, errores, saturación y dictamen frente al objetivo propuesto.

**Evidencia.** Informe de rendimiento y tablas agregadas.

**Bloqueo vigente.** La [PR #59](https://github.com/elkangri23/pasa-el-testigo/pull/59) contiene el ensayo local y una ficha de entorno, pero queda pendiente acordar una instancia representativa. T32-05a revalidó el 2026-12-12 las [tarifas oficiales](../evidencia/t32/opciones-entorno.md): Scaleway Dedibox VPS PRO-2-M cuesta 17,49 €/mes antes de impuestos; la promoción previa venció el 2026-12-07. OVHcloud VPS-2 cuesta 7,21 € + IVA o 8,72 € IVA incluido. La comparativa propone Scaleway Madrid como referencia para decidir, no como compra aprobada: la página pública no confirma la disponibilidad del PRO-2-M en esa región y la oferta de OVHcloud no identifica la ciudad concreta. T32-06 añade una línea base de subida autorizada en Docker local, que no se considera entorno representativo. Para Scaleway, la [guía oficial](https://www.scaleway.com/en/docs/dedibox-vps/how-to/create-vps/) indica que la selección de oferta y región se realiza en la consola con una cuenta y método de pago; la persona responsable debe comprobar disponibilidad, impuestos y coste en el resumen y detenerse sin confirmar el pedido. Si elige OVHcloud, debe confirmar la ciudad, precio final y condiciones del VPS configurado antes de contratar. Para cualquiera, tiene que registrar el plan, vCPU, RAM, almacenamiento, región, topología de API/base de datos/proxy, cuotas y coste final en la [ficha de entorno](../evidencia/t32/plantilla-entorno-representativo.md). No se debe inferir representatividad a partir de Docker local ni incluir credenciales en la ficha pública.

### T32-04 · Evitar consultas repetidas al autorizar fotos

**Entrada.** T31-07b y mediciones de fotos de [T32](../evidencia/t32/informe.md#actualizacion-t32-04-consultas-repetidas-en-subida-de-fotos).

**Entrega.** Reutilizar la identidad autenticada por el guard previo al parser, conservar el control transaccional de permiso justo antes de persistir y evitar repetir consultas de sesión/edición entre el parser y el procesado de la foto.

**Aceptación.** Las peticiones anónimas siguen rechazándose antes de parsear; el servicio sigue comprobando el permiso vigente dentro de la transacción; la API compila y el recorrido integral de autorización/fotos pasa. Registrar el número de consultas de autorización removidas como análisis estático, sin atribuir porcentaje ni latencia no medidos.

**Estado actual.** Completada en [PR #114](https://github.com/elkangri23/pasa-el-testigo/pull/114), merge `b7f485b`. Se conservan las comprobaciones del guard y del bloqueo transaccional. `pnpm --filter @relevame/api build` y `pnpm auth:verify` finalizaron correctamente. La ejecución local no sustituye las tres corridas de rendimiento en un VPS representativo requeridas por T32.

**Evidencia.** [Actualización T32-04](../evidencia/t32/informe.md#actualizacion-t32-04-consultas-repetidas-en-subida-de-fotos).

### T32-05 · Revalidar costes y disponibilidad del entorno

**Entrada.** T32-02, la [comparativa de planes](../evidencia/t32/opciones-entorno.md) y el bloqueo de entorno representativo.

**Entrega.** Consultar las páginas oficiales vigentes de al menos las dos opciones comparadas. Registrar especificación, precio base, impuestos, descuentos con vencimiento y ubicación publicada; separar la disponibilidad general de un proveedor de la disponibilidad del modelo concreto por región. No iniciar sesión, contratar ni guardar datos de cuenta.

**Aceptación.** Las cifras incluyen fecha y fuente primaria, los importes dejan clara su base fiscal y las promociones no se usan como presupuesto recurrente. La recomendación conserva el estado de propuesta si el pedido/ubicación exactos no son verificables; no se compran servicios ni se incluyen secretos.

**Estado actual.** Revalidado el 2026-12-12 en [T32-05a](../evidencia/t32/informe.md#actualizacion-t32-05a-refrescar-tarifas-vigentes). Scaleway publica Dedibox VPS PRO-2-M (4 vCPU, 8 GB, 125 GB NVMe, 500 Mbit/s) a 17,49 €/mes antes de impuestos; la campaña anterior de 13,99 €/mes terminó el 7 de diciembre de 2026. La página lista Madrid, pero no confirma públicamente la disponibilidad de ese modelo exacto en esa región. La [guía oficial de pedido](https://www.scaleway.com/en/docs/dedibox-vps/how-to/create-vps/) requiere cuenta con sesión y método de pago para elegir oferta y región; la comprobación queda para la persona responsable y debe detenerse antes de confirmar el pedido. OVHcloud publica VPS-2 (4 vCores, 8 GB, 75 GB NVMe) a 7,21 €/mes + IVA o 8,72 €/mes con IVA; la página España no identifica la ciudad del pedido concreto. No se inició sesión ni contrató nada; T32-02 sigue bloqueada hasta que la persona responsable elija plan, confirme disponibilidad/región y topología, y acepte el coste final.

**Evidencia.** [Comparativa de entorno](../evidencia/t32/opciones-entorno.md) · [Informe T32-05](../evidencia/t32/informe.md#actualizacion-t32-05-revalidar-costes-y-disponibilidad) · [revalidación T32-05a](../evidencia/t32/informe.md#actualizacion-t32-05a-refrescar-tarifas-vigentes).

### T32-06 · Medir la subida autorizada de fotos tras T32-04

**Entrada.** T32-04, el benchmark sintético [user-flow-bench.mjs](../../scripts/performance/user-flow-bench.mjs) y la falta de mediciones posteriores al cambio de autorización.

**Entrega.** Ejecutar la matriz de JPEG, PNG y WebP para 100 KiB, 1 MiB, 4 MiB y el máximo permitido menos 1 KiB, con tres repeticiones por combinación. Medir subida autenticada y descarga autorizada. Probar también el rechazo de un archivo por encima del límite. Usar cuentas e imágenes sintéticas y un almacenamiento de fotos aislado del desarrollo habitual.

**Aceptación.** Las 36 subidas responden 201, sus descargas autorizadas 200 y la muestra de tamaño excesivo 413. Registrar medianas y rangos por combinación, configuración y límites del ensayo. Declarar los resultados como línea base local, sin p95 ni afirmaciones de producción cuando no haya suficientes muestras o entorno representativo. Mantener T32-02 bloqueada hasta medir en infraestructura seleccionada.

**Estado actual.** Muestra local realizada sobre la revisión `5823a91` en un proyecto Compose aislado: 36 subidas sintéticas autenticadas, 36 lecturas autorizadas y un rechazo por tamaño; tres muestras por cada formato/tamaño. Las imágenes de laboratorio son muy compresibles; no se midieron CPU/memoria del servidor con una serie temporal. La evidencia no sustituye la medición del VPS ni desbloquea T32-02.

**Evidencia.** [Actualización T32-06](../evidencia/t32/informe.md#actualizacion-t32-06-subida-autorizada-de-fotos-en-laboratorio-local).

<a id="t33"></a>
## T33 · Resolver salida de la v1

**Entrada.** [T31](../entrega/tareas-h4.md#t31), [T32](../entrega/tareas-h4.md#t32). [Spec de trabajo](../specs/experiencia.md) · [v1.2 §2, 9–17](../../Pasa_el_Testigo_Especificacion.md) · [CU19](../producto/casos-de-uso.md#cu19) · [CU21](../producto/casos-de-uso.md#cu21).

**Lectura específica.** [Trazabilidad](../entrega/trazabilidad.md) · [Plantilla de informe](../auditoria/plantilla-informe.md).

**Entrega.** Cruzar criterios §14 con evidencias, revisar identidad, licencia MIT, canal de seguridad, textos reales y riesgo sin copias. Registrar la decisión del responsable de la instancia.

**Aceptación.** El responsable puede identificar qué se entrega, qué impide abrir y qué riesgo acepta. La autorización de publicación queda registrada aparte.

**Evidencia.** Acta de salida vinculada al informe y al número de versión.

### T33-02 · Preparar el acta de salida y registrar bloqueos

**Entrada.** T31, T32 y especificación aprobada v1.2.

**Entrega.** Mantener un borrador de acta con el dictamen actual, evidencias por área, bloqueos de publicación, riesgos operativos y campos de decisión/firmas.

**Aceptación.** El borrador diferencia evidencia local de validación real, no inventa responsables ni decisiones y dice explícitamente que no autoriza publicar. T33 permanece abierta hasta completar bloqueos y registrar la decisión del responsable.

**Estado actual.** Borrador actualizado en la PR [#129](https://github.com/elkangri23/pasa-el-testigo/pull/129) para incorporar la evidencia de accesibilidad (#116), tokens/datos de salud (#117) y CodeQL/triage (#126/#127). El acta enlaza la comparativa de planes para T32 (PR #146) y cruza CA01–CA13 de §14 con su estado y brecha conocida. En la actualización de este acta se añaden la evidencia autenticada de foco y visibilidad de [T31-06ap](../evidencia/t31/informe.md#actualizacion-t31-06ap-foco-y-visibilidad-del-espacio-autenticado), integrada en la PR [#165](https://github.com/elkangri23/pasa-el-testigo/pull/165), la revalidación de precios e impuestos de [T32-05](../evidencia/t32/informe.md#actualizacion-t32-05-revalidar-costes-y-disponibilidad), integrada en la PR [#167](https://github.com/elkangri23/pasa-el-testigo/pull/167), y la línea base local de fotos T32-06, integrada en la PR [#169](https://github.com/elkangri23/pasa-el-testigo/pull/169). La actualización de accesibilidad [T31-06aq](../evidencia/t31/informe.md#actualizacion-t31-06aq-bloqueo-de-observacion-de-narrador), registrada en la PR [#173](https://github.com/elkangri23/pasa-el-testigo/pull/173), mantiene A09 parcial y documenta por qué no se pudieron observar anuncios de voz. La sincronización de precios, fotos y bloqueos quedó integrada en la PR [#170](https://github.com/elkangri23/pasa-el-testigo/pull/170), merge `37c3283`. La PR [#176](https://github.com/elkangri23/pasa-el-testigo/pull/176) sincronizó el bloqueo T31-06aq en CA12. Las PR [#178](https://github.com/elkangri23/pasa-el-testigo/pull/178), [#179](https://github.com/elkangri23/pasa-el-testigo/pull/179) y [#180](https://github.com/elkangri23/pasa-el-testigo/pull/180) añadieron el inventario técnico de datos, alinearon el plan y los ejemplos SMTP con ADR-008 y prepararon la comprobación de solo lectura de `sensitive_values` en T33-05, aún bloqueada hasta autorización para la base elegida. La actualización documental del 2026-12-02 incorpora al acta la mitigación de reenvío de códigos T31-07m de la PR [#185](https://github.com/elkangri23/pasa-el-testigo/pull/185) y la corrección del fallo SMTP T31-07n de la PR [#188](https://github.com/elkangri23/pasa-el-testigo/pull/188), más la revisión estática de otros flujos de correo en la PR [#190](https://github.com/elkangri23/pasa-el-testigo/pull/190), y la preparación del encargo independiente en la PR [#192](https://github.com/elkangri23/pasa-el-testigo/pull/192), sin ejecutarlo; la revisión independiente y la limitación por IP siguen pendientes. La PR [#202](https://github.com/elkangri23/pasa-el-testigo/pull/202), merge `4d6f2bc`, sincronizó el acta con la precisión de vigencia de enlaces heredados de T31-10a. La PR [#212](https://github.com/elkangri23/pasa-el-testigo/pull/212) renovó el baseline informativo del encargo a `50a683f` e incorporó #208–#211; esta sincronización alinea la fila de seguridad del acta con ese baseline, sin afirmar una revisión ejecutada. La PR [#213](https://github.com/elkangri23/pasa-el-testigo/pull/213) integró esa sincronización del acta y corrigió dos enlaces internos; no ejecutó la auditoría. Siguen pendientes la comprobación de registros reales, T31-06aq, T32, T33-05 y la revisión independiente. T32 sigue bloqueada y la apertura aplazada. No se convierte evidencia parcial en aceptación ni en decisión de contratación. No se han inventado responsables, decisiones ni evidencia del VPS. Los bloqueos de instancia real, privacidad, licencia/autoría e identidad permanecen.

**Evidencia.** [Acta de preparación T33](../evidencia/t33/acta.md).

<a id="t33-03"></a>
### T33-03 · Inventariar datos y flujos técnicos para la revisión de privacidad

**Entrada.** T33, [S5 · Datos, exportación y operación](../specs/datos-y-operacion.md), [ADR-019](../adr/019-cierre-y-retencion.md), migraciones y servicios de identidad, cifrado, correo, fotos y exportación.

**Entrega.** Documentar por grupo de datos qué se guarda, en qué forma, qué queda cifrado o consultable, quién accede según el diseño, cuál es la retención documentada, qué se envía a proveedores y qué depende de la instancia.

**Aceptación.** Las afirmaciones técnicas enlazan a código o decisión; se separan los hechos del repositorio de las incógnitas de producción; no se afirma cumplimiento legal; no se incluyen datos reales, secretos ni credenciales. El acta y el backlog enlazan el inventario como preparación para revisión por la persona adecuada.

**Estado actual.** Inventario basado en migraciones y código: diferencia campos de cuenta/metadatos que permanecen en claro, fichas/fotos/snapshots cifrados, correo SMTP configurable, exportaciones y retención. Registra además la tabla `sensitive_values`, que recorre la herramienta de rotación pero no usan los servicios de dominio hallados; la ocupación y finalidad de una base concreta siguen desconocidas. ADR-008 y el plan quedan alineados en SMTP genérico; aún falta que la persona responsable seleccione proveedor, ubicación y condiciones de producción. También siguen pendientes responsable, snapshots, logs y revisión de salud/menores. No es dictamen jurídico ni acredita una instancia desplegada.

**Evidencia.** [Inventario técnico de datos](../evidencia/t33/inventario-tecnico-datos.md) · [Acta T33](../evidencia/t33/acta.md).

<a id="t33-04"></a>
### T33-04 · Alinear el proveedor de correo con ADR-008

**Entrada.** [ADR-008](../adr/008-avisos.md), el plan de preparación, el transporte SMTP implementado y los ejemplos de entorno.

**Entrega.** Alinear la arquitectura y los ejemplos versionados con el uso de SMTP decidido en ADR-008. El proveedor real queda como una elección de la persona responsable; no añadir configuraciones de producción ni credenciales.

**Aceptación.** El plan indica Mailpit en desarrollo y SMTP configurable en la instancia; los ejemplos no contienen variables de proveedor que el código no consuma; el inventario y el acta identifican la selección de proveedor real como pendiente. No se modifica la decisión aceptada de ADR-008 ni se envía correo.

**Estado actual.** Referencia específica a Resend eliminada del plan y variable de API no utilizada retirada de los ejemplos `.env`; el transporte y ADR-008 permanecen en SMTP. La elección del proveedor y su configuración real no se han realizado.

**Evidencia.** [Plan de preparación](../tecnica/plan-de-preparacion.md) · [transporte SMTP](../../apps/api/src/mail/smtp-transport.ts) · [ejemplo de entorno](../../.env.example) · [inventario de privacidad](../evidencia/t33/inventario-tecnico-datos.md).

<a id="t33-05"></a>
### T33-05 · Verificar la tabla cifrada heredada sin exponer su contenido

**Entrada.** T33-03, migración `0002_sensitive_values`, [herramienta de rotación de claves](../../apps/api/scripts/rotate-sensitive-values.mjs) e inventario técnico de privacidad.

**Entrega.** En la base de la instancia que se esté preparando, hacer una comprobación autorizada y de solo lectura que determine si `sensitive_values` contiene filas. Si las hay, resolver en un canal restringido para qué sirven y cuánto deben conservarse antes de migrar o eliminar cualquier dato.

**Aceptación.** Ejecutar solo `SELECT count(*)` dentro de una transacción de solo lectura; no consultar ni descifrar valores o `field_key`, ni cambiar/eliminar filas. La persona responsable identifica la base y autoriza a quien opera. No exponer la URI de conexión, resultado exacto, contenido ni captura en Git, logs o chat. Si hay filas, la tarjeta no se cierra hasta aprobar su clasificación y retención; la evidencia pública solo dice «sin filas» o «revisión restringida pendiente».

**Estado actual.** Preparado el procedimiento de solo lectura en el [inventario técnico](../evidencia/t33/inventario-tecnico-datos.md). Bloqueada hasta que exista una instancia identificada, autorización del responsable y acceso privado de solo lectura. No se consultó `.env`, ninguna base ni contenido almacenado.

**Evidencia.** Registro operativo restringido; en el backlog público, solo resultado saneado y decisión de retención sin contar filas.

<a id="t33-06"></a>
### T33-06 · Preparar la ficha de decisiones de la instancia

**Entrada.** T33, acta de salida, inventario técnico de datos y bloqueos vigentes de T31/T32/T33.

**Entrega.** Proporcionar una plantilla única para que la persona responsable y quien opere la instancia registren decisiones sobre alojamiento, costes, topología, proveedores, privacidad, seguridad, accesibilidad, datos heredados, identidad y autorización de salida.

**Aceptación.** Cada decisión identifica el dato o evidencia necesarios y conserva el estado pendiente hasta que exista una confirmación. La plantilla no incluye valores reales ni secretos, no confunde una propuesta con compra o autorización y no altera el dictamen de aplazamiento. La comprobación de `sensitive_values` remite al procedimiento restringido de T33-05; no admite URI, recuentos exactos ni contenido en el repositorio.

**Estado.** Hecha; PR [#204](https://github.com/elkangri23/pasa-el-testigo/pull/204), merge `009d383`. Compilación, análisis de JavaScript/TypeScript, CodeQL y GitGuardian pasaron en CI. `git diff --check` correcto; no se ejecutó suite local. La ficha sigue vacía: no se completó ninguna decisión ni se accedió a proveedores, bases de datos o datos reales.

**Evidencia.** [Ficha de decisiones para preparar la instancia](../evidencia/t33/plantilla-decision-responsable.md) · [Acta T33](../evidencia/t33/acta.md).

### T33-01 · Habilitar el canal privado de vulnerabilidades

**Entrada.** T31-07 y la política del repositorio público.

**Entrega.** Habilitar Private Vulnerability Reporting en GitHub y publicar instrucciones para enviar informes en privado, reproducir con datos sintéticos y evitar issues públicos.

**Aceptación.** El formulario privado se puede abrir desde GitHub y `SECURITY.md` lo enlaza, explica cómo reportar y evita prometer un SLA. Asignar a una persona responsable y definir expectativas de respuesta es una decisión separada de T33 antes de abrir el servicio.

**Estado actual.** Completada en [PR #60](https://github.com/elkangri23/pasa-el-testigo/pull/60), merge `39eb2a8`. Private Vulnerability Reporting está habilitado y `SECURITY.md` explica cómo usarlo sin prometer un SLA. Asignar a una persona responsable y definir expectativas de respuesta siguen pendientes de T33 antes de abrir el servicio.

**Evidencia.** [Política de seguridad](../../SECURITY.md) y estado del ajuste de Private Vulnerability Reporting del repositorio.
