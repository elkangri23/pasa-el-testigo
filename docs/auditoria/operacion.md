# Operar la instancia y revisar una entrega

**Regla obligatoria.** El `.env` real, Dockerfiles y YAML/Compose de producción se guardan fuera del repositorio. Versionar solo ejemplos con valores ficticios. No poner secretos en código, pruebas, argumentos de build, logs o capturas. Consultar la [política de credenciales](../seguridad/secretos-y-configuracion.md).

| Momento | Acción del operador | Evidencia que se conserva |
|---|---|---|
| Preparar VPS | Inventariar host, dominio, TLS, servicios, almacenamiento de fotos, correo, claves y responsables. Revisar exposición de red y restringir acceso administrativo. | Inventario sin secretos, versiones, servicios expuestos y fecha de revisión. |
| Configurar | Montar secretos por entorno desde el archivo privado o el gestor de secretos, separar claves de base, revisar permisos de volúmenes, escritura mínima y proveedores. Mantener valores ficticios en el ejemplo público. | Lista de nombres de configuración y responsables de rotación, sin registrar sus valores. |
| Ensayar entrega | Repetir instalación y migraciones con datos sintéticos. Confirmar compatibilidad de la versión anterior con el nuevo esquema, salud de servicios y correo. | Revisión de origen/destino, migración y resultado del recorrido de Lilo. |
| Actualizar | Seleccionar artefactos versionados. Registrar ventana, compatibilidad y responsable. Aplicar migración ensayada y desplegar. Comprobar acceso, revocación y purgas. | Acta de cambio y comprobaciones de servicio. |
| Atender fallo | Suspender cambios, aislar componente afectado, identificar alcance con registros mínimos. Volver al binario anterior solo si sigue siendo compatible. Para migración irreversible decidir corrección hacia delante con el titular. | Duración, usuarios/funciones afectados en agregado, causa, corrección y evidencia de recuperación. |
| Vigilar | Observar disponibilidad, errores agregados, disco de fotos, trabajos fallidos, edad de cola y fecha de última purga. Avisar al operador cuando la retención o entrega deje de cumplirse. | Series agregadas y actuación. Excluir identificadores personales y rutas con token. |
| Rotar o retirar una clave | Preparar clave nueva, cambiar escrituras, migrar registros por lotes y revisar inventario antes de retirar clave vieja. Si falla, conservar material necesario para recuperar el proceso. | Recuento por versión de clave y resultado de lectura sintética. |
| Revisar pérdida de datos | Comprobar política del VPS, instantáneas del proveedor y consecuencias de pérdida de disco o clave. Si difiere de la decisión vigente, resolver antes de describir la instancia públicamente. | Resolución del titular y referencia a ADR-003. |

**Contenido para publicar con la primera versión.** Instrucciones de instalación y variables efectivamente usadas, licencia MIT con autoría, canal privado para reportar vulnerabilidades, contacto de ayuda, avisos de privacidad y cookies. Registrar quién atiende cada canal. La elección de dominio, identidad y proveedores del despliegue debe constar en el acta final. [ADR-003](../adr/003-sin-copias.md) · [T33](../entrega/tareas-h4.md#t33)
