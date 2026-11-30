# ADR-006 · Ocurrencias, zona y límites temporales

**Estado.** Aceptada para fechas puntuales en T06 y recurrencias en T19 el 30 de noviembre de 2026.

**Contexto.** Un paseo semanal debe conservar su hora en el lugar aunque el receptor viaje o cambie el horario estacional.

**Decisión para relevos puntuales.** Guardar el instante de inicio y fin como `timestamptz` UTC junto con la zona IANA del lugar y la selección local que el usuario introdujo. El servidor resuelve cada fecha/hora local con la zona indicada. Si no existe por el salto de primavera o corresponde a dos instantes durante el cambio de otoño, rechazar y pedir otra hora. El inicio es inclusivo y el fin exclusivo para las operaciones de vigencia que incorporen T11. Para la preparación T06 se exige `fin > inicio`.

**Decisión para series (T19).** Las cuatro pautas son diaria, días seleccionados, semanal y cada dos semanas. La fecha final es inclusiva y pertenece al calendario local. La frecuencia semanal se ancla al día de inicio; la quincenal, al inicio y cada catorce días; los días seleccionados usan ISO 1–7 (lunes–domingo). Cada ocurrencia conserva la hora de pared del lugar y se resuelve de nuevo con la zona IANA, nunca sumando horas UTC. Si una ocurrencia cae en una hora local inexistente o duplicada, se rechaza la serie completa y se pide corregir la hora para evitar una agenda parcial. La generación limita la serie a dos años y 400 ocurrencias.

Cada ocurrencia publicada tendrá su propio relevo, versión, invitaciones y vencimiento. No se concederá acceso continuo entre ocurrencias. Un ajuste «Esta» cambia solo la ocurrencia seleccionada; «Esta y las futuras» conserva el pasado y aplica el cambio desde la seleccionada. La invitación y su snapshot permanecen independientes. Ampliar afecta solo al relevo seleccionado: el titular debe hacerlo antes de `ends_at`, el nuevo fin ha de ser posterior y se interpreta en la zona guardada. La base de datos vuelve a comprobar que siga activo al confirmar el cambio.

**Alternativas y coste.** Repetir cada 168 horas UTC cambia la hora local. Un enlace de serie reduce correos pero complica aislar cancelaciones, confirmaciones y permisos temporales. Se elige una invitación por ocurrencia para conservar las garantías existentes; el coste es más mensajes y gestión de ocurrencias.

**Consecuencias.** El usuario corrige manualmente la hora ambigua o inexistente antes de guardar. Una serie no se publica parcialmente. La lista de la serie enumera las ocurrencias; cada una se abre, revisa y publica de forma independiente. El coste es un mensaje por persona y ocurrencia, a cambio de conservar invitaciones, confirmaciones y vencimientos aislados. T19 limita el volumen a 400 ocurrencias para evitar una creación accidental masiva.

**Evidencia T06 y T19.** `pnpm auth:verify` confirma que Madrid 2027-03-28 02:30 (hora inexistente) y 2027-10-31 02:30 (hora duplicada) son rechazadas; la integración materializa una serie semanal, cifra cada ocurrencia con contexto propio, edita una ocurrencia sin cambiar el pasado, aplica cambios a borradores futuros y rechaza ampliaciones vencidas. `pnpm calendar:verify` comprueba fechas civiles semanales a ambos lados del cambio horario a las 09:00 locales, días seleccionados, quincenal, límite de generación y rechazo de las horas ambiguas o inexistentes.

[Registro de decisiones de arquitectura](README.md)
