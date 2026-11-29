# ADR-007 · Desafíos y límites del destinatario

**Estado.** Propuesta para T09 y T28.

**Contexto.** La v1.2 fija los parámetros del PIN de registro. La verificación de invitación necesita política propia y límites del entorno.

**Decisión o propuesta.** Para el piloto proponer código temporal de 8 dígitos, 10 minutos, 5 intentos por desafío y espera de 60 segundos entre reenvíos. Asociar finalidad, invitación y buzón, almacenar verificador protegido, invalidar anterior y limitar también intentos acumulados entre reenvíos.

**Alternativas y coste.** Un enlace por sí solo es fácil de reenviar. Un código independiente reduce acceso accidental pero añade fricción y dependencia del buzón.

**Consecuencias.** Separar configuración de registro e invitación. Probar límites acumulados por invitación, destino y origen, y ajustar según entregabilidad y falsos bloqueos. Solo los valores del registro están aprobados en §8.

**Evidencia para revisión.** Medir esperas y rechazos sintéticos, dos consumos concurrentes y reenvío. Documentar valores definitivos y alcance del bloqueo al resolver T28.

[Registro de decisiones de arquitectura](README.md)
