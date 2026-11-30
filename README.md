# Pasa el Testigo

Pasa el Testigo ayuda a una familia a dejar instrucciones a quien se hace cargo de una persona, mascota, vivienda, planta, vehículo u objeto durante un periodo concreto. El creador elige qué verá cada persona y el destinatario puede confirmar que ha recibido esa versión. El nombre del producto es provisional.

## Trabajar en el proyecto

- Requisitos locales: Node.js 24 y pnpm 12. Instalar dependencias con `pnpm install` y arrancar web/API con `pnpm dev`. La web queda en `http://127.0.0.1:3000` y la API en `http://127.0.0.1:3001`.
- Versiones fijadas en esta primera base: Node 24, pnpm 12.16.1, Next.js 16.4.6, React 19.3.1, NestJS 12.6.3 y TypeScript 5.9.3. El lockfile fija el árbol completo de dependencias.
- Para crear una rama, escribir commits en español, subir cambios e integrarlos en `main`, seguir el [flujo de Git](CONTRIBUTING.md).
- Las credenciales viven en `.env` local. La configuración Docker de producción queda fuera del repositorio. Consulta la [regla de seguridad y los ejemplos](docs/seguridad/secretos-y-configuracion.md).

- Para revisar el producto, consultar la [especificación aprobada v1.2](Pasa_el_Testigo_Especificacion.md) y el [guion del MVP de Lilo](docs/producto/mvp.md).
- Para empezar o retomar desarrollo, seguir la [guía para la IA](docs/entrega/guia-ia.md) y el [backlog](docs/entrega/backlog.md).
- Para encontrar decisiones, specs, tareas, auditorías y plantillas, abrir el [índice de documentación](docs/README.md).

**Fase actual.** Documentación previa a la implementación. La primera tarjeta prepara el entorno local. [T01 · Crear el espacio de trabajo](docs/entrega/tareas-h0.md#t01)
