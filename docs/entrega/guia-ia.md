# Trabajar una tarjeta con poco contexto

## Elegir y leer

1. Abrir el backlog, elegir la primera tarjeta pendiente cuyas dependencias estén hechas y leer solo esa sección de su fichero de hito. La primera sesión de implementación empieza por T01.
2. Abrir la spec indicada y buscar el apartado concreto de v1.2 que cita la tarjeta. Consultar el caso de uso si se necesita entender el recorrido. Abrir un ADR cuando la tarjeta dependa de esa decisión. La v1.2 tiene prioridad sobre un ejemplo, presupuesto o propuesta.
3. Localizar los módulos existentes con el buscador de archivos y anotar el punto de entrada. En un proyecto vacío, T01 crea la estructura. Las rutas de módulos del diseño son orientativas hasta que esa tarjeta las materialice.

## Ejecutar y entregar

Crear o retomar la rama de la tarjeta antes de editar. Subir los commits convencionales en español a esa rama. Registrar en la PR las pruebas y el criterio funcional comprobado. Al integrar en `main`, verificar el commit y eliminar la rama local y remota. [Flujo de Git](../../CONTRIBUTING.md)

- Anotar «En curso» en el tablero. Escribir en una frase la salida observable antes de cambiar código. Si la tarjeta reúne varios comportamientos, tomar primero el que permita comprobar los siguientes y usar subtareas cuando convenga.
- Seguir el camino normal del usuario desde la entrada hasta el dato persistido o la respuesta visible. Para cambios de permisos revisar también API, fotos, exportaciones y caché que afecten a ese dato.
- Ejecutar la comprobación de aceptación de la tarjeta en el entorno adecuado con datos ficticios. Registrar comando real disponible o pasos manuales, revisión, observado y limitación. Si la comprobación necesita otra tarjeta, anotar qué parte sigue pendiente.
- Actualizar el tablero con un enlace a evidencia saneada. Para retomar otro día dejar en cinco líneas el ID, cambio y archivos, comprobación realizada, punto pendiente y siguiente acción concreta. Una tarjeta bloqueada por decisión de producto puede convivir con otras listas para ejecutar.

## Encargo listo para copiar

> Implementa T01 del backlog de Pasa el Testigo. Lee su tarjeta en tareas-h0, la spec S5 y los apartados 12–13 de v1.2. Entrega el arranque local reproducible descrito en la tarjeta. Registra archivos modificados, comando usado, resultado y estado en el backlog.

## Ejemplo de cierre esperado para una tarjeta posterior

Para T10, la evidencia debe mostrar que A abrió y siguió pendiente, confirmó dos veces la misma versión con una sola fecha y B siguió pendiente. Si solo se comprobó el botón en pantalla, queda pendiente verificar fecha y unicidad en el servidor. Adjuntar un resultado sintético real cuando se ejecute. [Tarjetas del MVP](tareas-h1.md)

## Cuando cambie el plan

Una corrección de implementación se conserva en su tarjeta. Una decisión que cambie alcance, permisos o una regla aprobada requiere identificar el requisito afectado y resolverla con el responsable. Si es una elección técnica significativa, registrar opciones y resultado con la plantilla ADR. Actualizar enlaces de cobertura si aparece un requisito nuevo. [Backlog](backlog.md) · [Plantilla de tarea](plantilla-tarea.md) · [Plantilla de spec](../specs/plantilla.md)
