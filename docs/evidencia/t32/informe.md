# Informe T32 · Medición exploratoria de rendimiento y capacidad

**Fecha:** 30-11-2026  
**Revisión observada:** rama `feat/t32-rendimiento`, descendiente de `main` `b5a6be8`.  
**Dictamen:** **medición insuficiente para aceptar capacidad o estimar usuarios concurrentes**. Se midieron tres rutas públicas en local aislado. No se midieron recorridos autenticados ni cargas con datos representativos.

## Entorno y reproducibilidad

- Windows 11 build `26300.0`, Intel Core i7-1195G7 (8 procesadores lógicos, 15,7 GiB RAM), Node.js `v24.22.1`, pnpm `12.16.1`, Docker Engine `29.9.2`. Docker Desktop expuso 8 CPU y 7,58 GiB al contenedor. Imagen Node 24 Alpine para API y PostgreSQL 17 Alpine. No había proxy frontal ni límite individual de CPU/memoria por contenedor.
- Stack Compose dedicado `pasa-t32-bench`, API en loopback `127.0.0.1:3303`, DB y Mailpit propios. API compilada dentro del contenedor (`pnpm --filter @relevame/api build`) y ejecutada con `start`. Sin cuentas, fichas, relevos, invitaciones o fotos sembradas.
- Credenciales y clave sintéticas aleatorias en un archivo temporal fuera del repositorio. El proyecto no leyó `.env`, ni se conectó a los servicios habituales. El stack se eliminará al terminar.
- Generador: [`scripts/performance/bench.mjs`](../../../scripts/performance/bench.mjs), Node `fetch`, llegada programada a tasa fija, límite configurable de concurrencia, latencia por respuesta, códigos HTTP, errores, arranques perdidos, concurrencia máxima, CPU/RSS del proceso generador.
- Perfil exploratorio normal: tres repeticiones independientes de 15 s, 10 solicitudes/s, máximo 50 concurrentes; mezcla 60 % `GET /health/live`, 25 % `GET /health/ready`, 15 % `GET /accounts/google/availability`. Cada respuesta se leyó completa. Corridas y valores brutos: [01](corrida-01.json), [02](corrida-02.json), [03](corrida-03.json).
- Pico exploratorio separado: 10 s constantes a 30 solicitudes/s, mismo reparto; no reproduce la rampa del protocolo. Recursos de contenedores observados aproximadamente una vez por segundo: [muestra de pico](pico-exploratorio.json), [CPU y memoria](recursos-pico.csv).

No se ejecutó el calentamiento de 2 min ni el perfil normal de 10 min del protocolo, ni se preparó la semilla. Los tiempos se tomaron en una sola máquina con cliente y servicios locales; no representan una red móvil ni un VPS. Por ello, las muestras describen únicamente este ensayo.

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

| Pico exploratorio | n | Tasa | p50 / p95 / p99 | Errores | Perdidas | Concurrencia máxima |
|---|---:|---:|---:|---:|---:|---:|
| `GET /health/live` | 180 | 30/s total | 2,82 / 5,35 / 59,33 ms | 0 | 0 | 3 |
| `GET /health/ready` | 75 | 30/s total | 3,45 / 5,29 / 8,36 ms | 0 | 0 | 3 |
| `GET /accounts/google/availability` | 45 | 30/s total | 2,71 / 4,25 / 5,44 ms | 0 | 0 | 3 |

Durante el pico, las muestras de `docker stats` registraron máximos observados de 7,90 % CPU y 141,7 MiB para API, y 3,37 % CPU y 41,41 MiB para PostgreSQL. Son muestras de un segundo, no máximos garantizados. El generador alcanzó RSS de 59,1–59,2 MiB en corridas normales y 66,3 MiB en el pico; su CPU fue 203–624 ms en las corridas normales de 15 s y 515 ms en el pico de 10 s.

## Decisión y trabajo pendiente

**No se acepta el objetivo de capacidad.** Los resultados son favorables solo para la respuesta inmediata de tres rutas sin autenticación, en loopback y con concurrencia muy baja. No se extrapolan a familias, usuarios simultáneos, VPS ni rendimiento móvil.

Para satisfacer T32 aún falta repetir el protocolo completo con una candidata desplegable y semilla idéntica: 100 creadores, 1.000 fichas, 500 relevos, invitaciones y versiones; perfil de mezcla real durante 10 min después del calentamiento; rampa y recuperación; 3 repeticiones; exportación y retención simultáneas; fotos cifradas y denegación tras revocación; medición móvil/escritorio (LCP/INP/CLS); recursos y esperas DB a lo largo de toda la carga. Después se deben analizar desviaciones y repetir el mismo perfil tras cualquier cambio.

| ID / prioridad | Hallazgo | Responsable | Criterio de cierre | Estado |
|---|---|---|---|---|
| T32-01 · P1 | No se ha medido la mezcla autenticada de lectura, vista previa, confirmación y publicación ni se han preparado datos volumétricos. | Desarrollo y operación | Tres ejecuciones válidas del perfil normal y del pico descritos en el protocolo, semilla restablecida, métricas por ruta, errores, recursos y dictamen. | Abierto; requiere entorno y fixtures de carga representativos. |
| T32-02 · P2 | No hay evidencia de fotografías, tareas simultáneas de exportación/retención ni Core Web Vitals sintéticos. | Desarrollo y QA | Adjuntar mediciones reproducibles para fotos, trabajo simultáneo, móvil y escritorio; registrar muestra y límites. | Abierto. |

El archivo de configuración `compose.example.yaml` contiene volúmenes del proyecto habitual, así que el ensayo usó un override temporal para retirar los volúmenes del servicio API; DB usó el volumen aislado del proyecto T32. Se eliminaron los contenedores, la red y el volumen `pasa-t32-bench`; los contenedores de otros proyectos siguen intactos. El entorno bloqueó la eliminación de los dos archivos temporales de configuración y credenciales sintéticas en `%TEMP%`. No contienen credenciales reales, no están en el repositorio y no se intentó retirarlos por otra vía.
