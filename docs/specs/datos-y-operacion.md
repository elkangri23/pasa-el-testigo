# S5 · Datos, exportación y operación

| Dato | Quién puede acceder y durante cuánto tiempo | Acción de retirada |
|---|---|---|
| Ficha reutilizable | Creador y colaboradores asignados hasta borrado o cierre. Salud se comparte expresamente. | Borrar ficha, fotos, derivados y copias compartidas, incluso históricas. |
| Versión publicada | Cada destinatario según su invitación. El creador conserva historial completado hasta 90 días. | Al vencer se corta la consulta del receptor. El creador puede eliminar antes. |
| Registros técnicos | Acceso operativo restringido. Retención de 90 días. Registrar clase de evento y resultado mínimos. | Purgar por fecha. Excluir notas, cuerpos, salud, códigos, enlaces y secretos de todos los registros, incluidos proxy y correo. |
| Sesiones y credenciales | Solo subsistemas de identidad y autorización. Una sesión recordada queda sujeta a vigencia. | Cierre de cuenta retira inmediatamente enlaces y sesiones. Cierre ordinario cancelable 30 días. |
| Exportación | El titular puede exportar cuenta y fichas en JSON con fotos, y una ficha o relevo en PDF. | Revalidar acceso al generar y descargar. La copia ya descargada sigue en manos de quien la recibió. |

**Flujo de cierre propuesto.** Reautenticar, explicar ventana de cancelación, retirar acceso y registrar fecha de eliminación. Para cancelar, acreditar de nuevo la identidad por un flujo restringido. Evitar que se reactiven enlaces anteriores. Al vencer el plazo, purgar con tareas reintentables y evidencia mínima. Tramitar solicitudes de supresión con identificación y circuito específicos. [v1.2 §§8–9 y 18](../../Pasa_el_Testigo_Especificacion.md)

**Protección.** Cifrar en tránsito, en almacenamiento y campos sensibles a nivel de aplicación. Inventariar salud, acceso físico, notas libres y fotos al decidir qué proteger. Guardar claves fuera de base y repositorio. Servir contenido privado con política de caché que impida persistencia compartida u offline. [ADR de claves](../adr/004-claves.md) · [Operación](../auditoria/operacion.md)

**Evidencia de retención.** Fijar reloj del ensayo, crear dos elementos a ambos lados del límite, ejecutar dos veces el trabajo de purga y comparar inventario antes y después. Incluir foto, miniatura, exportación temporal e historial. La edad del historial se calcula desde el fin del relevo. Registrar y resolver trabajos pendientes sin incluir los valores borrados.
