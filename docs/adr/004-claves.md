# ADR-004 · Custodia y rotación de claves

**Estado.** Aceptada el 30 de noviembre de 2026 para el primer despliegue autoalojado.

**Contexto.** Una extracción de la base de datos podría incluir salud, instrucciones de acceso, contactos o notas. La aplicación debe poder rotar claves.

**Decisión.** La aplicación recibe un conjunto versionado de claves de 256 bits codificadas en Base64 mediante variables del entorno local de la instancia, dentro de su `.env` privado, fuera de Git. En producción ese archivo queda en el VPS con permisos restringidos. La base de datos y las imágenes no guardan material de clave. El cifrado AES-256-GCM usa un nonce aleatorio por valor y vincula el ciphertext al identificador del registro y al nombre del campo. El sobre almacenado identifica versión, algoritmo y clave utilizada. El titular añade una nueva clave al conjunto, la selecciona como activa y ejecuta la rotación reanudable. Retira la anterior solo cuando la comprobación de registros pendientes devuelve cero.

**Alternativas y coste.** Un KMS gestionado reduciría la custodia directa del VPS, pero añade servicio y credenciales de proveedor. La primera instancia usa `.env` protegido por el operador. Revisar de nuevo esta elección si se cambia el proveedor de VPS o aumenta el equipo operativo.

**Consecuencias.** No ejecutar con la clave ficticia de `.env.example`. Generar la clave local directamente dentro de `.env` sin imprimirla. Durante una rotación conservar activa la lectura de claves antiguas y nuevas. Los valores no se registran en logs. Pérdida de una clave sin copia segura puede volver ilegibles los valores cifrados con ella.

**Evidencia para revisión.** `pnpm crypto:verify` comprueba cifrado, lectura, asociación al campo, rechazo de una clave no disponible y ausencia del texto sintético en la base. Una pasada real de `rotate-sensitive-values.mjs --limit=1` cifró uno de dos valores sintéticos con la clave nueva; la siguiente pasada reanudó y terminó el segundo, y ambos se leyeron con la clave activa. Una repetición no vuelve a cifrar valores ya migrados. La custodia efectiva y restauración de la clave en el VPS se comprueban antes de cargar datos reales.

[Registro de decisiones de arquitectura](README.md)
