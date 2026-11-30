# Acta T22 · Completar navegación y recordatorios

**Estado:** completada e integrada en `main` mediante [PR #38](https://github.com/elkangri23/pasa-el-testigo/pull/38).

**Commits:** tarea `78191a2`; merge `f743928af8305d79b0c15c2870d23b68b7bae071`.

**Control de secretos:** GitGuardian Security Checks · correcto en la PR.

## Resultado observado

- Las páginas autenticadas muestran navegación Inicio, Fichas, Relevos y Cuenta; se adapta a lateral de escritorio y barra inferior móvil.
- Inicio muestra próximos relevos, número de recepciones pendientes y recuento de fichas; omite paneles vacíos y ofrece crear la primera ficha.
- Fichas filtra por categoría y separa activas de archivadas. Relevos muestra filtros para borradores, próximos, activos y completados.
- La ficha de mascota conserva especie y raza, comportamiento, objetos, alimentación, paseos, alergias, pautas facilitadas, urgencias y contactos. El titular puede seleccionar estos bloques por destinatario; alergias, indicaciones, medicación y urgencia requieren una recepción nueva.
- El recordatorio se crea solo si el destinatario lo activa. La prueba local verifica el estado inicial desactivado y el correo a la hora de inicio con texto genérico y enlace, sin nombre de ficha ni instrucciones.
- El despachador cancela el trabajo si encuentra la invitación revocada o vencida, admite desactivación antes del envío y reintenta fallos hasta cinco veces.

## Comprobaciones

| Comando o recorrido | Resultado |
|---|---|
| `pnpm build` | Correcto: contratos, web y API. |
| `docker compose -f compose.example.yaml up -d --build --wait api` | Correcto; migración de recordatorios aplicada y API saludable. |
| `pnpm auth:verify` | Correcto: nuevos campos de mascota, proyección seleccionada, estados de T21 y correo de recordatorio genérico. |
| `git diff --check` | Sin errores de formato en el diff. |
| GitGuardian Security Checks en PR #38 | Correcto: control de secretos superado. |

## Alcance

Se envía un recordatorio por invitación a la hora de inicio, no una serie de avisos ni notificaciones push. Inicio resume relevos del titular; el recordatorio se gestiona desde la invitación individual del destinatario.
