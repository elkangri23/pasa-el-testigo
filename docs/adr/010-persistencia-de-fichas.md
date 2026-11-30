# ADR-010 · Persistencia cifrada de fichas con revisión optimista

**Estado.** Aceptada e implementada en T05 el 30 de noviembre de 2026.

**Contexto.** La ficha reutilizable puede incluir nombre, rutina, salud y contactos. T05 necesita que una persona titular pueda crear y editar su primera ficha desde el navegador, que cada cambio se guarde sin una acción extra y que una escritura lenta no reemplace silenciosamente una edición más reciente. El titular autenticado es la única autoridad disponible en esta entrega; los roles de colaborador llegarán en T13.

**Decisión.** El API guarda en `cards` el propietario, la categoría, el subtipo, una revisión entera y un único sobre cifrado AES-256-GCM para el contenido JSON de la ficha. La carga útil completa usa el contexto `cards:{id}:payload`, que vincula el ciphertext al identificador de ficha. La clave se obtiene del keyring local definido en ADR-004. Solo los metadatos mínimos para autorización, tipo, versión y orden se mantienen fuera del cifrado. Las rutas de lectura y escritura requieren la sesión de cuenta vigente y filtran siempre por `owner_id`.

Cada actualización envía `revision` junto con la carga útil completa. PostgreSQL incrementa la revisión solo si coincide con la que leyó la interfaz. Si otra sesión escribió antes, la API devuelve `409 REVISION_CHANGED` y no aplica la actualización obsoleta. La interfaz espera 700 ms desde la última edición, serializa las escrituras y comunica si guarda, terminó o necesita recargar.

**Alternativas.** Cifrar cada campo por separado facilitaría cambios parciales, pero crea más envoltorios y riesgo de olvidar cifrar un campo nuevo. Guardar JSON en claro simplifica búsquedas y actualización, pero deja expuestos nombres, teléfonos y notas en una extracción de la base. Para la primera ficha se elige el sobre único y se evita buscar por el contenido. Se reconsiderará si una necesidad de búsqueda o colaboración hace que el cifrado por campo compense su complejidad.

**Consecuencias.** La aplicación descifra todos los nombres al listar las fichas del titular; el volumen esperado del MVP es pequeño. El tamaño máximo y las filas repetibles se validan en el servidor. Una modificación de cualquier bloque incrementa una sola revisión. El respaldo de claves sigue siendo responsabilidad del operador y aplica ADR-003/004. No se registran payloads, nombres, contactos, tokens ni claves.

**Evidencia.** `pnpm build` compila web, contratos y API. `pnpm auth:verify` incluye creación y lectura tras una petición nueva, lista del titular, dos tomas que conservan cantidad/unidad/hora, cifrado opaco en la base, `409` para revisión obsoleta y `404` al leer o modificar la ficha desde otra cuenta. [Tarjeta T05](../entrega/tareas-h1.md#t05).
