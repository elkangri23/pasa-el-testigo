# Protocolo de rendimiento para auditoría

**Pregunta.** ¿Cuánto tarda una persona en abrir y confirmar un relevo desde móvil cuando otras familias están usando el mismo VPS? Los presupuestos de API y capacidad siguientes son propuestas para el piloto. La primera ejecución establecerá la línea base.

## Entorno y carga repetible

- Usar una instancia aislada comparable a la prevista. Registrar CPU, RAM, disco, sistema, versiones, límites de conexiones, revisión, proxy, red y si el generador corre en otra máquina. Medir build de producción. Usar un capturador local de correo y anotar por separado la entrega real al proveedor cuando se evalúe.
- Semilla propuesta por ejecución: 100 creadores ficticios, 10 fichas por cuenta, 5 relevos por cuenta, dos invitaciones por relevo y tres versiones por invitación. Distribuir cuentas e invitaciones entre clientes. Preparar fondos de invitaciones y versiones nuevas para medir confirmación y publicación reales. Reservar cinco fotos sintéticas de tamaños conocidos, incluida una cerca del límite.
- Perfil API normal: calentamiento de 2 minutos, después 10 minutos a 10 peticiones/s con un generador de tasa fija y límite de 50 clientes concurrentes. Mezcla objetivo: 60 % leer resumen, 15 % listar fichas, 10 % vista previa, 10 % confirmar por primera vez y 5 % publicar. Medir también las solicitudes que el generador no pudo iniciar.
- Pico de exploración: tras recuperar reposo, subir de 10 a 30 peticiones/s en 2 minutos, mantener 3 minutos y volver a 10 durante 2 minutos. Registrar a qué tasa crecen cola, tiempos o errores. El pico informa capacidad. El objetivo de aceptación de API se aplica a carga normal.
- Repetir tres veces con la misma semilla restablecida y las mismas condiciones. Registrar caché fría por separado de caché caliente. Aislar peticiones de preparación, descargas y fallos deliberados del perfil normal. No usar caché compartida de contenido privado como optimización.
- Móvil sintético: viewport 390 × 844, CPU ralentizada ×4, bajada 1,6 Mbit/s, subida 0,75 Mbit/s y latencia añadida de 150 ms. Documentar herramienta, versión y semántica de latencia. Ejecutar 20 navegaciones frías por pantalla para landing y resumen verificado. Repetir en escritorio indicando el perfil exacto. Realizar interacciones reproducibles de selección, expansión de bloque y confirmación.

**Ruta de fotos.** Medir por separado carga de imágenes sintéticas de 100 KiB, 1 MiB, 4 MiB y cerca del límite de 5 MiB, más una carga rechazada. Registrar tiempo total y p95 de recodificación/carga, descarga autorizada, consumo máximo de memoria, bytes procesados, CPU y disco. Incluir JPEG, PNG y WebP, imagen normalizada de 2048 px, una foto histórica enlazada a versión y la denegación después de revocación. Las respuestas privadas no se cachean; medir lectura real del volumen cifrado, no un mock de la ruta.

| Indicador | Presupuesto candidato | Cómo interpretarlo |
|---|---|---|
| GET resumen y lista | p95 ≤ 400 ms por ruta | Medir desde el cliente de carga hasta respuesta completa. Publicar p50, p95, p99, tamaño de muestra y peticiones/s reales. |
| POST vista previa | p95 ≤ 600 ms | Usar dos fichas, dos selecciones y tres versiones existentes. Incluir autorización y proyección. |
| POST confirmación | p95 ≤ 500 ms | Medir primera escritura por versión y verificar unicidad por separado. |
| POST publicación | p95 ≤ 1 s | Hasta que se confirma persistencia y encolado. Medir espera hasta correo como métrica independiente. |
| Errores y saturación | < 1 % de fallos inesperados y cero pérdidas de peticiones programadas en carga normal | Incluir timeouts y errores inesperados. Reportar 429 por separado y contarlos como fallo si aparecen en el perfil de uso normal dimensionado. |
| Móvil y escritorio | Referencias p75 LCP ≤ 2,5 s, INP ≤ 200 ms y CLS ≤ 0,1 | Comparar LCP y CLS sintéticos por pantalla y perfil. Medir latencia de interacción en recorridos controlados e identificarla como muestra de laboratorio. Una corrida de laboratorio no acredita el p75 de usuarios reales. [Web Vitals](https://web.dev/articles/vitals) |

**Trabajo simultáneo.** Repetir el perfil normal mientras un titular exporta una cuenta con fotos y el trabajo de retención procesa 100 historiales ficticios vencidos. Registrar duración, cola, CPU, memoria máxima, disco, conexiones y esperas de PostgreSQL. Repetir una lectura autorizada y otra revocada mientras se purga. Registrar si la denegación sigue siendo inmediata en la siguiente petición.

**Atribución de esperas PostgreSQL (auditoría optativa).** Con `DB_QUERY_ATTRIBUTION=1`, cada consulta SQL de una petición recibe un comentario fijo con `controlador.método@fase`, derivado de metadatos internos y de una cabecera de fase validada. El muestreador puede extraer únicamente esa etiqueta de `pg_stat_activity.query` para consultas activas; nunca debe exportar el texto SQL completo ni valores enlazados. Las consultas nombradas/configuradas que no sean cadenas quedan sin etiqueta. El sondeo de `pg_stat_activity` es instantáneo y puede perder esperas cortas: informar por separado consultas activas etiquetadas, esperas observadas por operación y casos sin etiqueta. La instrumentación está desactivada por defecto y no debe habilitarse con etiquetas originadas en datos de usuario.

En un stack local aislado se puede pasar `-VerifyWaitAttribution` al runner T32: ejecuta `SELECT pg_sleep(2)` con una etiqueta sintética y sondea cada 50 ms, restringido a hosts de base de datos locales o al servicio Compose `db`. Esto valida el camino de etiquetado/extracción y debe registrarse separado de la carga de aplicación; no representa latencia ni espera normal del producto.

**Cálculo.** Excluir calentamiento. Calcular cada percentil ordenando las muestras de esa ruta en esa ejecución y eligiendo la posición superior correspondiente. Informar de las tres corridas individualmente. Para la decisión propuesta usar el peor p95 por ruta. Declarar «medición insuficiente» ante perfil incompleto o muestra que no represente la ruta. Comparar candidata y línea base solo con misma semilla, perfil y entorno.

**Retest.** Si se excede presupuesto, identificar ruta y recurso saturado, registrar hipótesis, cambiar una variable y repetir el mismo perfil. El informe guarda configuración, semilla, versión del generador, resultado bruto depurado, tabla agregada y efecto de la corrección. La versión inicial funciona sin analítica de comportamiento de usuarios. [Plantilla de informe](plantilla-informe.md)
