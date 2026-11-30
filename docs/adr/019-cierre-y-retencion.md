# ADR-019 · Cierre de cuenta, supresión y retención

- **Estado:** aceptada para T27.
- **Fecha:** 2026-11-30.
- **Contexto:** las cuentas contienen fichas cifradas, fotos privadas, historial de relevos, invitaciones y credenciales de varios métodos. El producto requiere una ventana cancelable, retirada inmediata de acceso y una operación de supresión separada. El despliegue no versiona su configuración de producción; el operador controla los registros del VPS.

## Decisión

1. **Cierre cancelable.** `POST /account/closure` exige una sesión reautenticada en los últimos cinco minutos. En una transacción fija `closure_requested_at`, conserva los datos 30 días y revoca sesiones, flujos y retos de identidad pendientes, enlaces y sesiones de invitación, envíos todavía no reclamados y permisos de colaboración que el titular recibía o concedía. La API elimina la cookie de sesión y envía al correo verificado un enlace para cancelar.
2. **Cancelación.** El token tiene 256 bits aleatorios; su SHA-256 permite validarlo. Mientras el correo está pendiente, la cola conserva además el token cifrado con la clave de aplicación para poder reintentar el aviso. Al confirmar la entrega, elimina ese texto cifrado; nunca conserva el token en claro. Caduca al terminar la ventana y se consume una vez. Se coloca en el fragmento `#token` para que no viaje en la petición HTTP de la página. Cancelar permite iniciar sesión otra vez, pero no restaura invitaciones, sesiones ni colaboraciones retiradas. Sus datos siguen disponibles para el titular después de volver a autenticarse.
3. **Supresión inmediata diferenciada.** `DELETE /account` exige la misma reautenticación reciente y confirmación explícita de la interfaz. Borra inmediatamente la fila de cuenta y las entidades en cascada. Antes del borrado registra los identificadores de las fotos en una cola sin vínculo a la cuenta; un trabajo las elimina del volumen cifrado y reintenta errores sin guardar contenido de usuario.
4. **Retención periódica.** El proceso de la API corre un trabajador idempotente cada minuto, limita cada lote, toma filas con `FOR UPDATE SKIP LOCKED` y usa el reloj de PostgreSQL. Elimina las cuentas con cierre vencido, los relevos publicados o cancelados cuyo `ends_at` tenga más de 90 días, registros temporales caducados y fotos sin referencias a ficha o versión retenida. La fila de purga de una foto se quita solo cuando su archivo se ha eliminado; un fallo reprograma el intento.
5. **Registros técnicos.** No se persisten eventos operativos en tablas de la aplicación. La API usa mensajes genéricos sin valores de fichas ni tokens. Cada instancia debe configurar el proveedor de logs del host para retener un máximo de 90 días y excluir cuerpos, cookies, encabezados, query strings, tokens y contenido privado. La configuración de producción y la evidencia del VPS permanecen fuera del repositorio.

## Consecuencias

- La persona titular puede cancelar durante 30 días mediante acceso al correo verificado; al cancelar, debe iniciar sesión otra vez y renovar manualmente las relaciones retiradas.
- Si falla el proveedor de correo, la notificación queda cifrada y se reintenta con espera creciente hasta el vencimiento; una entrega correcta limpia el token cifrado.
- Tras el borrado de cuenta o historial, las fotos del volumen pueden sobrevivir al commit de base de datos hasta que se procese la cola. La cola evita perder ese trabajo y su resultado es idempotente.
- El historial normal se retiene hasta 90 días desde el fin del relevo. Los borradores no se eliminan por edad; el cierre o la supresión de su cuenta sí los elimina.
- Los trabajos se distribuyen en lotes para limitar bloqueos y memoria. El rendimiento de la purga bajo carga se medirá en el protocolo de auditoría antes de publicar la instancia.
- Retención externa de logs no puede probarse desde este código y debe verificarse por cada instalación.

## Alternativas descartadas

- Reactivar las invitaciones al cancelar: descartado porque los destinatarios pueden haber visto el aviso de cierre y el acceso anterior ya se retiró.
- Conservar sesiones o permisos de colaboración durante el plazo: descartado porque la retirada debe ser inmediata.
- Borrar fotos físicas antes de confirmar la transacción SQL: descartado porque un rollback podría dejar una ficha apuntando a una imagen perdida.
- Retener copias de seguridad propias para recuperar una eliminación: descartado por la decisión operativa vigente de la instancia oficial; revisar [ADR-003](003-sin-copias.md) antes de publicar.
- Guardar logs de contenido para resolver soporte: descartado por minimizar exposición; usar solo agregados y clases de evento saneadas.
