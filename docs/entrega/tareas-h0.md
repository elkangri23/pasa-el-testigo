# H0 · Base reproducible

El [backlog](backlog.md) mantiene el estado de cada tarea. Para trabajar en una, abre solo su sección y las referencias indicadas. El resultado esperado describe el comportamiento que debe poderse observar al cerrar la tarea.

<a id="t01"></a>
## T01 · Crear el espacio de trabajo

**Entrada.** Carpeta de proyecto y especificación v1.2. [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §12–13](../../Pasa_el_Testigo_Especificacion.md) · [CU01](../producto/casos-de-uso.md#cu01).

**Lectura específica.** [Arquitectura](../tecnica/plan-de-preparacion.md) · [ADR-001](../adr/001-arquitectura.md).

**Entrega.** Crear el monorepo pnpm, web Next.js, API NestJS y paquete de contratos en TypeScript. Documentar las versiones elegidas y el arranque local.

**Aceptación.** Desde una copia limpia se resuelven dependencias con el fichero de bloqueo y ambas aplicaciones arrancan con la configuración de ejemplo.

**Evidencia.** Instrucciones reproducibles, versiones y salida de arranque depurada.

<a id="t02"></a>
## T02 · Conectar API y persistencia local

**Entrada.** [T01](../entrega/tareas-h0.md#t01). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §12–13](../../Pasa_el_Testigo_Especificacion.md) · [CU01](../producto/casos-de-uso.md#cu01).

**Lectura específica.** [Arquitectura](../tecnica/plan-de-preparacion.md) · [Contratos de API](../specs/contratos-api.md).

**Entrega.** Añadir PostgreSQL en Compose, primera migración y ruta de disponibilidad. Diferenciar proceso vivo de base disponible.

**Aceptación.** Una base vacía acepta la migración. Si se detiene PostgreSQL, disponibilidad señala fallo y vuelve al restablecerlo.

**Evidencia.** Resultado con base disponible, detenida y recuperada.

<a id="t03"></a>
## T03 · Preparar protección de campos sensibles

**Entrada.** [T02](../entrega/tareas-h0.md#t02). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §9, 16](../../Pasa_el_Testigo_Especificacion.md) · [CU04](../producto/casos-de-uso.md#cu04).

**Lectura específica.** [ADR-004](../adr/004-claves.md).

**Entrega.** Aplicar el diseño de claves de ADR-004 una vez elegido para el entorno. Construir escritura, lectura y rotación con datos ficticios.

**Aceptación.** La base y los logs carecen del valor original. Un fallo de clave impide leer, una rotación interrumpida se puede reanudar.

**Evidencia.** Muestra saneada de formato y ensayo de interrupción.
