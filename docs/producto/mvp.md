# MVP privado · El fin de semana de Lilo

**Pregunta de producto.** ¿Puede quien va a cuidar de Lilo encontrar la siguiente toma, la correa y el contacto que le han autorizado, y puede la familia saber que ha recibido las instrucciones?

El corte propuesto es una demo privada con datos ficticios. Se construye en H0–H1. La primera versión pública mantiene los diez formularios y los trece criterios del apartado 14. [Especificación v1.2](../../Pasa_el_Testigo_Especificacion.md)

## Guion reproducible

Preparar un creador, dos buzones de pruebas A y B y una ficha de Lilo. Para el ensayo usar el viernes 4 de diciembre de 2026 a las 16:00 hasta el domingo 6 a las 19:00, zona Europe/Madrid. El reloj del entorno de ensayo debe poder situarse en esos instantes.

| Paso | Acción | Qué demuestra que funciona |
|---|---|---|
| 1 | Verificar al creador, crear «Lilo» y volver a abrir la ficha. | Con solo el nombre se conserva un borrador útil. Se pueden añadir dos tomas y la ubicación de la correa. |
| 2 | Asignar comida y correa a A. Añadir el contacto del veterinario solo a B. Revisar cada vista antes de enviar. | El contacto aparece únicamente en la vista de B. El envío genera una invitación distinta por buzón. |
| 3 | Desde móvil, abrir la invitación A el jueves y verificar su correo. | El enlace por sí solo conduce a verificación. La respuesta y la pantalla muestran la selección de A. |
| 4 | Abrir, salir y entrar de nuevo. Pulsar «Confirmo que lo he recibido» dos veces. | Antes del botón sigue pendiente. Después existe una recepción con fecha y versión. B sigue pendiente. |
| 5 | Sustituir B por C. Revocar A con su sesión abierta. | C verifica su buzón y confirma por sí mismo. B pierde sus sesiones. La siguiente consulta de A queda denegada. |
| 6 | Avanzar el reloj al domingo a las 19:00. | C pierde acceso incluso si su sesión estaba abierta. La ficha de Lilo sigue disponible al creador. |

**Evidencia de salida.** Guardar versión del código, hora/zonas usadas, capturas sintéticas, comparación de campos A/B y resultado por paso. Registrar si alguien necesitó ayuda para encontrar la cantidad de la toma o confirmar. Un paso crítico fallido devuelve su tarjeta al backlog. [T12 · demostrar el MVP](../entrega/tareas-h1.md#t12)

## Lo que viene después de la demo

H2 incorpora el resto del formulario de mascota, fotos, colaboradores, plantillas, recurrencia y cambios importantes. H3 completa autenticación, recuperación, exportación, cierre, abuso y páginas públicas. Los controles de acceso, campos sensibles, vencimiento y revocación están presentes desde la demo. [Roadmap](../entrega/roadmap.md)
