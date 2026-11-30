# ADR-002 · Versiones compartidas por destinatario

**Estado.** Aceptada en T07 para selección y vista previa; emisión y cierre en T08–T11; publicación de cambios en T20.

**Contexto.** El creador debe saber qué recibió cada persona aunque la ficha cambie después.

**Decisión.** Mantener una selección de rutas de campo por destinatario y ficha. El servidor proyecta únicamente esos campos. Al generar la vista previa, guardar una copia cifrada de esa proyección con la revisión de cada ficha y del borrador. La vista «Antes del inicio» excluye el valor de código de entrada, código de alarma y ubicación de llaves; en «Durante» los muestra únicamente si fueron seleccionados. El instante disponible procede del periodo guardado y del reloj del servidor. T08 publica esta copia como la versión inmutable de la invitación; no vuelve a resolverla desde la ficha base.

**Alternativas y coste.** Resolver siempre desde la ficha viva cambiaría instrucciones ya entregadas. Una versión común a todos exigiría otro mecanismo para garantizar selecciones individuales.

**Consecuencias.** Aumentan el espacio y el trabajo de borrado. Si cambia la ficha base después de generar una vista, esta conserva el contenido capturado y queda marcada obsoleta; antes de publicar se exige regenerarla. Al consultar se vuelven a comprobar vigencia, revocación y campos protegidos por hora. La tabla de previsualizaciones y futuras versiones se purga junto con el destinatario, relevo o ficha.

Con T20, una actualización de ficha no reemplaza la versión recibida. Se proyecta con los campos seleccionados por cada persona, se compara y se publica como una versión cifrada nueva solo para las invitaciones afectadas. Las recepciones anteriores conservan su fecha. Las diferencias informativas no solicitan recepción adicional; un cambio importante la deja pendiente hasta que esa persona confirme la versión vigente.

**Evidencia T07.** `pnpm auth:verify` verifica dos selecciones distintas para Lilo; que código y llaves se omiten antes y solo aparecen durante cuando fueron seleccionados; que los campos no seleccionados no aparecen; que el snapshot cifrado no contiene el valor en claro; que otra cuenta no accede; y que cambiar la ficha base deja una vista anterior inmutable y marcada obsoleta. T10, T20 y T21 completan consulta, actualización expresa y borrado con historial.

[Registro de decisiones de arquitectura](README.md)
