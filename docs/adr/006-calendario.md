# ADR-006 · Ocurrencias, zona y límites temporales

**Estado.** Propuesta para T06 y T19.

**Contexto.** Un paseo semanal debe conservar su hora en el lugar aunque el receptor viaje o cambie el horario estacional.

**Decisión o propuesta.** Guardar regla local y zona IANA y resolver inicio/fin de cada ocurrencia. Evaluar inicio inclusivo y fin exclusivo en el servidor. Para series proponer invitación por persona y ocurrencia con envío agrupable.

**Alternativas y coste.** Repetir cada 168 horas UTC cambia la hora local. Un enlace de serie reduce correos pero complica aislar cancelaciones y confirmaciones.

**Consecuencias.** Proponer avisar de hora inexistente con nueva hora local sugerida y exigir elegir el instante en una hora duplicada. En recurrencias futuras, presentar las excepciones en la vista previa antes de enviar. El responsable debe elegir política de excepción y frecuencia de correos.

**Evidencia para revisión.** Ensayar cambio estacional en ambas direcciones, otra zona de recepción, edición de una sola ocurrencia, fin exacto y modificación de futuras.

[Registro de decisiones de arquitectura](README.md)
