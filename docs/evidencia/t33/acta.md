# Acta de preparación de salida de la v1 · borrador

**Estado:** borrador de preparación; no aprobado para publicación.
**Fecha de revisión documental:** 2026-12-01.
**Versión candidata:** pendiente. El paquete del repositorio sigue en `0.1.0`; esto no constituye una versión oficial.
**Responsable de la instancia:** pendiente de identificar.

## Decisión provisional

**No abrir todavía una instancia pública ni aceptar datos reales.** La revisión T31 ya tomó esta decisión para el estado auditado. Este borrador recopila qué debe cerrarse para volver a decidir; no sustituye la aprobación expresa y fechada del responsable.

La referencia de producto es la [especificación aprobada v1.2](../../../Pasa_el_Testigo_Especificacion.md). El nombre “Pasa el Testigo” sigue siendo provisional. La evidencia de laboratorio y las plantillas ficticias del repositorio no acreditan el comportamiento, la privacidad ni la capacidad de una instancia real.

## Estado de preparación

| Área | Estado | Evidencia actual | Para cerrar |
|---|---|---|---|
| Alcance funcional | Documentado | [Especificación v1.2](../../Pasa_el_Testigo_Especificacion.md), casos de uso y specs enlazados desde el [índice](../../README.md). | Cruzar criterios de salida de §14 con la versión candidata y registrar desviaciones. |
| Identidad del producto | Pendiente | El README identifica el nombre como provisional. | Aprobar nombre, identidad visual y dominio. |
| Licencia y autoría | Bloquea publicación del código | El repositorio público no contiene `LICENSE`; no hay titular de copyright confirmado. | Confirmar titular y año, incorporar licencia MIT y verificar que cubre el contenido que se publica. |
| Canal de seguridad | Preparado | [Política de seguridad](../../../SECURITY.md); Private Vulnerability Reporting activado en GitHub en [PR #60](https://github.com/elkangri23/pasa-el-testigo/pull/60), merge `39eb2a8`. | Identificar quién revisa y atiende informes antes de abrir el servicio. No hay SLA publicado. |
| Privacidad y derechos | Bloquea servicio con datos reales | [Informe T31](../t31/informe.md) registra identidad del responsable, contacto/derechos, proveedores y revisión de datos de menores/salud como pendientes. La primera capa actual es genérica. | Identificar al responsable; completar avisos de la instancia; revisar tratamiento, derechos, conservación y cookies con la persona adecuada. |
| Seguridad independiente | Pendiente | T31-07: no se hizo revisión independiente ASVS, SAST/DAST o pentest; no se ejercitaron proveedores de autenticación reales. | Acordar alcance y responsable revisor; registrar hallazgos, retests y excepciones. |
| Accesibilidad | Parcial | T31-06/A09 cubre recorridos manuales limitados; no acredita WCAG 2.2 A/AA. | Completar teclado, lector de pantalla, ampliación/reflow, contraste y contenido dinámico en los flujos aplicables; documentar no aplicables y corregir hallazgos. |
| Rendimiento | Bloqueado por entorno | La [PR #59 de T32](https://github.com/elkangri23/pasa-el-testigo/pull/59), aún sin integrar, contiene perfiles locales, límites sintéticos, waits atribuidos y una ficha para declarar el entorno. [Acta T30](../t30/acta.md) confirma que aún no hay VPS seleccionado. | Elegir y documentar la instancia y cuotas; ejecutar las tres repeticiones y registrar dictamen por ruta. |
| Operación y red | Sin validar en producción | T30 solo acredita ensayo de loopback; no hay proveedor, dominio, TLS/HSTS, firewall, red, correo ni política de logs reales. | Completar el inventario operativo, ensayar migración/recuperación y comprobar exposición efectiva, correo y almacenamiento en el entorno acordado. |
| Copias y pérdida de datos | Riesgo no aceptado para la instancia | [ADR-003](../../adr/003-sin-copias.md) mantiene propuesta de operar sin copias. Se desconocen snapshots y políticas del proveedor, y no hay decisión fechada del responsable real. | Verificar copias automáticas del proveedor y registrar que el titular acepta la pérdida potencialmente irreversible o reabrir ADR-003. |
| Autorización de publicación | No otorgada | No hay responsable de instancia identificado ni acta aprobada. | Registrar decisión final de abrir o aplazar, responsable, fecha, versión y riesgos aceptados. |

## Bloqueos de salida

1. Seleccionar responsable de la instancia, proveedor y topología; no existe VPS representativo para T32.
2. Completar las tres ejecuciones T32 en el entorno acordado y resolver desviaciones.
3. Nombrar titular de derechos/licencia y aprobar identidad y dominio.
4. Completar privacidad, contacto para derechos, proveedores, revisión de menores/salud y política de cookies para la instancia concreta.
5. Completar la revisión independiente de seguridad y la evaluación de accesibilidad aplicable.
6. Aprobar la decisión de copias/snapshots y documentar el riesgo de pérdida.
7. Registrar la decisión de publicación en una versión candidata identificada.

## Firmas y decisión final

| Rol | Persona | Decisión | Fecha | Referencia |
|---|---|---|---|---|
| Responsable de la instancia | Pendiente | Sin aprobar | Pendiente | — |
| Revisión de privacidad | Pendiente | Sin dictamen | Pendiente | — |
| Revisión independiente de seguridad | Pendiente | Sin dictamen | Pendiente | — |
| Revisión de accesibilidad | Pendiente | Evidencia incompleta | Pendiente | — |

**Resultado de esta revisión:** aplazar la apertura pública. El estado cambiará solo cuando cada bloqueo tenga evidencia y el responsable registre una decisión expresa. No desplegar ni aceptar datos reales a partir de este borrador.
