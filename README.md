# Pasa el Testigo

Pasa el Testigo ayuda a una familia a dejar instrucciones a quien se hace cargo de una persona, mascota, vivienda, planta, vehículo u objeto durante un periodo concreto. El creador elige qué verá cada persona y el destinatario puede confirmar que ha recibido esa versión. El nombre del producto es provisional.

## Trabajar en el proyecto

- Requisitos locales: Node.js 24 y pnpm 12. Instalar dependencias con `pnpm install` y arrancar web/API con `pnpm dev`. La web queda en `http://127.0.0.1:3000` y la API en `http://127.0.0.1:3001`.
- Para iniciar PostgreSQL, Mailpit y la API en Compose, copia `.env.example` a `.env`, genera la clave local de cifrado con `pnpm keys:generate` y ejecuta `docker compose -f compose.example.yaml up --build`. La clave queda escrita solo en `.env` y no se imprime. La bandeja de correo de desarrollo está en `http://127.0.0.1:8025`; la base usa el puerto local 15432 para evitar el 5432 que suelen reservar otros servicios. El archivo de ejemplo contiene valores locales ficticios. Para parar los servicios, usa `docker compose -f compose.example.yaml down`. Para borrar también la base local, añade `--volumes`.
- Con la base disponible, las migraciones se ejecutan al iniciar Compose. También puedes aplicarlas desde el host con `pnpm db:migrate`. La API diferencia proceso vivo en `/api/v1/health/live` de base disponible en `/api/v1/health/ready`.
- Para revisar el cifrado local, ejecuta `pnpm crypto:verify`. Para rotar las claves, `pnpm keys:add` añade una clave sin mostrarla; cambia `APP_ACTIVE_ENCRYPTION_KEY_ID` en `.env` al nuevo identificador y ejecuta `pnpm crypto:rotate`. Conserva las claves anteriores hasta que la rotación confirme que ya no quedan valores cifrados con ellas. No copies claves a tickets, logs o Git.
- Con Compose en marcha, `pnpm auth:verify` ejecuta el recorrido sintético de registro, PIN, intentos, expiración, correo, sesión y revocación. Los correos de desarrollo se consultan en Mailpit; el PIN no aparece en la terminal ni en los logs.
- Versiones fijadas en esta primera base: Node 24, pnpm 12.16.1, Next.js 16.4.6, React 19.3.1, NestJS 12.6.3 y TypeScript 6.0.3. El lockfile fija el árbol completo de dependencias.
- Para crear una rama, escribir commits en español, subir cambios e integrarlos en `main`, seguir el [flujo de Git](CONTRIBUTING.md).
- Las credenciales viven en `.env` local. La configuración Docker de producción queda fuera del repositorio. Consulta la [regla de seguridad y los ejemplos](docs/seguridad/secretos-y-configuracion.md).

- Para revisar el producto, consultar la [especificación aprobada v1.2](Pasa_el_Testigo_Especificacion.md) y el [guion del MVP de Lilo](docs/producto/mvp.md).
- Para empezar o retomar desarrollo, seguir la [guía para la IA](docs/entrega/guia-ia.md) y el [backlog](docs/entrega/backlog.md).
- Para encontrar decisiones, specs, tareas, auditorías y plantillas, abrir el [índice de documentación](docs/README.md).

**Fase actual.** H1 · MVP de Lilo. [Backlog](docs/entrega/backlog.md) · [T05 · Guardar la ficha de Lilo](docs/entrega/tareas-h1.md#t05)
