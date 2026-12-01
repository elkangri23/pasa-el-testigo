# Arquitectura y preparación

La arquitectura aprobada utiliza Next.js y NestJS en TypeScript, PostgreSQL, contratos compartidos, pnpm y Docker Compose. La API REST versionada parte de /api/v1 y se documentará con OpenAPI. El transporte de correo es SMTP configurable: Mailpit en desarrollo y el proveedor SMTP que seleccione la persona responsable para la instancia, conforme a [ADR-008](../adr/008-avisos.md). [Especificación §12](../../Pasa_el_Testigo_Especificacion.md)

| Componente propuesto | Responsabilidad | Entrega a otro componente |
|---|---|---|
| Web | Formularios, vista previa, vista de invitación y gestión de cuenta | Llama a las operaciones de API con el contexto de cuenta o invitación correspondiente. |
| API de cuentas | Métodos, verificación, sesiones, recuperación, cierre | Identidad y sesión vigente para comprobar permisos. |
| API de fichas | Plantillas, revisiones, fotos y asignaciones | Solo campos seleccionables de las fichas autorizadas. |
| API de relevos | Ocurrencias, invitaciones, selección, publicación y recepción | Proyección individual para vista previa y consulta, con reloj del servidor. |
| Trabajos del monolito | Envíos, retención, borrado físico y reintentos | Resultados operativos sin contenido privado. |
| Infraestructura | PostgreSQL, almacenamiento privado de imágenes, secretos, transporte de correo | Adaptadores con configuración separada entre desarrollo, ensayo y producción. |

**Recorrido de una petición.** La web presenta su sesión. La API comprueba identidad, recurso y vigencia, lee la versión seleccionada, aplica restricciones de campos y hora y devuelve el resumen. El adaptador de fotos utiliza la misma decisión. PostgreSQL garantiza unicidad y transacciones en recepción y sustitución. [Modelo de dominio](dominio.md)

**Primera entrega de contratos.** El monorepo tendrá un paquete de tipos para solicitudes y respuestas públicas. Publicar un esquema de OpenAPI por operación al implementarla, incluyendo fallos, ejemplos sintéticos y credencial requerida. El navegador recibe únicamente la representación destinada a ese usuario. [Contratos](../specs/contratos-api.md)

**Decisiones que requieren evidencia.** Consultar claves en ADR-004, fotos en ADR-005, calendario en ADR-006, verificación en ADR-007 y avisos en ADR-008. Se pueden ejecutar tareas independientes según el backlog mientras se resuelven. [Registro ADR](../adr/README.md)
