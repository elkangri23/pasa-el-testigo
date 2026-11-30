# ADR-018 · Exportación de cuenta, ficha y relevo

- **Estado:** aceptada para T26.
- **Fecha:** 2026-11-30.
- **Contexto:** la cuenta guarda campos cifrados, fotos fuera de PostgreSQL, fichas compartidas con colaboradores y proyecciones distintas por destinatario. Una descarga no debe escapar del ámbito que ya autoriza la API ni mantener información eliminada.

## Decisión

1. Generar exportaciones de forma síncrona y bajo demanda; no persistir ficheros, enlaces de descarga ni copias temporales en el servidor.
2. El JSON de cuenta se prepara con datos propiedad de la cuenta autenticada: cuenta, fichas propias activas y archivadas, fotos propias en data URI y relevos propios. Excluir credenciales, sesiones, tokens de invitación, cookies y fichas que solo pertenecen a colaboradores.
3. La ficha y el relevo PDF se vuelven a consultar en base de datos en cada descarga. Para una ficha se comprueba propiedad o permiso de consulta vigente. Para un relevo se exige que el titular sea su creador. Las proyecciones de relevo respetan campos elegidos y campos protegidos hasta el inicio.
4. No incluir tokens de enlace ni URL de invitación en ningún formato de exportación. Para publicar un relevo, exportar la versión disponible y vigente que corresponda a cada invitación, sin revelar campos no seleccionados.
5. Cabeceras de descarga `private, no-store`, nombre de fichero fijo y validado, `Content-Disposition: attachment` y `X-Content-Type-Options: nosniff`. La copia descargada sale del control técnico de la aplicación.

## Consecuencias

- Eliminar una ficha o foto antes de pedir la exportación hace que quede fuera del resultado; no existen exportaciones preparadas que sobrevivan a la retirada.
- Las fotos se leen mediante el servicio privado que comprueba la cuenta y se serializan como base64; los PDFs solo embeberán formatos admitidos tras decodificación/procesado local.
- La generación síncrona acota complejidad operativa, aunque el tamaño y el tiempo de respuesta crecen con el número de fotos y el historial de relevos.
- Para cuentas grandes se deberá diseñar exportación asíncrona con retención corta, revocación y purga en un ADR posterior.

## Alternativas descartadas

- Guardar un ZIP/PDF preparado en el servidor: descartado porque se podría descargar una instantánea posterior a la eliminación y habría que operar un ciclo de retención adicional.
- Exportar todos los campos de fichas de colaboradores: descartado porque la cuenta titular de la descarga no es necesariamente propietaria de esos datos.
- Incluir las URL de invitación: descartado porque equivalen a credenciales de acceso.
