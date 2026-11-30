# Acta T26 · Exportación de cuenta, ficha y relevo

**Estado:** implementación verificada en `feat/t26-exportaciones`; pendiente de revisión de PR, GitGuardian e integración en `main`.

**ADR:** [ADR-018 · Exportación de cuenta, ficha y relevo](../../adr/018-exportaciones.md).

## Resultado observado

- La cuenta puede descargar un JSON generado al solicitarlo, con los datos propios, fichas activas y archivadas, fotos propias y relevos propios. No incluye credenciales, sesiones, MFA, códigos ni enlaces de invitación.
- La persona titular o un colaborador con permiso de consulta/edición vigente puede generar el PDF de una ficha activa. Las fichas archivadas quedan disponibles para su titular.
- Solo el titular puede generar el PDF de un relevo. Se respetan las selecciones y proyecciones publicadas por destinatario y la protección temporal de los campos hasta el inicio.
- Las respuestas de descarga usan `private, no-store`, `attachment` y `nosniff`. Los archivos se generan en memoria; no se crean rutas ni exportaciones persistentes en el servidor.
- La prueba confirma que otra cuenta no obtiene un PDF de ficha ajena y que una ficha eliminada deja de aparecer en las descargas posteriores de cuenta y relevo. Se comprueba también que el PDF resultante tiene cabecera PDF válida y que el JSON incluye la foto como data URI.
- Los formatos de imagen compatibles se insertan en el PDF; otros formatos admitidos por el almacenamiento se convierten localmente a JPEG mediante `sharp`.

## Comprobaciones ejecutadas

| Comando o recorrido | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, Next.js y API, incluida la dependencia `pdf-lib`. |
| `docker compose -f compose.example.yaml up -d --build --wait api` | Correcto; API saludable. T26 no requiere migración de base de datos. |
| `pnpm auth:verify` | Correcto: exportación JSON/PDF, autorización, aislamiento entre cuentas, foto y exclusión posterior al borrado; también pasan los recorridos previos de identidad, fichas, fotos, relevos, invitaciones y seguridad. |
| `git diff --check` | Sin errores de formato en la última comprobación previa a la revisión documental. |

## Alcance y seguimiento

Las exportaciones son síncronas; su coste puede aumentar con el número de fotos y el historial de la cuenta. No se ha realizado un benchmark de carga en T26: el rendimiento y un eventual flujo asíncrono para cuentas grandes quedan para el seguimiento de rendimiento del roadmap y, si los datos lo justifican, un ADR posterior. Los datos una vez descargados quedan fuera del control técnico de la aplicación.

El entorno usa datos sintéticos y servicios locales; no se envía información a proveedores externos. La revisión de GitGuardian se registrará tras publicar la rama.
