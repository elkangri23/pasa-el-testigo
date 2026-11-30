# ADR-014 · Separar préstamos de ocasión de la ficha reusable

**Estado y fecha** — Aceptada · 30-11-2026 · Implementación T18. Responsable de producto: titular del proyecto.

## Contexto y alcance

La ficha de un vehículo u objeto se reutiliza entre préstamos. El modo del vehículo, sus condiciones de entrega, estado y devolución cambian en cada relevo; guardarlos en la ficha haría que un préstamo nuevo reescribiese el anterior. Además, la documentación a bordo solo es pertinente cuando la otra persona conduce. v1.2 §§4.8–4.10; [CU12](../producto/casos-de-uso.md#cu12), [T18](../entrega/tareas-h2.md#t18).

## Opciones

| Opción | Beneficio para este caso | Coste y riesgo | Evidencia |
|---|---|---|---|
| Guardar todos los datos en la ficha | Menos campos de borrador | Cada préstamo modifica el reusable y mezcla ocasiones | Falla el segundo préstamo de aceptación |
| Crear una ficha nueva por cada préstamo | Aísla el historial de datos | Duplica identidad, componentes y pautas; no mantiene un activo reusable | Añade mantenimiento manual a cada ocasión |
| Cifrar detalles por ID de ficha dentro del borrador | Conserva identidad reusable y datos de cada préstamo | Añade columna, validación y rotación de clave | Dos borradores del mismo objeto y dos modos del mismo vehículo |

## Decisión y consecuencias

La ficha `item/vehicle` o `item/object` almacena identidad y datos reutilizables. La API guarda `assetDetails`, un mapa por ficha seleccionada, en `handoffs.asset_details_ciphertext` con AES-256-GCM y contexto `handoffs:{handoffId}:asset-details`. El borrador titular devuelve los detalles tras descifrarlos; la vista previa mezcla el detalle de esa ocasión dentro del snapshot cifrado del destinatario y la proyección solo comparte los campos seleccionados. La rotación de claves procesa la nueva columna.

Un vehículo requiere modo `driving` o `custody` al guardar selecciones. El catálogo no ofrece `documents.*` ni `driving` cuando es custodia; el servidor rechaza explícitamente esas rutas y la proyección vuelve a omitirlas. En conducción se pueden elegir por separado permiso de circulación, ITV y seguro. Los documentos mantienen `present`, `absent` y `unknown` como valores distintos. Un objeto guarda condiciones de entrega/devolución en el mapa, mientras componentes e instrucciones permanecen en la ficha. `item/custom` requiere título y ofrece lista informativa, sin estado de tarea.

## Comprobación y revisión

`verifyAssetCardsAndLoans` usa datos sintéticos para recorrer dos modos del mismo vehículo, rechazo de documentación en custodia, dos borradores del mismo objeto con entrega distinta y preservación de componentes, más título obligatorio y proyección de «Otro». El ciphertext no contiene el texto sintético de la recogida. Resultado y comandos: [Acta T18](../evidencia/t18/acta.md). Revisar si se añade un historial visible de cada préstamo o si se permite adjuntar documentación; ambos cambian el alcance de datos de la v1.
