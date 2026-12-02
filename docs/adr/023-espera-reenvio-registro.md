# ADR-023 · Espera de reenvío del código de registro

**Estado.** Aceptada; la espera está integrada en la PR [#185](https://github.com/elkangri23/pasa-el-testigo/pull/185) y la conservación ante fallos SMTP en la PR [#188](https://github.com/elkangri23/pasa-el-testigo/pull/188), merge `6ab9541`. Sustituye la política de reenvío inmediato de [ADR-009](009-registro-y-sesion.md).

## Contexto y alcance

`POST /accounts` emitía un correo por cada solicitud y reemplazaba el desafío vigente. La implementación de T31-07m añadió una espera persistida de 60 segundos por correo. Una revisión posterior encontró que el tratamiento de error SMTP borraba el desafío y también eliminaba la marca `sent_at`, lo que permitía repetir intentos inmediatamente durante una caída del proveedor.

Esta decisión cubre únicamente los reenvíos de registro. No define límites por IP: la dirección de origen solo será fiable en la frontera de red definida en [ADR-021](021-limites-en-proxy-de-borde.md), que aún requiere validar la topología real.

## Opciones

| Opción | Beneficio para este caso | Coste y riesgo | Evidencia |
|---|---|---|---|
| Borrar el desafío si SMTP falla | No conserva un desafío cuyo código quizá no se entregó | Borra `sent_at` y permite un nuevo envío inmediato mientras SMTP falla | Revisión del flujo de error de `requestRegistration` en T31-07n |
| Conservar el desafío y `sent_at` tras el error | Mantiene el límite sin nueva tabla ni guardar el estado del proveedor | La persona puede tener que esperar 60 segundos para reintentar; el desafío sin entregar caduca en 10 minutos | `registration_challenges.sent_at`, con purga de desafíos vencidos |
| Añadir un registro separado de intentos | Distingue intentos de envío y entrega | Añade esquema, retención y estado distribuido que no se necesitan para el límite actual | No requerido para el alcance de esta entrega |

## Decisión y consecuencias

Conservar la fila de `registration_challenges` cuando `sendMail` falla. La marca `sent_at` comienza en el intento de emisión y evita nuevos correos durante 60 segundos. La API sigue respondiendo con el mensaje genérico, sin revelar existencia de cuenta ni resultado SMTP. Al terminar la espera, una nueva solicitud puede sustituir el desafío y volver a intentar el envío. El desafío no entregado caduca y se elimina por la tarea de retención existente.

Esto limita intentos repetidos por correo tanto si el transporte responde correctamente como si falla. No prueba la entrega del correo, no impone cuotas por IP, no sustituye los controles del proveedor y no protege ante solicitudes distribuidas a múltiples direcciones.

## Comprobación y revisión

La tarea T31-07n registra el hallazgo, la corrección y sus límites. En la PR #188 pasaron compilación, análisis, CodeQL y GitGuardian; no se afirma una validación de entrega SMTP real. Revisar esta decisión si se incorpora una cola de correo, un proveedor con respuesta de entrega verificable, más de una instancia coordinada o límites por IP en la topología aprobada. Sustituye la regla de reenvío inmediato de ADR-009; el resto de ADR-009 permanece vigente.
