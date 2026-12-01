# Inventario técnico de datos para T33

**Estado:** borrador factual basado en el código y el esquema versionados; no es un dictamen jurídico ni una descripción de una instancia desplegada.
**Fecha de revisión:** 2026-12-01.
**Propósito:** dar a quien revise privacidad una relación trazable de datos, flujos, controles de almacenamiento y cuestiones que solo puede confirmar la persona responsable de la instancia.

## Inventario observado en código

| Grupo y ejemplos | Ubicación y protección observadas | Ciclo de vida y acceso | Pendiente de confirmar en la instancia |
|---|---|---|---|
| Cuenta e identidad: correo de cuenta y correos pendientes/de verificación, hash de contraseña, fecha de verificación, sujeto/correo de identidad Google, nombre e ID de credencial pública de passkey. | PostgreSQL, principalmente `accounts`, `registration_challenges`, `account_email_changes`, `account_google_identities` y `account_passkeys`. Los correos e identificadores de identidad constan como texto; la contraseña se almacena como hash. WebAuthn almacena la clave pública, no la clave privada. | Identidad autenticada; los registros dependientes se eliminan en cascada con la cuenta. Cierre cancelable y borrado inmediato siguen [ADR-019](../../adr/019-cierre-y-retencion.md). | Proveedor real de identidad, condiciones del servicio, región de base de datos, quién opera la base de datos y su política de registros/snapshots. |
| Valores cifrados genéricos del esquema heredado: clave lógica y valor cifrado. | La migración crea `sensitive_values` con `field_key` y `encrypted_value`; la herramienta de rotación aún recorre esta tabla, pero no se hallaron lecturas/escrituras en los servicios de dominio actuales. | La retención del contenido que pudiera existir no queda determinada por el esquema ni por la herramienta de rotación. | Comprobar si la tabla contiene filas en cada base antes de migrar; identificar su finalidad, titular y plazo o confirmar su vaciado/eliminación mediante un cambio revisado. No inspeccionar/exportar valores descifrados como parte de esta revisión documental. |
| Sesiones y verificaciones: hashes de tokens de sesión, digest de códigos, intentos, expiración, retos OAuth/WebAuthn y factores MFA. | PostgreSQL. Las sesiones y tokens se persisten como hashes; TOTP y ciertos valores de flujo OAuth se guardan cifrados. Fechas, contadores y relaciones permanecen consultables. | Retirada al vencer, consumir, revocar o eliminar la cuenta, según cada flujo. Los valores temporales usan expiraciones y purga; no se exportan como datos de cuenta. | Verificar configuración real de claves, rotación, copias del proveedor y control de acceso operativo. |
| Fichas reutilizables: campos introducidos por la persona titular, potencialmente datos de contacto, salud, acceso, notas y fotos. | `cards.payload_ciphertext` cifra el contenido de la ficha con AES-256-GCM y contexto de ficha. En claro quedan identificadores, titular, categoría/subtipo, revisión y fechas de creación, cambio y archivo. | Titular y colaboradores según permiso. Se elimina al borrar la ficha o la cuenta; los datos que la política conserva en instantáneas de invitación siguen su propio ciclo. | Qué personas aparecen en texto libre o imágenes, incluidos menores; ubicación y cifrado de volúmenes/snapshots reales. |
| Relevos e invitaciones: fechas, zona horaria, estado, relaciones; notas y datos por ocasión; destinatarios; versiones compartidas; confirmación de recepción; token de enlace. | PostgreSQL. Nota, detalles por ocasión, nombre/correo de destinatario y snapshots publicados están cifrados a nivel de aplicación. Fechas, zona, estados, IDs, versiones y relaciones quedan en claro. El token de invitación se persiste como hash y como ciphertext para que la aplicación pueda generar enlaces en sus avisos. | Acceso del destinatario sujeto a verificación, periodo y revocación. Historial finalizado y cancelado se purga después de 90 días desde `ends_at`; el resto depende de cierre/supresión y de las reglas de [S5 · Datos, exportación y operación](../../specs/datos-y-operacion.md) y [ADR-019](../../adr/019-cierre-y-retencion.md). | Proveedor de correo y alojamiento, residencia de datos, copias de proveedor, logs de proxy y exposición inicial de enlaces antiguos que sigan vigentes. |
| Imágenes de fichas. | Bytes cifrados con AES-256-GCM y contexto por foto; se guardan en un directorio configurable (`PHOTO_STORAGE_PATH`), separados de PostgreSQL. El código intenta fijar permisos `0700` al directorio y `0600` al archivo. La base guarda MIME, tamaño, dimensiones, ID y relaciones en claro. | Lectura pasa por autorización de ficha/invitación. Archivos retirados se eliminan mediante cola reintentable; también pueden aparecer en exportaciones y snapshots cifrados de invitación mientras tengan referencia. | Confirmar permisos y cifrado del volumen real, filesystem, snapshots, monitoreo y eliminación en el proveedor. Los permisos POSIX del código no prueban controles del host. |
| Mensajes de correo: dirección de destino, código de verificación o enlace de invitación/cambio/recordatorio. | El transporte implementado y decidido en [ADR-008](../../adr/008-avisos.md) es SMTP configurable. Los mensajes de invitación son genéricos y contienen el enlace con el token en el fragmento URL; los de verificación contienen el código temporal. El proveedor SMTP puede procesar ese enlace/código junto con el buzón. En desarrollo se usa Mailpit; no está seleccionado el proveedor SMTP de producción. | Se envían para registro, verificación, seguridad y avisos del relevo. La cola de aplicación conserva estado/códigos de error genéricos, no el cuerpo. | Seleccionar y configurar el proveedor real; confirmar región, retención, uso secundario, subprocesadores, TLS y borrado en buzones. Los ejemplos de entorno no acreditan configuración real. |
| Prevención de abuso: categoría, ID de invitación, explicación libre, digests de correo para límites/bloqueos y marcas de tiempo. | `abuse_reports.details_ciphertext` cifra el texto explicativo; categoría, ID de invitación y fechas quedan en claro. Límites y bloqueos usan digests/HMAC; no equivalen a anonimización. No se hallaron campos de IP en estas tablas. | Informes: 180 días. Bloqueos de remitente: 90 días. La lectura de informes requiere acceso operativo a PostgreSQL y claves; no hay API pública de consulta. | Confirmar que el proveedor de borde no retiene IP/URL/cuerpo fuera de la aplicación y revisar quién puede operar base de datos y claves. |
| Exportaciones de cuenta, ficha y relevo. | JSON/PDF se generan en memoria y se envían como descarga con `private, no-store`; no se persiste un archivo temporal en el servidor. | La copia descargada queda bajo control de quien la recibe. Los datos fuente conservan su propio plazo y autorización. | No hay control sobre copias realizadas por el dispositivo del usuario, su nube o correo. Incluir esta limitación en la información al usuario que se revise. |
| Registros técnicos. | El código no mantiene una tabla de eventos operativos. Las salidas de aplicación son genéricas según ADR-019; proxy, proveedor de correo, sistema operativo, hosting y observabilidad aún dependen de la instancia real. | La regla prevista fija un máximo de 90 días y excluye cuerpos, cookies, autorizaciones, query strings, tokens y contenido privado. | Obtener evidencia del proveedor y revisar que la configuración efectiva cumple la regla; hoy no está verificada en producción. |

## Flujos y partes implicadas

1. La persona titular registra una cuenta, verifica un correo y crea fichas; comparte campos seleccionados con colaboradores y destinatarios.
2. Para publicar un relevo, la aplicación envía un correo con un enlace de invitación. El destinatario verifica su correo y recibe una sesión limitada al relevo, versión y periodo permitidos.
3. Las fotos y los campos de fichas pueden contener datos de personas distintas del titular. El modelo no limita quién puede aparecer en texto libre o imágenes; su alcance requiere revisión con ejemplos reales anonimizados, no con datos incorporados al repositorio.
4. El correo usa SMTP configurable. Google OAuth es una integración opcional de identidad. PostgreSQL y el volumen de fotos son componentes de almacenamiento; la región y el operador de producción todavía no están identificados.
5. No se encontró una integración de analítica o publicidad en las rutas de código revisadas. Esto no es una verificación de servicios de una instancia ni de scripts/configuración externos.

## Retención documentada en el diseño

- Cierre de cuenta cancelable: 30 días; el acceso y sesiones se retiran al solicitarlo.
- Historial de relevos finalizados/cancelados: hasta 90 días tras su fin.
- Registros técnicos externos: máximo previsto de 90 días, aún por verificar en el proveedor.
- Denuncias: 180 días; bloqueos de remitente: 90 días.
- Retos, códigos, invitaciones y sesiones: plazos específicos del flujo y purga. La ficha de entorno no sustituye una revisión de esos valores sobre las migraciones y la configuración candidata.
- La decisión del producto es operar sin copias propias. Esto no demuestra que el alojamiento carezca de snapshots o copias administradas; esos mecanismos y su borrado deben verificarse antes de aceptar datos reales.

La referencia de retención es [S5 · Datos, exportación y operación](../../specs/datos-y-operacion.md) y [ADR-019](../../adr/019-cierre-y-retencion.md). Esta tabla describe reglas del producto, no confirma que una instalación concreta las ejecute correctamente.

## Decisiones y evidencia necesarias para cerrar privacidad

- Identificar a la persona/entidad responsable de la instancia y el canal de contacto para derechos y consultas.
- Confirmar qué categorías reales se admitirán y revisar los casos con datos de salud, menores, familiares, veterinarios y terceros que aparecen en texto libre/fotos.
- Enumerar proveedores y ubicaciones concretas para hosting, base de datos, almacenamiento, correo, DNS/CDN/proxy, observabilidad, OAuth opcional y copias/snapshots.
- Revisar plazos efectivos, exportación, supresión, logs de extremo a extremo, sobres de correo y comportamiento de copias del proveedor.
- Redactar/revisar los avisos y la política de cookies para la instancia concreta con la persona adecuada; este inventario no determina bases jurídicas, cumplimiento ni si se requiere una evaluación formal.
- Registrar evidencia restringida y depurada. No copiar `.env`, credenciales, correos reales, tokens, fotos ni contenido de fichas a este repositorio público.

### Comprobación de `sensitive_values` sin leer contenido

La tabla existe en el esquema y la herramienta de rotación la consulta, pero su ocupación en una instancia concreta es desconocida. Cuando la persona responsable autorice la revisión de la base seleccionada, una persona operadora puede ejecutar en una sesión privada:

```sql
BEGIN TRANSACTION READ ONLY;
SELECT count(*) AS filas FROM sensitive_values;
ROLLBACK;
```

La consulta devuelve solo el número de filas; no descifra ni muestra `field_key` o `encrypted_value`. Obtener la conexión por el mecanismo privado aprobado, sin poner la URI con credenciales en argumentos, historial, capturas, logs o chat. No ejecutar en una base no identificada. Si el resultado es mayor que cero, detener cualquier limpieza o rotación hasta que la persona responsable determine finalidad y retención mediante un procedimiento restringido. No publicar el número exacto ni exportar valores en este repositorio; basta con una evidencia operativa restringida que indique si hay filas.

## Fuentes de implementación revisadas

- Esquema: [valores cifrados genéricos](../../../apps/api/migrations/0002_sensitive_values.sql), [cuentas/sesiones](../../../apps/api/migrations/0003_accounts.sql), [fichas](../../../apps/api/migrations/0004_cards.sql), [relevos](../../../apps/api/migrations/0005_handoff_drafts.sql), [publicación](../../../apps/api/migrations/0008_invitation_publication.sql), [verificación de invitaciones](../../../apps/api/migrations/0009_invitation_verification.sql), [fotos](../../../apps/api/migrations/0013_private_photos.sql), [recordatorios](../../../apps/api/migrations/0022_invitation_reminders.sql), [autenticadores](../../../apps/api/migrations/0023_account_authenticators.sql), [MFA](../../../apps/api/migrations/0024_totp_second_factor.sql), [cambios de correo](../../../apps/api/migrations/0025_account_recovery.sql) y [denuncias/bloqueos](../../../apps/api/migrations/0028_recipient_abuse_controls.sql).
- Cifrado de aplicación: [FieldEncryption](../../../apps/api/src/crypto/field-encryption.ts) y [almacenamiento de fotos](../../../apps/api/src/photos/photo-storage.service.ts).
- Rotación de claves: [herramienta que recorre `sensitive_values`](../../../apps/api/scripts/rotate-sensitive-values.mjs).
- Envío de mensajes: [transporte SMTP](../../../apps/api/src/mail/smtp-transport.ts) y [plantillas de invitación](../../../apps/api/src/handoffs/invitation-mailer.ts).
- Exportación en memoria: [servicio de exportación](../../../apps/api/src/exports/exports.service.ts).
- Acceso y retención: [especificación de datos/operación](../../specs/datos-y-operacion.md), [ADR-019](../../adr/019-cierre-y-retencion.md) y [operación de instancia](../../auditoria/operacion.md).
