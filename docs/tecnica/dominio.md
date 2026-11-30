# Modelo de dominio y autorización

Diseño lógico propuesto a partir de §§3–6, 8–9 y 18. Los nombres de las entidades describen responsabilidades y permiten elegir después las tablas físicas.

| Entidad | Identidad, relaciones y regla que protege |
|---|---|
| Cuenta y credencial | Una cuenta puede tener varios métodos de acceso y sesiones revocables. Su estado condiciona todas las operaciones de titular. |
| Ficha y asignación | Una ficha tiene un creador, un tipo y una revisión. Una asignación une cuenta y ficha con consulta o edición. Archivar afecta a la lista habitual. |
| Relevo y ocurrencia | Un relevo pertenece al creador. Su regla de calendario y zona generan periodos concretos con inicio, fin y notas de la ocasión. Un relevo puntual tiene una ocurrencia. |
| Invitación | Vincula una persona, su correo y el periodo autorizado. Corregir el correo crea una versión nueva bajo el mismo ID, rota el token y retira las sesiones previas; una revocación individual conserva la cronología pero niega consultas futuras. Propuesta para series: una invitación por destinatario y ocurrencia. Resolver la experiencia de envío de una serie en ADR-006 antes de T19. |
| Selección por destinatario | Una fila por destinatario y ficha con las rutas de campo permitidas. Nunca hereda campos de otra invitación. |
| Previsualización | Copia cifrada de la proyección seleccionada, asociada a destinatario, versión del borrador y revisiones de ficha. T08 la publica sin volver a leer la ficha viva. |
| Versión compartida | Pertenece a una invitación. Guarda la selección publicada y los valores de ese momento. Cada bloque conserva referencia a la ficha de origen para poder eliminarlo también del historial. |
| Foto | Pertenece a un campo de ficha. La versión identifica qué foto se compartió. Los bytes solo se sirven después de comprobar invitación, campo, vigencia y borrado. |
| Desafío y sesión de invitación | El código temporal vincula buzón, propósito e invitación. Una sesión identifica el navegador verificado y la invitación. Al cambiar destinatario se retiran todas las sesiones de la anterior. |
| Recepción | Una fila por invitación y versión confirmada. Se asigna hora del servidor al pulsar. Un índice único conserva la primera fecha ante un doble envío. |
| Aviso | Referencia el cambio y a quién afecta. Estados propuestos pendiente, enviado o fallido con reintento. El mensaje usa una plantilla sin contenido de la ficha. |

## Matriz de permisos

| Operación | Creador titular | Colaborador consulta | Colaborador edita | Destinatario verificado |
|---|---|---|---|---|
| Leer ficha base | Propia | Asignada | Asignada | Solo versión publicada |
| Modificar ficha base | Sí | Denegado | Solo asignada | Denegado |
| Asignar colaboradores, archivar o borrar | Sí | Denegado | Denegado | Denegado |
| Preparar, seleccionar y previsualizar | Propio relevo | Denegado | Denegado | Denegado |
| Invitar, sustituir, revocar o publicar cambios | Propio relevo | Denegado | Denegado | Denegado |
| Consultar resumen y fotos de una invitación | Vista previa propia | Denegado por ese rol | Denegado por ese rol | Solo campos autorizados, con vigencia y filtro horario |
| Confirmar recepción | Consulta resultados | Denegado | Denegado | Solo su invitación y versión vigente |
| Exportar o cerrar cuenta | Sus propios datos | Sus propios datos de cuenta | Sus propios datos de cuenta | Sin cuenta de destinatario |

Un mismo familiar puede ser colaborador e invitado. La asignación de ficha requiere una cuenta verificada y no concede permisos para administrar a otras personas. Cada petición usa el permiso del recurso y del contexto en que actúa. Un editor solo modifica la ficha asignada; consulta solo permite leer. Las rutas de borradores y relevos siguen limitadas al titular, así que ningún colaborador puede preparar o enviar una actualización desde la ficha compartida. Los vínculos entre fichas nunca amplían la selección.

## Estados que conviven

| Eje | Transición propuesta | Condición o efecto |
|---|---|---|
| Preparación | Borrador → compartido | El creador aprueba la vista individual y se guardan las versiones. Un borrador cancelado deja de publicarse. |
| Ocurrencia | Próxima → activa → completada | Antes de inicio hay acceso anticipado verificado. Durante el intervalo se habilitan los campos protegidos. Desde el fin el acceso está vencido. |
| Cancelación | Próxima/activa → cancelada | Propuesta administrativa para cancelar el periodo completo y cortar todas sus invitaciones. |
| Invitación | Emitida → verificada → revocada o vencida | Verificarse habilita una sesión. La vigencia y la revocación se comprueban en servidor en cada petición. |
| Recepción | Pendiente → recibida | Acción explícita por versión. Una actualización importante publicada abre otra recepción pendiente y conserva la anterior. |
| Sesión | Vigente → cerrada/inactiva | Caduca como máximo tras siete días de inactividad, o antes si termina o se revoca el acceso. Puede volver a verificar si la invitación sigue vigente. |

Ejemplo: a las 17:00 un mismo relevo está activo, A ha recibido la versión 2 y B sigue pendiente de la 1. Calcular estas etiquetas por separado evita que una confirmación cambie el estado del otro destinatario.

## Límites y concurrencia

- Intervalo propuesto cerrado al inicio y abierto al fin. Si coinciden fin y confirmación, la transacción vuelve a comprobar la hora del servidor y deniega la confirmación vencida.
- Al sustituir, rotar el token, actualizar la identidad cifrada, crear la versión y encolar aviso en la misma transacción; revocar sesiones y desafíos anteriores antes del commit. El nuevo destinatario verifica el buzón de forma independiente. Un fallo de transporte posterior se reintenta sobre la versión vigente. Al retirar, guardar la fecha de revocación y cortar sesiones/desafíos en la transacción; el estado de envío no puede reclamar invitaciones retiradas.
- Comparar el fin del relevo con el reloj de base de datos en cada lectura/confirmación/descarga y dentro de la operación de sustitución. Los procesos programados pueden limpiar datos vencidos, pero no conceden ni deniegan por sí mismos el acceso.
- La publicación compara la revisión previsualizada con la actual. Si cambió la selección, volver a previsualizar. Si se confirma una versión desplazada, devolver conflicto y mostrar el cambio.
- El borrado primero corta acceso a ficha y fotos. La eliminación física pendiente se reintenta hasta completar también versiones históricas y archivos derivados. Mantener trazabilidad del trabajo mediante identificadores operativos mínimos.
- Evaluar autorización a la hora de servir cada recurso. Las tareas programadas limpian datos vencidos y envían avisos. La disponibilidad del programador no decide si una sesión puede leer.
