# ADR-011 · Versionar la sustitución del destinatario

**Estado y fecha** — Aceptada, 30 de noviembre de 2026. Decisión del equipo para cerrar T11.

## Contexto y alcance

En un relevo publicado, el titular puede corregir un correo equivocado o retirar el acceso de una persona. Cambiar el ID de invitación rompería la cronología de recepción ya registrada y complicaría la vista del titular. Mantener el mismo token o sesión permitiría a la persona anterior seguir accediendo. El cambio debe ser atómico y no afectar a otras personas invitadas. Aplica a v1.2 §§5–6, 14 y 18, CU07 y T11.

## Opciones

| Opción | Beneficio para este caso | Coste y riesgo | Evidencia |
|---|---|---|---|
| Crear otra invitación independiente | Separa completamente las identidades | Duplica o pierde la cronología, obliga a enlazar invitaciones y puede alterar el orden de destinatarios | Requiere más estados y relaciones para explicar un único reemplazo |
| Reutilizar invitación y cambiar datos/token sin versionar snapshot | Mantiene el ID | No distingue el contenido que la nueva persona debe revisar ni permite confirmar la versión corregida | Incumple el recibo explícito por versión |
| Mantener ID, aumentar versión, rotar token y conservar recibos anteriores | Mantiene cronología, invalida acceso viejo y requiere nueva verificación/recepción | La operación necesita actualizar varias filas cifradas en una transacción | T11 verifica la versión, el token, las sesiones y las recepciones en PostgreSQL/Mailpit |

## Decisión y consecuencias

Se elige la tercera opción. Al cambiar el correo, la API conserva el ID de invitación, cifra la identidad nueva, vuelve a cifrar el snapshot seleccionado con el AAD de la versión siguiente, incrementa la versión, rota el token opaco, revoca sesiones y desafíos anteriores y encola el correo nuevo antes de confirmar una sola transacción. La persona del nuevo buzón debe verificarlo y confirmar la versión vigente. Los recibos previos quedan como historial y la recepción de la versión nueva empieza pendiente. Sustituir por el mismo correo no añade versión; permite corregir solo el nombre y reintentar un envío aún pendiente.

La revocación individual marca la invitación, revoca sus sesiones/desafíos y hace que cada consulta compruebe el permiso en servidor. El fin del periodo se decide comparando el reloj de PostgreSQL en cada lectura y confirmación, no por la ejecución de un cron. Ni sustitución ni revocación modifica otras invitaciones del relevo. El titular solo ve URLs vigentes; una invitación retirada o vencida devuelve `url: null`.

La reversión manual de una sustitución no restaura tokens ni sesiones antiguos: se realiza otra sustitución hacia el correo deseado, con versión y verificación nuevas. La retirada no se revierte; emitir acceso de nuevo requiere una decisión de producto y una nueva invitación.

## Comprobación y revisión

La integración T11 debe demostrar que el destinatario anterior no puede consultar con token ni sesión ya abiertos, que el buzón nuevo verifica su propio código, que el recibo anterior se conserva y el nuevo queda pendiente, que la otra persona continúa accediendo, y que revocación y fin horario bloquean una sesión existente. También comprueba el mensaje de correo y su ausencia de datos de ficha. Revisar esta decisión si se introduce una papelera o una política de retención que necesite borrar la cronología, o si las series requieren identidad por ocurrencia.
