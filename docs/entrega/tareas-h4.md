# H4 · Candidata a publicación

El [backlog](backlog.md) mantiene el estado de cada tarea. Para trabajar en una, abre solo su sección y las referencias indicadas. El resultado esperado describe el comportamiento que debe poderse observar al cerrar la tarea.

<a id="t30"></a>
## T30 · Preparar operación y despliegue

**Entrada.** [T03](../entrega/tareas-h0.md#t03), [T14](../entrega/tareas-h2.md#t14), [T27](../entrega/tareas-h3.md#t27), [T28](../entrega/tareas-h3.md#t28). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §9–10, 12–13, 16–17](../../Pasa_el_Testigo_Especificacion.md) · [CU19](../producto/casos-de-uso.md#cu19) · [CU20](../producto/casos-de-uso.md#cu20).

**Lectura específica.** [Procedimiento de operación](../auditoria/operacion.md) · [ADR-003](../adr/003-sin-copias.md).

**Entrega.** Ejecutar el procedimiento en un entorno de ensayo con configuración equivalente al VPS, registrar migración, rotación y respuesta a un incidente simulado.

**Aceptación.** Solo se exponen servicios públicos previstos. Un despliegue fallido permite volver a una versión compatible. Se documentan pérdida posible y migraciones irreversibles.

**Evidencia.** Acta de operación y revisión de configuración sin secretos.

<a id="t31"></a>
## T31 · Auditar producto, privacidad, seguridad y accesibilidad

**Entrada.** [T12](../entrega/tareas-h1.md#t12), [T15](../entrega/tareas-h2.md#t15), [T16](../entrega/tareas-h2.md#t16), [T17](../entrega/tareas-h2.md#t17), [T18](../entrega/tareas-h2.md#t18), [T19](../entrega/tareas-h2.md#t19), [T20](../entrega/tareas-h2.md#t20), [T21](../entrega/tareas-h2.md#t21), [T22](../entrega/tareas-h2.md#t22), [T25](../entrega/tareas-h3.md#t25), [T26](../entrega/tareas-h3.md#t26), [T27](../entrega/tareas-h3.md#t27), [T28](../entrega/tareas-h3.md#t28), [T29](../entrega/tareas-h3.md#t29), [T30](../entrega/tareas-h4.md#t30). [Spec de trabajo](../specs/experiencia.md) · [v1.2 §9–11, 14, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU04](../producto/casos-de-uso.md#cu04) · [CU06](../producto/casos-de-uso.md#cu06) · [CU07](../producto/casos-de-uso.md#cu07) · [CU19](../producto/casos-de-uso.md#cu19) · [CU21](../producto/casos-de-uso.md#cu21).

**Lectura específica.** [Matriz de auditoría](../auditoria/plan.md) · [Trazabilidad](../entrega/trazabilidad.md).

**Entrega.** Ejecutar la matriz de auditoría contra la candidata. Registrar por separado evidencia automática, comprobación manual y revisión especializada pendiente.

**Aceptación.** Cada control tiene estado, evidencia o motivo de bloqueo. Los hallazgos incluyen impacto, responsable y criterio de cierre.

**Evidencia.** Informe fechado y matriz de cobertura.

<a id="t32"></a>
## T32 · Medir rendimiento y capacidad

**Entrada.** [T30](../entrega/tareas-h4.md#t30). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §7, 10, 12](../../Pasa_el_Testigo_Especificacion.md) · [CU03](../producto/casos-de-uso.md#cu03) · [CU05](../producto/casos-de-uso.md#cu05) · [CU06](../producto/casos-de-uso.md#cu06).

**Lectura específica.** [Protocolo de rendimiento](../auditoria/rendimiento.md) · [Plantilla de informe](../auditoria/plantilla-informe.md).

**Entrega.** Ejecutar el protocolo de rendimiento en el entorno declarado. Medir por ruta y perfil, investigar desviaciones y repetir con la misma carga.

**Aceptación.** Las tres repeticiones tienen métricas por operación, volumen, errores, saturación y dictamen frente al objetivo propuesto.

**Evidencia.** Informe de rendimiento y tablas agregadas.

<a id="t33"></a>
## T33 · Resolver salida de la v1

**Entrada.** [T31](../entrega/tareas-h4.md#t31), [T32](../entrega/tareas-h4.md#t32). [Spec de trabajo](../specs/experiencia.md) · [v1.2 §2, 9–17](../../Pasa_el_Testigo_Especificacion.md) · [CU19](../producto/casos-de-uso.md#cu19) · [CU21](../producto/casos-de-uso.md#cu21).

**Lectura específica.** [Trazabilidad](../entrega/trazabilidad.md) · [Plantilla de informe](../auditoria/plantilla-informe.md).

**Entrega.** Cruzar criterios §14 con evidencias, revisar identidad, licencia MIT, canal de seguridad, textos reales y riesgo sin copias. Registrar la decisión del responsable de la instancia.

**Aceptación.** El responsable puede identificar qué se entrega, qué impide abrir y qué riesgo acepta. La autorización de publicación queda registrada aparte.

**Evidencia.** Acta de salida vinculada al informe y al número de versión.
