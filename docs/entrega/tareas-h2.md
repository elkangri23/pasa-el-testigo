# H2 · Familias y plantillas

El [backlog](backlog.md) mantiene el estado de cada tarea. Para trabajar en una, abre solo su sección y las referencias indicadas. El resultado esperado describe el comportamiento que debe poderse observar al cerrar la tarea.

<a id="t13"></a>
## T13 · Asignar permisos de colaboración

**Entrada.** [T05](../entrega/tareas-h1.md#t05). [Spec de trabajo](../specs/fichas.md) · [v1.2 §3, 5](../../Pasa_el_Testigo_Especificacion.md) · [CU08](../producto/casos-de-uso.md#cu08).

**Lectura específica.** [Dominio y permisos](../tecnica/dominio.md).

**Entrega.** Permitir al creador asignar, cambiar y retirar permiso de consulta o edición por ficha. La persona colaboradora debe tener una cuenta verificada. Hacer cumplir los permisos en el servidor y dejar la creación/publicación de relevos bajo el titular.

**Aceptación.** En una matriz de titular, editor y lector con dos fichas, el editor puede leer y actualizar solo la ficha asignada; el lector puede leerla y su escritura responde `403`; quien no está asignado recibe `404`. Solo el titular puede asignar/cambiar/retirar colaboradores o seleccionar una ficha de su propiedad para un relevo. El servidor rechaza que editor o lector creen invitaciones con la ficha compartida aunque omitan la interfaz.

**Evidencia.** [Acta T13](../evidencia/t13/acta.md): matriz sintética de tres roles y dos fichas en `pnpm auth:verify`, más comprobación de la interfaz del titular, editor y lector. Se registran consulta, edición, denegaciones de lectura/escritura, administración, invitación y retirada.

<a id="t14"></a>
## T14 · Adjuntar y servir fotos autorizadas

**Entrada.** [T07](../entrega/tareas-h1.md#t07), [T11](../entrega/tareas-h1.md#t11). [Spec de trabajo](../specs/fichas.md) · [v1.2 §4, 9](../../Pasa_el_Testigo_Especificacion.md) · [CU04](../producto/casos-de-uso.md#cu04) · [CU07](../producto/casos-de-uso.md#cu07).

**Lectura específica.** [ADR-005](../adr/005-fotos.md).

**Entrega.** Aplicar ADR-005: volumen privado local, bytes cifrados, endpoint de carga/lectura de ficha y endpoint de lectura para invitación. Incluir una foto de identificación para la ficha de mascota y una referencia por versión publicada. Permitir cambiar o retirar la foto; la operación incrementa revisión y deja obsoleta la vista previa anterior.

**Aceptación.** JPEG, PNG y WebP válidos se admiten hasta 5 MiB; bytes no-imagen, formatos no admitidos, imágenes de más de 40 megapíxeles y archivos resultantes mayores se rechazan. El servidor recodifica, elimina metadatos y devuelve como máximo 2048 × 2048. Titular/editor puede cargar, reemplazar y retirar; lector no puede escribir y una cuenta ajena recibe `404`. GET de la ficha exige asignación. Solo el destinatario cuya selección incluye `photo` obtiene la imagen desde su sesión y versión actual. Cerrar/revocar sesión, revocar invitación o terminar el periodo impide recuperar el contenido, incluso repitiendo la URL. Las respuestas no se almacenan en caché. El archivo persistido está cifrado y ligado al ID mediante AES-256-GCM; la rotación de claves también rota fotos.

**Evidencia.** [Acta T14](../evidencia/t14/acta.md): JPEG/PNG/WebP sintéticos, inválido, tamaño máximo, metadatos retirados, archivo cifrado, selección por invitación, cuenta no asignada, sesión retirada y respuesta sin caché; comandos y versión probada.

<a id="t15"></a>
## T15 · Completar persona adulta y mayor

**Entrada.** [T05](../entrega/tareas-h1.md#t05), [T07](../entrega/tareas-h1.md#t07). [Spec de trabajo](../specs/fichas.md) · [v1.2 §4.1–4.2](../../Pasa_el_Testigo_Especificacion.md) · [CU09](../producto/casos-de-uso.md#cu09).

**Entrega.** Implementar ambos formularios, apoyos y selección de salud. Reproducir los descriptores de los niveles desde la especificación.

**Aceptación.** Cada dimensión del 1 al 5 muestra texto y nota. Desconocido y no aplica se distinguen del vacío. Un destinatario sin salud recibe únicamente sus bloques.

**Evidencia.** [Acta T15](../evidencia/t15/acta.md): payload adulto y mayor sintéticos, vista previa de una misma ficha para dos destinatarios (salud seleccionada para uno, excluida para otro), y escala sin responder distinta de desconocido y no aplica.

<a id="t16"></a>
## T16 · Preparar intercambio entre hogares

**Entrada.** [T06](../entrega/tareas-h1.md#t06), [T15](../entrega/tareas-h2.md#t15). [Spec de trabajo](../specs/fichas.md) · [v1.2 §4.3](../../Pasa_el_Testigo_Especificacion.md) · [CU10](../producto/casos-de-uso.md#cu10).

**Entrega.** Crear la plantilla `person/child` con rutina, colegio/actividad y contactos autorizados reutilizables. Guardar pertenencias y nota en el borrador puntual, cifrarlas por relevo y permitir seleccionar esos campos por destinatario. Admitir hasta 30 pertenencias con situación «va con el niño», «debe volver», «se queda aquí» u «olvidada», y ubicación opcional. Aplicar [ADR-012](../adr/012-intercambios-por-ocasion.md).

**Aceptación.** Crear dos borradores para viernes distintos con una sola ficha infantil: el segundo tiene una lista distinta, la rutina/colegio compartidos se conservan en ambos y la primera lista no cambia. El titular solo devuelve al destinatario los campos del intercambio marcados en su selección. El ciphertext no contiene los nombres de las pertenencias en claro.

**Evidencia.** [Acta T16](../evidencia/t16/acta.md): dos borradores ficticios con listas distintas, dato reusable presente en ambas proyecciones y ausencia de filtración del campo no seleccionado.

<a id="t17"></a>
## T17 · Completar plantas y espacios

**Entrada.** [T07](../entrega/tareas-h1.md#t07), [T14](../entrega/tareas-h2.md#t14). [Spec de trabajo](../specs/fichas.md) · [v1.2 §4.5–4.7](../../Pasa_el_Testigo_Especificacion.md) · [CU04](../producto/casos-de-uso.md#cu04) · [CU11](../producto/casos-de-uso.md#cu11).

**Entrega.** Crear cuidados por planta, zonas de vivienda, apertura y cierre de local y vínculos opcionales. Aplicar el filtro horario a llaves y códigos en campos y resúmenes.

**Aceptación.** Compartir el balcón expone solo lo elegido. Un vínculo por sí solo no concede acceso. Al comenzar se habilita el dato de entrada seleccionado.

**Evidencia.** [Acta T17](../evidencia/t17/acta.md): proyecciones antes/durante con una sola zona elegida, datos de acceso retenidos hasta el inicio, vínculos válidos/denegados y plantillas de planta y local.

<a id="t18"></a>
## T18 · Completar vehículo, objeto y Otro

**Entrada.** [T06](../entrega/tareas-h1.md#t06), [T07](../entrega/tareas-h1.md#t07). [Spec de trabajo](../specs/fichas.md) · [v1.2 §4.8–4.10](../../Pasa_el_Testigo_Especificacion.md) · [CU12](../producto/casos-de-uso.md#cu12).

**Entrega.** Seleccionar custodia o conducción en el relevo. Añadir pertenencias de préstamo, devolución y resumen de encargo libre.

**Aceptación.** Solo quien conduce ve documentación seleccionada. Un objeto conserva componentes al crear otro préstamo. Otro funciona con título.

**Evidencia.** [Acta T18](../evidencia/t18/acta.md): proyecciones para custodia y conducción del mismo vehículo, denegación de documentos en custodia, dos préstamos separados para el mismo objeto y encargo «Otro» con título obligatorio.

<a id="t19"></a>
## T19 · Calcular repeticiones y ampliar plazos

**Entrada.** [T06](../entrega/tareas-h1.md#t06), [T11](../entrega/tareas-h1.md#t11). [Spec de trabajo](../specs/preparacion.md) · [v1.2 §5](../../Pasa_el_Testigo_Especificacion.md) · [CU13](../producto/casos-de-uso.md#cu13).

**Lectura específica.** [ADR-006](../adr/006-calendario.md).

**Entrega.** Implementar las cuatro pautas (diaria, días elegidos, semanal y quincenal) con fin local inclusivo, conservar la hora en la zona IANA, materializar ocurrencias aisladas, editar esta o esta y las futuras, y ampliar antes del vencimiento. Rechazar sin cambios las series que contengan horas locales inexistentes o ambiguas.

**Aceptación.** Un paseo a las 09:00 conserva la hora local al cambiar de estación. Editar una ocurrencia mantiene las anteriores; copiar cambios a futuras no cambia ninguna ocurrencia publicada. Cada fecha tiene invitaciones y vencimiento propios. Un relevo vencido no se amplía.

**Evidencia.** [Acta T19](../evidencia/t19/acta.md): calendario civil a ambos lados del cambio horario, serie materializada con contextos cifrados independientes, edición aislada, propagación de cambios a futuros y rechazo atómico si ya hay una ocurrencia futura publicada.

<a id="t20"></a>
## T20 · Publicar cambios importantes

**Entrada.** [T10](../entrega/tareas-h1.md#t10), [T13](../entrega/tareas-h2.md#t13). [Spec de trabajo](../specs/preparacion.md) · [v1.2 §3, 5, 9](../../Pasa_el_Testigo_Especificacion.md) · [CU08](../producto/casos-de-uso.md#cu08) · [CU14](../producto/casos-de-uso.md#cu14).

**Lectura específica.** [ADR-002](../adr/002-versiones.md) · [ADR-008](../adr/008-avisos.md).

**Entrega.** Permitir marcar campos como importantes en la selección individual; comparar cada snapshot vigente con los campos actuales permitidos; mostrar diferencias por destinatario; publicar expresamente una versión cifrada solo para invitaciones afectadas; enviar un correo genérico y solicitar nueva recepción para cambios de salud, emergencia, acceso o campos marcados.

**Aceptación.** Un campo seleccionado por A pero no por B cambia: solo A obtiene versión y aviso. La publicación de un cambio importante exige que A confirme la versión nueva; la fecha de la versión y recepción anterior permanece consultable. Un cambio informativo avisa y actualiza la vista, sin invalidar una recepción previa. Un campo deseleccionado no aparece en el resumen, el correo, el historial de diferencias ni la proyección. Si la ficha cambia después de revisar, la publicación responde conflicto y no escribe versiones.

**Evidencia.** [Acta T20](../evidencia/t20/acta.md): dos destinatarios con selecciones distintas, un cambio de acceso y uno marcado manualmente, versiones y avisos solo para los afectados, correo sin datos privados, confirmación nueva, recibos históricos, cambio informativo sin nueva confirmación e idempotencia del publish.

<a id="t21"></a>
## T21 · Archivar, recuperar y eliminar fichas

**Entrada.** [T14](../entrega/tareas-h2.md#t14), [T20](../entrega/tareas-h2.md#t20). [Spec de trabajo](../specs/fichas.md) · [v1.2 §5, 9](../../Pasa_el_Testigo_Especificacion.md) · [CU15](../producto/casos-de-uso.md#cu15).

**Entrega.** Añadir archivo reversible y recuperación. Antes de borrar definitivamente, mostrar impacto vigente y rechazar confirmación obsoleta. Retirar la ficha de borradores, previews, historial publicado y fotos. Mantener el acceso autorizado a las restantes; revocar invitación y sesiones si no queda ninguna.

**Aceptación.** Archivar y recuperar oculta/restaura la ficha de la lista y no altera los relevos publicados. En un relevo de dos fichas, borrar una conserva el acceso a la otra y elimina la primera de todas las versiones, previews y descargas. Borrar la última ficha invalida la sesión del destinatario y elimina las versiones históricas. Un cambio de ficha o impacto desde la vista previa responde conflicto sin borrar. Las fotos se eliminan del volumen cifrado.

**Evidencia.** [Acta T21](../evidencia/t21/acta.md): archivado/recuperación con relevo activo; preview de impacto y rechazo de token obsoleto; eliminación de una ficha en relevo doble conservando la restante; eliminación de la última con revocación; versión, preview, metadatos y fichero de foto purgados.

<a id="t22"></a>
## T22 · Completar navegación y recordatorios

**Entrada.** [T10](../entrega/tareas-h1.md#t10), [T19](../entrega/tareas-h2.md#t19). [Spec de trabajo](../specs/experiencia.md) · [v1.2 §7, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU16](../producto/casos-de-uso.md#cu16).

**Entrega.** Añadir Inicio, Fichas, Relevos y Cuenta, filtros, estados y recordatorios optativos. Completar campos de mascota de §4.4.

**Aceptación.** Navegación principal disponible en Inicio, Fichas, Relevos y Cuenta; barra inferior móvil y lateral de escritorio. Fichas filtra por persona, mascota, espacio y encargo. Relevos filtra por borrador, próximo, activo y completado. Inicio muestra próximos relevos y confirmaciones pendientes, y oculta paneles vacíos. La ficha de mascota permite guardar, seleccionar y proyectar especie, raza, comportamiento, objetos, alimentación, paseos, cuidados, urgencias y contactos. Los recordatorios están desactivados por defecto; el destinatario puede activarlos o desactivarlos, recibe un correo genérico a la hora de inicio, sin datos privados, y no se envía si se revoca o vence el acceso.

**Evidencia.** [Acta T22](../evidencia/t22/acta.md): Inicio vacío y poblado, filtros de fichas/relevos, preferencia por defecto desactivada, activación/desactivación, correo de inicio sin contenido privado y campos de mascota seleccionados solo para el destinatario autorizado.
