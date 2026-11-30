# Acta de verificación · T18

**Resultado.** Se implementan las plantillas de vehículo, objeto/equipo y «Otro», y los datos de uso y préstamo por relevo. La aceptación de API se verificó con valores sintéticos el 30 de noviembre de 2026, rama `feat/t18-vehiculo-objetos`.

## Criterios observados

| Criterio | Resultado |
|---|---|
| Vehículo en modo custodia | Pasa. El catálogo omite documentos e indicaciones de conducción. El servidor responde `400` a una selección manipulada de `documents.registration`; la vista previa de custodia no contiene documentación. |
| Vehículo en modo conducción | Pasa. El catálogo ofrece documentos individualmente y la vista previa seleccionada incluye estado y ubicación del permiso de circulación, además de las indicaciones de conducción. |
| Dos modos del mismo vehículo | Pasa. Se crean borradores distintos para el mismo ID de ficha: uno de custodia y otro de conducción; la selección y vista previa respetan el modo de cada ocasión. |
| Préstamos del mismo objeto | Pasa. Dos borradores conservan lugares de entrega distintos; la lista reusable de componentes sigue intacta en la ficha y aparece en la proyección elegida. |
| Encargo «Otro» | Pasa. Una ficha `item/custom` requiere título; la lista de referencia e instrucciones aparecen en la proyección solo al seleccionarse. |
| Cifrado y rotación | Pasa en la inspección de ciphertext: el marcador sintético de ubicación no aparece en `asset_details_ciphertext`. La columna usa contexto propio e incorpora el script de rotación; se ejecutó la comprobación de cifrado del proyecto. |

## Verificaciones ejecutadas

| Comando | Resultado |
|---|---|
| `pnpm build` | Pasa; contratos, web (compilación, tipos y páginas) y API compilan en producción. |
| `docker compose -f compose.example.yaml up --build -d api` | Pasa; PostgreSQL, Mailpit y API arrancan y ejecutan migraciones hasta 0018. |
| `pnpm db:migrate` | Pasa; migraciones al día. |
| `pnpm auth:verify` | Pasa; incluye vehículo, objeto, Otro y la suite integral con código de salida 0. |
| `pnpm crypto:verify` | Pasa; cifrado, enlace de campo, persistencia y rotación reanudable. |
| `git diff --check` | Pasa; sin errores de espacios en el diff. |

La UI quedó cubierta por compilación de producción; no se hizo una sesión manual en navegador. El ensayo funcional se ejecutó contra la API real del Compose local y utiliza únicamente datos sintéticos con correos `example.invalid`.
