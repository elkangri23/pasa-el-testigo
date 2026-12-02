# Ficha de decisiones para preparar la instancia

**Estado:** plantilla vacía. No representa una elección, autorización, contratación ni aprobación de publicación.
**Uso:** la persona responsable de la instancia completa esta ficha junto con quien opere la infraestructura. Registrar solo información adecuada para el repositorio público; las evidencias restringidas se referencian por ubicación interna sin copiarlas.

## 1. Identificación y alcance

| Campo | Decisión / dato | Estado o evidencia |
|---|---|---|
| Persona o entidad responsable | Pendiente | Pendiente |
| Canal de contacto para privacidad, derechos e incidentes | Pendiente | Pendiente |
| Nombre público del producto | Pendiente; «Pasa el Testigo» es provisional | Pendiente |
| Dominio y entorno (pruebas/producción) | Pendiente | Pendiente |
| Versión y SHA candidatos a revisión | Pendiente | Pendiente |
| Fecha objetivo y alcance de usuarios | Pendiente | Pendiente |

## 2. Alojamiento y capacidad

| Campo | Decisión / dato | Evidencia necesaria |
|---|---|---|
| Proveedor y producto/SKU | Pendiente | Oferta elegida y ficha del producto |
| Región y disponibilidad del SKU | Pendiente | Confirmación para ese producto y región |
| vCPU, RAM, almacenamiento y límites | Pendiente | Resumen del plan seleccionado |
| Topología de web, API, PostgreSQL, fotos y proxy | Pendiente | Diagrama; marcar servicios compartidos/separados |
| Coste recurrente final | Pendiente | Importe, moneda, impuestos, extras y periodo |
| Decisión de contratación | Pendiente | La ficha no autoriza compras; registrar la aprobación por el canal correspondiente |
| Métricas T32 en entorno representativo | Pendiente | Enlazar informe, fecha, SHA y configuración |

No registrar en esta ficha números de tarjeta, credenciales, tokens, URI de conexión, direcciones privadas, claves ni capturas de consola que los contengan. Los precios preliminares y promociones no sustituyen el importe final confirmado por el proveedor.

## 3. Proveedores, datos y operación

Completar una fila por servicio que procese, aloje o transporte información:

| Servicio | Proveedor/producto y región | Datos tratados | Retención/borrado | Evidencia revisada | Estado |
|---|---|---|---|---|---|
| Hosting y sistema operativo | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| PostgreSQL y almacenamiento de fotos | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| SMTP/correo | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| DNS, CDN, proxy y protección de abuso | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| Observabilidad y registros | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| OAuth u otros proveedores opcionales | Pendiente / no aplica | Pendiente | Pendiente | Pendiente | Pendiente |
| Copias o snapshots administrados | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |

Registrar cómo se verificaron TLS/HSTS, control de acceso operativo y retención. Confirmar expresamente que los registros excluyen credenciales, cuerpos privados, cookies, tokens, query strings y la ruta heredada `/invitacion/{token}` mientras pueda recibir enlaces emitidos. El repositorio no contiene evidencia de configuración real hasta que alguien la compruebe.

La política del producto propone operar sin copias propias. Registrar la decisión sobre snapshots del proveedor y el riesgo de pérdida irreversible; no deducir que el proveedor carece de copias porque la aplicación no las cree.

## 4. Revisiones previas a apertura

| Revisión | Responsable/revisor | Candidata/entorno | Evidencia y resultado | Estado |
|---|---|---|---|---|
| Seguridad independiente (alcance ASVS/DAST/pentest y retest) | Pendiente | Pendiente | Pendiente | Pendiente |
| Accesibilidad WCAG, incluidos anuncios reales de lector de pantalla | Pendiente | Pendiente | Pendiente | Pendiente |
| Privacidad, salud y datos de menores | Pendiente | Pendiente | Pendiente | Pendiente |
| Rendimiento y capacidad (T32) | Pendiente | Pendiente | Pendiente | Pendiente |
| Revisión operativa de TLS, firewall, logs, claves y almacenamiento | Pendiente | Pendiente | Pendiente | Pendiente |

**Tabla heredada `sensitive_values`.** Solo tras identificar la base concreta y obtener autorización expresa de acceso privado de solo lectura, marcar una de estas opciones: `Pendiente` / `Autorizada y realizada: sin filas` / `Autorizada y realizada: revisión restringida pendiente`. No guardar URI, conteo exacto, `field_key`, ciphertext, capturas ni valores en este repositorio. Si se hallan filas, detener cualquier limpieza o rotación hasta que la persona responsable resuelva finalidad y retención en un canal restringido. Seguir [T33-05](../../entrega/tareas-h4.md#t33-05).

## 5. Identidad, derechos y respuesta

| Campo | Decisión / dato | Evidencia |
|---|---|---|
| Titular y año para licencia del código/contenido | Pendiente | Pendiente |
| Licencia aplicable y alcance | Pendiente | Pendiente |
| Política de privacidad, cookies, contacto y ejercicio de derechos revisados | Pendiente | Pendiente |
| Persona/canal que recibe reportes de seguridad | Pendiente | Pendiente |
| Procedimiento y responsable de incidentes | Pendiente | Pendiente |

No declarar cumplimiento legal ni publicar avisos con personas, contactos o proveedores supuestos. La revisión debe corresponder al funcionamiento y a la instancia elegidos.

## 6. Decisión de salida

Completar solo cuando exista una candidata identificada y cada bloqueo esté resuelto o se haya decidido aplazar. «Riesgo aceptado» requiere identificar quién tiene autoridad para aceptarlo y dejar constancia fechada; no sustituye requisitos legales, técnicos o de privacidad.

| Campo | Resultado |
|---|---|
| Decisión | Pendiente: `Aplazar` / `Autorizar apertura limitada` / `Autorizar apertura` |
| Versión y SHA exactos | Pendiente |
| Bloqueos abiertos y justificación | Pendiente |
| Riesgos aceptados, responsable y fecha | Pendiente |
| Responsable que decide y autoridad | Pendiente |
| Revisores y evidencias | Pendiente |
| Fecha de revisión / próxima revisión | Pendiente |

Una ficha completada facilita la revisión; **no publica el servicio ni autoriza por sí misma una contratación**. Mantener el acta de salida como registro de decisión y actualizar el backlog con resultados saneados.

## Referencias del proyecto

- [Acta de preparación T33](acta.md)
- [Inventario técnico de datos](inventario-tecnico-datos.md)
- [Tarea T33](../../entrega/tareas-h4.md#t33)
- [T33-05: revisión restringida de la tabla heredada](../../entrega/tareas-h4.md#t33-05)
- [Plan de preparación](../../tecnica/plan-de-preparacion.md)
