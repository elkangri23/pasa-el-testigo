# Trabajar en Pasa el Testigo

## Regla prioritaria de credenciales y despliegue

Nunca incluyas credenciales reales, tokens, claves privadas o secretos en código, pruebas, fixtures, logs, capturas, documentación ni historial Git. Las pruebas usan valores sintéticos. Las credenciales locales viven solo en el archivo `.env`, excluido del repositorio, o en el gestor de secretos del entorno desplegado.

Solo se versionan `.env.example`, `.env.test.example` y archivos Docker identificados como ejemplos. Sus valores son ficticios y no funcionales. La configuración Docker de producción, incluyendo Dockerfiles y YAML/Compose, se mantiene fuera del repositorio. Antes de confirmar cambios, revisar `git status` y `git diff --cached`. Si un secreto se incluyó por accidente, detener el push, revocarlo o rotarlo y limpiar el historial. Borrar el archivo en otro commit no invalida una credencial expuesta.

Para cada tarea, crear o retomar una rama propia desde `origin/main` y hacer los commits y pushes en esa rama. Usar Conventional Commits con descripción y cuerpo en español. Integrar por PR a `main` cuando pasen las pruebas y esté comprobado el criterio de aceptación. Confirmar la integración antes de eliminar la rama remota y local. [Flujo de Git y ejemplos](CONTRIBUTING.md)

La especificación de producto aprobada es [v1.2](Pasa_el_Testigo_Especificacion.md). El nombre del proyecto es provisional y la implementación comienza en T01.

Para una tarea de desarrollo, consultar su fila en el [backlog](docs/entrega/backlog.md), abrir la tarjeta enlazada y leer su apartado de la especificación. La tarjeta indica dependencias, entrega, aceptación y evidencia. La [guía de trabajo](docs/entrega/guia-ia.md) explica cómo retomar y cerrar una sesión corta.

Los ADR indican el estado de las decisiones técnicas. Consultar el [registro](docs/adr/README.md) cuando la tarjeta cite una propuesta. Al terminar, actualizar el backlog con el resultado observado o la dependencia pendiente. Usar datos ficticios en ejemplos y evidencias.
