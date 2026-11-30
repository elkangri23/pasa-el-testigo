# ADR-005 · Almacenamiento privado de fotos

**Estado.** Aceptada el 30 de noviembre de 2026 para la primera instancia autoalojada.

**Contexto.** Una foto forma parte de la selección de una invitación. Puede contener datos de ubicación y debe dejar de servirse inmediatamente al retirar acceso.

**Decisión.** Guardar cada imagen procesada en un volumen local privado montado fuera de las rutas públicas. Usar un UUID aleatorio para el nombre interno y no exponer rutas de disco. Cifrar los bytes con AES-256-GCM y la clave activa de ADR-004; el contexto criptográfico incluye el ID de foto. El registro SQL conserva solo ID, ficha, MIME, dimensiones y tamaño; el tag GCM comprueba integridad sin guardar una huella sin clave del contenido. La aplicación recodifica JPEG/PNG/WebP, aplica orientación, elimina metadatos y limita el resultado a 2048 × 2048 y 5 MiB.

La API asocia una foto actual a la ficha; las versiones publicadas guardan referencias inmutables a las fotos seleccionadas. La carga y retirada incrementan la revisión de la ficha, invalidando vistas previas anteriores. La descarga de la ficha requiere titular o colaborador asignado; la descarga de invitación requiere sesión activa y una referencia en la versión vigente. En ambos casos se autoriza cada petición, incluso si el navegador conserva la URL. Respuestas privadas usan `no-store` y `nosniff`.

**Alternativas y coste.** PostgreSQL `bytea` simplificaría transacciones y referencias, pero aumentaría el volumen y el coste de copias/restauración de la base. Un almacenamiento de objetos privado facilitaría escalar, pero añade servicio y credenciales operativas. Una URL pública no permite aplicar revocación en cada lectura.

**Consecuencias.** La instancia debe persistir el volumen junto a PostgreSQL, reservar y vigilar espacio y respaldar/restaurar ambos coordinadamente antes de datos reales. `pnpm photos:prune` elimina archivos UUID sin fila y falla si falta un archivo referenciado; ejecutarlo en mantenimiento y después de restauración. `pnpm crypto:rotate` recifra también las fotos en el mismo volumen. El borrado de ficha elimina referencias de versión y metadatos por cascada y retira inmediatamente los ficheros cifrados del volumen; la tarea de reconciliación sigue cubriendo fallos de proceso entre la transacción SQL y la eliminación del archivo. El resultado servido es una imagen normalizada, no se genera miniatura separada en esta versión.

**Evidencia para revisión.** Verificar JPEG/PNG/WebP sintéticos, fichero inválido, límite de tamaño, eliminación de metadatos, cifrado en reposo, permisos de ficha, selección independiente por destinatario, sesión cerrada/revocada, expiración, sustitución y reconciliación de archivos huérfanos.

[Registro de decisiones de arquitectura](README.md)
