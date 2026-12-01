# Acta de preparación de salida de la v1 · borrador

**Estado:** borrador de preparación; no aprobado para publicación.
**Fecha de revisión documental:** 2026-12-01.
**Versión candidata:** pendiente. El paquete del repositorio sigue en `0.1.0`; esto no constituye una versión oficial.
**Responsable de la instancia:** pendiente de identificar.

## Decisión provisional

**No abrir todavía una instancia pública ni aceptar datos reales.** La revisión T31 ya tomó esta decisión para el estado auditado. Este borrador recopila qué debe cerrarse para volver a decidir; no sustituye la aprobación expresa y fechada del responsable.

La referencia de producto es la [especificación aprobada v1.2](../../../Pasa_el_Testigo_Especificacion.md). El nombre “Pasa el Testigo” sigue siendo provisional. La evidencia de laboratorio y las plantillas ficticias del repositorio no acreditan el comportamiento, la privacidad ni la capacidad de una instancia real.

## Estado de preparación

| Área | Estado | Evidencia actual | Para cerrar |
|---|---|---|---|
| Alcance funcional | Documentado | [Especificación v1.2](../../Pasa_el_Testigo_Especificacion.md), casos de uso y specs enlazados desde el [índice](../../README.md). | Cruzar criterios de salida de §14 con la versión candidata y registrar desviaciones. |
| Identidad del producto | Pendiente | El README identifica el nombre como provisional. | Aprobar nombre, identidad visual y dominio. |
| Licencia y autoría | Bloquea publicación del código | El repositorio público no contiene `LICENSE`; no hay titular de copyright confirmado. | Confirmar titular y año, incorporar licencia MIT y verificar que cubre el contenido que se publica. |
| Canal de seguridad | Preparado | [Política de seguridad](../../../SECURITY.md); Private Vulnerability Reporting activado en GitHub en [PR #60](https://github.com/elkangri23/pasa-el-testigo/pull/60), merge `39eb2a8`. | Identificar quién revisa y atiende informes antes de abrir el servicio. No hay SLA publicado. |
| Privacidad y derechos | Bloquea servicio con datos reales | [Informe T31](../t31/informe.md) registra identidad del responsable, contacto/derechos, proveedores y revisión de datos de menores/salud como pendientes. La primera capa actual es genérica. | Identificar al responsable; completar avisos de la instancia; revisar tratamiento, derechos, conservación y cookies con la persona adecuada. |
| Seguridad independiente | Parcial; falta revisión externa | T31-07 incluye CodeQL SAST automatizado para JavaScript/TypeScript en PR, `main`, ejecución semanal y manual ([PR #126](https://github.com/elkangri23/pasa-el-testigo/pull/126)). La primera ejecución en `main` detectó `js/polynomial-redos`, corregido en [PR #127](https://github.com/elkangri23/pasa-el-testigo/pull/127); la alerta de hash MFA se descartó en GitHub como falso positivo con justificación de 256 bits, 5 minutos y 5 intentos. T31-07h quedó integrada en [PR #130](https://github.com/elkangri23/pasa-el-testigo/pull/130); los primeros ciclos de actualización pasaron. La PR #131 de TypeScript 7 se cerró después de reproducir el fallo de compilación en Nest CLI. T31-07i quedó integrada en [PR #133](https://github.com/elkangri23/pasa-el-testigo/pull/133): el check de build pasó tanto en la PR como en `main`. T31-07j quedó integrada en [PR #135](https://github.com/elkangri23/pasa-el-testigo/pull/135): `pnpm audit` pasó en la PR y en `main`, sin vulnerabilidades conocidas. T31-07k activó las alertas y actualizaciones de seguridad de Dependabot y protegió `main` para requerir estrictamente CodeQL y compilación también a administradores; CodeQL y compilación/audit pasaron antes y después de integrar la PR #137. La limitación automática del lockfile pnpm 12 de dos documentos quedó cubierta por el snapshot verificado en T31-07l. Sigue pendiente revisión independiente ASVS/DAST/pentest y no se ejercitaron proveedores reales. La auditoría de tokens/datos de salud [#117](https://github.com/elkangri23/pasa-el-testigo/pull/117) verificó cifrado AES-256-GCM y doble verificación del destinatario, y no valida controles del VPS. | Acordar alcance y persona revisora; incluir rutas, registros, custodia de claves, TLS y proveedores reales; registrar hallazgos, retests y excepciones. |
| Accesibilidad | Parcial | T31-06/A09 sigue sin acreditar WCAG 2.2 A/AA. La PR [#116](https://github.com/elkangri23/pasa-el-testigo/pull/116) registró puntuación Lighthouse 100 en accesibilidad para rutas y estados seleccionados y corrigió el aviso obsoleto del paso 3; la evidencia reconoce que no se hizo escucha con lector ni ampliación nativa exhaustiva. | Completar teclado, lector de pantalla, ampliación/reflow, contraste y contenido dinámico en los flujos aplicables; documentar no aplicables y corregir hallazgos. |
| Rendimiento | Bloqueado por entorno | La [PR #59 de T32](https://github.com/elkangri23/pasa-el-testigo/pull/59), integrada el 2026-12-01 (`cb8ca82`), aporta perfiles locales, límites sintéticos, waits atribuidos y una ficha para declarar el entorno. La [comparativa de planes](../t32/opciones-entorno.md), integrada en la [PR #146](https://github.com/elkangri23/pasa-el-testigo/pull/146) (`172307e`), facilita elegir entre dos VPS sin autorizar una compra. Siguen sin seleccionarse proveedor, región ni topología y no hay métricas representativas de producción. | Elegir y documentar la instancia y cuotas; ejecutar las tres repeticiones y registrar dictamen por ruta. |
| Operación y red | Sin validar en producción | T30 solo acredita ensayo de loopback; no hay proveedor, dominio, TLS/HSTS, firewall, red, correo ni política de logs reales. La PR [#117](https://github.com/elkangri23/pasa-el-testigo/pull/117) lleva tokens nuevos de invitación en el fragmento, que no se envía en el GET, pero los enlaces antiguos aún exponen el token en la primera ruta y necesitan exclusión/redacción en logs mientras sigan vigentes. | Completar el inventario operativo, ensayar migración/recuperación y comprobar exposición efectiva, correo, registros y almacenamiento en el entorno acordado. |
| Copias y pérdida de datos | Riesgo no aceptado para la instancia | [ADR-003](../../adr/003-sin-copias.md) mantiene propuesta de operar sin copias. Se desconocen snapshots y políticas del proveedor, y no hay decisión fechada del responsable real. | Verificar copias automáticas del proveedor y registrar que el titular acepta la pérdida potencialmente irreversible o reabrir ADR-003. |
| Autorización de publicación | No otorgada | No hay responsable de instancia identificado ni acta aprobada. | Registrar decisión final de abrir o aplazar, responsable, fecha, versión y riesgos aceptados. |

**Nota sobre el grafo de dependencias.** Dependabot alerts/security updates están habilitados a nivel de repositorio. T31-07l restauró la cobertura del lockfile pnpm 12 mediante el API de dependency submission: el manifiesto `pnpm-lock.yaml` figura parseable con 320 dependencias en el grafo de GitHub, tras el workflow [#46682404107](https://github.com/elkangri23/pasa-el-testigo/actions/runs/46682404107). `pnpm audit` sigue ejecutándose en CI; un recuento de alertas solo refleja los avisos conocidos para el grafo actual y no reemplaza el audit ni la revisión independiente. GitHub documenta que las dependencias enviadas reciben alertas/actualizaciones para avisos conocidos y que para transitivas puede abrir una PR de actualización de su padre cuando esté disponible. [T31-07l](../../entrega/tareas-h4.md#t31-07l) · [API de dependency submission](https://docs.github.com/en/rest/dependency-graph/dependency-submission).

## Bloqueos de salida

1. Seleccionar responsable de la instancia, proveedor, región y topología; la comparativa T32 ofrece alternativas, pero no existe VPS representativo seleccionado.
2. Completar las tres ejecuciones T32 en el entorno acordado y resolver desviaciones.
3. Nombrar titular de derechos/licencia y aprobar identidad y dominio.
4. Completar privacidad, contacto para derechos, proveedores, revisión de menores/salud y política de cookies para la instancia concreta.
5. Completar la revisión independiente de seguridad (CodeQL automatizado no la sustituye) y la evaluación de accesibilidad aplicable.
6. Aprobar la decisión de copias/snapshots y documentar el riesgo de pérdida.
7. Registrar la decisión de publicación en una versión candidata identificada.

## Firmas y decisión final

| Rol | Persona | Decisión | Fecha | Referencia |
|---|---|---|---|---|
| Responsable de la instancia | Pendiente | Sin aprobar | Pendiente | — |
| Revisión de privacidad | Pendiente | Sin dictamen | Pendiente | — |
| Revisión independiente de seguridad | Pendiente | Sin dictamen | Pendiente | — |
| Revisión de accesibilidad | Pendiente | Evidencia incompleta | Pendiente | — |

**Resultado de esta revisión:** aplazar la apertura pública. El estado cambiará solo cuando cada bloqueo tenga evidencia y el responsable registre una decisión expresa. No desplegar ni aceptar datos reales a partir de este borrador.

## Evidencia incorporada desde la revisión documental inicial

- **PR #116 · accesibilidad:** corrección de un error de selección que permanecía anunciado después de corregirlo; build correcto y cribado Lighthouse 100 en las rutas/estados seleccionados. T31-06/A09 sigue parcial. [Informe T31](../t31/informe.md#actualizacion-t31-06z-auditoria-wcag-sobre-main).
- **PR #117 · seguridad de tokens/datos de salud:** los enlaces nuevos mantienen el token fuera de ruta/query, se limpia la URL, se aplican `no-store`/`noindex`, y pasan los recorridos sintéticos de autenticación y cifrado. Los registros, TLS, custodia de claves y enlaces antiguos requieren revisión operativa. [Informe T31](../t31/informe.md#actualizacion-t31-10-proteger-tokens-de-invitacion-y-datos-de-salud) · [ADR-022](../../adr/022-token-invitacion-fragmento.md).
- **PR #126 · CodeQL:** análisis automático de JavaScript/TypeScript en PR, `main`, semanal y manual, con acciones fijadas por SHA. La primera corrida de la PR pasó y el análisis de `main` detectó dos alertas, triadas en la PR #127. [Informe T31](../t31/informe.md#actualizacion-t31-07f-analisis-estatico-codeql).
- **PR #127 · triage CodeQL y correcciones:** eliminó el posible ReDoS de la validación del correo; la alerta quedó fija. La alerta de password hash fue descartada como falso positivo porque el valor es un token aleatorio de 256 bits, limitado por tiempo e intentos. La verificación integral encontró y corrigió imports CommonJS de Sharp que rompían fotos/PDF; build y `pnpm auth:verify` pasaron con casos de correo inválido de hasta 10 000 caracteres. Esto no sustituye revisión independiente ni evalúa la instancia real. [Informe T31](../t31/informe.md#actualizacion-t31-07g-triage-de-hallazgos-codeql).

Estas integraciones mejoran la evidencia de código y pruebas locales; no resuelven los bloqueos de instancia, capacidad, revisión independiente ni aprobación de publicación descritos arriba.
