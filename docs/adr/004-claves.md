# ADR-004 · Custodia y rotación de claves

**Estado.** Propuesta para T03.

**Contexto.** Una extracción de la base de datos podría incluir salud, instrucciones de acceso, contactos o notas. La aplicación debe poder rotar claves.

**Decisión o propuesta.** Formato versionado con cifrado autenticado mediante biblioteca mantenida, identificador de clave y contexto del campo. Separar el material secreto de la base, imágenes y Git. Mantener una clave activa de escritura y lectura de las versiones vigentes durante la rotación.

**Alternativas y coste.** Comparar servicio gestionado de claves con secreto montado en fichero protegido del VPS. El primero añade dependencia y coste. El segundo exige custodia, permisos y rotación por parte del operador.

**Consecuencias.** Para el ensayo local usar claves desechables. Para el VPS elegir custodia, permisos y responsable antes de datos reales. Rotar por lotes reanudables y retirar la clave anterior solo cuando el inventario de campos y fotos pendientes sea cero.

**Evidencia para revisión.** Registrar versión de biblioteca, criterio de selección y ensayo de escritura, lectura con ambas versiones, interrupción y recuperación. Clave perdida implica evaluar pérdida irreversible.

[Registro de decisiones de arquitectura](README.md)
