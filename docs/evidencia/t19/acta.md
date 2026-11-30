# Acta T19 · Repeticiones y ampliación de plazo

**Estado:** integrada en `main` mediante [PR #32](https://github.com/elkangri23/pasa-el-testigo/pull/32), commit `97f0338`.

## Resultado observado

- El borrador permite elegir repetición diaria, días de semana, semanal o cada dos semanas, con fecha final local inclusiva. Se valida el máximo de dos años y 400 ocurrencias.
- El servidor expande fechas civiles en la zona IANA del lugar. Una serie que incluya una hora inexistente o duplicada se rechaza entera. La verificación confirma que las 09:00 de Madrid continúan siendo las 09:00 locales el 21 y el 28 de marzo y el 4 de abril de 2027, pese al salto estacional.
- Un borrador con pauta repetida no se puede publicar hasta materializar todas sus ocurrencias; crear la serie no envía mensajes.
- Tras revisar las vistas previas, «Preparar ocurrencias» crea borradores separados. Cada uno recibe identificadores, invitaciones futuras, proyecciones y ciphertexts con contexto de cifrado propios. No se envían correos hasta publicar explícitamente cada ocurrencia.
- La integración crea una serie semanal de tres fechas, comprueba que los destinatarios y selecciones se copian con IDs nuevos y que la vista previa de la segunda fecha usa su propio instante. Editar esa fecha no altera la primera.
- «Aplicar a esta y las futuras» copia fichas, destinatarios, selecciones, notas y vistas previas cifradas a borradores posteriores, sin cambiar los periodos locales ni el pasado. Si hay una ocurrencia futura publicada, la API responde `409 PUBLISHED_FUTURE_OCCURRENCE` y la integración comprueba que el borrador no cambia.
- La ampliación conserva el inicio y la zona del relevo, exige un fin posterior y se guarda solo mientras el relevo siga activo. La integración confirma el rechazo tras vencer.

## Comprobaciones

| Comando | Resultado |
|---|---|
| `pnpm db:migrate` | Correcto; comprobado que `schema_migrations` incluye `0019_handoff_recurrence` y `0020_handoff_series_check`. |
| `pnpm build` | Correcto: contratos, web y API. |
| `pnpm calendar:verify` | Correcto: cuatro pautas, fechas civiles, cambio estacional, hora inexistente/duplicada y límites. |
| `pnpm auth:verify` | Correcto: serie, aislamiento, aplicación futura, publicación, ampliación y vencimiento dentro del recorrido de integración. |
| `pnpm crypto:verify` | Correcto: cifrado, vinculación de campos, almacenamiento y rotación reanudable. |
| `git diff --check` | Sin errores de formato en el diff. |

## Límites

Las ocurrencias se publican individualmente para que cada persona tenga un enlace, una confirmación y un vencimiento independientes. Si ya se publicó una ocurrencia futura, la copia masiva de cambios se bloquea completa; el creador puede gestionar las demás ocurrencias por separado.
