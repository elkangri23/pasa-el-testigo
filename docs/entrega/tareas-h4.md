# H4 · Candidata a publicación

El [backlog](backlog.md) mantiene el estado de cada tarea. Para trabajar en una, abre solo su sección y las referencias indicadas. El resultado esperado describe el comportamiento que debe poderse observar al cerrar la tarea.

<a id="t30"></a>
## T30 · Preparar operación y despliegue

**Entrada.** [T03](../entrega/tareas-h0.md#t03), [T14](../entrega/tareas-h2.md#t14), [T27](../entrega/tareas-h3.md#t27), [T28](../entrega/tareas-h3.md#t28). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §9–10, 12–13, 16–17](../../Pasa_el_Testigo_Especificacion.md) · [CU19](../producto/casos-de-uso.md#cu19) · [CU20](../producto/casos-de-uso.md#cu20).

**Lectura específica.** [Procedimiento de operación](../auditoria/operacion.md) · [ADR-003](../adr/003-sin-copias.md).

**Entrega.** Proveer un perfil local de ensayo con proxy de borde, límites por IP, readiness y servicios privados; ejecutar con datos ficticios el procedimiento de despliegue, migración, verificación de claves y recuperación ante un fallo simulado. Mantener el inventario real del VPS separado del repositorio.

**Aceptación.** (1) El ensayo publica solo el proxy en loopback; API, PostgreSQL y Mailpit no reciben puertos públicos. El ejemplo de desarrollo puede mantener puertos de loopback para depuración y no se presenta como despliegue real. (2) La limitación usa la IP de conexión observada por Nginx, no `X-Forwarded-For` aportado por el cliente; el upstream sobrescribe esa cabecera. (3) Readiness espera por PostgreSQL y queda fuera de las rutas públicas del proxy. (4) Un fallo simulado se detecta y el servicio vuelve a estado saludable tras reiniciar. (5) La secuencia de versión anterior/nueva explica compatibilidad de esquema y migración hacia delante; no se promete rollback de datos. (6) Se conserva la decisión de no tener copias y se registra su pérdida irreversible. Configuración de dominio, TLS, alojamiento, política de logs y proveedores efectivos se completan y revisan al preparar el VPS real.

**Evidencia.** [Acta T30](../evidencia/t30/acta.md), configuración de ensayo con valores ficticios y revisión de que `.env`, claves y ficheros privados de producción permanecen fuera de Git. La ejecución local no sustituye el ensayo contra el proveedor/VPS elegido.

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

### T32-02 · Atribuir esperas PostgreSQL y validar instancia representativa

**Entrada.** Hallazgo T32-02 del [informe de rendimiento](../evidencia/t32/informe.md#decisión-y-trabajo-pendiente). La atribución SQL del overlay de auditoría es optativa y está desactivada por defecto.

**Entrega.** Etiquetar consultas activas solo con el controlador, método y fase validados; derivar la etiqueta de `pg_stat_activity` sin exportar texto SQL ni valores. Ejecutar el mismo perfil en una instancia aislada con CPU, memoria, disco, proxy y límites registrados como representativos de la topología prevista.

**Aceptación.** El informe distingue consultas activas etiquetadas, esperas observadas por operación, actividad sin etiqueta y ventanas sin waits. No se afirma una correlación cuando el muestreo no capturó eventos. Se conservan tres ejecuciones comparables, configuración/versión y recursos; las credenciales se obtienen fuera del repositorio. La instancia y sus cuotas están acordadas y documentadas antes del ensayo.

**Estado actual.** La atribución local está demostrada. Bloqueada hasta que la persona responsable seleccione la instancia y complete la [ficha de entorno representativo](../evidencia/t32/plantilla-entorno-representativo.md); no se tratará un perfil sintético como sustituto.

**Evidencia.** [Artefactos T32 y dictamen](../evidencia/t32/informe.md), NDJSON por ejecución, CSV de recursos/esperas y JSON de llamadas PostgreSQL agregado.

### T32-03 · Corregir exportación PDF de ficha con foto

**Entrada.** Hallazgo T32-03 del [informe de rendimiento](../evidencia/t32/informe.md#retencion-y-exportacion-con-trafico-concurrente).

**Entrega.** Corregir el manejo de bytes de foto al generar el PDF de una ficha.

**Aceptación.** Exportar JPEG, PNG y WebP desde una ficha devuelve un PDF válido; también se conserva la exportación de una ficha sin foto. Repetir la muestra concurrente y verificar cero respuestas 5xx.

**Evidencia.** Pruebas existentes del módulo de exportación y repetición del perfil T32.

<a id="t33"></a>
## T33 · Resolver salida de la v1

**Entrada.** [T31](../entrega/tareas-h4.md#t31), [T32](../entrega/tareas-h4.md#t32). [Spec de trabajo](../specs/experiencia.md) · [v1.2 §2, 9–17](../../Pasa_el_Testigo_Especificacion.md) · [CU19](../producto/casos-de-uso.md#cu19) · [CU21](../producto/casos-de-uso.md#cu21).

**Lectura específica.** [Trazabilidad](../entrega/trazabilidad.md) · [Plantilla de informe](../auditoria/plantilla-informe.md).

**Entrega.** Cruzar criterios §14 con evidencias, revisar identidad, licencia MIT, canal de seguridad, textos reales y riesgo sin copias. Registrar la decisión del responsable de la instancia.

**Aceptación.** El responsable puede identificar qué se entrega, qué impide abrir y qué riesgo acepta. La autorización de publicación queda registrada aparte.

**Evidencia.** Acta de salida vinculada al informe y al número de versión.
