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

**Contrato de guardado propuesto.** Enviar identificador de revisión y solo bloques modificados. Un guardado obsoleto devuelve conflicto con opción de recargar conservando el texto local de la sesión. Quitar una fila repetible modifica solo esa fila. Campo vacío, «No lo sé» y «Ninguna conocida» son valores distinguibles.

**Fotos.** Solo en campos previstos. Validar contenido y tamaño en servidor, sanear metadatos de ubicación y aplicar autorización al original y sus derivados. Eliminar por ficha también cubre versiones históricas y fotos compartidas. [ADR-005](../adr/005-fotos.md)

**Colaboración.** Comprobar pertenencia y asignación por ficha antes de leer o modificar. Un editor modifica la base. La selección y el envío de una actualización a un relevo activo pertenecen al creador. [Matriz de permisos](../tecnica/dominio.md)
