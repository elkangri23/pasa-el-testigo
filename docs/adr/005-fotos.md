# ADR-005 · Almacenamiento privado de fotos

**Estado.** Propuesta para T14.

**Contexto.** Una foto forma parte de la selección de una invitación. Puede contener datos de ubicación y debe dejar de servirse inmediatamente al retirar acceso.

**Decisión o propuesta.** Probar volumen privado del VPS, identificadores internos sin rutas públicas y entrega a través de la API. Verificar contenido y tamaño, recodificar, retirar metadatos, proteger bytes y derivados en reposo y borrar por referencia.

**Alternativas y coste.** Almacenamiento de objetos privado facilita crecer, pero exige otro proveedor o servicio y revisar costes. Una URL pública impediría aplicar revocación en cada lectura.

**Consecuencias.** Si se conserva volumen local, dimensionar disco, vigilar huérfanos y probar purga tras un fallo. Definir unidad de 5 MB y límites de dimensiones al cerrar T14.

**Evidencia para revisión.** Verificar con JPEG/PNG/WebP sintéticos, fichero inválido, borde de tamaño, miniatura, retirada, expiración y borrado histórico.

[Registro de decisiones de arquitectura](README.md)
