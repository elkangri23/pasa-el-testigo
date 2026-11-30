# Acta de verificación · T15

**Resultado.** Las plantillas de persona adulta y persona mayor están implementadas y sus criterios de API y proyección se verificaron con datos sintéticos el 30 de noviembre de 2026, rama `feat/t15-fichas-persona`.

## Criterios observados

| Criterio | Resultado |
| --- | --- |
| Crear y recuperar persona adulta | Pasa. Categoría `person`, subtipo `adult`, nombre preferido, rutinas, apoyos, comunicación, salud, contacto y urgencia se normalizan y guardan. |
| Crear y recuperar persona mayor | Pasa. Usa los bloques de persona y añade movilidad, visión y audición independientes. |
| Niveles 1–5 y significado | Pasa. La API completa el descriptor aprobado del nivel 3 de movilidad en la ficha y en la vista proyectada. |
| Desconocido, no aplica y sin responder | Pasa. `unknown` produce «No lo sé / no evaluado»; `not_applicable` produce «No aplica»; `null` queda sin respuesta y la dimensión no se ofrece al relevo. |
| Escala inválida | Pasa. Nivel 6 responde `400`; no reemplaza el valor persistido. |
| Selección incompatible con la ficha | Pasa. Seleccionar `feeding.food` en una ficha de persona responde `400`. |
| Salud por destinatario | Pasa. Dos vistas previas de la misma ficha: la primera incluye salud seleccionada; la segunda no contiene el bloque `health`. Ambas mantienen los apoyos, la rutina y las dimensiones que se eligieron. |
| Categoría y subtipo | Pasa. La combinación `pet` + `adult` responde `400`; las fichas existentes de mascota continúan pasando la suite integral. |

## Verificaciones ejecutadas

| Comando | Resultado |
| --- | --- |
| `pnpm build` | Pasa; contratos, aplicación web y API compilan. |
| `docker compose -f compose.example.yaml up --build -d api` | Pasa; API, PostgreSQL y Mailpit arrancan con la migración 0015. |
| `pnpm db:migrate` | Pasa; migraciones al día. |
| `pnpm auth:verify` | Pasa; registro, permisos, fotos, fichas adultas y mayores, dos selecciones de salud y vistas previas. Limpia cuentas, tarjetas, mensajes y datos de prueba. |

El recorrido de aceptación de T15 está automatizado mediante las rutas reales de fichas, campos, selección y vista previa. No se hizo una sesión manual de navegador. La interfaz de ambos formularios se incluyó en la compilación de producción.
