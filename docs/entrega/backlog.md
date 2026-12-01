# Backlog de implementación

Este tablero es el único registro de estado. La prioridad sigue el hito y después el orden de las filas cuyas dependencias estén hechas. H0 y H1 forman el camino hasta la demo privada. H2 y H3 completan el alcance familiar. H4 prepara la decisión de publicación. Cada enlace abre la tarjeta que define entrada, entrega, aceptación y evidencia.

| Tarea | Hito | Depende de | Estado | Evidencia o bloqueo |
|---|---|---|---|---|
| [T01 · Crear el espacio de trabajo](tareas-h0.md#t01) | H0 | — | Hecha | `pnpm install --frozen-lockfile`, `pnpm build` y arranque HTTP 200 verificados en PR #1. |
| [T02 · Conectar API y persistencia local](tareas-h0.md#t02) | H0 | T01 | Hecha | `pnpm build` y Compose verificados en PR #2, incluida caída y recuperación de PostgreSQL. |
| [T03 · Preparar protección de campos sensibles](tareas-h0.md#t03) | H0 | T02 | Hecha | `pnpm build`, Compose, migración 0002, verificación de cifrado/rotación y exclusión de `.env` comprobados en PR de T03. |
| [T04 · Registrar y verificar al creador](tareas-h1.md#t04) | H1 | T02 | Hecha | `pnpm build`, `pnpm auth:verify`, Mailpit, CORS y rutas web verificados en PR de T04. |
| [T05 · Guardar la ficha de Lilo](tareas-h1.md#t05) | H1 | T03, T04 | Hecha | [PR #6](https://github.com/elkangri23/pasa-el-testigo/pull/6): `pnpm build`, `pnpm crypto:verify` y `pnpm auth:verify`; prueba cifrado, dos tomas, conflicto de revisión e aislamiento entre cuentas. Estado efectivo al integrar esta PR. |
| [T06 · Preparar un relevo puntual](tareas-h1.md#t06) | H1 | T05 | Hecha | [PR #7](https://github.com/elkangri23/pasa-el-testigo/pull/7): `pnpm build`, `pnpm crypto:verify` y `pnpm auth:verify`; verifica borrador reabrible, dos destinatarios, cifrado de nota/contactos y validación de zona/intervalo. Estado efectivo al integrar esta PR. |
| [T07 · Seleccionar campos y previsualizar](tareas-h1.md#t07) | H1 | T06 | Hecha | [PR #8](https://github.com/elkangri23/pasa-el-testigo/pull/8) · merge `6937cb7` |
| [T08 · Emitir invitaciones individuales](tareas-h1.md#t08) | H1 | T07 | Hecha | [PR #10](https://github.com/elkangri23/pasa-el-testigo/pull/10) · merge `2d92674` |
| [T09 · Verificar el buzón del destinatario](tareas-h1.md#t09) | H1 | T08 | Hecha | [PR #12](https://github.com/elkangri23/pasa-el-testigo/pull/12) · merge `00aedcf` |
| [T10 · Consultar y confirmar una versión](tareas-h1.md#t10) | H1 | T09 | Hecha | [PR #14](https://github.com/elkangri23/pasa-el-testigo/pull/14) · merge `2fc0dcb` |
| [T11 · Corregir destinatario y terminar acceso](tareas-h1.md#t11) | H1 | T10 | Hecha | [PR #16](https://github.com/elkangri23/pasa-el-testigo/pull/16) · merge `507c2c0`; pruebas y criterios de aceptación completados. |
| [T12 · Demostrar el MVP de Lilo](tareas-h1.md#t12) | H1 | T11 | Hecha | [PR #18](https://github.com/elkangri23/pasa-el-testigo/pull/18) · merge `8cb5a83`; recorrido y comprobaciones completados, [acta](../evidencia/t12/acta.md). |
| [T13 · Asignar permisos de colaboración](tareas-h2.md#t13) | H2 | T05 | Hecha | [PR #20](https://github.com/elkangri23/pasa-el-testigo/pull/20), merge `b48ae0e`; [acta T13](../evidencia/t13/acta.md). |
| [T14 · Adjuntar y servir fotos autorizadas](tareas-h2.md#t14) | H2 | T07, T11 | Hecha | [PR #22](https://github.com/elkangri23/pasa-el-testigo/pull/22), merge `7221b7f`; [acta T14](../evidencia/t14/acta.md). |
| [T15 · Completar persona adulta y mayor](tareas-h2.md#t15) | H2 | T05, T07 | Hecha | [PR #24](https://github.com/elkangri23/pasa-el-testigo/pull/24), merge `3bb2e6c`; [acta T15](../evidencia/t15/acta.md). |
| [T16 · Preparar intercambio entre hogares](tareas-h2.md#t16) | H2 | T06, T15 | Hecha | [PR #26](https://github.com/elkangri23/pasa-el-testigo/pull/26), merge `0919830`; [acta](../evidencia/t16/acta.md). |
| [T17 · Completar plantas y espacios](tareas-h2.md#t17) | H2 | T07, T14 | Hecha | [PR #28](https://github.com/elkangri23/pasa-el-testigo/pull/28), merge `a862ee5`; [acta T17](../evidencia/t17/acta.md). |
| [T18 · Completar vehículo, objeto y Otro](tareas-h2.md#t18) | H2 | T06, T07 | Hecha | [PR #30](https://github.com/elkangri23/pasa-el-testigo/pull/30), merge `ea90094`; [acta T18](../evidencia/t18/acta.md). |
| [T19 · Calcular repeticiones y ampliar plazos](tareas-h2.md#t19) | H2 | T06, T11 | Hecha | [PR #32](https://github.com/elkangri23/pasa-el-testigo/pull/32), merge `97f0338`; [acta T19](../evidencia/t19/acta.md). |
| [T20 · Publicar cambios importantes](tareas-h2.md#t20) | H2 | T10, T13 | Hecha | [PR #34](https://github.com/elkangri23/pasa-el-testigo/pull/34), merge `04bf53c`; [acta T20](../evidencia/t20/acta.md). |
| [T21 · Archivar, recuperar y eliminar fichas](tareas-h2.md#t21) | H2 | T14, T20 | Hecha | [PR #36](https://github.com/elkangri23/pasa-el-testigo/pull/36), merge `151b1f4`; [acta T21](../evidencia/t21/acta.md). |
| [T22 · Completar navegación y recordatorios](tareas-h2.md#t22) | H2 | T10, T19 | Hecha | [PR #38](https://github.com/elkangri23/pasa-el-testigo/pull/38), merge `f743928`; compilación, recorrido integrado y GitGuardian correctos; [acta T22](../evidencia/t22/acta.md). |
| [T23 · Incorporar passkeys y Google](tareas-h3.md#t23) | H3 | T04 | Hecha | [PR #41](https://github.com/elkangri23/pasa-el-testigo/pull/41), merge `c2d0829`; GitGuardian correcto; [acta T23](../evidencia/t23/acta.md). |
| [T24 · Activar TOTP y códigos de recuperación](tareas-h3.md#t24) | H3 | T04, T23 | Hecha | [PR #43](https://github.com/elkangri23/pasa-el-testigo/pull/43), merge `1068ba6`; GitGuardian correcto; [acta T24](../evidencia/t24/acta.md). |
| [T25 · Recuperar cuenta y cerrar sesiones](tareas-h3.md#t25) | H3 | T23, T24 | Hecha | [PR #45](https://github.com/elkangri23/pasa-el-testigo/pull/45), merge `78e3db9`; GitGuardian correcto; [acta T25](../evidencia/t25/acta.md). |
| [T26 · Exportar cuenta, ficha y relevo](tareas-h3.md#t26) | H3 | T14, T20 | Hecha | [PR #47](https://github.com/elkangri23/pasa-el-testigo/pull/47), merge `c1f5cc9`; GitGuardian correcto; [acta T26](../evidencia/t26/acta.md). |
| [T27 · Cerrar cuenta y aplicar retención](tareas-h3.md#t27) | H3 | T11, T21, T25, T26 | Hecha | [PR #49](https://github.com/elkangri23/pasa-el-testigo/pull/49), merge `2b80db9`; GitGuardian correcto. [Acta T27](../evidencia/t27/acta.md). |
| [T28 · Denunciar, bloquear y limitar abuso](tareas-h3.md#t28) | H3 | T09, T11 | Hecha | [PR #51](https://github.com/elkangri23/pasa-el-testigo/pull/51), merge `e5f737f`; GitGuardian correcto. [Acta T28](../evidencia/t28/acta.md). |
| [T29 · Redactar landing, ayuda y controles de cookies](tareas-h3.md#t29) | H3 | T12, T22 | Hecha | [PR #53](https://github.com/elkangri23/pasa-el-testigo/pull/53), merge `d3d923a`; GitGuardian correcto. [Acta T29](../evidencia/t29/acta.md). |
| [T30 · Preparar operación y despliegue](tareas-h4.md#t30) | H4 | T03, T14, T27, T28 | Hecha | [PR #55](https://github.com/elkangri23/pasa-el-testigo/pull/55), merge `24eaca0`; GitGuardian correcto. [Acta T30](../evidencia/t30/acta.md). La topología y validación del VPS real quedan para T33. |
| [T31 · Auditar producto, privacidad, seguridad y accesibilidad](tareas-h4.md#t31) | H4 | T12, T15, T16, T17, T18, T19, T20, T21, T22, T25, T26, T27, T28, T29, T30 | Hecha | [PR #57](https://github.com/elkangri23/pasa-el-testigo/pull/57), merge `f40e286`; [informe](../evidencia/t31/informe.md) y [acta](../evidencia/t31/acta.md). GitGuardian correcto. Pendientes de publicación registrados para T32/T33. |
| [T31-06a · Hacer accesible la selección de destinatario](tareas-h4.md#t31-06a) | H4 | T31 | En revisión | Cambia el patrón ARIA tabs incompleto a botones toggle nativos, añade foco visible. `pnpm --filter @relevame/web build` y `git diff --check` correctos. No cierra la auditoría general T31-06. |
| [T32 · Medir rendimiento y capacidad](tareas-h4.md#t32) | H4 | T30 | Pendiente | — |
| [T33 · Resolver salida de la v1](tareas-h4.md#t33) | H4 | T31, T32 | Pendiente | T33-01 completada en [PR #60](https://github.com/elkangri23/pasa-el-testigo/pull/60), merge `39eb2a8`: Private Vulnerability Reporting activo y [política de seguridad](../../SECURITY.md) publicada. [T33-02](../evidencia/t33/acta.md) prepara el dictamen, sin autorizar publicación. Siguen pendientes responsable/plazo de respuesta, licencia/autoría, nombre de producto, datos reales de instancia y firma del acta final. T32 aún debe completarse en un entorno representativo. |

## Actualizar el tablero

Al tomar una tarjeta, anotar «En curso». Usar «En revisión» mientras la PR esté abierta. Para registrar «Hecha» en el tablero de `main`, incluir en la propia PR la actualización de la fila con el enlace a la evidencia. La actualización se hace efectiva al integrar la PR, una vez superadas las pruebas y comprobada la aceptación. Después, verificar la integración y eliminar la rama local y remota según el [flujo de Git](../../CONTRIBUTING.md).

«Bloqueada» incluye causa, persona o decisión necesaria y próxima acción. Mientras tanto se puede tomar otra tarjeta independiente. Si una tarjeta excede una sesión, añadir subtareas con el sufijo a, b, c debajo de ella y cerrar la tarjeta madre solo cuando conserve su resultado completo.
