# ADR-006 · Ocurrencias, zona y límites temporales

**Estado.** Aceptada para relevos puntuales en T06 el 30 de noviembre de 2026. Recurrencias siguen pendientes de T19.

**Contexto.** Un paseo semanal debe conservar su hora en el lugar aunque el receptor viaje o cambie el horario estacional.

**Decisión para relevos puntuales.** Guardar el instante de inicio y fin como `timestamptz` UTC junto con la zona IANA del lugar y la selección local que el usuario introdujo. El servidor resuelve cada fecha/hora local con la zona indicada. Si no existe por el salto de primavera o corresponde a dos instantes durante el cambio de otoño, rechazar y pedir otra hora. El inicio es inclusivo y el fin exclusivo para las operaciones de vigencia que incorporen T11. Para la preparación T06 se exige `fin > inicio`.

**Pendiente para T19.** Guardar reglas locales y zona IANA y resolver cada ocurrencia. Para series, proponer invitación por persona y ocurrencia con envío agrupable.

**Alternativas y coste.** Repetir cada 168 horas UTC cambia la hora local. Un enlace de serie reduce correos pero complica aislar cancelaciones y confirmaciones.

**Consecuencias.** El usuario corrige manualmente la hora ambigua o inexistente antes de guardar el borrador. En recurrencias futuras, presentar excepciones en la vista previa antes de enviar. El responsable debe elegir política de excepción y frecuencia de correos.

**Evidencia T06.** `pnpm auth:verify` confirma que Madrid 2027-03-28 02:30 (hora inexistente) y 2027-10-31 02:30 (hora duplicada) son rechazadas; un periodo válido se guarda y se vuelve a leer con la zona original. T19 debe añadir pruebas de recurrencia, zona del receptor, fin exacto y modificación de futuras.

[Registro de decisiones de arquitectura](README.md)
