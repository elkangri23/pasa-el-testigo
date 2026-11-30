# S3 · Preparación, versiones y calendario

**Entrada.** Cuenta verificada, al menos una ficha propia disponible y un periodo con fin. El flujo guarda automáticamente un borrador recuperable al retroceder o reabrir. [v1.2 §§3–5 y 18](../../Pasa_el_Testigo_Especificacion.md)

### Relevo puntual implementado para T06

La primera pantalla muestra solo fichas propias disponibles para selección. Requiere al menos una, inicio, fin y zona IANA del lugar; propone la zona del dispositivo. El servidor interpreta ambos `datetime-local` en esa zona, rechaza fechas inválidas, `fin <= inicio`, zona inválida y horas ambiguas/inexistentes por el cambio horario. Guarda ambos instantes UTC y la zona elegida. La nota es opcional (máximo 2000 caracteres) y pertenece al borrador, no se escribe en la ficha. Después de seleccionar una ficha, los cambios se guardan automáticamente con una pausa de 700 ms; el borrador se puede reabrir desde `/relevos`.

La segunda pantalla permite cero, uno o dos destinatarios en filas separadas. Cada fila requiere nombre y correo válidos y los correos deben ser distintos. El nombre y correo se cifran separadamente en la base con contexto vinculado al relevo y a la fila. T06 no crea invitaciones ni comparte todavía datos. Volver a la pantalla del periodo guarda la revisión actual. La lista `/relevos` permite reabrir borradores.

`POST /handoffs` crea el borrador con `cardIds`, `startLocal`, `endLocal`, `timeZone`, `note` y `recipients`. `GET /handoffs` lista los borradores propios; `GET /handoffs/{id}` recupera uno y sus selecciones; `PATCH /handoffs/{id}` guarda esos mismos campos junto a `revision`. El servidor deriva `owner_id` de la sesión, exige fichas propias no archivadas, cifra nota/nombres/correos y aplica actualización condicional por revisión. Un conflicto devuelve `409 REVISION_CHANGED`; un borrador ajeno o inexistente devuelve `404`.

Para la plantilla `person/child`, el borrador también acepta `exchange`, un mapa opcional `{[cardId]: {note, belongings}}`. La pertenencia exige un objeto y una situación entre `carry`, `return`, `stays` y `forgotten`, más ubicación opcional. El servidor verifica que cada ID sea una ficha infantil seleccionada, limita a 30 filas y cifra el mapa con contexto ligado al relevo. Al reabrir, el titular recupera sus datos. La selección de `exchange.belongings` y `exchange.note` es explícita por persona, igual que el resto de los campos. Una ocasión nueva no hereda el intercambio de otra.

Para vehículos y objetos, `assetDetails` es un mapa cifrado por ID de ficha del borrador. En un vehículo guarda el modo (`driving` o `custody`), recogida, devolución, condición/kilometraje y accesorios de esta ocasión. En un objeto guarda entrega y devolución. El modo de vehículo es obligatorio para guardar selecciones; el servidor elimina documentos e indicaciones de conducción del catálogo cuando el modo es custodia y también los omite durante la proyección si una selección antigua contiene esas rutas. En cada modo de conducción los tres tipos de documentación son campos separados. Dos borradores para el mismo objeto conservan condiciones de préstamo independientes, mientras los componentes continúan en la ficha reusable. Los detalles se cifran con contexto `handoffs:{id}:asset-details` y se incluyen en snapshots solo tras aplicar la selección por destinatario. [T18](../entrega/tareas-h2.md#t18) · [ADR-014](../adr/014-prestamos-por-ocasion.md)

### Selección y previsualización implementadas para T07

Las rutas del catálogo proceden del servidor y solo incluyen campos con valor. Cada destinatario puede elegir campos distintos de cada ficha. El servidor valida las rutas contra una lista permitida, vuelve a comprobar que la ficha pertenece al borrador/titular y nunca acepta una lista de campos que amplíe el acceso. El identificador de destinatario permanece estable al guardar el borrador si no cambia su correo; sustituir el correo crea una identidad nueva y elimina su selección.

`GET /handoffs/{id}/fields` devuelve los campos disponibles sin sus valores. `PUT /handoffs/{id}/selections` guarda, con revisión esperada, un conjunto completo de selecciones separado por destinatario. `POST /handoffs/{id}/preview` genera una copia del servidor para el destinatario indicado. `GET /handoffs/{id}/previews/{recipientId}` devuelve la última copia del titular, e indica `stale` si una ficha base cambió desde entonces.

El servidor cifra el snapshot con una clave y contexto ligados a relevo y destinatario. Guarda revisión de borrador, revisiones base y huella de selección. Ambas vistas, «Antes del inicio» y «Durante el relevo», se calculan a partir del mismo snapshot. Antes del inicio, el valor de `access.code`, `access.alarmCode` y `access.keyLocation` nunca se incluye: la respuesta solo da campo y hora de disponibilidad calculada en el servidor. Durante, se incluyen únicamente si la selección los contiene. Cambiar una selección o un dato del borrador invalida la previsualización; cambiar la ficha base deja el snapshot intacto y marca `stale`, de modo que se regenere antes de publicar. T08 publica exactamente el snapshot revisado y T10 reutilizará esta proyección para consultar la versión.

### Publicación de T08

`POST /handoffs/{id}/publish` requiere sesión del titular, revisión esperada e `Idempotency-Key`. El servidor exige una selección y una vista no obsoleta de cada destinatario, bloquea las fichas base durante la comprobación y, en una transacción, marca el relevo como publicado, crea una invitación por destinatario, copia el snapshot a una versión cifrada con contexto propio, guarda un token individual y encola un correo genérico. Un token de 256 bits se almacena como hash de búsqueda y copia cifrada para poder devolver el mismo enlace si se pierde la respuesta HTTP. `GET /handoffs/{id}/publication` permite recuperar los enlaces al reabrir el resultado. No se puede volver a editar un relevo publicado.

Tras confirmar la transacción, la API procesa la cola SMTP. El estado de entrega es independiente de la publicación: `queued`, `sending`, `sent` o `failed`. El titular puede repetir exactamente la clave para recuperar los enlaces y reintentar; se conserva la invitación lógica y se aplica un máximo de cinco intentos con espera creciente. El correo no incluye datos de ficha ni del domicilio. El titular puede copiar el enlace individual o abrir el mecanismo nativo de compartir. La configuración pública `PUBLIC_APP_URL` debe ser HTTPS fuera del desarrollo local.

1. Elegir fichas, periodo y zona. Proponer la zona del dispositivo y permitir corregirla. Para vehículo preguntar si habrá conducción o custodia.
2. Añadir nombre y correo por persona. Elegir fichas, secciones, campos sensibles y fotos de forma explícita e independiente. Añadir notas del periodo.
3. Generar vista previa individual con dos momentos, «Antes del inicio» y «Durante el relevo». El servidor usa la misma selección, revisión y filtro que al consultar.
4. Enviar enlace individual y ofrecer copiar o compartir por el sistema. Mostrar si hay un fallo de entrega y permitir reintento. La creación lógica de invitaciones es idempotente.
5. Al cambiar una ficha base, el creador revisa diferencias y publica expresamente para los afectados. Medicación, alergia, contacto de emergencia, acceso y cualquier campo marcado importante originan aviso y nueva confirmación. El aviso externo es genérico.

| Situación | Resultado exigido |
|---|---|
| Una nota de la ocasión cambia | Solo afecta a esa ocasión o al alcance de edición seleccionado. |
| Campo sensible desmarcado | Se excluye por completo de la nueva proyección, de los resúmenes y del detalle de cambios del destinatario. |
| El creador descubre un correo equivocado | Revisa selección, invalida invitación y sesiones anteriores y envía otra invitación. Mantiene accesos de los demás. |
| Repetición | Diario, días seleccionados, semanal o cada dos semanas con fecha final. Mostrar hora del lugar y del receptor si difieren. |
| Ajuste de una serie | «Esta» afecta a esa ocurrencia. «Esta y las futuras» conserva el pasado. Si la hora local es ambigua o inexistente, aplicar la decisión de calendario documentada. |
| Ampliación | Solo antes del fin, con validación del nuevo intervalo. Recalcular vencimiento en el servidor. |

**Aceptación.** Comparar la proyección del jueves con la del viernes para la misma selección. A las 16:00 aparece el campo de acceso autorizado. Otro destinatario sin ese campo sigue sin recibirlo. Cambiar el reloj del navegador nunca adelanta el desbloqueo. [ADR-006](../adr/006-calendario.md)
