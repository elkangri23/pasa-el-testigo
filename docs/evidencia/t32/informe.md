# Informe T32 · Medición exploratoria de rendimiento y capacidad

**Fecha:** 01-12-2026
**Revisión observada:** rama `feat/t32-rendimiento`, descendiente de `main` `b5a6be8`.
**Dictamen:** **medición insuficiente para aceptar capacidad o estimar usuarios concurrentes**. Se hizo una línea base de rutas públicas y después tres repeticiones de rutas autenticadas con volumen de cuentas/fichas/borradores, siempre en local aislado.

## Entorno y reproducibilidad

- Windows 11 build `26300.0`, Intel Core i7-1195G7 (8 procesadores lógicos, 15,7 GiB RAM), Node.js `v24.22.1`, pnpm `12.16.1`, Docker Engine `29.9.2`. Docker Desktop expuso 8 CPU y 7,58 GiB al contenedor. Imagen Node 24 Alpine para API y PostgreSQL 17 Alpine. No había proxy frontal ni límite individual de CPU/memoria por contenedor.
- Stack Compose dedicado `pasa-t32-bench`, API en loopback `127.0.0.1:3303`, DB y Mailpit propios. API compilada dentro del contenedor (`pnpm --filter @relevame/api build`) y ejecutada con `start`. El primer ensayo no tenía fixtures; una segunda ejecución registró 100 cuentas por el flujo real, 1.000 fichas y 500 borradores con dos receptores cada uno. No se publicaron invitaciones y no se generaron versiones compartidas.
- Credenciales y clave sintéticas aleatorias en un archivo temporal fuera del repositorio. El proyecto no leyó `.env`, ni se conectó a los servicios habituales. El stack de ensayo se detuvo y eliminó al terminar cada ejecución.
- Generador: [`scripts/performance/bench.mjs`](../../../scripts/performance/bench.mjs), Node `fetch`, llegada programada a tasa fija, límite configurable de concurrencia, latencia por respuesta, códigos HTTP, errores, arranques perdidos, concurrencia máxima, CPU/RSS del proceso generador.
- Perfil inicial de rutas públicas: tres repeticiones independientes de 15 s, 10 solicitudes/s, máximo 50 concurrentes; mezcla 60 % `GET /health/live`, 25 % `GET /health/ready`, 15 % `GET /accounts/google/availability`. Cada respuesta se leyó completa. Corridas y valores brutos: [01](corrida-01.json), [02](corrida-02.json), [03](corrida-03.json).
- Perfil autenticado exploratorio: tres repeticiones de 15 s, 10 solicitudes/s, máximo 50 concurrentes; 60 % `GET /handoffs/summary`, 15 % `GET /cards`, 10 % `POST /handoffs/:id/preview` y 15 % `GET /handoffs/:id`. Se usaron 100 sesiones sintéticas distribuidas entre las cuentas sembradas. Valores brutos NDJSON: [autenticadas](autenticadas.ndjson). La semilla creó los datos antes de medir; las cookies se mantuvieron en memoria del generador y no se escribieron al archivo.
- Perfil autenticado sostenido: calentamiento de 2 min y 3 ventanas de 10 min a 10 solicitudes/s con la misma estructura de semilla. Mezcla 60 % resumen, 15 % lista, 10 % vista previa y 15 % detalle. Datos: [resultados](autenticadas-completas.ndjson) y [recursos](recursos-auth-full.csv).
- Perfil de pico autenticado: 20 pasos de 6 s desde 11 hasta 30 solicitudes/s, 3 min sostenidos a 30/s y 2 min de recuperación a 10/s sobre la misma escala de semilla. Datos: [resultados](pico-autenticado.ndjson) y [recursos](recursos-auth-peak.csv).
- Pasada de fotos: una carga y una descarga autorizada por tamaño (100 KiB, 1 MiB, 4 MiB y casi 5 MiB), y una carga de tamaño límite + 1 byte. Datos: [resultado](fotos.ndjson). La ruta usa almacenamiento cifrado en el filesystem efímero del contenedor API.
- Flujo funcional de invitación: una cuenta sintética, dos vistas previas, una publicación, un desafío de correo capturado en Mailpit, verificación y primer acuse de recepción. Datos sin credenciales ni identificadores: [muestra NDJSON](invitacion-smoke.ndjson). Es una sola ejecución secuencial, no aporta percentiles ni cuenta como repetición de carga.
- Navegación web: una traza fría de la landing en móvil (390 × 844, CPU ×4, red Slow 4G de DevTools) y una en escritorio (1365 × 768, CPU ×1, sin limitación de red). Resumen del navegador incorporado abajo; no se conservó el archivo bruto de traza.
- Pico exploratorio separado: 10 s constantes a 30 solicitudes/s, mismo reparto; no reproduce la rampa del protocolo. Recursos de contenedores observados aproximadamente una vez por segundo: [muestra de pico](pico-exploratorio.json), [CPU y memoria](recursos-pico.csv).

El perfil sostenido cumple calentamiento y duración para las cuatro rutas que sí se midieron, pero no la mezcla exacta del protocolo: usa detalle del borrador en el 15 % restante, y no incluye publicación ni confirmación de recepción. La pasada de fotos es una muestra por tamaño y no proporciona p95, CPU/memoria máxima de API durante el procesamiento, pruebas tras revocación ni trabajo simultáneo. Tampoco se midieron exportación/retención simultánea o esperas de PostgreSQL. Las métricas web son una traza por perfil; no dan p75 ni INP y no sustituyen 20 navegaciones frías. Los tiempos se tomaron en una sola máquina con cliente y servicios locales; no representan un VPS. Por ello, las muestras describen únicamente este ensayo.

La muestra funcional adicional ejercitó correctamente publicación (`201`), desafío (`202`), verificación (`204`) y acuse de recepción (`201`), además de las dos vistas previas (`201`). Los tiempos individuales están en el archivo enlazado y son orientativos: no hubo concurrencia, repeticiones ni datos precargados de una semilla de 100 cuentas para ese flujo. La primera recepción ya puede recorrerse de extremo a extremo, pero su rendimiento aún no está medido.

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

Se reinició el volumen aislado y se preparó de nuevo la misma escala de cuentas/fichas/borradores. Después se ejecutaron 20 tramos de 6 segundos con tasa progresiva de 11 a 30 solicitudes/s, tres minutos a 30/s y dos minutos de recuperación a 10/s. El archivo [pico autenticado](pico-autenticado.ndjson) contiene cada tramo; [recursos](recursos-auth-peak.csv) registra el muestreo durante este ciclo.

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

La traza móvil destacó la hoja CSS crítica como render-blocking y estimó 472 ms de ahorro potencial en LCP/FCP si se retirara del camino crítico. El LCP observado ya fue menor que 2,5 s; no se cambió CSS basándose en una sola navegación. No se midió interacción y Chrome no tenía datos CrUX de usuarios reales para esta página.

| Pico exploratorio | n | Tasa | p50 / p95 / p99 | Errores | Perdidas | Concurrencia máxima |
|---|---:|---:|---:|---:|---:|---:|
| `GET /health/live` | 180 | 30/s total | 2,82 / 5,35 / 59,33 ms | 0 | 0 | 3 |
| `GET /health/ready` | 75 | 30/s total | 3,45 / 5,29 / 8,36 ms | 0 | 0 | 3 |
| `GET /accounts/google/availability` | 45 | 30/s total | 2,71 / 4,25 / 5,44 ms | 0 | 0 | 3 |

Durante el pico, las muestras de `docker stats` registraron máximos observados de 7,90 % CPU y 141,7 MiB para API, y 3,37 % CPU y 41,41 MiB para PostgreSQL. Son muestras de un segundo, no máximos garantizados. El generador alcanzó RSS de 59,1–59,2 MiB en corridas normales y 66,3 MiB en el pico; su CPU fue 203–624 ms en las corridas normales de 15 s y 515 ms en el pico de 10 s.

## Decisión y trabajo pendiente

**No se acepta todavía el objetivo de capacidad.** Los resultados iniciales son favorables para las rutas API públicas y autenticadas medidas, en loopback y con concurrencia observada muy baja. No se extrapolan a una instancia pública, usuarios simultáneos ni rendimiento móvil.

Para satisfacer T32 aún falta repetir el protocolo completo en un entorno desplegable y representativo, con semilla idéntica: 100 creadores, 1.000 fichas, 500 relevos, invitaciones y versiones; perfil de mezcla real durante 10 min después del calentamiento que incluya las rutas de publicación y recepción; rampa y recuperación; 3 repeticiones; exportación y retención simultáneas; fotos cifradas repetidas y denegación tras revocación; medición móvil/escritorio (LCP/INP/CLS); recursos y esperas DB a lo largo de toda la carga. La muestra local de una publicación y una recepción reduce el riesgo funcional, pero no cubre ninguno de esos criterios bajo carga. Después se deben analizar desviaciones y repetir el mismo perfil tras cualquier cambio.

| ID / prioridad | Hallazgo | Responsable | Criterio de cierre | Estado |
|---|---|---|---|---|
| T32-01 · P1 | No se midieron confirmación de recepción ni primera publicación bajo carga; la mezcla usada sustituye ese 15 % por detalle de borrador. | Desarrollo y operación | Tres ejecuciones con la mezcla completa (resumen, lista, vista previa, confirmación y publicación), datos publicados/verificados, semilla restablecida, recursos y dictamen. | Abierto; el flujo publicar→desafío→verificar→primer acuse funciona en una muestra local secuencial, pero las repeticiones sostenidas aún no incluyen publicación ni recepción. |
| T32-02 · P2 | Hay solo una muestra por tamaño de foto y una traza por perfil web; no se midieron purga/revocación durante lectura, exportación/retención simultánea ni INP. | Desarrollo y QA | Repetir fotos con recursos API/DB y tres muestras; probar denegación tras revocación; completar tareas simultáneas, 20 navegaciones frías por pantalla y una interacción representativa. | Abierto; evidencia preliminar de fotos y LCP/CLS en el informe. |

El archivo de configuración `compose.example.yaml` contiene volúmenes del proyecto habitual, así que el ensayo usó un override temporal para retirar los volúmenes del servicio API; DB usó el volumen aislado del proyecto T32. El stack `pasa-t32-bench` se eliminó después de las mediciones, incluidos contenedores, red y volumen; los demás proyectos siguen intactos. El entorno bloqueó la eliminación de los dos archivos temporales de configuración y credenciales sintéticas en `%TEMP%`. No contienen credenciales reales, no están en el repositorio y no se intentó retirarlos por otra vía.
