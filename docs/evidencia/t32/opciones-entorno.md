# Opciones de entorno para T32

**Estado:** propuesta para decidir; no aprobada ni contratada.
**Consulta de precios y especificaciones:** 2026-12-01. OVHcloud muestra la gama tarifaria 2027; Scaleway muestra una campaña temporal de Black Friday hasta el 2026-12-07. Las páginas oficiales de Scaleway aclaran que sus precios se muestran antes de impuestos.
**Uso:** ensayo de rendimiento con datos exclusivamente sintéticos. No desplegar aquí datos de personas ni considerar esta ficha autorización de producción.

## Perfil que se propone comparar

Para mantener continuidad con los ensayos de T32, las opciones se aproximan a una máquina de **4 vCPU, 8 GB de RAM y almacenamiento NVMe**, con API, PostgreSQL y proxy en el mismo host. El generador de carga debe ejecutarse fuera de la máquina medida para no competir por CPU o memoria. Esta topología solo sirve si coincide con la que se quiere aceptar; si la instancia prevista separa la base de datos o usa un proxy/servicio administrado, se debe elegir y medir esa topología.

## Opciones

| Opción | Especificación publicada | Precio publicado | A favor | A validar antes de elegir |
|---|---|---:|---|---|
| **OVHcloud VPS-2** | 4 vCores, 8 GB RAM, 75 GB NVMe, hasta 1 Gbit/s; copia diaria incluida | **7,21 €/mes + IVA; 8,72 €/mes con IVA según la página española** | Menor coste publicado y recursos cercanos al perfil propuesto; OVHcloud ofrece una página de VPS España. | La página no identifica la ciudad del centro para el producto configurado: confirmarla en el pedido. Confirmar cuotas efectivas de CPU/IO, vigencia de la tarifa 2027 y tratamiento de la copia diaria. La copia del proveedor solo puede contener datos sintéticos en este ensayo; su presencia no modifica ADR-003 para producción. |
| **Scaleway Dedibox VPS PRO-2-M** | 4 vCPU, 8 GB RAM, 125 GB NVMe, 500 Mbit/s; Madrid aparece entre las ubicaciones de Dedibox | **17,49 €/mes antes de impuestos**. Campaña temporal actual: **13,99 €/mes antes de impuestos** hasta el 7 de diciembre de 2026. | La página de producto lista Madrid y el rango PRO anuncia CPU premium; incluye más almacenamiento que VPS-2 de OVHcloud. | La página pública no confirma la disponibilidad del modelo PRO-2-M específicamente en Madrid: comprobarlo en la consola antes de contratar. Confirmar impuestos del pedido, cuotas efectivas de CPU/IO y condiciones de copias. Los recursos de VPS son compartidos. No basar el presupuesto en el descuento temporal. |

## Verificación de disponibilidad sin contratar

La [guía oficial de Scaleway](https://www.scaleway.com/en/docs/dedibox-vps/how-to/create-vps/) indica que para pedir un Dedibox VPS se necesita una cuenta con sesión iniciada y un método de pago; el flujo permite elegir primero el modelo y después la región. Por tanto, las páginas públicas no bastan para verificar el SKU y la ciudad exactos. La persona responsable debe hacer esa comprobación en su propia cuenta y detenerse en el resumen del pedido: no pulsar la confirmación de compra. Anotar en la ficha únicamente el modelo, región, precio final, impuestos y condiciones visibles; no registrar credenciales, datos de pago ni capturas con información personal.

Los precios son los publicados por los proveedores en la fecha indicada, no una cotización ni una garantía de disponibilidad; comprobar el importe final y las condiciones antes de contratar. No comparar importes con distinta base fiscal como si fueran equivalentes: OVHcloud muestra precio con IVA y sin IVA, mientras que Scaleway indica que su tabla es antes de impuestos. Fuentes: [OVHcloud VPS España](https://www.ovhcloud.com/es-es/vps/vps-espana/) · [tarifas oficiales de Scaleway Dedibox](https://www.scaleway.com/en/pricing/dedibox-vps/) · [ubicaciones Dedibox VPS](https://www.scaleway.com/en/dedibox-vps/).

## Recomendación para desbloquear la decisión de T32

**Propuesta de referencia (pendiente de confirmación): Scaleway Dedibox VPS PRO-2-M, con Madrid como primera región candidata, para un ensayo sintético de un único host.** La ficha oficial publica 4 vCPU, 8 GB de RAM, 125 GB NVMe y 500 Mbit/s, con tarifa de 17,49 €/mes antes de impuestos. La campaña temporal anuncia 13,99 €/mes antes de impuestos hasta el 7 de diciembre de 2026; se conserva el precio de tarifa como referencia presupuestaria. La página general de Dedibox VPS lista Madrid y señala disponibilidad del rango PRO en más de 20 ubicaciones, pero no ofrece una matriz pública que confirme PRO-2-M en Madrid. Scaleway indica que los recursos VPS son compartidos, así que los resultados describirían ese plan y no capacidad dedicada.

OVHcloud VPS-2 es la alternativa de menor precio publicada: 7,21 €/mes antes de IVA o 8,72 €/mes con IVA según la página española, frente a la tarifa de Scaleway antes de impuestos. OVHcloud no identifica en esa página la ciudad concreta; no se da por hecho que la localización corresponda a Madrid. La comparación económica final depende del IVA aplicable, la disponibilidad, el precio del pedido y la topología que se quiera representar. Antes de decidir, confirmar todo ello en la consola/pedido de cada proveedor.

Esta recomendación **no es una selección aprobada, compra ni permiso para alojar datos reales**. Mantiene el generador de carga fuera del VPS y usa exclusivamente datos sintéticos. API, PostgreSQL y proxy juntos en el mismo host solo sirven si esa es la topología que se pretende evaluar; si no, se medirán los componentes separados que realmente se prevén.

## Datos que debe confirmar la persona responsable

1. Proveedor, plan, región y duración del ensayo.
2. Si se medirá la topología de un solo host indicada arriba o la topología prevista para la instancia final.
3. Sistema operativo, límites de CPU/memoria de cada contenedor, almacenamiento/IOPS, proxy y ubicación del generador de carga.
4. Copias/snapshots disponibles, política de borrado y coste total del ensayo.
5. Confirmación de que solo se usarán datos sintéticos.

No añadir direcciones privadas, nombres de host sensibles, credenciales ni configuración de producción a esta ficha o al repositorio.

## Estado de la decisión

**Pendiente de elección.** La propuesta de Scaleway Madrid sirve como valor predeterminado para revisar, no cambia el estado de T32. La consulta del 2026-12-01 actualiza precio base y campaña, pero no puede verificar disponibilidad en una cuenta de pedido, impuestos finales, cuotas del plan ni topología representativa. La guía oficial confirma que esa comprobación requiere entrar en la consola con cuenta y método de pago; el responsable debe revisar el resumen sin confirmar el pedido. Hasta que confirme proveedor/plan, disponibilidad y región, topología y coste, T32 permanece bloqueada. Los resultados locales existentes siguen siendo exploratorios y no acreditan capacidad representativa.
