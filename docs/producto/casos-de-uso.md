# Casos de uso

La columna de tareas de cada caso conduce a sus entregables. Usar nombres y buzones ficticios al reproducir los recorridos.

<a id="cu01"></a>
## CU01 · Registrar al creador

**Quién y cuándo.** Creador con acceso al buzón.

**Recorrido.** Elige correo y contraseña, verifica el código y abre su cuenta.

**Variantes.** Al reenviar se invalida el código previo. Con el código caducado puede pedir otro.

**Resultado observable.** Solo la cuenta verificada prepara fichas.

[T01](../entrega/tareas-h0.md#t01) · [T02](../entrega/tareas-h0.md#t02) · [T04](../entrega/tareas-h1.md#t04)

<a id="cu02"></a>
## CU02 · Preparar a Lilo

**Quién y cuándo.** Creador con sesión.

**Recorrido.** Elige Mascota, guarda «Lilo» y añade dos tomas, paseo, correa y contacto.

**Variantes.** Puede salir con solo el nombre y continuar más tarde. El guardado fallido mantiene el texto para reintentar.

**Resultado observable.** La ficha sigue disponible para otro fin de semana.

[T05](../entrega/tareas-h1.md#t05) · [T12](../entrega/tareas-h1.md#t12)

<a id="cu03"></a>
## CU03 · Preparar y enviar

**Quién y cuándo.** Creador con fichas.

**Recorrido.** Define periodo y zona, incluye fichas y notas, elige campos de cada persona, previsualiza y envía.

**Variantes.** Si falta fin, corrige en el mismo paso. Si el correo falla después de publicar, puede reintentar el envío.

**Resultado observable.** Dos enlaces independientes, con vistas que coinciden con la selección.

[T06](../entrega/tareas-h1.md#t06) · [T07](../entrega/tareas-h1.md#t07) · [T08](../entrega/tareas-h1.md#t08) · [T12](../entrega/tareas-h1.md#t12) · [T32](../entrega/tareas-h4.md#t32)

<a id="cu04"></a>
## CU04 · Consultar antes del inicio

**Quién y cuándo.** Destinatario verificado de vivienda y mascota.

**Recorrido.** El jueves consulta la comida del viernes. La vista indica cuándo estará disponible la llave.

**Variantes.** Otro destinatario solo tiene alimentación. La API omite el valor de la llave y toda sección sin permiso.

**Resultado observable.** Desde el inicio exacto se puede consultar la ubicación autorizada de la llave.

[T03](../entrega/tareas-h0.md#t03) · [T07](../entrega/tareas-h1.md#t07) · [T14](../entrega/tareas-h2.md#t14) · [T17](../entrega/tareas-h2.md#t17) · [T31](../entrega/tareas-h4.md#t31)

<a id="cu05"></a>
## CU05 · Verificar invitación

**Quién y cuándo.** Destinatario con enlace y buzón.

**Recorrido.** Abre el enlace, solicita el código al correo asociado y lo verifica en su navegador.

**Variantes.** Reenviar el enlace a otra persona mantiene el buzón asignado. Una sesión caducada requiere nueva verificación.

**Resultado observable.** Se crea sesión limitada a esa invitación.

[T08](../entrega/tareas-h1.md#t08) · [T09](../entrega/tareas-h1.md#t09) · [T12](../entrega/tareas-h1.md#t12) · [T32](../entrega/tareas-h4.md#t32)

<a id="cu06"></a>
## CU06 · Confirmar recepción

**Quién y cuándo.** Destinatario con sesión vigente.

**Recorrido.** Consulta instrucciones, abre un contacto externo y pulsa «Confirmo que lo he recibido».

**Variantes.** Si sale antes de pulsar, el creador sigue viendo pendiente. Repetir la acción conserva la fecha original.

**Resultado observable.** El creador ve recepción de esa persona y versión.

[T10](../entrega/tareas-h1.md#t10) · [T12](../entrega/tareas-h1.md#t12) · [T31](../entrega/tareas-h4.md#t31) · [T32](../entrega/tareas-h4.md#t32)

<a id="cu07"></a>
## CU07 · Corregir, revocar o vencer

**Quién y cuándo.** Creador con dos invitaciones.

**Recorrido.** Revisa los campos de la dirección errónea y la sustituye. La nueva persona verifica su correo.

**Variantes.** La invitación antigua termina incluso en navegador recordado. Retirada manual o fin de plazo también cierran las consultas y fotos.

**Resultado observable.** La otra persona conserva su acceso hasta su propio fin.

[T11](../entrega/tareas-h1.md#t11) · [T12](../entrega/tareas-h1.md#t12) · [T14](../entrega/tareas-h2.md#t14) · [T31](../entrega/tareas-h4.md#t31)

<a id="cu08"></a>
## CU08 · Mantener una ficha en familia

**Quién y cuándo.** Creador y colaborador asignado.

**Recorrido.** El creador otorga edición. El familiar cambia el teléfono del veterinario. El creador revisa la nueva ficha.

**Variantes.** Un colaborador de consulta solo puede leer. Editar la ficha base conserva la versión ya compartida.

**Resultado observable.** El creador decide si publica la actualización.

[T13](../entrega/tareas-h2.md#t13) · [T20](../entrega/tareas-h2.md#t20)

<a id="cu09"></a>
## CU09 · Compartir apoyos personales

**Quién y cuándo.** Creador con ficha de adulto o mayor.

**Recorrido.** Registra ayuda práctica y contacto. En mayor añade nivel y nota de movilidad, visión o audición. Asigna salud expresamente a quien la necesita.

**Variantes.** Un control desconocido se distingue de un campo sin respuesta. Las dimensiones se muestran por separado.

**Resultado observable.** La persona destinataria recibe el significado y la nota autorizados.

[T15](../entrega/tareas-h2.md#t15)

<a id="cu10"></a>
## CU10 · Preparar el intercambio de un niño

**Quién y cuándo.** Creador con ficha de niño.

**Recorrido.** Conserva colegio, contactos autorizados y rutina habitual en la ficha. En el borrador del viernes anota mochila, abrigo y cuaderno, y si cada elemento va con el niño, debe volver, se queda en una casa o se ha olvidado. Puede indicar dónde queda.

**Variantes.** El siguiente intercambio tiene otra lista independiente. Cada destinatario solo recibe la pertenencia y nota elegidas para él; la lista no se convierte en tareas que marcar.

**Resultado observable.** Se conserva la rutina y cada entrega muestra sus propias pertenencias.

[T16](../entrega/tareas-h2.md#t16)

<a id="cu11"></a>
## CU11 · Encargar plantas, vivienda o local

**Quién y cuándo.** Creador con espacios.

**Recorrido.** Crea una ficha `plant`, `home` o `business`; registra cuidados independientes por planta, o zonas, instrucciones generales, llegada, incidencias y contacto. Para un local añade apertura, cierre y equipos. En la vivienda puede vincular fichas propias de plantas o mascotas para organizarse. El titular elige por destinatario las fichas y zonas concretas que incluirá.

**Variantes.** El vínculo no comparte datos ni autoriza una ficha: hay que seleccionarla por separado. Las zonas privadas permanecen omitidas. Los códigos, la alarma y la ubicación de llaves solo muestran su hora disponible antes del inicio y se desbloquean al comenzar.

**Resultado observable.** El resumen identifica cada lugar, cuidado y contacto autorizado.

[T17](../entrega/tareas-h2.md#t17)

<a id="cu12"></a>
## CU12 · Prestar un vehículo u objeto

**Quién y cuándo.** Creador que prepara préstamo.

**Recorrido.** Crea la ficha reusable del vehículo (tipo, identificación, cuidados, documentos y asistencia) y elige para esta ocasión si la persona lo conducirá o custodiará. Añade recogida, devolución, estado y accesorios de ese préstamo. Para un objeto conserva componentes e instrucciones en la ficha, y registra separadamente la entrega y devolución de cada ocasión. Para «Otro» escribe título obligatorio, instrucciones y bloques informativos opcionales.

**Variantes.** Solo conducción permite seleccionar documentación a bordo y las indicaciones de manejo; custodia no puede recibirlas, incluso si se manipula la solicitud. «No lo sé» no afirma que un documento esté presente. Un segundo préstamo del mismo objeto mantiene su propio estado y no borra sus componentes. La lista de «Otro» orienta, pero no marca tareas como realizadas.

**Resultado observable.** Cada destinatario recibe el resumen que corresponde a su encargo.

[T18](../entrega/tareas-h2.md#t18)

<a id="cu13"></a>
## CU13 · Repetir y ampliar

**Quién y cuándo.** Creador con calendario.

**Recorrido.** Programa un paseo diario, en días elegidos, semanal o cada dos semanas en la zona del lugar; fija una fecha final inclusiva y comprueba la vista previa. La app resuelve cada fecha con la zona IANA para conservar la hora local aunque cambie la estación. Cada fecha queda como borrador y se publica después de revisar su vista previa. Edita solo una ocurrencia o aplica los cambios a esa y las futuras.

**Variantes.** Puede elegir esta y futuras; las anteriores mantienen su contenido y periodo. Si una fecha produce una hora ambigua o inexistente, se pide corregir la hora y no se crea una serie parcial. Si ya hay ocurrencias futuras publicadas, la copia masiva se rechaza sin cambios. Quien viaje ve ambas horas. La ampliación del plazo solo está disponible antes del vencimiento y afecta a la ocurrencia seleccionada.

**Resultado observable.** Las ocurrencias conservan su hora local y las pasadas mantienen sus instrucciones.

[T19](../entrega/tareas-h2.md#t19)

<a id="cu14"></a>
## CU14 · Comunicar un cambio importante

**Quién y cuándo.** Creador con relevo activo.

**Recorrido.** Tras actualizar una ficha, el creador compara el snapshot publicado con la ficha actual. La app muestra por destinatario solo los campos seleccionados que cambian. El creador revisa y publica expresamente; cada destinatario afectado obtiene una versión cifrada propia y un correo genérico. El destinatario ve los campos cambiados y, si algún cambio es importante, confirma la nueva versión.

**Variantes.** Un cambio base sin publicar no genera aviso. Una publicación de un campo invisible tampoco informa al otro receptor. Medicación/alergias, contactos o instrucciones de emergencia, instrucciones de acceso y campos que el creador marcó como importantes requieren una recepción nueva. Los demás cambios conservan la recepción anterior como suficiente. Si la ficha cambia después de la comparación, se pide revisar otra vez y no se publica contenido obsoleto.

**Resultado observable.** Cada versión mantiene su fecha de publicación y cada recepción conserva su propia fecha. Solo las personas afectadas ven los campos autorizados que cambiaron.

[T20](../entrega/tareas-h2.md#t20)

<a id="cu15"></a>
## CU15 · Ordenar o eliminar una ficha

**Quién y cuándo.** Creador con relevo compuesto.

**Recorrido.** Archiva y recupera una ficha; los relevos ya preparados y publicados se mantienen. Para eliminar definitivamente, revisa el número de relevos, destinatarios con acceso vigente y si se retirará una foto; confirma con esa vista de impacto actual.

**Variantes.** Cancelar conserva todo. Si el impacto cambia desde la revisión, se recalcula y no se elimina. El borrado retira vistas previas, fotos y versiones históricas que contenían la ficha. Si una invitación incluye otras fichas, conserva esas fichas; si no queda ninguna, revoca invitación y sesiones.

**Resultado observable.** Si era la única ficha, termina el acceso.

[T21](../entrega/tareas-h2.md#t21)

<a id="cu16"></a>
## CU16 · Organizar el día

**Quién y cuándo.** Creador en Inicio o destinatario con invitación.

**Recorrido.** El creador consulta próximos relevos y confirmaciones pendientes en Inicio, y filtra fichas y relevos por tipo o estado. El destinatario puede activar un recordatorio por correo para la hora de inicio, desactivarlo antes del envío y abrir un teléfono compartido desde el dispositivo.

**Variantes.** Un panel vacío se omite. Los recordatorios empiezan apagados y se pueden desactivar. El aviso no contiene instrucciones; no se envía si se revoca o vence la invitación.

**Resultado observable.** Las acciones de contacto ocurren fuera de la aplicación.

[T22](../entrega/tareas-h2.md#t22)

<a id="cu17"></a>
## CU17 · Proteger o recuperar la cuenta

**Quién y cuándo.** Titular con un método configurado.

**Recorrido.** Añade passkey, Google o TOTP, guarda códigos de recuperación y revisa sesiones. Restablece contraseña por correo si procede.

**Variantes.** Una acción sensible exige autenticación reciente. El último método se reemplaza antes de retirarlo. La recuperación respeta MFA.

**Resultado observable.** Cambios notificados y sesiones retiradas invalidadas en servidor.

[T23](../entrega/tareas-h3.md#t23) · [T24](../entrega/tareas-h3.md#t24) · [T25](../entrega/tareas-h3.md#t25)

<a id="cu18"></a>
## CU18 · Exportar información propia

**Quién y cuándo.** Creador autenticado.

**Recorrido.** Solicita JSON con fotos o PDF legible de una ficha o relevo autorizado y descarga.

**Variantes.** Si la ficha se elimina antes de descargar, el servicio vuelve a comprobar autorización y contenido.

**Resultado observable.** El archivo descargado queda bajo control del titular.

[T26](../entrega/tareas-h3.md#t26)

<a id="cu19"></a>
## CU19 · Cerrar cuenta y atender supresión

**Quién y cuándo.** Titular reautenticado y responsable de instancia.

  **Recorrido.** El titular reautenticado solicita el cierre. Se retiran enlaces, sesiones y colaboraciones en ambos sentidos; comienza la ventana cancelable de 30 días. El correo verificado recibe el enlace de cancelación de un solo uso. Al vencer el plazo, la purga elimina la cuenta y sus datos.

  **Variantes.** Cancelar desde el correo permite volver a iniciar sesión, pero no reactiva enlaces ni sesiones retirados. La supresión inmediata es otro flujo, exige reautenticación y confirmación explícita, y no tiene recuperación. El historial de un relevo publicado o cancelado se conserva 90 días desde su fin; una ficha eliminada se retira de inmediato.

**Resultado observable.** Vencido el plazo se completa el borrado y queda evidencia operativa mínima.

[T27](../entrega/tareas-h3.md#t27) · [T30](../entrega/tareas-h4.md#t30) · [T31](../entrega/tareas-h4.md#t31) · [T33](../entrega/tareas-h4.md#t33)

<a id="cu20"></a>
## CU20 · Denunciar y bloquear

**Quién y cuándo.** Persona afectada y responsable designado.

**Recorrido.** Desde una invitación verificada, elige una categoría, puede añadir una explicación y denuncia; el enlace actual y sus sesiones se retiran. Como acción distinta, bloquea durante 90 días futuras invitaciones de ese remitente al mismo buzón verificado; la invitación actual también se retira. El responsable revisa informes mediante acceso operativo restringido, sin un endpoint público de consulta.

**Variantes.** Un fallo de correo se trata por el circuito de envío. Los límites de abuso ofrecen espera y respuesta genérica.

**Resultado observable.** La persona recibe confirmación de retirada o bloqueo. Si el remitente intenta publicar o cambiar el destinatario durante el bloqueo, la aplicación impide el envío con un error genérico. El informe se elimina a los 180 días.

[T28](../entrega/tareas-h3.md#t28) · [T30](../entrega/tareas-h4.md#t30)

<a id="cu21"></a>
## CU21 · Entender el servicio

**Quién y cuándo.** Visitante en móvil o escritorio.

**Recorrido.** Lee cómo funciona, privacidad, FAQ y ayuda. Elige preparar su relevo o abrir el ya recibido.

**Variantes.** Puede completar el recorrido por teclado, recuperar el foco tras un error y consultar las cookies necesarias.

**Resultado observable.** La persona llega al flujo correcto y reconoce quién recibirá sus datos. La primera capa describe la selección por destinatario, datos opcionales sensibles, uso de proveedores de la instancia, plazos conocidos, ausencia de copias y cómo encontrar a la persona operadora. No suplanta los datos legales propios de cada despliegue. El inventario de cookies coincide con la implementación; no existe consentimiento para categorías opcionales mientras no se usen.

[T29](../entrega/tareas-h3.md#t29) · [T31](../entrega/tareas-h4.md#t31) · [T33](../entrega/tareas-h4.md#t33)
