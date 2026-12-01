# Documentación de Pasa el Testigo

Para empezar una sesión de desarrollo, abre la guía de la IA y elige una sola tarjeta del backlog. Para revisar el producto, empieza por el guion del MVP. La fuente de requisitos aprobados es la [especificación v1.2](../Pasa_el_Testigo_Especificacion.md).

| Quiero… | Documento |
|---|---|
| Reportar una vulnerabilidad en privado | [Política de seguridad](../SECURITY.md) · [Canal privado de GitHub](https://github.com/elkangri23/pasa-el-testigo/security/advisories/new) |
| Revisar credenciales y configuración Docker | [Regla y controles](seguridad/secretos-y-configuracion.md) · [Ejemplo de entorno](../.env.example) · [Compose de ejemplo](../compose.example.yaml) |
| Crear una rama, subir commits e integrar una tarea | [Flujo de Git y ejemplos de commits en español](../CONTRIBUTING.md) |
| Implementar la primera tarea o retomar una sesión | [Guía para la IA](entrega/guia-ia.md) · [Backlog](entrega/backlog.md) |
| Ver qué entra en la demo y en la v1 | [MVP de Lilo](producto/mvp.md) · [Roadmap](entrega/roadmap.md) |
| Entender el comportamiento desde la perspectiva de la familia | [Casos de uso](producto/casos-de-uso.md) · [Decisiones de producto](producto/decisiones.md) |
| Encontrar una tarea y su evidencia | [H0 · Base](entrega/tareas-h0.md) · [H1 · MVP](entrega/tareas-h1.md) · [H2 · Familias](entrega/tareas-h2.md) · [H3 · Cuenta](entrega/tareas-h3.md) · [H4 · Publicación](entrega/tareas-h4.md) |
| Diseñar datos, estados y permisos | [Arquitectura](tecnica/plan-de-preparacion.md) · [Modelo de dominio](tecnica/dominio.md) · [Contratos de API](specs/contratos-api.md) |
| Consultar una spec | [S1 · Cuentas](specs/cuentas.md) · [S2 · Fichas](specs/fichas.md) · [S3 · Preparación](specs/preparacion.md) · [S4 · Destinatario](specs/destinatario.md) · [S5 · Datos](specs/datos-y-operacion.md) · [S6 · Experiencia](specs/experiencia.md) |
| Consultar o proponer una decisión técnica | [Índice ADR](adr/README.md) · [Plantilla ADR](adr/plantilla.md) |
| Preparar y revisar una candidata | [Trazabilidad](entrega/trazabilidad.md) · [Plan de auditoría](auditoria/plan.md) · [Rendimiento](auditoria/rendimiento.md) · [Ficha del entorno T32](evidencia/t32/plantilla-entorno-representativo.md) · [Acta de preparación T33](evidencia/t33/acta.md) · [Inventario técnico de datos](evidencia/t33/inventario-tecnico-datos.md) · [Operación](auditoria/operacion.md) |
| Abrir trabajo o registrar resultados | [Plantilla de tarea](entrega/plantilla-tarea.md) · [Plantilla de spec](specs/plantilla.md) · [Plantilla de informe](auditoria/plantilla-informe.md) |

**Cómo interpretar los estados.** La v1.2 fija el producto. Los ADR indican cuándo una decisión viene de esa versión y cuándo es una propuesta. El roadmap y los presupuestos de rendimiento son propuestas de trabajo. El backlog refleja implementación y los informes de auditoría reflejarán únicamente comprobaciones ejecutadas.
