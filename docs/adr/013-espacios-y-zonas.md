# ADR-013 · Proyectar espacios por zona y mantener los vínculos como referencias

**Estado y fecha** — Aceptada · 30-11-2026 · Implementación T17. Responsable de producto: titular del proyecto.

## Contexto y alcance

Las fichas de vivienda/local pueden describir varias zonas con permisos e instrucciones distintos. Seleccionar una única ficha completa filtraría demasiado poco; copiar el contenido de una ficha vinculada introduciría una concesión de acceso implícita. Los códigos, la alarma y la ubicación de llaves tampoco pueden aparecer antes de iniciar el relevo. Decisión de producto: v1.2 §§1, 4.5–4.7 y decisión de zona horaria/acceso aprobada; [CU11](../producto/casos-de-uso.md#cu11), [T17](../entrega/tareas-h2.md#t17).

## Opciones

| Opción | Beneficio para este caso | Coste y riesgo | Evidencia |
|---|---|---|---|
| Compartir una vivienda completa | Selector sencillo | Expone zonas que el destinatario no necesita | No satisface la selección precisa de v1.2 §4.6 |
| Crear una ficha independiente por cada habitación | Aislamiento directo | Duplica dirección, acceso y contacto; complica el cuidado | Contradice la plantilla única de vivienda |
| Compartir rutas dinámicas estables por zona | Selección granular, dirección común y vínculos reutilizables | El proyector debe resolver y validar IDs al capturar | Recorrido sintético T17 con una zona seleccionada |

## Decisión y consecuencias

La API guarda `home` y `business` con zonas que reciben UUID al crearse y ofrece cada zona poblada como `zones.<uuid>`. La vista previa y el snapshot del destinatario incluyen únicamente las zonas seleccionadas. Al materializar la selección, el proyector resuelve cada ID contra la ficha actual; no usa el texto de una etiqueta como identidad.

`home.linkedCards` acepta únicamente IDs de fichas activas del mismo titular con subtipo planta o mascota. El vínculo es metadato de organización y nunca se incluye en la proyección; la persona cuidadora solo accede a otra ficha si el titular la añade expresamente al relevo y selecciona sus campos.

Vivienda y local comparten los campos de acceso existentes. `access.code`, `access.alarmCode` y `access.keyLocation` conservan `protectedUntilStart`; el servidor aplica el filtro temporal a vista previa e invitación. La migración 0017 amplía las parejas de categoría/subtipo sin reescribir fichas anteriores.

## Comprobación y revisión

La aceptación se comprueba con datos sintéticos en `verifySpaceCards` de `apps/api/scripts/verify-registration.mjs`: selección exclusiva de balcón, habitación omitida, vínculo válido, vínculo infantil rechazado, vínculo no proyectado, códigos omitidos antes y disponibles durante, además de cuidados de plantas y apertura/cierre/equipos de local. Resultado y comandos: [Acta T17](../evidencia/t17/acta.md). Revisar si se necesita compartir parcialmente una planta vinculada sin añadirla al relevo o si la identidad de una zona debe sobrevivir a la duplicación de una ficha.
