# Informe T32 · Medición exploratoria de rendimiento y capacidad

**Fecha:** 01-12-2026
**Revisión observada:** rama `feat/t32-rendimiento`, descendiente de `main` `b5a6be8`.
**Dictamen:** **medición local de la mezcla de rutas API; capacidad de producción no aceptada**. Las tres repeticiones más recientes cubren publicación y primer acuse v4 con 100 cuentas, dos fichas por destinatario y versiones previas v1–v3 en Compose aislado. No se extrapolan a un VPS ni a usuarios concurrentes de producción.

## Entorno y reproducibilidad

- Windows 11 build `26300.0`, Intel Core i7-1195G7 (8 procesadores lógicos, 15,7 GiB RAM), Node.js `v24.22.1`, pnpm `12.16.1`, Docker Engine `29.9.2`. Docker Desktop expuso 8 CPU y 7,58 GiB al contenedor. Imagen Node 24 Alpine para API y PostgreSQL 17 Alpine. No había proxy frontal ni límite individual de CPU/memoria por contenedor.
- Stack Compose dedicado `pasa-t32-bench`, API en loopback `127.0.0.1:3303`, DB y Mailpit propios. API compilada dentro del contenedor (`pnpm --filter @relevame/api build`) y ejecutada con `start`. Las corridas completas prepararon 100 cuentas, 1.000 fichas, 300 relevos publicados/verificados y 200 borradores para vistas previas. En las tres corridas más recientes, cada destinatario compartió dos fichas; cada relevo publicado tenía v1–v3 y se midió la publicación/acuse de v4.
- Credenciales y clave sintéticas aleatorias en un archivo temporal fuera del repositorio. El proyecto no leyó `.env`, ni se conectó a los servicios habituales. El stack de ensayo se detuvo y eliminó al terminar cada ejecución.
- Generador: [`scripts/performance/bench.mjs`](../../../scripts/performance/bench.mjs), Node `fetch`, llegada programada a tasa fija, límite configurable de concurrencia, latencia por respuesta, códigos HTTP, errores, arranques perdidos, concurrencia máxima, CPU/RSS del proceso generador.
- Perfil inicial de rutas públicas: tres repeticiones independientes de 15 s, 10 solicitudes/s, máximo 50 concurrentes; mezcla 60 % `GET /health/live`, 25 % `GET /health/ready`, 15 % `GET /accounts/google/availability`. Cada respuesta se leyó completa. Corridas y valores brutos: [01](corrida-01.json), [02](corrida-02.json), [03](corrida-03.json).
- Perfil autenticado exploratorio: tres repeticiones de 15 s, 10 solicitudes/s, máximo 50 concurrentes; 60 % `GET /handoffs/summary`, 15 % `GET /cards`, 10 % `POST /handoffs/:id/preview` y 15 % `GET /handoffs/:id`. Se usaron 100 sesiones sintéticas distribuidas entre las cuentas sembradas. Valores brutos NDJSON: [autenticadas](autenticadas.ndjson). La semilla creó los datos antes de medir; las cookies se mantuvieron en memoria del generador y no se escribieron al archivo.
- Perfil autenticado sostenido: calentamiento de 2 min y 3 ventanas de 10 min a 10 solicitudes/s con la misma estructura de semilla. Mezcla 60 % resumen, 15 % lista, 10 % vista previa y 15 % detalle. Datos: [resultados](autenticadas-completas.ndjson) y [recursos](recursos-auth-full.csv).
- Perfil autenticado completo con fixture base: tres corridas históricas de 10 min a 10 solicitudes/s con publicación/acuse v2; cada destinatario tenía una ficha seleccionada y el historial llegaba hasta v1. Artefactos: [corrida 1](autenticadas-fullflow-r1.ndjson), [corrida 2](autenticadas-fullflow-r2.ndjson), [corrida 3](autenticadas-fullflow-r3.ndjson).
- Perfil autenticado completo con fixture ampliado: tres corridas independientes; volumen reiniciado, 2 min de calentamiento y 10 min a 10 solicitudes/s. Mantiene mezcla exacta 60/15/10/10/5 (resumen, lista, vista previa, primer acuse y publicación), con 6.000 solicitudes por corrida y publicación de v4 seguida por dos primeros acuses v4. Cada destinatario tiene dos fichas seleccionadas, y cada invitación conserva v1–v3 antes de la ventana medida. Evidencia: [smoke de la mezcla rica](fullflow-rich-smoke.ndjson), [r1](autenticadas-fullflow-rich-r1.ndjson), [r2](autenticadas-fullflow-rich-r2.ndjson), [r3](autenticadas-fullflow-rich-r3.ndjson); [recursos](recursos-auth-rich-r1.csv) ([r2](recursos-auth-rich-r2.csv), [r3](recursos-auth-rich-r3.csv)); [esperas PostgreSQL](esperas-db-rich-r1.csv) ([r2](esperas-db-rich-r2.csv), [r3](esperas-db-rich-r3.csv)). El runner reproducible y con semilla de recursos/DB es [`run-rich-flow-bench.ps1`](../../../scripts/performance/run-rich-flow-bench.ps1).
- Perfil de pico autenticado: 20 pasos de 6 s desde 11 hasta 30 solicitudes/s, 3 min sostenidos a 30/s y 2 min de recuperación a 10/s sobre la misma escala de semilla. Datos: [resultados](pico-autenticado.ndjson) y [recursos](recursos-auth-peak.csv).
- Perfil de pico autenticado con mezcla completa: semilla aislada de 100 cuentas, 3.000 fichas, 1.500 relevos (463 para publicación y 1.037 para vistas previas); 2 min de calentamiento; 20 s de control a 10/s; rampa de 20 pasos de 6 s desde 11 hasta 30/s; 3 min a 30/s; 2 min de recuperación a 10/s. Evidencia: [resultados por fase](pico-fullflow-autenticado.ndjson), [recursos](recursos-auth-rich-peak.csv) y [actividad/esperas DB](esperas-db-rich-peak.csv); runner [`run-rich-peak-bench.ps1`](../../../scripts/performance/run-rich-peak-bench.ps1). Cada ciclo usa borradores distintos para sus dos vistas previas.
- Muestra local limitada con proxy: mismo runner, overlay de límites sintéticos (API 1 CPU/512 MiB, PostgreSQL 1 CPU/512 MiB, Nginx 0,25 CPU/128 MiB), 20 cuentas, calentamiento de 20 s, 20 s de control a 10/s, rampa de 6 s a 30/s, 60 s sostenidos a 30/s y 20 s de recuperación. La semilla y preparación se envían directamente a la API aislada; el tráfico medido atraviesa Nginx por `127.0.0.1:3304`. Se usa [una configuración Nginx de rendimiento](../../../nginx.performance.example.conf) con cuota elevada para el generador de una sola IP, por lo que esta muestra no evalúa los límites antiabuso normales. Los límites de recursos son artificiales y no representan un VPS. Evidencia: [fases](pico-fullflow-edge-limitado.ndjson), [recursos de API, DB y Nginx](recursos-auth-edge-limitado.csv), [actividad/esperas DB](esperas-db-edge-limitado.csv), [atribución DB](db-query-attribution-edge-limitado.json); se reproduce con `-ThroughEdge` en el [runner](../../../scripts/performance/run-rich-peak-bench.ps1).
- Muestra de viabilidad de atribución de consultas activas: el runner anota temporalmente las consultas SQL con una etiqueta fija de controlador/método/fase cuando está habilitada la auditoría; el sondeo extrae solo la etiqueta de `pg_stat_activity.query`. En una corrida local de 8 cuentas, 1.480 solicitudes medidas y 30 s a 30/s, se recogieron tres consultas activas etiquetadas (`publish`, `publishChanges` y `preview`), sin SQL ni valores en el CSV. Ninguna estaba esperando (`wait_event` vacío), así que la pasada comprueba que la asociación operación-consulta funciona, pero no demuestra la captura de una espera real. Evidencia: [actividad con etiqueta](esperas-db-edge-waits.csv), [perfil](pico-fullflow-edge-waits.ndjson) y [atribución agregada](db-query-attribution-edge-waits.json). Esta etiqueta existe solo con `DB_QUERY_ATTRIBUTION=1`; un sondeo periódico puede perder esperas más breves que el intervalo.
- Verificación controlada de espera y asociación durante carga: `-VerifyWaitAttribution` ejecuta `SELECT pg_sleep(2)` solo contra el PostgreSQL local aislado y confirma 41 muestras `Timeout/PgSleep` bajo la etiqueta sintética esperada. En el mismo perfil local de 8 cuentas y 1.480 solicitudes, el muestreo normal capturó dos `IO/WalSync`: `HandoffsController.publishChanges@pico-rampa-1` e `InvitationsController.confirmReceipt@pico-sostenido`. Evidencia separada: [espera sintética controlada](db-wait-attribution-probe-edge-lockprobe.json), [CSV del perfil con los dos waits de aplicación](esperas-db-edge-lockprobe.csv), [NDJSON](pico-fullflow-edge-lockprobe.ndjson), [recursos](recursos-auth-edge-lockprobe.csv) y [atribución de consultas](db-query-attribution-edge-lockprobe.json). La sonda sintética valida el mecanismo, no se cuenta como carga ni se mezcla con la atribución de la API.
- Atribución de llamadas al cliente PostgreSQL habilitada solo en el overlay local [`compose.audit.example.yaml`](../../../compose.audit.example.yaml): registra conteos, errores, duración total, media y máxima por controlador/método y fase. No guarda SQL, parámetros ni datos de usuario. Salida de la repetición pico completa: [métricas DB agregadas](db-query-attribution-fullflow-peak.json).
- Pasada de fotos: tres cargas y descargas autorizadas por cada combinación de JPEG, PNG y WebP con entradas de 100 KiB, 1 MiB, 4 MiB y casi 5 MiB; además, una entrada de límite + 1 byte. Resultado bruto: [36 casos y rechazo](fotos-multiformato.ndjson); muestreo de recursos: [API y DB](recursos-fotos-r1.csv). La ruta usa almacenamiento cifrado en el filesystem efímero del contenedor API.
- Flujo funcional de invitación: una cuenta sintética, dos vistas previas, una publicación, un desafío de correo capturado en Mailpit, verificación y primer acuse de recepción. Datos sin credenciales ni identificadores: [muestra NDJSON](invitacion-smoke.ndjson). Es una sola ejecución secuencial, no aporta percentiles ni cuenta como repetición de carga.
- Navegación web: 20 cargas frías de landing y 20 del resumen autenticado `/relevos` en móvil (390 × 844, DPR 2, CPU ×4, red Slow 4G), y 20 de cada pantalla en escritorio (1365 × 768, DPR 1, CPU ×1, red sin limitación), siempre con caché HTTP desactivada. La cuenta y el borrador fueron sintéticos; se confirmó `GET /handoffs/summary` con HTTP 200 al inicio y al final de cada perfil. Interacciones de laboratorio: CTA de landing en móvil y filtro «Próximos» del resumen en ambos perfiles. Métricas: [landing móvil](web-vitals-landing-movil.ndjson), [landing escritorio](web-vitals-landing-escritorio.ndjson), [resumen móvil](web-vitals-summary-movil.ndjson), [resumen escritorio](web-vitals-summary-escritorio.ndjson); no se conservaron las trazas Chrome completas.
- Perfil concurrente base de exportación y retención: una ventana exploratoria de 130 s a 50 solicitudes/s, con imágenes simples y límite de 20 solicitudes en vuelo. Resultado: [agregado](retencion-exportacion-concurrencia.ndjson) y [recursos](recursos-retencion-exportacion.csv).
- Perfil concurrente repetido con fotos poco compresibles: tres ventanas independientes de 130 s a 40 solicitudes/s, límite de 40 en vuelo. Mezcla: resumen (30 %), lista de fichas (20 %), exportación JSON de cuenta (20 %), PDF de ficha con JPEG (10 %), PDF de relevo (10 %), lectura de foto activa (5 %) y lectura de foto retirada (5 %). El fixture de ruido aleatorio de 512 × 384 generó archivos procesados de unos 116 KiB JPEG, 592 KiB PNG y 122 KiB WebP; antes de cada ventana se validó exportación PDF para los tres formatos y sin foto. En cada ventana se insertaron 500 desafíos vencidos y una foto huérfana en la cola aislada; el worker automático los procesó. Resultados: [r1](retencion-exportacion-concurrencia-r1.ndjson), [r2](retencion-exportacion-concurrencia-r2.ndjson), [r3](retencion-exportacion-concurrencia-r3.ndjson); [recursos r1](recursos-retencion-exportacion-r1.csv), [r2](recursos-retencion-exportacion-r2.csv), [r3](recursos-retencion-exportacion-r3.csv). Runner [`run-retention-concurrency-bench.ps1`](../../../scripts/performance/run-retention-concurrency-bench.ps1), generador [`retention-concurrency-bench.mjs`](../../../scripts/performance/retention-concurrency-bench.mjs).
- Prueba de techo con fotos poco compresibles: 130 s a 50 solicitudes/s y límite de 20 en vuelo. Alcanzó el límite y perdió 4 de 6.500 inicios, sin errores HTTP; evidencia: [agregado](retencion-exportacion-saturacion-50rps.ndjson) y [recursos](recursos-retencion-exportacion-50rps.csv).
- Pico exploratorio separado: 10 s constantes a 30 solicitudes/s, mismo reparto; no reproduce la rampa del protocolo. Recursos de contenedores observados aproximadamente una vez por segundo: [muestra de pico](pico-exploratorio.json), [CPU y memoria](recursos-pico.csv).

El perfil autenticado sostenido anterior fue exploratorio: sustituía el 15 % de detalle del borrador y no medía publicación ni recepción. Las tres corridas con fixture ampliado corrigen también las limitaciones de fichas/versiones del perfil base. La pasada de fotos repite cada formato y tamaño tres veces, pero sus patrones son muy compresibles. Se añadieron tres repeticiones concurrentes con fotos sintéticas menos compresibles; a 50 solicitudes/s, el límite de 20 en vuelo dejó cuatro inicios sin ejecutar. La muestra de recursos es periódica y no mide máximos instantáneos. La navegación repetida cubre landing y resumen verificado en móvil y escritorio, con una interacción por recorrido y perfil aplicable; los resultados son de laboratorio. Los tiempos se tomaron con cliente y servicios locales; no representan un VPS.

## Fotos · pasada multiformato exploratoria

Cada celda resume tres cargas secuenciales en la misma instancia local; se muestra la mediana y el rango observado, no p95. `Carga` mide la petición completa de carga y normalización y `descarga` la lectura autorizada completa. Los tamaños son los bytes de entrada antes de normalizar. Las respuestas descargadas coincidieron con los bytes guardados. Las 36 operaciones terminaron con `201` en carga y descarga correcta; el caso de 5 MiB + 1 byte se rechazó con `413`.

| Formato de entrada | Tamaño | Carga mediana (rango) | Descarga mediana (rango) | Bytes guardados tras normalizar |
|---|---:|---:|---:|---:|
| JPEG | 100 KiB | 60,34 (56,74–96,19) ms | 13,22 (11,04–23,17) ms | 1.368 |
| JPEG | 1 MiB | 158,46 (137,67–172,14) ms | 11,01 (9,31–13,47) ms | 4.359 |
| JPEG | 4 MiB | 479,80 (372,40–505,32) ms | 11,21 (8,88–12,39) ms | 16.180 |
| JPEG | casi 5 MiB | 499,61 (397,87–500,09) ms | 21,38 (10,27–27,11) ms | 16.180 |
| PNG | 100 KiB | 35,21 (34,88–63,77) ms | 9,52 (9,09–10,63) ms | 5.064 |
| PNG | 1 MiB | 65,33 (59,84–65,55) ms | 10,00 (9,55–12,15) ms | 21.773 |
| PNG | 4 MiB | 167,45 (149,90–176,85) ms | 12,71 (11,53–13,38) ms | 93.199 |
| PNG | casi 5 MiB | 208,11 (184,10–338,62) ms | 15,19 (14,19–25,45) ms | 93.199 |
| WebP | 100 KiB | 117,43 (117,05–136,05) ms | 23,54 (18,75–36,96) ms | 836 |
| WebP | 1 MiB | 314,67 (301,19–361,38) ms | 17,56 (14,02–20,44) ms | 3.070 |
| WebP | 4 MiB | 536,00 (489,97–718,55) ms | 12,97 (10,57–16,11) ms | 11.872 |
| WebP | casi 5 MiB | 516,88 (516,38–597,51) ms | 8,40 (8,19–8,86) ms | 11.872 |

El máximo muestreado fue 105,76 % CPU y 246 MiB para API, y 8,04 % CPU y 43,53 MiB para PostgreSQL; el generador alcanzó RSS de 143,4 MiB (78,3 MiB por encima de su inicio). `docker stats` tomó solo siete muestras en esta pasada breve, así que los picos pueden haber quedado entre muestras. La imagen sintética repite bloques de color y se rellena hasta el tamaño de entrada; el servidor la normaliza y elimina el relleno, por eso el tamaño guardado es mucho menor. Estos datos sirven para verificar rutas, formatos y límite, y comparar con el mismo generador, no para proyectar el consumo de disco o rendimiento de fotografías de usuarios.

Un recorrido separado comprobó el control de acceso de una foto compartida: lectura antes de retirar acceso `200` (16,14 ms), revocación del relevo `204` (15,01 ms) y lectura inmediata con la sesión anterior `401` (7,07 ms). Las dos vistas previas respondieron `201`, la publicación `201`, el desafío `202` y la verificación `204`. Resultado: [smoke de revocación](revocacion-foto-smoke.ndjson).

El smoke ampliado publicó una foto en v1, la sustituyó en la ficha fuente y comprobó que la invitación v1 seguía mostrando y sirviendo la foto histórica anterior (`200`, 1.368 bytes antes y después). La foto nueva todavía no compartida respondió `401`; tras revocar la invitación, la foto histórica también respondió `401`. La sustitución respondió `201` y la revocación `204`. Es una sola secuencia local sin concurrencia o purga; no mide el rendimiento durante exportación o retención. Resultado depurado: [foto histórica y revocación](foto-historica-smoke.ndjson).

La muestra funcional adicional ejercitó correctamente publicación (`201`), desafío (`202`), verificación (`204`) y acuse de recepción (`201`), además de las dos vistas previas (`201`). Los tiempos individuales están en [su artefacto](invitacion-smoke.ndjson) y son orientativos: no hubo concurrencia, repeticiones ni datos precargados de una semilla de 100 cuentas. Antes del perfil completo, una [prueba de humo de mezcla](fullflow-smoke.ndjson) también completó 100 solicitudes con estados válidos; la aceptación de rendimiento procede de las tres corridas siguientes, no de esas muestras cortas.

## Perfil autenticado completo · fixture base v2

Este bloque conserva la primera medición completa. Cada ciclo de 20 peticiones emite exactamente 12 resúmenes, 3 listados, 2 vistas previas, una publicación y 2 primeros acuses. Cada corrida reinició el volumen antes de preparar los fixtures. La versión v4 con fixture que satisface dos fichas y tres versiones se informa en el bloque siguiente.

| Ruta | n por corrida | Corrida 1 p95 | Corrida 2 p95 | Corrida 3 p95 | Peor p95 / presupuesto candidato | Errores / pérdidas totales |
|---|---:|---:|---:|---:|---:|---:|
| `GET /handoffs/summary` | 3.600 | 8,94 ms | 9,42 ms | 9,51 ms | 9,51 / ≤400 ms | 0 / 0 |
| `GET /cards` | 900 | 8,73 ms | 9,02 ms | 9,04 ms | 9,04 / ≤400 ms | 0 / 0 |
| `POST /handoffs/:id/preview` | 600 | 15,20 ms | 15,52 ms | 16,91 ms | 16,91 / ≤600 ms | 0 / 0 |
| `POST /invitation/receipts` · primera recepción de v2 | 600 | 12,97 ms | 12,67 ms | 14,40 ms | 14,40 / ≤500 ms | 0 / 0 |
| `POST /handoffs/:id/changes/publish` · publicar v2 | 300 | 54,39 ms | 53,61 ms | 56,43 ms | 56,43 / ≤1.000 ms | 0 / 0 |

## Perfil autenticado completo · fixture ampliado v4

La semilla seleccionó dos fichas para cada uno de los dos destinatarios del relevo. Antes de medir, publicó v1, preparó y publicó los cambios v2 y v3, y generó la vista previa de v4. En la ventana, cada ciclo determinista publicó v4 y después confirmó v4 para ambos destinatarios. Los borradores reservados para la ruta de vista previa también compartían dos fichas por destinatario. Smoke independiente: 20 solicitudes, 0 errores y 0 inicios perdidos ([detalle](fullflow-rich-smoke.ndjson)).

| Ruta | n por corrida | R1 p95 | R2 p95 | R3 p95 | Peor p95 / presupuesto candidato | Errores / pérdidas totales |
|---|---:|---:|---:|---:|---:|---:|
| `GET /handoffs/summary` | 3.600 | 8,63 ms | 8,40 ms | 8,43 ms | 8,63 / ≤400 ms | 0 / 0 |
| `GET /cards` | 900 | 8,17 ms | 8,12 ms | 8,31 ms | 8,31 / ≤400 ms | 0 / 0 |
| `POST /handoffs/:id/preview` · dos fichas/receptor | 600 | 17,78 ms | 16,62 ms | 17,97 ms | 17,97 / ≤600 ms | 0 / 0 |
| `POST /invitation/receipts` · primer acuse de v4 | 600 | 14,55 ms | 12,04 ms | 12,78 ms | 14,55 / ≤500 ms | 0 / 0 |
| `POST /handoffs/:id/changes/publish` · publicar v4 | 300 | 52,40 ms | 52,68 ms | 55,12 ms | 55,12 / ≤1.000 ms | 0 / 0 |

Cada corrida completó 6.000 solicitudes en 599,92–599,93 s, a 10,00 solicitudes/s, con concurrencia máxima 2 (máximo configurado 50). Los acuses y publicaciones devolvieron los códigos esperados en primera escritura. Los p95 quedan bajo los presupuestos candidatos en esta máquina local. La publicación sigue midiendo el despacho a Mailpit, no solo persistencia y encolado.

| Corrida | Generador RSS máximo | API CPU/RAM máximas muestreadas | PostgreSQL CPU/RAM máximas muestreadas | Esperas/actividad DB |
|---|---:|---:|---:|---|
| R1 | 159,3 MiB | 103,85 % / 353,8 MiB | 47,65 % / 66,35 MiB | 5 muestras activas; 10 con `idle in transaction`; edad transaccional máxima 0,39 s; 0 esperas de bloqueo. |
| R2 | 156,9 MiB | 123,93 % / 359,4 MiB | 45,09 % / 66,22 MiB | 14 muestras activas; 6 con `idle in transaction`; edad transaccional máxima 0,77 s; se observaron `IO/WalSync` (5 filas), `IO/WalWrite` (1) y `LWLock/WALWrite` (1); 0 esperas de bloqueo. |
| R3 | 149,1 MiB | 152,98 % / 357,2 MiB | 41,72 % / 66,15 MiB | 7 muestras activas; 5 con `idle in transaction`; edad transaccional máxima 0,03 s; se observaron `IO/WalSync` (3 filas) y `LWLock/WALWrite` (1); 0 esperas de bloqueo. |

Las muestras de `docker stats` y `pg_stat_activity` se tomaron aproximadamente cada 6–9 s durante preparación, calentamiento y carga (106–110 muestras de recursos y 121–127 filas agrupadas de DB por corrida). Las edades de transacción `idle in transaction` observadas fueron inferiores a 0,8 s; no indican por sí solas una transacción persistentemente bloqueada. El muestreo no conserva SQL ni identifica qué ruta generó cada evento; los máximos son observados, no garantías.

Cada ventana midió 6.000 solicitudes en 599,92–599,93 s, exactamente 10,00 solicitudes/s; el generador no perdió inicios y la concurrencia máxima fue 2 (máximo configurado: 50). Todos los acuses devolvieron `201` en su primera escritura; todas las publicaciones de cambios devolvieron `201`. Los p95 quedan bajo los presupuestos candidatos en estas condiciones locales. El resultado demuestra el perfil API medido, no la capacidad máxima ni el p75 de un entorno público.

La implementación de `publishChanges` espera el despacho de avisos antes de responder; por tanto, el p95 de publicación incluye la entrega al capturador Mailpit local, no solo persistencia y encolado. No se midió la entrega a un proveedor SMTP real ni se aisló esa duración como métrica aparte.

El generador alcanzó RSS máximo de 128,4 / 127,7 / 141,9 MiB en las corridas 1/2/3. Incluyendo preparación y calentamiento, el máximo muestral de API fue 134,59 / 133,50 / 121,30 % CPU y 344,1 / 345,4 / 347,4 MiB de memoria de contenedor; PostgreSQL alcanzó 34,71 / 40,51 / 47,53 % CPU y 57,47 / 57,96 / 60,84 MiB. El muestreo `docker stats` fue cada 6–8 s y mezcla preparación, calentamiento y carga; no es una medida de máximos garantizados de la ventana normal.

`pg_stat_activity` se observó aproximadamente cada 5–6 s en la corrida 3 y parcialmente en la 2. El CSV de la corrida 3 contiene 335 filas de agrupaciones; predominó `ClientRead` en conexiones API ociosas, con dos registros de `IO/WalSync` y sin eventos de espera de bloqueo observados. Hubo muestras `idle in transaction` durante la preparación y una durante la ventana; no se guardó la edad de esas transacciones ni un identificador de ruta, por lo que su duración/origen no se puede concluir. Es una limitación de esta captura, no evidencia suficiente para declarar un bloqueo sostenido.

## Resultados por operación

Los percentiles son milisegundos. Cada repetición normal contiene 150 respuestas, repartidas por operación. No había presupuesto específico definido para estas tres rutas de salud/descubrimiento; los presupuestos del protocolo para resumen, lista, vista previa, confirmación y publicación **no se evaluaron**.

| Ruta | Corrida | n | Tasa total observada | p50 | p95 | p99 | Errores HTTP/transporte | Inicios perdidos | Concurrencia máxima |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `GET /health/live` | 1 | 110 | 10,06/s | 3,17 | 5,16 | 5,85 | 0 | 0 | 1 |
| `GET /health/ready` | 1 | 25 | 10,06/s | 3,59 | 4,26 | 4,50 | 0 | 0 | 1 |
| `GET /accounts/google/availability` | 1 | 15 | 10,06/s | 2,95 | 4,62 | 4,62 | 0 | 0 | 1 |
| `GET /health/live` | 2 | 110 | 10,05/s | 2,98 | 7,20 | 16,32 | 0 | 0 | 1 |
| `GET /health/ready` | 2 | 25 | 10,05/s | 3,76 | 5,01 | 7,40 | 0 | 0 | 1 |
| `GET /accounts/google/availability` | 2 | 15 | 10,05/s | 3,99 | 6,47 | 6,47 | 0 | 0 | 1 |
| `GET /health/live` | 3 | 110 | 10,05/s | 2,86 | 4,20 | 5,26 | 0 | 0 | 1 |
| `GET /health/ready` | 3 | 25 | 10,05/s | 3,56 | 4,60 | 4,75 | 0 | 0 | 1 |
| `GET /accounts/google/availability` | 3 | 15 | 10,05/s | 2,73 | 3,69 | 3,69 | 0 | 0 | 1 |

Cada repetición completó las 150 solicitudes programadas, con 0 errores y 0 inicios perdidos. La concurrencia máxima fue 1 porque las rutas locales respondieron antes del siguiente intervalo de 100 ms; no se ejercitó una cola de 50 clientes.

## Perfil autenticado con 100 cuentas sintéticas

El generador creó cuentas ficticias mediante registro y verificación de correo en Mailpit, guardó diez fichas por cuenta y cinco borradores con dos destinatarios cada uno. Cada medición hizo 150 solicitudes en 15 segundos; ninguna comenzó tarde ni devolvió error. El orden/peso se sortea por solicitud, por lo que el volumen de cada ruta varía ligeramente.

| Ruta | Corrida | n | p50 ms | p95 ms | p99 ms | Errores | Código HTTP |
|---|---:|---:|---:|---:|---:|---:|---|
| `GET /handoffs/summary` | 1 | 87 | 6,04 | 11,79 | 20,19 | 0 | 200 |
| `GET /cards` | 1 | 25 | 7,10 | 12,29 | 14,08 | 0 | 200 |
| `POST /handoffs/:id/preview` | 1 | 17 | 12,97 | 23,66 | 23,66 | 0 | 201 |
| `GET /handoffs/:id` | 1 | 21 | 6,97 | 10,86 | 14,02 | 0 | 200 |
| `GET /handoffs/summary` | 2 | 92 | 5,14 | 6,60 | 8,09 | 0 | 200 |
| `GET /cards` | 2 | 24 | 5,06 | 6,25 | 6,90 | 0 | 200 |
| `POST /handoffs/:id/preview` | 2 | 15 | 9,69 | 14,28 | 14,28 | 0 | 201 |
| `GET /handoffs/:id` | 2 | 19 | 5,30 | 7,26 | 7,26 | 0 | 200 |
| `GET /handoffs/summary` | 3 | 87 | 5,00 | 6,38 | 8,56 | 0 | 200 |
| `GET /cards` | 3 | 28 | 5,26 | 6,77 | 7,15 | 0 | 200 |
| `POST /handoffs/:id/preview` | 3 | 14 | 9,46 | 16,18 | 16,18 | 0 | 201 |
| `GET /handoffs/:id` | 3 | 21 | 5,33 | 7,38 | 7,60 | 0 | 200 |

La concurrencia máxima medida también fue 1 a 10 solicitudes/s, por debajo del límite configurado de 50. Los p95 observados quedan por debajo de los presupuestos propuestos para resumen/lista (400 ms) y vista previa (600 ms) en este perfil y hardware. Esto no sustituye la carga sostenida ni demuestra capacidad de 50 clientes concurrentes.

## Perfil autenticado sostenido con 100 cuentas

Tras los ensayos exploratorios se repitió la misma estructura de semilla (100 creadores, 1.000 fichas, 500 borradores y dos receptores en cada borrador) con calentamiento de 2 minutos y tres ventanas de medición de 10 minutos a 10 solicitudes/s. Cada ventana completó 6.000 respuestas; se capturaron 323 pares de muestras CPU/memoria del API y DB en el conjunto de las tres ventanas y sus calentamientos. Los valores brutos por operación están en [NDJSON](autenticadas-completas.ndjson) y las muestras en [CSV](recursos-auth-full.csv).

| Ruta | Corrida 1 n / p95 | Corrida 2 n / p95 | Corrida 3 n / p95 | Errores / pérdidas totales | Presupuesto propuesto / dictamen limitado |
|---|---:|---:|---:|---:|---|
| `GET /handoffs/summary` | 3.651 / 7,92 ms | 3.567 / 7,43 ms | 3.581 / 7,99 ms | 0 / 0 | ≤400 ms; dentro en este ensayo |
| `GET /cards` | 878 / 8,30 ms | 892 / 7,67 ms | 900 / 7,99 ms | 0 / 0 | ≤400 ms; dentro en este ensayo |
| `POST /handoffs/:id/preview` | 590 / 14,29 ms | 635 / 15,01 ms | 600 / 14,63 ms | 0 / 0 | ≤600 ms; dentro en este ensayo |
| `GET /handoffs/:id` | 881 / 8,12 ms | 906 / 7,81 ms | 919 / 8,24 ms | 0 / 0 | No definido; solo se informa |

Las tres corridas lograron 10,00–10,06 solicitudes/s; la concurrencia máxima observada fue 1, 1 y 3 respectivamente, frente al tope de 50. No se saturó este servicio en la tasa normal. No se miden bloqueos/esperas de consultas PostgreSQL ni carga del edge, porque el perfil fue directo al API dentro de la misma máquina.

Durante el ciclo normal, incluyendo semilla y calentamientos, las muestras registraron para el API hasta 128,15 % de CPU y 345,7 MiB de memoria; para PostgreSQL, 16,48 % y 57,2 MiB. Son máximos muestrales del proceso completo, no percentiles ni máximos garantizados de solo las ventanas medidas.

## Pico y recuperación autenticados

El artefacto `pico-autenticado.ndjson` anterior pertenece al perfil exploratorio de cuatro rutas (resumen, fichas, vista previa y detalle), no a la mezcla completa. Para cerrar esa brecha se ejecutó el nuevo runner aislado con la misma mezcla completa 60/15/10/10/5 de resumen, lista, vista previa, primer acuse y publicación. La fixture tuvo dos fichas por destinatario e historial v1–v3; las publicaciones y primeros acuses v4 se generaron durante la medición. La vista previa se distribuyó entre borradores distintos para no concentrar solicitudes del mismo ciclo sobre un único recurso.

La medición completó 9.060 solicitudes: rampa 11–30/s (20 escalones × 6 s, 2.460 solicitudes), 5.400 a 30/s durante 180 s y 1.200 a 10/s durante 120 s. Se añadió un control medido de 200 solicitudes a 10/s antes de la rampa. Las 23 fases (control, 20 escalones, pico y recuperación) completaron el volumen programado, sin errores ni inicios perdidos; la concurrencia máxima fue 4 en el sostenimiento. En el pico sostenido los p95 resumen/lista/vista previa/primer acuse/publicación fueron 8,95 / 10,48 / 16,65 / 25,67 / 52,92 ms; en recuperación fueron 9,22 / 10,52 / 17,22 / 12,01 / 49,91 ms. En la rampa el mayor p95 por ruta y escalón fue 10,95 / 14,33 / 26,90 / 50,78 / 81,73 ms, respectivamente; los escalones tienen muestras pequeñas y este máximo sirve como alerta, no como presupuesto estadístico.

Las 100 parejas de muestreo de recursos incluyeron preparación, calentamiento y medición: API hasta 110,05 % CPU y 294,7 MiB; PostgreSQL hasta 55,77 % y 81,24 MiB. En 129 filas agrupadas de `pg_stat_activity` se observó una fila con `IO/WalSync`, una con `IO/WalWrite`, 0 esperas de bloqueo y edad transaccional máxima de 0,51 s; hubo 16 filas `idle in transaction`, con edades por debajo de ese máximo. El sondeo se ejecutó aproximadamente cada 6–9 s y puede omitir esperas breves. `application_name` estaba vacío en PostgreSQL, así que los eventos de espera siguen sin atribución por ruta.

La medición optativa del cliente PostgreSQL sí atribuye sus llamadas al controlador/método y a la fase mediante contexto asíncrono. Durante los 180 s sostenidos a 30/s registró 6.480 llamadas para `HandoffsController.summary` (media 0,13 ms), 1.620 para `CardsController.list` (0,12 ms), 5.940 para `HandoffsController.preview` (0,53 ms), 3.780 para `InvitationsController.confirmReceipt` (0,75 ms) y 9.720 para `HandoffsController.publishChanges` (0,59 ms); todas con cero errores. Estas duraciones abarcan la llamada del driver y su espera/respuesta, no son tiempo de CPU de PostgreSQL ni latencia HTTP. La fase de rampa, sostenimiento y recuperación queda separada en el JSON. No se conserva el SQL ni sus parámetros.

Un primer intento de tres minutos a 30/s registró un HTTP 500 en una vista previa. La inspección del generador mostró que ambas solicitudes de vista previa del ciclo seleccionaban el mismo borrador; se cambió la fixture para asignar borradores distintos y se repitió el perfil completo. La repetición final documentada completó la mezcla sin errores. El intento inicial no se usa para los percentiles ni como evidencia aceptada.

El perfil exploratorio anterior reinició el volumen y usó la misma escala de cuentas/fichas/borradores. Ejecutó 20 tramos de 6 segundos desde 11 hasta 30 solicitudes/s, tres minutos a 30/s y dos minutos de recuperación a 10/s. El archivo [pico autenticado exploratorio](pico-autenticado.ndjson) contiene cada tramo; [recursos](recursos-auth-peak.csv) registra el muestreo de ese ciclo.

| Fase | Total solicitudes | Tasa / duración | p95 resumen / lista / vista previa / detalle | Errores / pérdidas | Máx. concurrencia |
|---|---:|---:|---:|---:|---:|
| Rampa 11–30/s | 2.468 | 20 tramos × 6 s | p95 por tramo/ruta en el archivo bruto; rango de muestras 5,55–20,72 ms | 0 / 0 | 1 |
| Pico sostenido | 5.400 | 30/s durante 180 s | 7,54 / 7,68 / 13,12 / 7,86 ms | 0 / 0 | 1 |
| Recuperación | 1.200 | 10/s durante 120 s | 6,89 / 7,05 / 13,05 / 7,28 ms | 0 / 0 | 1 |

En el ciclo de pico, el máximo muestral de CPU/memoria fue 108,41 % / 347,9 MiB para API y 18,07 % / 56,9 MiB para PostgreSQL. No crecieron errores, solicitudes perdidas ni concurrencia por encima de 1 en las ventanas sostenidas. La medida de saturación es limitada por latencia de loopback, falta de proxy/red y ausencia de clientes móviles; no determina la capacidad máxima del servicio.

## Ruta de fotografías · muestras por tamaño

Se generaron fotos JPEG sintéticas con detalle y dimensiones de hasta 2048 × 2048. El archivo de entrada se ajustó al tamaño objetivo; la aplicación recodificó y guardó los bytes cifrados. Cada valor es una sola medición total de ida y vuelta en localhost, sin calentamiento específico ni percentiles.

| Entrada | Bytes recibidos | Bytes almacenados/descargados | Carga y normalización | Descarga autorizada |
|---|---:|---:|---:|---:|
| 100 KiB | 102.400 | 118.708 | 218,04 ms | 15,38 ms |
| 1 MiB | 1.048.576 | 558.041 | 838,93 ms | 32,00 ms |
| 4 MiB | 4.194.304 | 2.229.343 | 2.456,77 ms | 82,29 ms |
| Casi 5 MiB | 5.241.856 | 2.223.735 | 2.478,78 ms | 47,76 ms |
| 5 MiB + 1 byte | 5.242.881 | — | Rechazo 413 en 99,47 ms | — |

El generador alcanzó 127 MiB RSS, +63,6 MiB sobre su inicio, durante esta pasada. El tiempo de descarga completa se midió después de la carga y con respuesta privada `no-store`. Estas muestras validan comportamiento básico de la ruta, no el presupuesto/p95 de memoria/CPU de producción ni la denegación después de retirar una invitación.

## Navegación web · muestras de laboratorio

| Perfil / pantalla | LCP | TTFB | Demora de renderizado | CLS | INP | Lectura |
|---|---:|---:|---:|---:|---|---|
| Móvil 390 × 844, CPU ×4, red Slow 4G / landing | 1.728 s | 567 ms | 1.161 s | 0,00 | No medido | Una navegación fría; por debajo de la referencia LCP 2,5 s como muestra individual, no demuestra p75. |
| Escritorio 1365 × 768, CPU ×1, sin limitación / landing | 128 ms | 8 ms | 120 ms | 0,00 | No medido | Una navegación fría; no demuestra p75. |

Las veinte mediciones móviles frías de landing dieron LCP mínimo 1.635 ms, p50 1.684 ms, p75 1.703 ms, p95 1.790 ms y máximo 1.817 ms; CLS fue 0,00 en todas. Estos son percentiles de una muestra de laboratorio repetida en una sola máquina, no el p75 de usuarios reales. La interacción CTA —«Preparar mi primer relevo» a `/crear-cuenta`— registró INP 112 ms y LCP de destino 415 ms; es una observación reproducible, no una distribución de INP. Chrome no tenía datos CrUX para este sitio.

Las veinte mediciones frías de landing en escritorio dieron LCP mínimo 115 ms, p50 131 ms, p75 158 ms, p95 163 ms y máximo 189 ms; CLS fue 0,00 en todas. Son percentiles de laboratorio en este equipo y perfil de red local, no p75 de usuarios reales. Los resultados por navegación están en [su NDJSON](web-vitals-landing-escritorio.ndjson).

El resumen autenticado `/relevos` completó veinte cargas frías por perfil. En móvil el LCP fue mínimo 1.610 ms, p50 1.663 ms, p75 1.693 ms, p95 1.735 ms y máximo 1.767 ms; CLS fue 0,00 en las veinte. El filtro «Próximos (0)» registró INP 72 ms en una interacción. En escritorio el LCP fue mínimo 113 ms, p50 132 ms, p75 137 ms, p95 153 ms y máximo 187 ms; CLS fue 0,00. La misma interacción registró INP 44 ms. La respuesta 200 de la ruta autenticada se verificó en las trazas de control. Son muestras de laboratorio con un borrador sintético, no percentiles de usuarios reales; cada INP procede de una sola interacción y CrUX no ofrece datos para el sitio. Datos: [resumen móvil](web-vitals-summary-movil.ndjson) y [resumen escritorio](web-vitals-summary-escritorio.ndjson).

## Retención y exportación con tráfico concurrente

Las tres repeticiones con fotos poco compresibles completaron 5.200 solicitudes cada una en 130 s a 40 solicitudes/s, cero errores e inicios perdidos. La concurrencia máxima observada fue 30, 13 y 12 solicitudes en vuelo. En cada stack, 500 desafíos vencidos pasaron a cero y una foto huérfana salió de la cola durante la ventana. Antes de cada medición se generó un PDF válido para fichas con JPEG, PNG y WebP, y una ficha sin foto. Las operaciones de lectura y exportación respondieron con el estado esperado en las tres ventanas.

| Operación | Solicitudes por corrida | p95 r1 | p95 r2 | p95 r3 | Mayor p95 | Respuestas / errores por corrida |
|---|---:|---:|---:|---:|---:|---|
| `GET /handoffs/summary` | 1.560 | 10,43 ms | 8,99 ms | 8,39 ms | 10,43 ms | 200: 1.560 / 0 |
| `GET /cards` | 1.040 | 8,65 ms | 7,65 ms | 7,28 ms | 8,65 ms | 200: 1.040 / 0 |
| `GET /exports/account.json` con fotos activas | 1.040 | 168,15 ms | 124,08 ms | 84,48 ms | 168,15 ms | 200: 1.040 / 0 |
| `GET /exports/cards/:id.pdf` con foto JPEG | 520 | 196,30 ms | 165,93 ms | 157,86 ms | 196,30 ms | 200: 520 / 0 |
| `GET /exports/handoffs/:id.pdf` | 520 | 107,31 ms | 68,09 ms | 55,56 ms | 107,31 ms | 200: 520 / 0 |
| Lectura de foto activa | 260 | 23,84 ms | 22,84 ms | 23,19 ms | 23,84 ms | 200: 260 / 0 |
| Lectura de foto retirada mientras estaba en cola | 260 | 15,39 ms | 8,86 ms | 7,58 ms | 15,39 ms | 404: 260 / 0 |

El muestreo periódico (17–18 muestras por corrida, cada 6–8 s) observó entre corridas máximos de 182,63 % CPU y 314,3 MiB para API, y 50,63 % CPU y 60,86 MiB para PostgreSQL. Son máximos observados por muestreo, no picos instantáneos ni un presupuesto de producción. Las imágenes son sintéticas y no representan diversidad ni distribución real de fotos.

La prueba de techo separada a 50 solicitudes/s encontró el límite de 20 solicitudes en vuelo: completó 6.496 de 6.500 inicios, tuvo cuatro pérdidas y cero errores HTTP. El dato confirma que esa configuración no sostiene la tasa de 50/s en este perfil; no se mezcla con las tres repeticiones de 40/s.

La primera corrida descubrió que `GET /exports/cards/:id.pdf` devolvía HTTP 500 para una ficha con foto (`SOI not found in JPEG`). La exportación ahora normaliza la imagen antes de entregarla a `pdf-lib` y usa una copia tipada. El smoke confirmó PDF válido con JPEG, PNG, WebP y sin foto; durante esta repetición los 650 PDF de ficha con JPEG respondieron 200. T32-03 queda cerrada para el candidato local.

La traza inicial móvil destacó la hoja CSS crítica como render-blocking y estimó 494 ms de ahorro potencial en LCP/FCP si se retirara del camino crítico. Las veinte trazas sitúan la landing bajo la referencia de LCP 2,5 s y CLS 0,1 en este perfil; no se cambió CSS basándose en mediciones locales solamente.

| Pico exploratorio | n | Tasa | p50 / p95 / p99 | Errores | Perdidas | Concurrencia máxima |
|---|---:|---:|---:|---:|---:|---:|
| `GET /health/live` | 180 | 30/s total | 2,82 / 5,35 / 59,33 ms | 0 | 0 | 3 |
| `GET /health/ready` | 75 | 30/s total | 3,45 / 5,29 / 8,36 ms | 0 | 0 | 3 |
| `GET /accounts/google/availability` | 45 | 30/s total | 2,71 / 4,25 / 5,44 ms | 0 | 0 | 3 |

Durante el pico, las muestras de `docker stats` registraron máximos observados de 7,90 % CPU y 141,7 MiB para API, y 3,37 % CPU y 41,41 MiB para PostgreSQL. Son muestras de un segundo, no máximos garantizados. El generador alcanzó RSS de 59,1–59,2 MiB en corridas normales y 66,3 MiB en el pico; su CPU fue 203–624 ms en las corridas normales de 15 s y 515 ms en el pico de 10 s.

## Decisión y trabajo pendiente

**No se acepta todavía el objetivo de capacidad.** Las tres repeticiones locales completas a 10 solicitudes/s, las tres ventanas concurrentes de exportación/retención a 40 solicitudes/s y el pico completo a 30/s no tuvieron errores ni inicios perdidos en sus ejecuciones documentadas. El pico completo alcanzó 4 solicitudes en vuelo. El ensayo concurrente separado de 50 solicitudes/s con techo de 20 perdió cuatro inicios. Estos perfiles no se extrapolan a una instancia pública, usuarios concurrentes de producción ni rendimiento móvil.

La muestra local a través del proxy y con cuotas sintéticas completó las 2.380 solicitudes del perfil medido (la preparación del fixture queda fuera de ese conteo), sin errores ni inicios perdidos; durante los 60 s a 30 solicitudes/s el p95 fue 9,35 ms para resumen, 9,30 ms para lista, 17,56 ms para vista previa, 26,75 ms para primer acuse y 62,76 ms para publicación. En las muestras periódicas, API llegó a 85,87 % CPU y 163,8 MiB de 512 MiB; PostgreSQL a 40,73 % y 56,52 MiB de 512 MiB; Nginx a 1,72 % y 8,81 MiB de 128 MiB. Se observaron 28 muestras de actividad DB: 26 `Client/ClientRead` y dos sin evento; no hubo esperas de bloqueo ni de I/O en esta corta ventana. La cuota Nginx se elevó específicamente para acomodar el generador concentrado en una sola IP. Es una verificación del recorrido por proxy y de límites locales sintéticos; no certifica el VPS, los valores de producción ni las cuotas antiabuso normales.

El perfil normal completo de T32 ya tiene tres repeticiones con semilla restablecida y la mezcla exacta de resumen, lista, vista previa con dos fichas, primer acuse v4 e historial v1–v3, y publicación de v4. El smoke verifica foto histórica después de reemplazar la imagen fuente y denegación tras revocación. La navegación de laboratorio ya cubre landing y resumen autenticado con 20 cargas frías por perfil móvil y escritorio y una interacción por recorrido y perfil. Las tres repeticiones concurrentes con fotos poco compresibles confirman que el worker vacía desafíos vencidos y la cola de fotos durante la carga; la foto retirada responde 404 y el PDF de ficha con foto funciona tras la corrección. El perfil pico completo ya incluye la mezcla 60/15/10/10/5, rampa, sostenimiento y recuperación. Las consultas activas se atribuyen por controlador/método/fase, y el ensayo local capturó dos esperas `IO/WalSync` asociadas a operaciones; una sonda sintética local confirmó la extracción de etiquetas para `Timeout/PgSleep`. T32-02 queda pendiente únicamente de repetir tres veces en una instancia representativa acordada, con sus cuotas y proxy documentados. Después se deben analizar desviaciones y repetir el perfil afectado tras cualquier cambio.

| ID / prioridad | Hallazgo | Responsable | Criterio de cierre | Estado |
|---|---|---|---|---|
| T32-01 · P1 | El perfil anterior sustituía el 15 % de publicación/recepción por detalle del borrador. | Desarrollo y operación | Tres ejecuciones con la mezcla completa, datos publicados/verificados, semilla restablecida, recursos y dictamen por ruta. | Cerrado para el candidato local; las tres corridas cumplen el volumen y la mezcla. El resultado no certifica capacidad de producción. |
| T32-02 · P2 | Falta medir capacidad en un despliegue representativo. | Desarrollo y QA | Atribuir duración de llamadas DB por operación sin registrar SQL/valores; asociar eventos de espera a operaciones cuando sea técnicamente viable; medir en una instancia representativa con límites de recursos y proxy equivalentes al despliegue previsto. La navegación web mantiene evidencia de laboratorio separada. | **Bloqueada por falta de instancia seleccionada.** Dos eventos `IO/WalSync` del perfil local fueron atribuidos a `HandoffsController.publishChanges@pico-rampa-1` e `InvitationsController.confirmReceipt@pico-sostenido`; la sonda separada verificó 41 muestras del `Timeout/PgSleep` controlado. La atribución local queda resuelta. La persona responsable debe seleccionar el entorno y completar la [ficha de entorno representativo](plantilla-entorno-representativo.md); después se repiten tres veces el perfil y recursos. Los ensayos locales no certifican capacidad de producción. |
| T32-03 · P1 | Exportar como PDF una ficha con foto devolvía HTTP 500 (`SOI not found in JPEG`). | Desarrollo | Reproducir con fixture JPEG/PNG/WebP; corregir el manejo de bytes y validar descarga PDF con y sin foto, además de repetir el perfil concurrente y comprobar cero respuestas 5xx. | Cerrado para el candidato local: normalización previa a `pdf-lib`; PDF válido para JPEG/PNG/WebP y sin foto; 650 exportaciones con JPEG durante la carga concurrente, todas HTTP 200. |

## Actualización T32-04 · consultas repetidas en subida de fotos

**Fecha y revisión.** 2026-12-01 · revisión de `main` `1ab9bff` y mitigación T31-07b; integrado mediante [PR #114](https://github.com/elkangri23/pasa-el-testigo/pull/114), merge `b7f485b`.

**Hallazgo.** El guard que protege `FileInterceptor` autentica la sesión y consulta el permiso de edición antes de parsear el multipart. Después de ese cambio, `uploadForCard` repetía ambas consultas antes de transformar la foto; la transacción volvía a consultar y bloquear la ficha justo antes de guardar. Para una subida autorizada, eran cinco consultas secuenciales de autorización: dos en el guard, dos duplicadas en el servicio y una comprobación transaccional.

**Cambio.** El guard devuelve el identificador de la cuenta autenticada en el contexto de la petición. El controlador se lo entrega al servicio; el servicio procesa la imagen sin volver a consultar sesión y permiso, y mantiene `lockEditableCard` dentro de la transacción antes de persistir. Se eliminan dos consultas secuenciales por subida válida. La sesión y el permiso se siguen comprobando antes del parser, y el permiso vigente vuelve a comprobarse antes de escribir.

**Verificación.** `pnpm --filter @relevame/api build`: correcto. `pnpm auth:verify`: correcto con API, PostgreSQL y Mailpit locales; el recorrido pasa por fotos, colaboración, revocación y exportación. La diferencia de dos consultas se deriva del flujo de código, no de una medición de latencia A/B. No se midió p95, CPU ni memoria de la subida autorizada en la revisión actual.

**Lectura de las mediciones existentes.** Las tablas de fotos de este informe son muestras locales anteriores a la optimización T32-04. Son útiles como línea de referencia de formatos y tamaños, pero no demuestran el tiempo actual de subida autorizada. El rechazo anónimo observado en loopback (20 envíos multipart sintéticos de 5 MiB, todos HTTP 401; p50 46,01 ms, p95 275,24 ms, máximo 310,20 ms) es una muestra corta del control previo al parser y no representa carga concurrente ni tráfico real.

**Dictamen.** La reducción de consultas evita trabajo duplicado sin retirar el control de autorización anterior al procesamiento ni el control transaccional final. No se aplicaron ajustes de pool, límites de memoria ni caché: las métricas locales previas no justifican valores de producción y las respuestas privadas no deben compartirse en caché. T32-02 sigue bloqueada hasta medir tres corridas en la topología, cuotas y hardware representativos seleccionados.

El archivo de configuración `compose.example.yaml` contiene volúmenes del proyecto habitual, así que el ensayo usó un override temporal para retirar los volúmenes del servicio API; DB usó el volumen aislado del proyecto T32. El stack `pasa-t32-bench` se eliminó después de las mediciones, incluidos contenedores, red y volumen; los demás proyectos siguen intactos. El entorno bloqueó la eliminación de los dos archivos temporales de configuración y credenciales sintéticas en `%TEMP%`. No contienen credenciales reales, no están en el repositorio y no se intentó retirarlos por otra vía.

## Actualización T32-05 · revalidar costes y disponibilidad

**Fecha y alcance.** 2026-12-01. Se consultaron las páginas oficiales vigentes de OVHcloud España y Scaleway; se revalidó una instancia de perfil aproximado de 4 vCPU, 8 GB y NVMe para ensayos exclusivamente sintéticos. No se inició sesión, no se consultó una cuenta de cliente y no se realizó pedido.

**Resultados.** OVHcloud muestra VPS-2 con 4 vCores, 8 GB RAM, 75 GB NVMe, 1 Gbit/s y backup automatizado de un día por 7,21 €/mes + IVA o 8,72 €/mes IVA incluido. La página es de VPS España, pero no identifica la ciudad concreta en la ficha de producto. [Fuente oficial de OVHcloud](https://www.ovhcloud.com/es-es/vps/vps-espana/).

Scaleway muestra Dedibox VPS PRO-2-M con 4 vCPU, 8 GB RAM, 125 GB NVMe y 500 Mbit/s por 17,49 €/mes antes de impuestos; la campaña vigente hasta el 7 de diciembre de 2026 publica 13,99 €/mes antes de impuestos. La página de Dedibox lista Madrid y dice que la gama PRO está disponible en más de 20 ubicaciones, pero la información pública consultada no demuestra que este SKU concreto esté disponible en Madrid al ordenar. Scaleway indica que Dedibox VPS comparte recursos del host físico. [Tarifas oficiales](https://www.scaleway.com/en/pricing/dedibox-vps/) · [especificaciones y ubicaciones](https://www.scaleway.com/en/dedibox-vps/) · [FAQ oficial sobre recursos compartidos](https://www.scaleway.com/en/docs/dedibox-vps/faq/).

**Dictamen.** La comparativa ahora separa precios con/sin IVA y trata el descuento como promoción temporal, no como coste base. OVHcloud es más barato por precio publicado; Scaleway conserva la ventaja documental de una ubicación Madrid publicada y mayor almacenamiento, pero la disponibilidad regional del SKU requiere confirmación. No hay información suficiente para elegir sin confirmar la topología prevista y el total del pedido. T32-02 continúa bloqueada; esta consulta no acredita capacidad ni autoriza contratación.

**Límites y siguiente acción.** Los precios y campañas pueden cambiar, los valores finales dependen de impuestos y pedido, y no se ha comprobado disponibilidad en consola. La [guía oficial de Scaleway](https://www.scaleway.com/en/docs/dedibox-vps/how-to/create-vps/) especifica que el pedido requiere una cuenta con sesión y método de pago, y que se seleccionan oferta y región dentro de ese flujo. La persona responsable debe confirmar proveedor, SKU, región, topología, límites del host y coste total en su propia cuenta, detenerse en el resumen sin confirmar el pedido, completar la [ficha de entorno representativo](plantilla-entorno-representativo.md) y repetir las mediciones. No se inició sesión, ni se incorporaron credenciales, datos de cuenta o archivos de configuración de producción.

## Actualización T32-05a · refrescar tarifas vigentes

**Fecha y alcance.** 2026-12-12. Se volvieron a consultar las páginas oficiales de [Scaleway Dedibox VPS](https://www.scaleway.com/en/pricing/dedibox-vps/) y [OVHcloud VPS España](https://www.ovhcloud.com/es-es/vps/vps-espana/), además de la [guía oficial de pedido de Scaleway](https://www.scaleway.com/en/docs/dedibox-vps/how-to/create-vps/). No se inició sesión, no se consultó una cuenta de cliente y no se realizó pedido.

**Resultados.** Scaleway sigue publicando Dedibox VPS PRO-2-M con 4 vCPU, 8 GB RAM, 125 GB NVMe y 500 Mbit/s por 17,49 €/mes antes de impuestos. La promoción anterior de 13,99 €/mes terminó el 2026-12-07 y se retiró como precio vigente. Madrid aparece en la lista de ubicaciones, pero la web no confirma que el SKU PRO-2-M esté disponible allí. OVHcloud sigue mostrando VPS-2 con 4 vCores, 8 GB RAM, 75 GB NVMe, hasta 1 Gbit/s y backup diario por 7,21 €/mes + IVA o 8,72 €/mes con IVA; la página de España no especifica la ciudad de un pedido concreto.

**Dictamen y límites.** La diferencia de precios publicados permanece, con bases fiscales distintas; no es una comparación de cotizaciones finales. La verificación pública no resuelve SKU/región disponibles, costes adicionales, cuotas efectivas ni la topología que se debe representar. T32 sigue bloqueada hasta que la persona responsable elija la instancia, confirme los datos del pedido sin contratarla y complete la [ficha de entorno](plantilla-entorno-representativo.md). La actualización no acredita capacidad ni autoriza gasto.

## Actualización T32-06 · subida autorizada de fotos en laboratorio local

**Fecha y revisión.** 2026-12-01 · código de `main` `5823a91`, que contiene T32-04. Esta actualización aporta una muestra posterior a la eliminación de las consultas repetidas; no cambia el dictamen de capacidad de T32-02.

**Entorno y aislamiento.** Se levantó un proyecto Docker Compose desechable con API, PostgreSQL y Mailpit, en puertos locales separados del entorno habitual. La API escuchó en `127.0.0.1:3303`; las imágenes se guardaron en el volumen exclusivo `pasa-t32-upload-audit_t32-photo-data`, nunca en `.data/photos` ni en un directorio con datos del proyecto. La base de datos también pertenecía al proyecto Compose aislado. La prueba usó una cuenta, fichas y archivos sintéticos, sin correo externo ni contenido de personas. El cliente de medición fue Node.js v24.22.1 con sharp 0.35.6.

**Procedimiento.** El benchmark `scripts/performance/user-flow-bench.mjs` creó el fixture sintético y realizó tres repeticiones por combinación de formato y tamaño (36 subidas válidas en total). Cada subida autenticada debía devolver HTTP 201 y su descarga autorizada HTTP 200; el script aborta ante cualquier resultado distinto. Se probaron JPEG, PNG y WebP con entradas de 100 KiB, 1 MiB, 4 MiB y 5 MiB menos 1 KiB. Las imágenes se decodificaron y redimensionaron a cuadrados de 512, 1024 o 2048 px. Una petición adicional de 5 MiB + 1 byte debía ser rechazada con HTTP 413 y lo fue. Los tiempos son de pared del ciclo del cliente en loopback; incluyen transporte local, consultas, procesado y persistencia de la API. Por la compresión fuerte de los patrones generados, los bytes guardados son mucho menores que el tamaño de entrada y no representan fotografías reales.

**Resultados.** Cada celda resume tres muestras; se informa mediana y mínimo–máximo, no p95. Tiempos en milisegundos. `Entrada → almacenado` muestra el tamaño del archivo enviado y el resultado persistido por la API.

| Formato | Entrada | Entrada → almacenado | Subida: mediana (mín.–máx.) | Descarga autorizada: mediana (mín.–máx.) |
|---|---:|---:|---:|---:|
| JPEG | 100 KiB | 100 KiB → 1,37 KiB | 39,29 (37,21–44,96) | 5,86 (5,69–7,58) |
| JPEG | 1 MiB | 1 MiB → 4,36 KiB | 151,33 (133,73–177,99) | 6,98 (6,76–7,75) |
| JPEG | 4 MiB | 4 MiB → 16,18 KiB | 362,70 (319,62–379,55) | 6,15 (6,01–6,30) |
| JPEG | 5 MiB − 1 KiB | 5 MiB − 1 KiB → 16,18 KiB | 482,67 (370,88–498,89) | 6,01 (5,97–8,05) |
| PNG | 100 KiB | 100 KiB → 5,06 KiB | 26,19 (25,16–31,06) | 7,74 (6,58–8,31) |
| PNG | 1 MiB | 1 MiB → 21,26 KiB | 75,97 (64,71–79,57) | 7,01 (6,55–9,67) |
| PNG | 4 MiB | 4 MiB → 91,01 KiB | 154,23 (124,91–187,43) | 8,98 (7,68–9,63) |
| PNG | 5 MiB − 1 KiB | 5 MiB − 1 KiB → 91,01 KiB | 201,17 (161,43–275,68) | 9,70 (7,59–13,72) |
| WebP | 100 KiB | 100 KiB → 0,82 KiB | 65,23 (64,51–71,49) | 6,97 (6,10–8,14) |
| WebP | 1 MiB | 1 MiB → 3,00 KiB | 167,32 (162,26–185,18) | 6,40 (6,28–7,91) |
| WebP | 4 MiB | 4 MiB → 11,59 KiB | 457,97 (453,45–472,53) | 6,24 (5,31–11,78) |
| WebP | 5 MiB − 1 KiB | 5 MiB − 1 KiB → 11,59 KiB | 537,54 (523,94–588,64) | 6,84 (5,86–9,01) |

La generación de imágenes alcanzó 146 MiB de RSS máximo observado en el proceso cliente (incremento de 80,4 MiB durante la medición). No es una medición de memoria de la API. El archivo sobre el límite (5.242.881 bytes) recibió HTTP 413 en 135,09 ms, con una respuesta de 73 bytes.

**Dictamen y límites.** La ruta posterior a T32-04 funciona para las 36 subidas autenticadas y permite leer cada resultado por la ruta autorizada; el límite superior probado sigue respondiendo 413. Las cifras sirven como línea base de laboratorio para comparar cambios sobre el mismo host. Solo hay tres muestras por combinación, loopback, una secuencia sin concurrencia ni presión sostenida, imágenes muy compresibles y no se registró una serie temporal de CPU/RAM de API o PostgreSQL. No son percentiles estables ni acreditan la latencia de red, fotos reales, concurrencia, dimensionamiento, cuotas o capacidad del despliegue. T32-02 permanece bloqueada hasta que se confirme la instancia y topología representativas y se ejecuten allí las tres corridas previstas.

**Limpieza.** El proyecto independiente `pasa-t32-upload-audit` se eliminó al terminar: contenedores, red y volúmenes nombrados propios. Se comprobó que ya no quedaran contenedores del proyecto; el stack de desarrollo habitual no se tocó.
