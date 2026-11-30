# Acta de verificación · T16

**Resultado.** Se implementa la ficha de niño o niña y el intercambio por ocasión con datos sintéticos. La comprobación de aceptación recorrió las rutas reales de ficha, borrador, campos, selección y vista previa el 30 de noviembre de 2026, rama `feat/t16-intercambio-hogares`.

## Criterios observados

| Criterio | Resultado |
| --- | --- |
| Crear ficha infantil | Pasa. Categoría `person`, subtipo `child`, rutina, colegio/actividad y contacto autorizado persisten y se normalizan. |
| Compartir información reutilizable | Pasa. Colegio y rutinas aparecen como campos disponibles y continúan presentes en las vistas previas de ambos borradores. |
| Separar pertenencias por ocasión | Pasa. El primer viernes conserva «Mochila del primer viernes» y el segundo «Abrigo del segundo viernes», ambos en relevos distintos para la misma ficha. |
| Contenido compartido explícitamente | Pasa. Una persona recibe `exchange.belongings` y `exchange.note`; la segunda selección, que no marca esos campos, no contiene el bloque `exchange`. |
| Cifrado | Pasa. El valor de pertenencia no aparece en `handoffs.exchange_ciphertext`. |
| Validación del alcance | Pasa. El intercambio queda asociado al ID de una ficha infantil seleccionada, con un máximo de 30 pertenencias, textos limitados y estados enumerados. |
| Compatibilidad con otras fichas | Pasa. La suite integral de autenticación, colaboración, fotos, personas y mascotas termina correctamente. |

## Verificaciones ejecutadas

| Comando | Resultado |
| --- | --- |
| `pnpm build` | Pasa; contratos, web y API compilan en modo producción. |
| `docker compose -f compose.example.yaml up --build -d api` | Pasa; API, PostgreSQL y Mailpit arrancan y se aplica la migración 0016. |
| `pnpm db:migrate` | Pasa; migraciones al día. |
| `pnpm auth:verify` | Pasa; incluye ficha infantil y dos borradores con listas distintas, además del recorrido integral existente. |
| `git diff --check` | Pasa; sin errores de espacios en el diff. |

La comprobación de UI fue de compilación de producción; no se hizo una sesión manual de navegador. La recepción de invitación sigue cubierta por la suite existente y T16 verifica en API las proyecciones que se congelan para ese flujo.
