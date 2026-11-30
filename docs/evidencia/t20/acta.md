# Acta T20 · Publicar cambios importantes

**Estado:** integrada en `main` mediante [PR #34](https://github.com/elkangri23/pasa-el-testigo/pull/34), commit de merge `04bf53c`.

## Resultado observado

- En la selección por destinatario se puede marcar un campo para aviso y nueva recepción. Salud, referencia/emergencia y todos los campos de acceso se marcan automáticamente como importantes.
- La vista de comparación informa solo las diferencias en los campos que esa persona había seleccionado. Una ficha modificada desde otra sesión invalida el preview; la publicación rechaza el HMAC viejo antes de escribir y no crea ninguna versión.
- La prueba sintética comparte acceso y teléfono veterinario únicamente con el primer destinatario. Cambia ambos campos después de la publicación: se crea versión 3 solo para esa invitación. El correo usa el asunto genérico de cambios y no incluye nombre de ficha, etiqueta ni valor.
- El destinatario ve las etiquetas autorizadas, consulta el contenido actual permitido y confirma la versión nueva. Se conserva la recepción de la versión 1; la recepción de la versión 3 queda registrada aparte.
- Repetir el mismo `previewHash` devuelve la versión 3 existente y no emite otra.
- Simular un fallo de entrega en el aviso de versión 3 y reintentar la notificación entrega el mismo enlace/vigente sin crear una versión adicional.
- Un cambio informativo posterior de cantidad de comida actualiza las dos invitaciones seleccionadas, sin exigir otra recepción a quien ya había confirmado. El destinatario sin confirmaciones previas sigue pendiente de su primera recepción.
- El historial del titular conserva las fechas de las versiones recibidas. El resumen de diferencias almacena etiquetas e importancia, no valores ni nombres de fichas.

## Comprobaciones

| Comando | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, web y API. |
| `pnpm db:migrate` | Aplicó `0021_important_changes`; esquema al día. |
| `pnpm auth:verify` | Correcto: aislamiento por destinatario, campos automáticos y manuales, correo depurado, cambios informativos/críticos, confirmación, historial e idempotencia. |
| `git diff --check` | Sin errores de formato en el diff. |
| `pnpm crypto:verify` | Correcto antes de la integración. |
| `pnpm calendar:verify` | Correcto antes de la integración. |
| GitGuardian Security Checks | Correcto en PR #34; ningún secreto detectado. |

## Alcance

El destinatario conserva su enlace y sesión al cambiar una versión; las consultas siguientes entregan la nueva proyección cifrada vigente. Los cambios solo se publican mientras el relevo esté activo. Una diferencia informativa no obliga a confirmar de nuevo si ya existe una recepción; una persona que nunca confirmó conserva pendiente su primera recepción.
