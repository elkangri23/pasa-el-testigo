# Acta T21 · Archivar, recuperar y eliminar fichas

**Estado:** integrada en `main` mediante [PR #36](https://github.com/elkangri23/pasa-el-testigo/pull/36), commit de merge `151b1f4`.

## Resultado observado

- Archivar oculta la ficha de la lista activa, impide abrirla o seleccionarla para nuevos relevos y permite encontrarla en la lista de archivadas. Recuperarla restablece la ficha sin tocar el relevo publicado.
- La vista de impacto informa relevos, destinatarios con acceso vigente y presencia de foto antes de eliminar. El servidor liga la confirmación a la revisión y al impacto mediante HMAC.
- Si la ficha o los relevos cambian después de revisar, la eliminación devuelve `409 CARD_DELETE_PREVIEW_STALE`; el contenido sigue presente hasta volver a revisar.
- Al borrar una de dos fichas se conserva la sesión y la vista de invitación devuelve solo la ficha restante. Las versiones históricas se descifran y reescriben sin la ficha eliminada.
- Al borrar la última ficha, se revocan sesión e invitación y se eliminan las versiones que contenían información del relevo.
- La eliminación borra la ficha, selecciones y vistas previas asociadas, metadatos y referencias de la foto, además del fichero cifrado del volumen. También retira el vínculo de la ficha en fichas de vivienda.

## Comprobaciones

| Comando o recorrido | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, web y API. |
| `docker compose -f compose.example.yaml up -d --build --wait api` | Correcto; API local reconstruida y saludable. |
| `pnpm auth:verify` | Correcto: archivar/recuperar, token obsoleto, relevo de dos fichas, conservación de la restante, revocación al borrar la última y purga de foto cifrada. |
| `git diff --check` | Sin errores de formato en el diff. |
| GitGuardian Security Checks | Correcto en PR #36; ningún secreto detectado. |

## Alcance

El borrado sanea las versiones existentes manteniendo los recibos de las versiones que aún contienen otras fichas. Las versiones que quedan vacías se eliminan; cuando queda vacía la versión actual, se invalidan las sesiones y se purga todo el historial de esa invitación. El archivado es reversible y no retira la proyección ya publicada.
