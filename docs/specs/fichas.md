# S2 · Fichas y permisos

El formulario comienza con categoría/subtipo y nombre visible. Guardar la ficha conserva su utilidad aunque el resto esté vacío. Las fechas y el destinatario pertenecen a la preparación del relevo. El catálogo normativo de campos y significados está en [v1.2 §4](../../Pasa_el_Testigo_Especificacion.md).

| Plantilla | Unidad que se guarda o repite | Comprobación de resumen |
|---|---|---|
| Adulta §4.1 | Rutina, apoyo y contacto. Salud opcional y privada por defecto. | Urgencia y contacto autorizados, después rutina y ayuda. |
| Mayor §4.2 | Movilidad, visión y audición independientes, con nota y significado de 1 a 5. Admitir desconocido y no aplica. | Mostrar significado junto al nivel y omitir dimensión vacía. |
| Niño §4.3 | Rutina, centro, contactos, salud. Las pertenencias pertenecen a la ocasión. | Lo que lleva, devuelve, se queda u olvida en ese intercambio. |
| Mascota §4.4 | Tomas con unidad, paseos, conducta, cosas, cuidados y veterinarios opcionales. | Urgencia, toma, cantidad, paseo, correa y contacto seleccionado. |
| Plantas §4.5 | Grupo y cuidados por planta, ubicación, cantidad/unidad o duración, frecuencia y precaución. | Dos plantas del balcón retienen indicaciones distintas. |
| Vivienda §4.6 | Zonas opcionales, llegada, acceso, incidencia y vínculos a fichas. | Compartir balcón preserva la privacidad de otras zonas. |
| Local §4.7 | Apertura y cierre separados, zonas, llaves, equipos y contacto. | Mostrar solo zonas del encargo y el acceso a partir del inicio. |
| Vehículo §4.8 | Uso por relevo, recogida, devolución, estado, accesorios y asistencia. | Conducción muestra presencia y ubicación de cada documento elegido. Custodia omite el bloque. |
| Objeto §4.9 | Componentes y uso reutilizables, condiciones de entrega/devolución por préstamo. | Una segunda entrega conserva componentes y tiene condiciones propias. |
| Otro §4.10 | Título e instrucciones, pauta, contexto y contacto opcionales. | Se omiten bloques vacíos. Las listas son informativas. |

**Contrato de guardado.** La interfaz envía payload completo y revisión esperada. Un guardado obsoleto devuelve conflicto y no sobrescribe; las listas mantienen identificadores estables. Campo vacío, «No lo sé» y «Ninguna conocida» son valores distinguibles.

### Alcance implementado para T05 · Primera ficha de mascota

La primera entrega habilitó la categoría `pet` y los subtipos `dog`, `cat` y `other`. T15 amplía el selector con fichas de persona y conserva el contrato de mascota. El primer formulario solicita nombre visible (1–100 caracteres) y plantilla. Al confirmar crea la ficha vacía; la edición posterior no necesita un botón Guardar.

La carga útil de mascota incluye nombre, especie, raza y foto opcional; comportamiento (hábitos, situaciones que conviene evitar y cómo actuar); objetos y su ubicación; alimentación; paseos; cuidados, alergias, pautas facilitadas y urgencias; veterinarios; y datos de acceso. Cada bloque es opcional salvo el nombre. Salud y urgencia se seleccionan expresamente y exigen una recepción nueva si se publican.

Ejemplo de los campos añadidos para completar §4.4:

```json
{
  "species": "Perro",
  "breed": "Raza opcional",
  "behavior": { "habits": "", "avoid": "", "response": "" },
  "things": [{ "name": "Correa", "location": "Cajón de la entrada" }],
  "care": {
    "allergies": "", "instructions": "",
    "medications": [{ "name": "", "dose": "", "when": "", "notes": "" }],
    "emergency": { "situation": "", "action": "", "contact": "" }
  }
}
```

La carga útil completa de mascota es:

```json
{
  "name": "Lilo",
  "feeding": [
    {"food":"Pienso","quantity":80,"unit":"g","time":"08:00","preparation":"","storageLocation":"Armario"}
  ],
  "walks": [{"time":"09:00","durationMinutes":25,"notes":""}],
  "leashLocation":"Cajón de la entrada",
  "veterinarians": {
    "trusted":{"name":"","phone":"","address":"","hours":""},
    "nearby":{"name":"","phone":"","address":"","hours":""}
  }
}
```

Una toma incluye alimento, cantidad opcional, unidad, hora local, preparación y ubicación de guardado. Se admiten hasta 12 tomas y 12 paseos. Cada paseo tiene hora, duración opcional de 1 a 1440 minutos e indicaciones. La ficha también conserva especie, raza, comportamiento, objetos y cuidados. En el selector por destinatario, alergias, indicaciones, medicación y urgencias son campos separados y se consideran importantes; el servidor exige una recepción nueva tras compartirlos. La ubicación de la correa, los dos contactos veterinarios y las instrucciones de acceso son opcionales. Los códigos de entrada, alarma y la ubicación de llaves son rutas protegidas hasta el inicio del relevo. Se aceptan unidades `g`, `kg`, `ml`, `l`, `porción`, `unidad`, `cucharadita` y `cucharada`. Nombre y textos se limitan y validan en el servidor, aunque el navegador también ofrezca límites.

Las rutas `POST /cards`, `GET /cards`, `GET /cards/{id}` y `PATCH /cards/{id}` requieren cookie de cuenta. El POST recibe `{ "subtype": "dog", "payload": { ... } }`. GET por id devuelve `payload` y `revision`. PATCH recibe `{ "revision": 1, "payload": { ... } }`; la respuesta entrega revisión incrementada. El propietario se deriva de la sesión, no del cuerpo. Una ficha ajena o ausente devuelve la misma respuesta `404`; una sesión ausente o revocada devuelve `401`. Una revisión anterior devuelve `409 REVISION_CHANGED`.

La interfaz persiste nombre, bloques y filas repetibles con una pausa de 700 ms. Las peticiones se serializan por pestaña, las respuestas se marcan `Cache-Control: no-store` y un error de red queda visible como estado de guardado fallido. El contenido JSON completo se cifra como un sobre AES-256-GCM ligado a `cards:{id}:payload`; véase [ADR-010](../adr/010-persistencia-de-fichas.md).

**Fotos.** La ficha de mascota admite una foto de identificación. `GET /cards/{id}` devuelve `payload.photo` como metadatos, nunca los bytes. `POST /cards/{id}/photo` recibe un único archivo `multipart/form-data` llamado `photo`; `DELETE /cards/{id}/photo` retira la asociación actual. Titular y colaborador editor pueden gestionar la imagen; cualquier colaborador asignado puede leerla. La API limita el original a 5 MiB y 40 megapíxeles, valida el contenido real, acepta JPEG/PNG/WebP, recodifica y aplica orientación, elimina EXIF/XMP/ICC/IPTC, limita la imagen a 2048 × 2048 y comprueba el tamaño resultante. Cada cambio incrementa la revisión de la ficha.

Los bytes procesados se cifran con AES-256-GCM en el volumen privado. Al previsualizar/publicar se incluye una imagen solo si `photo` está seleccionado para esa persona; se crea una referencia por versión. `GET /invitation/photos/{photoId}` sirve el archivo solo con sesión vigente, invitación activa y referencia en la versión actual. La retirada, expiración, cierre de sesión o falta de selección impiden la descarga. Toda respuesta usa `Cache-Control: private, no-store` y `X-Content-Type-Options: nosniff`. Una foto antigua se conserva mientras una versión publicada dependa de ella; al borrar la ficha se eliminan referencias y metadatos asociados. [ADR-005](../adr/005-fotos.md)

**Archivo y eliminación.** `GET /cards?includeArchived=true` incluye, además de las fichas activas visibles, las archivadas propias. `POST /cards/{id}/archive` y `POST /cards/{id}/restore` solo los puede usar el titular. Archivar oculta la ficha de listados normales y de nuevos borradores, pero conserva la ficha, colaboración y los relevos publicados; restaurar revierte ese estado. Archivar y recuperar son idempotentes.

Antes del borrado definitivo, la interfaz consulta `GET /cards/{id}/deletion-impact`, que devuelve revisión, cantidad de relevos afectados, destinatarios con acceso vigente, presencia de foto y un `impactToken` HMAC. `DELETE /cards/{id}` exige `{ "revision": n, "impactToken": "…" }`; el servidor vuelve a comprobar el impacto dentro de una transacción y responde `409 CARD_DELETE_PREVIEW_STALE` si cambió la ficha o la lista de relevos desde la revisión. Solo el titular puede eliminar.

El borrado físico quita la ficha de borradores y selecciones, elimina las vistas previas cifradas que pudieran contenerla y depura vínculos de vivienda. En cada versión histórica de una invitación se vuelve a cifrar el snapshot sin esa ficha y se quitan sus etiquetas de cambios. Si la versión vigente aún contiene otras fichas, esas siguen accesibles con la misma invitación; si no queda ninguna, se revocan invitación y sesiones, se borran sus versiones y deja de haber contenido accesible. Se borran metadatos, referencias y ficheros de foto cifrados del volumen privado. [CU15](../producto/casos-de-uso.md#cu15)

**Colaboración.** El creador asigna una cuenta ya verificada a cada ficha con permiso de consulta o edición, y puede cambiar o retirar el permiso. Comprobar la asignación en el servidor para listar, leer y modificar; una cuenta no asignada recibe `404` y una cuenta de consulta recibe `403` al escribir. Un editor modifica la base. El permiso no se delega: solo el titular administra colaboradores y prepara o publica relevos. La proyección de un relevo sigue siendo una versión separada que decide el titular. [Matriz de permisos](../tecnica/dominio.md)

### Alcance implementado para T15 · Persona adulta y persona mayor

La API deriva `category: "person"` de los subtipos `adult` y `older_adult`; rechaza una categoría que contradiga el subtipo. Las dos plantillas tienen nombre visible obligatorio y nombre preferido opcional. Guardan los bloques dentro de `profile`: rutinas repetibles, apoyos repetibles, comunicación, salud, contacto de referencia y urgencias. Una persona mayor añade `functioning.mobility`, `functioning.vision` y `functioning.hearing`; cada dimensión conserva `{level, meaning, note}`. El nivel puede ser `1`–`5`, `unknown`, `not_applicable` o `null` (sin respuesta). No se preselecciona. El servidor valida los niveles y genera `meaning` con el catálogo compartido; nunca agrega puntuaciones ni infiere diagnósticos.

La carga completa se cifra dentro de `payload_ciphertext`. Salud reúne alergias, indicaciones facilitadas y pautas ya indicadas; la aplicación las reproduce y no prescribe. El bloque aparece como una opción «Salud» al configurar cada destinatario, sin selección automática. La selección de salud de una persona no se copia a las demás. El titular puede incluir o excluir rutinas, apoyos, comunicación, salud, contacto, urgencia y cada dimensión de funcionamiento por separado. Una dimensión sin nivel ni nota no se ofrece; `unknown` y `not_applicable` se conservan con su significado.

Ejemplo sintético de ficha mayor:

```json
{
  "category": "person",
  "subtype": "older_adult",
  "payload": {
    "name": "Elena Ejemplo",
    "preferredName": "Elena",
    "profile": {
      "routines": [{"activity":"Paseo corto","time":"Después del desayuno","description":"A ritmo tranquilo"}],
      "supports": [{"need":"Preparar el abrigo","preferredHelp":"Dejarlo a su alcance","technicalAid":"Bastón","location":"Junto a la puerta"}],
      "communication": {"preferredMethod":"Conversación","instructions":"Hablar de frente"},
      "health": {"allergies":"","instructions":"","medications":[]},
      "contact": {"name":"Contacto Ejemplo","relationship":"Familiar","phone":"+34 600 000 010","email":"contacto@example.invalid","notes":""},
      "emergency": {"situation":"","action":"","contact":""},
      "functioning": {
        "mobility":{"level":3,"meaning":"Necesita apoyo en determinados desplazamientos habituales.","note":"Usa el andador en la calle"},
        "vision":{"level":"unknown","meaning":"No lo sé / no evaluado","note":""},
        "hearing":{"level":null,"meaning":"","note":""}
      }
    }
  }
}
```

`POST /cards` acepta `category` y `subtype`; una creación antigua que envía solo un subtipo de mascota sigue siendo válida. `GET /cards` incluye categoría y subtipo. `PATCH` valida el payload según el subtipo inmutable. `GET /handoffs/{id}/fields` devuelve etiquetas disponibles, nunca valores. La API comprueba que cada selección corresponde a la plantilla y proyecta solo lo elegido. La salud que no se selecciona no aparece en la vista previa ni en la invitación. [CU09](../producto/casos-de-uso.md#cu09) · [Acta T15](../evidencia/t15/acta.md)

### Alcance implementado para T16 · Niño o niña

La plantilla `person/child` reutiliza los bloques de rutinas, comunicación, salud, contacto y urgencia; añade colegio/actividades (`name`, `location`, `schedule`, `handoffInstructions`) y hasta 12 contactos autorizados con nombre, relación, motivo y datos de contacto. El formulario de ficha no contiene las pertenencias de una entrega: centro, contactos y rutinas se pueden reutilizar entre relevos.

Cada borrador guarda por separado `exchange`, un mapa de ID de ficha a `{note, belongings}`. Cada pertenencia contiene `item`, `status` (`carry`, `return`, `stays`, `forgotten`) y `location`; se admiten hasta 30 filas, con textos validados por servidor. El contenido se cifra en `handoffs.exchange_ciphertext` con AES-256-GCM y contexto `handoffs:{id}:exchange`, se incluye dentro del snapshot cifrado de cada destinatario y se añade a la selección únicamente cuando se marca `exchange.belongings` o `exchange.note`. Retirar la ficha del borrador elimina su intercambio de ese borrador. Un nuevo relevo comienza sin copiar la lista anterior.

La API admite `child` como subtipo de categoría `person`. `POST /handoffs` y `PATCH /handoffs/{id}` aceptan el mapa `exchange`; `GET /handoffs/{id}` lo devuelve al titular autenticado. `GET /handoffs/{id}/fields` ofrece colegio, contactos e intercambio solo si contienen información. La lista y la nota del intercambio solo se proyectan al destinatario que las haya elegido para esa ficha. La rotación de claves vuelve a cifrar también `exchange_ciphertext`. [CU10](../producto/casos-de-uso.md#cu10) · [Acta T16](../evidencia/t16/acta.md) · [ADR-012](../adr/012-intercambios-por-ocasion.md)

### Alcance implementado para T17 · Plantas, vivienda y local

La categoría `space` admite los subtipos `plant`, `home` y `business`. Todos requieren un nombre visible de 1–100 caracteres y aceptan foto opcional. La API valida y normaliza el payload completo en cada guardado, conserva revisiones optimistas y cifra el contenido de ficha según [ADR-010](../adr/010-persistencia-de-fichas.md). Las filas incompletas de listas repetibles se omiten durante el autoguardado; una fila con nombre/acción iniciada se valida y conserva su identificador UUID estable.

`plant` guarda hasta 12 plantas por ficha. Cada una conserva especie, ubicación, luz, precauciones, útiles y hasta 12 cuidados; cada cuidado acepta acción, cantidad positiva y unidad opcionales, duración entera de 1–1440 minutos, día/franja, frecuencia, hora y notas. La ficha puede representar un grupo de plantas (por ejemplo, un balcón) y cada planta mantiene cuidados separados.

`home` guarda dirección e indicaciones de llegada, instrucciones generales, incidencias y contacto. Admite zonas identificadas de forma estable con nombre, instrucciones, restricciones, permisos y ubicación de útiles. `business` añade instrucciones separadas de apertura y cierre, equipos con ubicación/instrucciones/precauciones e incidencias. Ambos pueden guardar acceso: instrucciones de entrada, código, código de alarma y ubicación de llaves. En la lista de campos del relevo, cada zona poblada es una selección independiente (`zones.<uuid>`). El resumen y el destinatario reciben solo las zonas seleccionadas. Los tres valores sensibles del acceso se marcan `protectedUntilStart`: incluso seleccionados, antes del inicio solo se muestra que estarán disponibles y su hora; el valor se sirve al comenzar el relevo.

Una vivienda puede guardar `linkedCards` con fichas propias y activas de plantas o mascotas. El servidor rechaza IDs ajenos, archivados, inexistentes o de otros subtipos. El vínculo ayuda al titular a organizar la vivienda, pero no añade la ficha vinculada al relevo ni concede permiso a quien lo recibe: se debe seleccionar la ficha por separado en el borrador. El listado de campos de la vivienda no ofrece `linkedCards`.

Las parejas admitidas son `space/plant`, `space/home` y `space/business`; los subtipos no admiten cambios en PATCH. `GET /handoffs/{id}/fields` devuelve campos poblados y las zonas existentes sin valores de ficha. La selección rechaza campos de otra plantilla o duplicados. [CU11](../producto/casos-de-uso.md#cu11) · [Acta T17](../evidencia/t17/acta.md) · [ADR-013](../adr/013-espacios-y-zonas.md)

### Alcance implementado para T18 · Vehículo, objeto y Otro

La categoría técnica `item` admite `vehicle`, `object` y `custom` (etiqueta «Otro»); todos requieren nombre/título visible de 1–100 caracteres y admiten foto opcional. El servidor valida el subtipo inmutable y cifra el payload de ficha. `vehicle` conserva tipo, marca, modelo, matrícula, cuidados de custodia y conducción, estado de cada documento a bordo (`present`, `absent` o `unknown`) y asistencia. `object` guarda hasta 12 componentes con ubicación, instrucciones y precauciones de uso e incidencias. `custom` guarda descripción, instrucciones, una lista informativa de hasta 12 elementos, día, franja, ubicación, precauciones y contacto.

La elección entre conducir o custodiar se hace por vehículo y por relevo, no modifica la ficha. El mapa `assetDetails` del borrador conserva, por ID de ficha, modo, recogida, devolución, estado/kilometraje y accesorios de esa ocasión. Si el modo es custodia, el servidor no ofrece ni proyecta las rutas `documents.*` o `driving`, aunque el titular intente incluirlas a mano en `PUT /handoffs/{id}/selections`. Conducción permite seleccionar permiso de circulación, documentación de ITV y seguro por separado. La UI distingue «No lo sé» de «Está en el vehículo» y «No está a bordo». Los datos de préstamo se cifran con contexto `handoffs:{id}:asset-details`, se recuperan solo desde el borrador del titular y forman parte del snapshot cifrado al previsualizar/publicar. La rotación de claves incluye esta columna.

En `object`, la ficha reusable conserva componentes y condiciones de uso; `assetDetails[cardId]` guarda por separado estado/lugar/momento de entrega y devolución. Crear otro borrador no copia ni reemplaza las condiciones anteriores ni altera la lista de componentes. En `custom`, el título (`name`) es obligatorio; lista e instrucciones sirven como referencia y no crean marcas de tarea completada. [CU12](../producto/casos-de-uso.md#cu12) · [Acta T18](../evidencia/t18/acta.md) · [ADR-014](../adr/014-prestamos-por-ocasion.md)
