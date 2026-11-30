# Acta de demostración · T12

**Resultado:** recorrido funcional completado con datos sintéticos en entorno local.

| Dato | Valor |
|---|---|
| Fecha | 30 de noviembre de 2026 (Europe/Madrid) |
| Entorno | Windows, Compose de ejemplo, API y web locales, Mailpit |
| Ficha | Lilo (perro), cuenta de demostración local |
| Periodo inicial | 4 dic 2026, 16:00 – 6 dic 2026, 19:00 (Europe/Madrid) |
| Viewport móvil | 390 × 844 px |
| Viewport escritorio | Navegador de escritorio, tamaño predeterminado de la sesión |
| Personas | Ana, Bea y Cecilia; buzones bajo `example.invalid` |
| Revisión del código | Rama `feat/t12-demuestra-mvp`; commit registrado en la PR de T12 |

No se guardan en esta acta contraseñas, códigos de verificación, enlaces de invitación ni tokens. Los valores de teléfono son ficticios. El buzón Mailpit y la base de datos pertenecen al entorno local.

## Recorrido y resultado

| Paso del guion | Resultado observado |
|---|---|
| Crear y volver a abrir Lilo | Hecho. La ficha muestra dos tomas (80 g a las 08:00 y 120 g a las 19:30), la ubicación de la correa y el contacto veterinario ficticio. |
| Elegir campos y comparar vistas | Hecho. Ana recibió nombre, comidas, cantidades, unidades, horas y correa. Bea recibió nombre y contacto veterinario. Cada previsualización excluyó los campos de la otra. |
| Enviar invitaciones separadas | Hecho. Mailpit recibió un mensaje individual para cada buzón. |
| Verificar antes del inicio en móvil | Hecho. El enlace llevó primero al formulario de verificación. Tras verificar, la pantalla mostró solo comidas y correa; el teléfono veterinario no apareció. La URL conservó el enlace durante la verificación y se limpió tras el éxito. |
| Leer y confirmar | Hecho. La lectura de Ana dejó la recepción pendiente. Al confirmar, la UI y el panel del titular mostraron la fecha y versión 1. La vista persistió al recargar. Bea seguía pendiente hasta su sustitución. La integración T10 comprueba que repetir la confirmación conserva una única recepción y su fecha. |
| Sustituir Bea por Cecilia | Hecho. Se emitió la versión 2 con la misma selección veterinaria. Cecilia verificó su propio buzón y confirmó la nueva versión. La sesión de Bea quedó sin acceso. |
| Retirar a Ana con sesión abierta | Hecho. El panel marcó el acceso como retirado. Al recargar la sesión móvil existente, Ana recibió la vista «Abre tu invitación»; las credenciales de esa sesión ya no permitieron consultar los datos. |
| Terminar el relevo y conservar la ficha | Hecho. Con Cecilia autenticada, se ajustó únicamente el reloj de fin de la fila sintética en PostgreSQL. Su siguiente consulta quedó denegada. La cuenta del titular aún abrió la lista de fichas y vio Lilo. |

## Incidencia corregida durante la demostración

La primera apertura móvil perdía el token antes de terminar la verificación porque el efecto de React llamaba a `history.replaceState` para cambiar la URL. Next.js sincroniza esa llamada con el App Router y desmontaba la ruta dinámica. Se retiró ese cambio prematuro: el enlace se conserva mientras se verifica y, tras el éxito, `window.location.replace` sigue limpiándolo. Se repitió el flujo completo y llegó a la invitación autenticada.

## Comprobaciones y límites

- La inspección visual se hizo en escritorio y en el viewport móvil indicado. Durante la sesión se capturaron vistas de la ficha y de la invitación móvil; el inspector del navegador no permitió guardar sus PNG dentro de las rutas disponibles para este proceso. Por ello esta entrega conserva el acta textual y los resultados reproducibles, pero no adjunta capturas binarias.
- La expiración de la demostración se aceleró en la base local con un cambio de `starts_at` y `ends_at` para el relevo sintético; no se cambió el reloj del sistema ni datos de terceros.
- `TEL-FICTICIO` no es un teléfono marcable. No se usó una persona, dirección, contacto o buzón real.
- `pnpm build` finalizó correctamente en todos los paquetes. `pnpm auth:verify` terminó con código 0 y confirmó registro, publicación cifrada, verificación, proyección filtrada, desbloqueo por hora, recepción por versión, sustitución, revocación y vencimiento basado en PostgreSQL. `git diff --check` no encontró errores de espacio.
- Las pruebas de integración cubren también idempotencia de confirmación y denegación de sesiones revocadas o caducadas; el recorrido manual confirma el resultado visible desde ambos roles.

## Reproducción

1. Iniciar los servicios locales descritos en `compose.example.yaml` y la web/API de desarrollo.
2. Seguir [el guion del MVP](../../producto/mvp.md) con buzones `example.invalid` y datos enteramente ficticios.
3. Abrir cada enlace en un contexto aislado del navegador para no compartir cookies entre destinatarios.
4. Usar Mailpit para obtener el código del buzón sintético; nunca copiar códigos o enlaces portadores a esta documentación.
5. Para reproducir el vencimiento sin esperar al fin del periodo, ejecutar la prueba de integración `pnpm auth:verify`, que manipula el reloj de PostgreSQL en sus propios registros sintéticos.
