# ADR-012 · Guardar el intercambio en el relevo

**Estado.** Aceptada e implementada en T16 el 30 de noviembre de 2026.

**Contexto.** La ficha infantil contiene información reutilizable entre hogares, como rutinas, colegio y contactos autorizados. Las pertenencias cambian en cada entrega. Si se guardan en la ficha, actualizar la mochila del viernes siguiente reescribe el historial práctico del viernes anterior y puede cambiar futuros relevos sin intención.

**Decisión.** Guardar la nota y las pertenencias del intercambio en el borrador del relevo, en un mapa asociado a las fichas infantiles incluidas. Persistirlo en `handoffs.exchange_ciphertext`, cifrado AES-256-GCM con contexto `handoffs:{id}:exchange`; incluir el contenido elegido en el snapshot cifrado por destinatario. El titular selecciona `exchange.belongings` y `exchange.note` por persona en la pantalla de campos. Un relevo independiente no copia las pertenencias del anterior. La selección permite los estados `carry`, `return`, `stays` y `forgotten` y una ubicación opcional.

**Alternativas.** Guardar las pertenencias en la ficha infantil sería sencillo, pero no permitiría mantener listas simultáneas por ocurrencia ni preservar los relevos anteriores. Una tabla normalizada de filas de intercambio facilitaría filtros, pero añade consultas y estado mutable sin necesidad del MVP. Se elige un JSON cifrado por relevo, con validación de forma y límites en la API.

**Consecuencias.** El dato no participa en la revisión reutilizable de la ficha; los cambios del borrador sí avanzan su revisión e invalidan las vistas previas como cualquier otro cambio de ocasión. La aplicación valida que el ID corresponde a una ficha infantil seleccionada. La rotación de claves incluye este ciphertext. El snapshot compartido contiene solo los campos elegidos por destinatario. [Acta T16](../evidencia/t16/acta.md).
