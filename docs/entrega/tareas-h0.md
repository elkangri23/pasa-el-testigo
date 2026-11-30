# H0 · Base reproducible

El [backlog](backlog.md) mantiene el estado de cada tarea. Para trabajar en una, abre solo su sección y las referencias indicadas. El resultado esperado describe el comportamiento que debe poderse observar al cerrar la tarea.

<a id="t01"></a>
## T01 · Crear el espacio de trabajo

**Entrada.** Carpeta de proyecto y especificación v1.2. [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §12–13](../../Pasa_el_Testigo_Especificacion.md) · [CU01](../producto/casos-de-uso.md#cu01).

**Lectura específica.** [Arquitectura](../tecnica/plan-de-preparacion.md) · [ADR-001](../adr/001-arquitectura.md).

**Entrega.** Crear el monorepo pnpm, web Next.js, API NestJS y paquete de contratos en TypeScript. Documentar las versiones elegidas y el arranque local.

**Aceptación.** Desde una copia limpia se resuelven dependencias con `pnpm install --frozen-lockfile` y ambas aplicaciones arrancan sin credenciales reales. El archivo `.env.example` muestra únicamente valores ficticios.

**Evidencia.** Verificado el 30 de noviembre de 2026 con Node 24.22.1, pnpm 12.16.1, Next.js 16.4.6, React 19.3.1, NestJS 12.6.3 y TypeScript 5.9.3. `pnpm install --frozen-lockfile` terminó con el lockfile al día. `pnpm build` terminó correctamente. `pnpm dev` levantó web en 127.0.0.1:3000 y API en 127.0.0.1:3001. Ambas respondieron HTTP 200. La API devolvió `{"service":"pasa-el-testigo-api","status":"ready"}`. Los servidores se apagaron después de la comprobación.

<a id="t02"></a>
## T02 · Conectar API y persistencia local

**Entrada.** [T01](../entrega/tareas-h0.md#t01). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §12–13](../../Pasa_el_Testigo_Especificacion.md) · [CU01](../producto/casos-de-uso.md#cu01).

**Lectura específica.** [Arquitectura](../tecnica/plan-de-preparacion.md) · [Contratos de API](../specs/contratos-api.md).

**Entrega.** Añadir PostgreSQL en Compose, primera migración y ruta de disponibilidad. Diferenciar proceso vivo de base disponible.

**Aceptación.** Una base vacía acepta la migración, que puede ejecutarse de nuevo sin duplicar su resultado. La ruta de vida del proceso sigue respondiendo aunque PostgreSQL se detenga. La ruta de disponibilidad devuelve 503 durante la caída y 200 después de restablecer la base.

**Evidencia.** Verificado el 30 de noviembre de 2026 con Docker Compose 5.6.1, Node 24.22.3 en la imagen de desarrollo y pg 8.23.1. `docker compose --env-file .env.example -f compose.example.yaml config --quiet` validó la configuración. `up --build` creó una base vacía, aplicó 0001_initial y arrancó la API. La ruta `/api/v1/health/ready` devolvió 200 con `database: up`. Después de detener PostgreSQL, `/api/v1/health/live` devolvió 200 y `ready` devolvió 503 con `database: down`. Al restaurar la base, `ready` volvió a 200. `pnpm install --frozen-lockfile` y `pnpm build` finalizaron correctamente. Se detuvieron los servicios conservando el volumen local.

<a id="t03"></a>
## T03 · Preparar protección de campos sensibles

**Entrada.** [T02](../entrega/tareas-h0.md#t02). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §9, 16](../../Pasa_el_Testigo_Especificacion.md) · [CU04](../producto/casos-de-uso.md#cu04).

**Lectura específica.** [ADR-004](../adr/004-claves.md).

**Entrega.** Cifrar valores sensibles con AES-256-GCM y claves versionadas locales, separadas de la base de datos y Git. Proveer generación privada de clave, migración de almacenamiento, verificación de cifrado y rotación reanudable.

**Aceptación.** La clave local se genera sin imprimirse y `.env` permanece ignorado por Git. Un valor sintético se cifra y descifra con su contexto; otro contexto o una clave ausente no permiten leerlo. La base contiene solo el sobre cifrado. La rotación admite varias claves, procesa por lotes de forma idempotente y se puede reanudar desde el principio tras una interrupción sin volver a cifrar los valores ya migrados.

**Evidencia.** Verificado el 30 de noviembre de 2026. `git check-ignore -v .env` confirmó la exclusión. `pnpm keys:generate` creó una clave local sin imprimirla; `pnpm keys:add` añadió una segunda y se activó conservando ambas en `.env`. `pnpm install --frozen-lockfile` y `pnpm build` finalizaron correctamente. `docker compose -f compose.example.yaml up --build -d` levantó PostgreSQL y la API, aplicó `0002_sensitive_values` y `/api/v1/health/ready` devolvió `ready` con la base `up`. `pnpm crypto:verify` verificó cifrado/descifrado, contexto de campo, rechazo de una clave no disponible y ciphertext en PostgreSQL sin el texto sintético. Para la rotación real se insertaron dos valores sintéticos con la clave anterior; `rotate-sensitive-values.mjs --limit=1` migró uno y se detuvo, la pasada siguiente migró el restante y comprobó ambos con la clave nueva, y una repetición no los volvió a cifrar. Se eliminaron los valores sintéticos al terminar. Los mensajes de herramientas no mostraron material de clave.
