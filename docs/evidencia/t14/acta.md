# Acta de verificación · T14

**Resultado.** Implementación lista para revisión; aceptación técnica verificada el 30 de noviembre de 2026 en la rama `feat/t14-fotos-privadas`.

## Alcance comprobado

El recorrido automatizado usa cuentas, fichas, fotos y mensajes sintéticos en el entorno local. No utiliza datos reales. El script elimina las cuentas y las fotos creadas para la prueba al terminar.

| Criterio | Resultado observado |
| --- | --- |
| Carga y lectura de JPEG, PNG y WebP | Pasa. La API normaliza cada imagen, conserva MIME y dimensiones esperadas y solo la persona autorizada puede leerla. |
| Formato inválido, tamaño y dimensiones | Pasa. Bytes que no son imagen responden `400`, carga por encima de 5 MiB responde `413` y una imagen de 42 megapíxeles responde `400`. |
| Metadatos de imagen | Pasa. La imagen servida no contiene EXIF ni perfil ICC. |
| Cifrado en reposo | Pasa. El archivo comienza por el sobre binario `PTB1`, no contiene los bytes originales en claro y se descifra al leerlo con autorización. |
| Autorización de ficha | Pasa. La cuenta ajena recibe `404`; titular y editor asignado pueden leer; lector no asignado no puede escribir (`403`). |
| Selección por invitación y versión | Pasa. Solo se sirve al destinatario que seleccionó la foto, vinculada a su versión vigente. |
| Revocación y caché | Pasa. La foto deja de servirse al cerrar la sesión de invitación y la respuesta incluye `Cache-Control: no-store`. |
| Rotación criptográfica | Pasa. La comprobación de cifrado, vinculación por contexto y rotación reanudable incluye sobres binarios de fotos. |
| Reconciliación del volumen | Pasa. La tarea de purga inspecciona archivos huérfanos; en esta ejecución no había ninguno. |

## Comandos y resultados

Ejecutados desde la raíz del repositorio:

| Comando | Resultado |
| --- | --- |
| `docker compose -f compose.example.yaml up --build -d api` | Pasa; API reconstruida y levantada con la migración 0014 aplicada al iniciar. |
| `pnpm db:migrate` | Pasa; migraciones al día. |
| `pnpm build` | Pasa; contratos, web Next.js y API NestJS compilan. |
| `pnpm auth:verify` | Pasa; recorrido integral de registro, permisos, fotos, invitaciones, publicación y revocación. |
| `pnpm crypto:verify` | Pasa; cifrado, vinculación por contexto, almacenamiento y rotación reanudable. |
| `pnpm --filter @relevame/api photos:prune` | Pasa; `Photo store is empty; removed 0 orphan files.` |
| `node --check apps/api/scripts/rotate-sensitive-values.mjs` | Pasa. |
| `node --check apps/api/scripts/prune-orphan-photos.mjs` | Pasa. |
| `docker compose -f compose.example.yaml config --quiet` | Pasa. |
| `git diff --check` | Pasa; solo avisos de conversión de finales de línea de Git en tres archivos. |

## Límite de esta evidencia

La compilación de producción de la web se completó. El comportamiento de carga, lectura, autorización y revocación se ejercitó mediante la API en `auth:verify`; no se hizo una carga manual con selector de archivos en el navegador ni una prueba visual de interacción. La preparación de producción sigue dependiendo de desplegar el volumen privado y configurar claves reales fuera del repositorio, según ADR-004 y ADR-005.
