# Opciones de entorno para T32

**Estado:** propuesta para decidir; no aprobada ni contratada.
**Consulta de precios y especificaciones:** 2026-12-01. La página de OVHcloud muestra actualmente la gama tarifaria 2027.
**Uso:** ensayo de rendimiento con datos exclusivamente sintéticos. No desplegar aquí datos de personas ni considerar esta ficha autorización de producción.

## Perfil que se propone comparar

Para mantener continuidad con los ensayos de T32, las opciones se aproximan a una máquina de **4 vCPU, 8 GB de RAM y almacenamiento NVMe**, con API, PostgreSQL y proxy en el mismo host. El generador de carga debe ejecutarse fuera de la máquina medida para no competir por CPU o memoria. Esta topología solo sirve si coincide con la que se quiere aceptar; si la instancia prevista separa la base de datos o usa un proxy/servicio administrado, se debe elegir y medir esa topología.

## Opciones

| Opción | Especificación publicada | Precio publicado | A favor | A validar antes de elegir |
|---|---|---:|---|---|
| **OVHcloud VPS-2** | 4 vCores, 8 GB RAM, 75 GB NVMe, hasta 1 Gbit/s; copia diaria incluida | **8,72 €/mes IVA incluido** | Menor coste y recursos cercanos al perfil propuesto; OVHcloud ofrece una página específica de VPS España. | Confirmar la ubicación concreta, cuotas efectivas de CPU/IO, vigencia de la tarifa 2027 y tratamiento de la copia diaria. La copia del proveedor solo puede contener datos sintéticos en este ensayo; su presencia no modifica ADR-003 para producción. |
| **Scaleway Dedibox VPS PRO-2-M** | 4 vCPU, 8 GB RAM, 125 GB NVMe, 500 Mbit/s; Madrid figura en la lista de ubicaciones | **17,49 €/mes** | Ubicación española publicada y más almacenamiento. | Confirmar que el modelo PRO-2-M se puede pedir en Madrid, impuestos en el pedido, cuotas efectivas de CPU/IO y condiciones de copias. Los recursos de VPS son compartidos. La página anuncia una promoción temporal del 20 % hasta el 7 de diciembre de 2026; no se usa el descuento como coste base. |

Los precios son los publicados por los proveedores en la fecha indicada, no una cotización ni una garantía de disponibilidad; comprobar el importe final y las condiciones antes de contratar. [OVHcloud VPS España](https://www.ovhcloud.com/es-es/vps/vps-espana/) · [Scaleway Dedibox VPS](https://www.scaleway.com/en/dedibox-vps/).

## Recomendación para desbloquear la decisión de T32

**Propuesta de referencia (pendiente de confirmación): Scaleway Dedibox VPS PRO-2-M, con Madrid como primera región candidata, para un ensayo sintético de un único host.** La ficha oficial publica 4 vCPU, 8 GB de RAM, 125 GB NVMe y 500 Mbit/s; la misma página lista Madrid y muestra actualmente 17,49 €/mes como precio de tarifa. La combinación de región publicada y almacenamiento mayor hace más fácil declarar un entorno de ensayo en España que con la alternativa de OVHcloud, cuya página no precisa en esa ficha la ciudad concreta. Scaleway también indica que los recursos de sus VPS son compartidos, así que los resultados solo describirían ese plan y no capacidad dedicada.

El descuento temporal anunciado por Scaleway no debe guiar el presupuesto base: la página indica 20 % hasta el 7 de diciembre de 2026. Antes de decidir, confirmar en la consola la disponibilidad del PRO-2-M en Madrid, impuestos, importe aplicable y condiciones. Si el coste es prioritario, OVHcloud VPS-2 queda como alternativa económica, sujeto a confirmar la región exacta.

Esta recomendación **no es una selección aprobada, compra ni permiso para alojar datos reales**. Mantiene el generador de carga fuera del VPS y usa exclusivamente datos sintéticos. API, PostgreSQL y proxy juntos en el mismo host solo sirven si esa es la topología que se pretende evaluar; si no, se medirán los componentes separados que realmente se prevén.

## Datos que debe confirmar la persona responsable

1. Proveedor, plan, región y duración del ensayo.
2. Si se medirá la topología de un solo host indicada arriba o la topología prevista para la instancia final.
3. Sistema operativo, límites de CPU/memoria de cada contenedor, almacenamiento/IOPS, proxy y ubicación del generador de carga.
4. Copias/snapshots disponibles, política de borrado y coste total del ensayo.
5. Confirmación de que solo se usarán datos sintéticos.

No añadir direcciones privadas, nombres de host sensibles, credenciales ni configuración de producción a esta ficha o al repositorio.

## Estado de la decisión

**Pendiente de elección.** La propuesta de Scaleway Madrid sirve como valor predeterminado para revisar, no cambia el estado de T32. Hasta que la persona responsable confirme proveedor/plan, disponibilidad y región, topología y coste, T32 permanece bloqueada. Los resultados locales existentes siguen siendo exploratorios y no acreditan capacidad representativa.
