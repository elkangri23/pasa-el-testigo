# Flujo de Git del proyecto

Cada tarea se desarrolla en su propia rama, creada desde la última versión de `origin/main`. Los cambios llegan a `main` mediante una solicitud de integración (PR). El historial, la PR y la evidencia deben permitir identificar qué se cambió y qué comprobación pasó.

## Regla prioritaria de credenciales

Nunca incluir credenciales reales, tokens, claves privadas o secretos en código, pruebas, fixtures, capturas, documentación ni historial Git. Las pruebas usan datos sintéticos. Las credenciales locales viven en `.env`, excluido de Git. En servidores se usan archivos privados fuera del repositorio o el gestor de secretos del entorno.

Solo se versionan `.env.example`, `.env.test.example` y Dockerfiles o YAML/Compose de desarrollo identificados como ejemplos. Sus valores son ficticios y no funcionales. La configuración Docker de producción, incluyendo Dockerfiles y YAML/Compose, se mantiene fuera del repositorio. Antes de preparar un commit, revisar `git status --short` y `git diff --cached`.

Si se expone un secreto, detener el push, revocarlo o rotarlo inmediatamente y limpiar el historial. Un commit posterior que borre el archivo no invalida el secreto publicado.

## 1. Abrir la rama

Comprobar el estado local. Si hay cambios de otro trabajo, conservarlos en su rama o usar un directorio de trabajo independiente. Para una tarea nueva, usar `<tipo>/<tarjeta>-<descripcion>` con una descripción breve en español, en minúsculas y con guiones. Si la tarea ya tiene rama, continuar en ella.

```sh
git status --short --branch
git fetch origin --prune
git switch -c feat/t10-confirmar-recepcion origin/main
```

## 2. Hacer commits convencionales en español

Escribir un commit por cambio coherente. Revisar los archivos preparados con `git diff --cached` antes de confirmar. La cabecera sigue el formato `tipo(ámbito): descripción`. El ámbito es opcional. El tipo conserva su identificador convencional en minúsculas. Escribir **la descripción, el cuerpo y las explicaciones al pie en español**. Empezar la descripción con un verbo que exprese un cambio concreto. [Conventional Commits 1.0.0](https://www.conventionalcommits.org/es/v1.0.0/)

| Tipo | Cuándo usarlo | Ejemplo |
|---|---|---|
| `feat` | Funcionalidad nueva | `feat(relevos): permite confirmar la recepción` |
| `fix` | Corrección de un fallo | `fix(invitaciones): invalida la sesión al retirar el acceso` |
| `test` | Pruebas | `test(relevos): comprueba la confirmación duplicada` |
| `docs` | Documentación | `docs(entrega): documenta el cierre de las ramas` |
| `refactor`, `perf` | Cambio interno o mejora de rendimiento | `perf(fichas): reduce las consultas del resumen` |
| `build`, `ci`, `chore`, `style` | Compilación, integración continua, mantenimiento o formato | `ci: ejecuta las pruebas en cada solicitud de integración` |
| `revert` | Reversión de un cambio | `revert(relevos): recupera el cálculo anterior del vencimiento` |

Si el cambio rompe compatibilidad, marcarlo con `!` y explicar cómo migrar. Separar el cuerpo y los pies con una línea en blanco. Cuando ayude a identificar la tarjeta, usar `Refs: T10`. Ejemplo completo:

```text
feat(api)!: exige la versión al confirmar la recepción

La versión permite asociar cada recepción a las instrucciones que vio la persona.

BREAKING CHANGE: envía el campo version en las solicitudes de confirmación.
Refs: T10
```

## 3. Subir la rama y demostrar que funciona

Hacer el primer push con `git push -u origin HEAD` **desde la rama de la tarea**. Para los siguientes commits, usar `git push`. Mantener el historial compartido sin pushes forzados. Abrir la PR hacia `main` con título convencional en español. Incluir la tarjeta, el resultado que se espera y la evidencia.

- **Pruebas.** Ejecutar la suite del proyecto y las comprobaciones configuradas para ese cambio. Registrar comandos reales, resultado y commit probado. Si se corrige un fallo de código, cubrir el caso que lo provocó.
- **Comprobación funcional.** Reproducir el criterio de aceptación por la entrada que usa la persona. Para T10, abrir sin confirmar, pulsar dos veces y comprobar que existe una sola recepción y que el otro destinatario sigue pendiente. En una tarea documental, comprobar el contenido y los enlaces modificados e indicar el alcance en la PR.
- **Cambios posteriores.** Tras añadir un commit, resolver un conflicto o actualizar la rama, repetir las comprobaciones sobre la versión que se integrará. Si `main` avanza, actualizar la rama o utilizar los controles del servidor sobre el resultado de la integración. Si se incorpora `origin/main` a la rama mediante Git, usar `git merge origin/main -m "chore(integracion): incorpora los cambios de main"`.
- **Resultado pendiente o fallido.** Mantener la PR abierta. Un trabajo de desarrollo con pruebas pendientes o sin comprobación funcional sigue en revisión. Una evidencia suficiente puede ser un caso de aceptación automatizado que recorra el flujo real.

## 4. Integrar en main

Revisar el diff y comprobar que la PR apunta a `main`, las pruebas aplicables han pasado, los controles requeridos están en verde y la evidencia corresponde a la versión que se integra. Integrar mediante **commit de merge** para conservar los commits de la tarea. Usar el título convencional en español de la PR como asunto del commit de merge. El push directo a `main` y la reescritura de su historial quedan fuera del flujo.

En el alojamiento Git, configurar protección de `main` con integración por PR y los controles de pruebas que existan. Impedir pushes forzados y borrado de `main`. La comprobación funcional y el resultado de las pruebas deben quedar visibles en la PR, también cuando se trabaje en solitario.

## 5. Eliminar solo la rama integrada

Cuando la PR figure como integrada, volver a `main`, actualizarla y comprobar que el último commit de la rama de trabajo está contenido en `origin/main`. Ejemplo para T10:

```sh
git switch main
git pull --ff-only origin main
git branch --merged origin/main --list feat/t10-confirmar-recepcion
```

Continuar solo si el comando muestra el nombre exacto y la rama remota sigue apuntando al commit integrado. Si alguien añadió trabajo después, conservar la rama. Si el alojamiento ya eliminó la rama remota al integrar, omitir el primer comando de limpieza.

```sh
git push origin --delete feat/t10-confirmar-recepcion
git branch -d feat/t10-confirmar-recepcion
git fetch origin --prune
git status --short --branch
```

Usar el borrado seguro `-d`. Si Git rechaza el borrado, revisar qué commits o directorios de trabajo siguen usando la rama. La tarea queda cerrada con la PR integrada, su evidencia y la limpieza local y remota completada.
