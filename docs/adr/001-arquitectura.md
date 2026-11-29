# ADR-001 · Arquitectura para el autoalojamiento

**Estado.** Recogida en v1.2 §12.

**Contexto.** Un único mantenedor opera el VPS y la futura aplicación Android consumirá la misma API.

**Decisión o propuesta.** Next.js y NestJS en TypeScript, PostgreSQL, monorepo pnpm, contratos compartidos, REST bajo /api/v1 con OpenAPI y Compose. Empezar con monolito modular.

**Alternativas y coste.** Distribuir módulos en servicios separados exigiría desplegar y observar varias unidades. La v1.2 selecciona un monolito.

**Consecuencias.** La autorización reside en la API y las migraciones evolucionan con los contratos. El equipo debe mantener compatible la web incluida en cada entrega.

**Evidencia para revisión.** T01 y T02 demuestran una instalación limpia, una migración y la disponibilidad de web y API.

[Registro de decisiones de arquitectura](README.md)
