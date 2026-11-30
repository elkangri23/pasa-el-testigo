# H3 · Cuenta y control de datos

El [backlog](backlog.md) mantiene el estado de cada tarea. Para trabajar en una, abre solo su sección y las referencias indicadas. El resultado esperado describe el comportamiento que debe poderse observar al cerrar la tarea.

<a id="t23"></a>
## T23 · Incorporar passkeys y Google

**Entrada.** [T04](../entrega/tareas-h1.md#t04). [Spec de trabajo](../specs/cuentas.md) · [v1.2 §8](../../Pasa_el_Testigo_Especificacion.md) · [CU17](../producto/casos-de-uso.md#cu17).

**Entrega.** Añadir passkeys descubribles y Google OIDC para alta y acceso. Permitir asociar y retirar métodos desde la cuenta mediante reautenticación reciente. Conservar al menos un método válido de acceso.

**Aceptación.** Passkey valida desafío de un uso, origen y RP ID; la privada nunca sale del autenticador. Google valida firma, emisor, audiencia, `nonce`, caducidad y correo verificado. Una cuenta nueva de Google requiere email verificado; una coincidencia de correo no vincula una cuenta existente. Asociar o retirar requiere una reautenticación de menos de cinco minutos con método ya configurado. Una cuenta sin contraseña puede reautenticarse con passkey o Google. El servidor impide retirar el último método, incluso ante solicitudes simultáneas.

**Evidencia.** Matriz de acceso, asociación y retirada; rechazo de replay y pruebas de colisión de correo. [ADR-015](../adr/015-passkeys-y-google.md).

<a id="t24"></a>
## T24 · Activar TOTP y códigos de recuperación

**Entrada.** [T04](../entrega/tareas-h1.md#t04), [T23](../entrega/tareas-h3.md#t23). [Spec de trabajo](../specs/cuentas.md) · [v1.2 §8](../../Pasa_el_Testigo_Especificacion.md) · [CU17](../producto/casos-de-uso.md#cu17).

**Entrega.** Exigir TOTP en accesos de cuentas que lo activen, demostrar posesión al configurarlo, entregar códigos de recuperación de un uso y notificar cambios de seguridad.

**Aceptación.** El secreto pendiente caduca y nunca se persiste en claro. Activar exige validar un TOTP y entrega códigos de recuperación una sola vez; se persisten como HMAC. Contraseña, passkey y Google requieren un segundo paso con TOTP o código de recuperación si la cuenta lo tiene activo. Los desafíos caducan y se consumen una sola vez; intentos inválidos tienen límite. Un código TOTP no se reutiliza en el mismo contador y un código de recuperación concurrente solo puede consumirse una vez. Desactivar requiere sesión y reautenticación reciente, elimina el secreto y los códigos y manda un aviso neutro al correo verificado.

**Evidencia.** Activación, TOTP en acceso, uso único/replay de código y recuperación, retirada y aviso neutro. [ADR-016](../adr/016-totp-y-recuperacion.md).

<a id="t25"></a>
## T25 · Recuperar cuenta y cerrar sesiones

**Entrada.** [T23](../entrega/tareas-h3.md#t23), [T24](../entrega/tareas-h3.md#t24). [Spec de trabajo](../specs/cuentas.md) · [v1.2 §8](../../Pasa_el_Testigo_Especificacion.md) · [CU17](../producto/casos-de-uso.md#cu17).

**Entrega.** Restablecer por enlace de un uso, conservar MFA y cerrar otras sesiones. Permitir gestionar sesiones y cambiar correo o contraseña.

**Aceptación.** Una sesión anterior pierde acceso en el servidor. Recuperar la contraseña mantiene el segundo factor. Los cambios generan aviso.

**Evidencia.** Matriz antes/después con dos sesiones.

<a id="t26"></a>
## T26 · Exportar cuenta, ficha y relevo

**Entrada.** [T14](../entrega/tareas-h2.md#t14), [T20](../entrega/tareas-h2.md#t20). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §9, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU18](../producto/casos-de-uso.md#cu18).

**Entrega.** Exportar JSON con fotos y PDF legible de ficha o relevo, limitados a datos propios autorizados.

  **Aceptación.** Una cuenta distinta no puede obtener el resultado. Una ficha ya eliminada queda fuera de las descargas que se generen después del borrado; el sistema no conserva exportaciones preparadas.

  **Evidencia.** Prueba automatizada con contenido sintético que comprueba autorización, estructura JSON, cabecera PDF y exclusión posterior al borrado. No conservar un PDF de ejemplo en el repositorio ni en el servidor.

<a id="t27"></a>
## T27 · Cerrar cuenta y aplicar retención

**Entrada.** [T11](../entrega/tareas-h1.md#t11), [T21](../entrega/tareas-h2.md#t21), [T25](../entrega/tareas-h3.md#t25), [T26](../entrega/tareas-h3.md#t26). [Spec de trabajo](../specs/datos-y-operacion.md) · [v1.2 §8–9, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU19](../producto/casos-de-uso.md#cu19).

**Lectura específica.** [Procedimiento de operación](../auditoria/operacion.md).

**Entrega.** Implementar el cierre cancelable a 30 días, retirada inmediata de sesiones, enlaces y colaboraciones, purga automática de historiales y datos temporales, supresión inmediata diferenciada y documentación de la retención del proveedor de logs.

**Aceptación.** A los 30 días se elimina una cuenta no cancelada. El historial publicado o cancelado se purga a los 90 días desde `ends_at`; el de 89 días permanece. La supresión inmediata exige reautenticación y confirmación explícita. Cancelar requiere un token de un solo uso, invalida el cierre pendiente y no reactiva invitaciones, sesiones ni colaboraciones anteriores. Los registros técnicos de la instalación se limitan a 90 días y excluyen contenido privado; esta política se documenta y se verifica en el proveedor antes del despliegue.

**Evidencia.** `pnpm auth:verify` usa cuentas sintéticas, adelanta la fecha de solicitud y espera a la purga real; compara un relevo de 91 días con otro de 89, y comprueba la cola y borrado del archivo de foto. Acta saneada; comprobación del proveedor de logs queda para T30.

<a id="t28"></a>
## T28 · Denunciar, bloquear y limitar abuso

**Entrada.** [T09](../entrega/tareas-h1.md#t09), [T11](../entrega/tareas-h1.md#t11). [Spec de trabajo](../specs/destinatario.md) · [v1.2 §9–10, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU20](../producto/casos-de-uso.md#cu20).

**Lectura específica.** [ADR-007](../adr/007-verificacion.md).

**Entrega.** Aplicar límites configurables por operación, denuncia cifrada y bloqueo con acceso restringido a la gestión. El bloqueo dura 90 días para futuras invitaciones de la misma cuenta al correo verificado, retira la invitación actual y no revela al remitente qué buzón lo activó. Los informes solo se consultan mediante acceso operativo autorizado a PostgreSQL, no por una ruta pública; se eliminan a los 180 días. La política queda fijada en [ADR-020](../adr/020-denuncias-bloqueo-y-limites.md).

**Aceptación.** Superar un límite devuelve espera sin revelar una cuenta. Un usuario bloqueado no puede reanudar el contacto cubierto por la política elegida.

**Evidencia.** Tabla de límites del entorno, denuncia con texto cifrado, revocación, conflicto de publicación/sustitución bloqueada, respuesta `429` y retención automática.

<a id="t29"></a>
## T29 · Redactar landing, ayuda y controles de cookies

**Entrada.** [T12](../entrega/tareas-h1.md#t12), [T22](../entrega/tareas-h2.md#t22). [Spec de trabajo](../specs/experiencia.md) · [v1.2 §1–2, 9–11, 13](../../Pasa_el_Testigo_Especificacion.md) · [CU21](../producto/casos-de-uso.md#cu21).

**Entrega.** Landing responsive con acciones para preparar un relevo o abrir una invitación; explicación de tres pasos y ejemplo familiar; páginas públicas de FAQ, ayuda, primera capa de privacidad y cookies. El inventario debe reflejar las cookies y el almacenamiento que usa el código, con finalidad, ámbito y duración. La privacidad describe límites reales y deja explícito qué datos legales/proveedores debe completar cada operador.

**Aceptación.** (1) Las dos acciones principales llegan a registro y a la sesión de destinatario sin requerir una cuenta receptora. (2) El pie enlaza ayuda, FAQ, privacidad y cookies desde todas las páginas públicas. (3) Rutas y controles se recorren por teclado, tienen foco visible, encabezados jerárquicos, enlaces con propósito comprensible y región de tabla accesible en móvil. (4) Inventario exacto: `pasa_sesion` (30 días), `pasa_mfa` (5 minutos), `pasa_invitacion` (7 días), y la clave temporal de idempotencia en `sessionStorage`; no hay analítica ni cookies opcionales activadas. (5) La privacidad no inventa responsable, contacto ni proveedor y señala esos datos como condición antes de publicar la instancia. (6) No se presenta la aplicación como servicio de emergencias ni como sustituto de profesionales.

**Evidencia.** Build, recorrido de rutas y enlaces públicos, prueba responsive y teclado, e inventario cotejado con las opciones reales de `Set-Cookie` y las escrituras a almacenamiento web. Ver [acta T29](../evidencia/t29/acta.md). Los datos reales del operador se revisan en T30 antes del despliegue.
