# Opciones de entorno para T32

**Estado:** propuesta para decidir; no aprobada ni contratada.
**Consulta de precios y especificaciones:** 2026-12-01.
**Uso:** ensayo de rendimiento con datos exclusivamente sintéticos. No desplegar aquí datos de personas ni considerar esta ficha autorización de producción.

## Perfil que se propone comparar

Para mantener continuidad con los ensayos de T32, las opciones se aproximan a una máquina de **4 vCPU, 8 GB de RAM y almacenamiento NVMe**, con API, PostgreSQL y proxy en el mismo host. El generador de carga debe ejecutarse fuera de la máquina medida para no competir por CPU o memoria. Esta topología solo sirve si coincide con la que se quiere aceptar; si la instancia prevista separa la base de datos o usa un proxy/servicio administrado, se debe elegir y medir esa topología.

## Opciones

| Opción | Especificación publicada | Precio publicado | A favor | A validar antes de elegir |
|---|---|---:|---|---|
| **OVHcloud VPS-2** | 4 vCores, 8 GB RAM, 75 GB NVMe, hasta 1 Gbit/s; copia diaria incluida | **8,72 €/mes IVA incluido** | Menor coste y recursos cercanos al perfil propuesto. | Confirmar la ubicación disponible, cuotas efectivas de CPU/IO, precio de renovación y tratamiento de la copia diaria. La copia del proveedor solo puede contener datos sintéticos en este ensayo; su presencia no modifica ADR-003 para producción. |
| **Scaleway Dedibox VPS PRO-2-M** | 4 vCPU, 8 GB RAM, 125 GB NVMe, 500 Mbit/s; Madrid figura entre las ubicaciones disponibles | **17,49 €/mes** | Opción con ubicación publicada en Madrid y más almacenamiento. | Confirmar impuestos en el pedido, disponibilidad del modelo en Madrid, cuotas efectivas de CPU/IO, condiciones de copias y vigencia del precio. Scaleway describe sus VPS como recursos virtualizados compartidos. |

Los precios son los publicados por los proveedores en la fecha indicada, no una cotización ni una garantía de disponibilidad; comprobar el importe final y las condiciones antes de contratar. [OVHcloud España](https://www.ovhcloud.com/es-es/vps/) · [Scaleway Dedibox VPS](https://www.scaleway.com/en/dedibox-vps/).

## Datos que debe confirmar la persona responsable

1. Proveedor, plan, región y duración del ensayo.
2. Si se medirá la topología de un solo host indicada arriba o la topología prevista para la instancia final.
3. Sistema operativo, límites de CPU/memoria de cada contenedor, almacenamiento/IOPS, proxy y ubicación del generador de carga.
4. Copias/snapshots disponibles, política de borrado y coste total del ensayo.
5. Confirmación de que solo se usarán datos sintéticos.

No añadir direcciones privadas, nombres de host sensibles, credenciales ni configuración de producción a esta ficha o al repositorio.

## Estado de la decisión

**Pendiente de elección.** Hasta que la persona responsable confirme los puntos anteriores, T32 permanece bloqueada. Los resultados locales existentes siguen siendo exploratorios y no acreditan capacidad representativa.
