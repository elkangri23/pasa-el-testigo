# H1 · MVP de Lilo

El [backlog](backlog.md) mantiene el estado de cada tarea. Para trabajar en una, abre solo su sección y las referencias indicadas. El resultado esperado describe el comportamiento que debe poderse observar al cerrar la tarea.

<a id="t04"></a>
## T04 · Registrar y verificar al creador

**Entrada.** [T02](../entrega/tareas-h0.md#t02). [Spec de trabajo](../specs/cuentas.md) · [v1.2 §8–9](../../Pasa_el_Testigo_Especificacion.md) · [CU01](../producto/casos-de-uso.md#cu01).

**Entrega.** Implementar alta en dos pasos, hash Argon2id, sesión revocable, formulario accesible y envío SMTP. Usar Mailpit local para ver el PIN sin imprimirlo en logs.

**Aceptación.** El PIN tiene 8 dígitos, vence a los 10 minutos y admite como máximo 5 intentos. La política inicial de T04 reemplazaba el desafío al reenviar; T31-07m la refinó: se espera 60 segundos entre envíos a la misma dirección, durante la espera se conserva el desafío vigente y la solicitud no revela el estado de la cuenta. [ADR-023](../adr/023-espera-reenvio-registro.md). La contraseña cumple el mínimo definido en S1 y solo se almacena su hash Argon2id. Solo el correo verificado inicia sesión. La cookie es HttpOnly, Secure en producción, SameSite=Lax y la sesión se puede revocar en servidor.

**Evidencia.** Verificado el 30 de noviembre de 2026. `pnpm install --frozen-lockfile` y `pnpm build` finalizaron correctamente. `docker compose -f compose.example.yaml up --build -d` aplicó `0003_accounts`; Mailpit y la API arrancaron. `pnpm auth:verify` tomó PIN sintéticos del buzón local y comprobó que el reenvío invalida el primer desafío, el quinto intento bloquea, un PIN vencido falla, las contraseñas cortas y comunes se rechazan, la válida se guarda como Argon2id, una cuenta verificada inicia sesión, la cookie protege la consulta actual y el cierre revoca la sesión. También confirmó que solicitar el alta para una cuenta existente no manda correo. Las pruebas borraron cuentas, desafíos y mensajes sintéticos. `/`, `/crear-cuenta`, `/acceso` y `/cuenta` devolvieron HTTP 200; la preflight CORS de la web permitió credenciales. La evidencia de reenvío corresponde a la política original; para la regla vigente, véanse T31-07m y ADR-023.

<a id="t05"></a>
## T05 · Guardar la ficha de Lilo

**Entrada.** [T03](../entrega/tareas-h0.md#t03), [T04](../entrega/tareas-h1.md#t04). [Spec de trabajo](../specs/fichas.md) · [v1.2 §4, 4.4, 7](../../Pasa_el_Testigo_Especificacion.md) · [CU02](../producto/casos-de-uso.md#cu02).

**Entrega.** Crear ficha de mascota desde subtipo y nombre. Añadir alimentación con filas repetibles, paseos, ubicación de correa y veterinarios opcionales. Guardar automáticamente. La carga se cifra en el servidor y cada lectura/escritura exige sesión del titular.

**Aceptación.** Dada una cuenta verificada, al crear una ficha con nombre y subtipo, la lista y la apertura posterior recuperan el mismo nombre. Al añadir dos tomas (80 g a las 08:00 y 120 g a las 19:30), el servidor devuelve y vuelve a leer cantidad, unidad y hora de cada fila sin mezclarlas. Una escritura con revisión anterior recibe `409 REVISION_CHANGED` y deja intacta la ficha actual. Sin sesión, el API responde `401`; desde otra cuenta, consultar o editar la ficha responde `404`. Los valores de nombre y veterinaria no aparecen en claro en la columna persistida. En web el estado de guardado distingue carga, escritura, guardado y error.

**Evidencia.** `pnpm build` compila contratos, Next.js y NestJS, y prerenderiza `/fichas` y `/fichas/nueva`. Con Compose local (PostgreSQL y Mailpit), `pnpm db:migrate` aplica 0004 y `pnpm auth:verify` registra una cuenta sintética; crea/recupera una ficha de Lilo, conserva dos tomas, prueba `409`, prueba el aislamiento entre cuentas y la sesión ausente, y comprueba que el ciphertext no contiene nombre ni contacto en claro. Los datos sintéticos se eliminan al terminar y `docker compose down` conserva el volumen local.

<a id="t06"></a>
## T06 · Preparar un relevo puntual

**Entrada.** [T05](../entrega/tareas-h1.md#t05). [Spec de trabajo](../specs/preparacion.md) · [v1.2 §3, 5](../../Pasa_el_Testigo_Especificacion.md) · [CU03](../producto/casos-de-uso.md#cu03).

**Lectura específica.** [ADR-006](../adr/006-calendario.md).

**Entrega.** Guardar y reabrir un borrador con fichas propias, periodo puntual y zona IANA del lugar. Guardar la nota de ocasión aparte de la ficha y hasta dos destinatarios independientes.

**Aceptación.** Con sesión de titular, se exige seleccionar una o más fichas disponibles. `fin <= inicio`, zona no válida y hora inexistente o duplicada por cambio horario se rechazan. Una nota de ocasión se recupera en el borrador y no cambia la ficha. Dos destinatarios conservan orden, nombre y correo propios. Volver al paso anterior persiste selección, periodo y nota. Tras abrir de nuevo el borrador, sus campos siguen intactos. Los cambios se guardan automáticamente tras 700 ms de pausa. Otra cuenta recibe `404`; una revisión obsoleta recibe `409`.

**Evidencia.** Verificado el 30 de noviembre de 2026 con `pnpm build`, `pnpm crypto:verify` y `pnpm auth:verify`. Compose aplica las migraciones 0005 y 0006. La integración registra una cuenta sintética, persiste y reabre el borrador, comprueba inicio/fin y zonas horarias ambigua/inexistente, conserva dos destinatarios ordenados y cifra su nombre/correo junto con la nota. También comprueba conflicto `409`, sesión ausente, aislamiento por titular y que la nota no altera la ficha. Los registros sintéticos se eliminan al terminar; `docker compose down` conserva el volumen local.

<a id="t07"></a>
## T07 · Seleccionar campos y previsualizar

**Entrada.** [T06](../entrega/tareas-h1.md#t06). [Spec de trabajo](../specs/preparacion.md) · [v1.2 §4–5, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU03](../producto/casos-de-uso.md#cu03) · [CU04](../producto/casos-de-uso.md#cu04).

**Lectura específica.** [ADR-002](../adr/002-versiones.md) · [Contratos de API](../specs/contratos-api.md).

**Entrega.** Seleccionar campos independientemente por destinatario y ficha. Generar vistas «Antes del inicio»/«Durante el relevo» mediante proyección de servidor y guardar snapshot cifrado con revisiones base para la publicación T08.

**Aceptación.** Dos destinatarios pueden recibir conjuntos de campos distintos; los campos no seleccionados no aparecen en ninguna respuesta. Código de entrada, alarma y llaves seleccionados se sustituyen antes del inicio por su hora de disponibilidad del servidor, y aparecen durante solo para quien los seleccionó. Una vista conserva la selección y valores capturados aunque después cambie la ficha base; la API señala `stale` para exigir regeneración antes de enviar. Otro titular no puede leer catálogo, selección ni preview. El email cambiado crea una identidad sin selección previa.

**Evidencia.** Verificado el 30 de noviembre de 2026 con `pnpm build`, `pnpm --filter @relevame/web build`, `pnpm auth:verify`, `pnpm crypto:verify` y `git diff --check`. La integración compara dos selecciones para Lilo, comprueba exclusión/cifrado de valores sensibles, la hora de desbloqueo, el snapshot inmutable/obsoleto tras editar la base, la persistencia de IDs, los códigos de preflight CORS y el aislamiento del titular. [PR #8](https://github.com/elkangri23/pasa-el-testigo/pull/8), integrado en `main` como `6937cb7`.

<a id="t08"></a>
## T08 · Emitir invitaciones individuales

**Entrada.** [T07](../entrega/tareas-h1.md#t07). [Spec de trabajo](../specs/preparacion.md) · [v1.2 §5, 9, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU03](../producto/casos-de-uso.md#cu03) · [CU05](../producto/casos-de-uso.md#cu05).

**Lectura específica.** [ADR-008](../adr/008-avisos.md).

**Entrega.** Publicar snapshots cifrados inmutables con un enlace opaco de 256 bits por destinatario. Guardar tokens cifrados para que una repetición idempotente recupere los mismos enlaces, y tokens hash para la búsqueda. Encolar correo genérico por destinatario en la misma transacción; permitir copiar enlace y usar compartir nativo.

**Aceptación.** La publicación requiere una vista previa vigente para cada destinatario y rechaza cambios base o revisiones obsoletas. Cada token resuelve solo a su destinatario y el mensaje no contiene datos de las fichas. Repetir la clave y revisión devuelve los mismos IDs/enlaces y no crea otra versión ni una segunda intención de correo. Un reintento de entrega reutiliza la invitación existente. Al reabrir la página publicada se recuperan los mismos enlaces.

**Evidencia.** Verificado el 30 de noviembre de 2026 con `pnpm build`, `pnpm auth:verify`, `pnpm crypto:verify` y `git diff --check`. Mailpit recibió dos mensajes sintéticos, uno por buzón, con enlaces diferentes y sin nombre de ficha, nota o códigos. La integración verificó el snapshot cifrado de versión, hash/cifrado de token, recuperación autenticada de enlaces, reintento con la misma invitación y enlace, ausencia de un correo duplicado al repetir una entrega confirmada, conflicto con clave diferente y aislamiento entre titulares. Los mensajes y cuentas sintéticos se eliminan al finalizar. [PR #10](https://github.com/elkangri23/pasa-el-testigo/pull/10), integrado en `main` como `2d92674`.

<a id="t09"></a>
## T09 · Verificar el buzón del destinatario

**Entrada.** [T08](../entrega/tareas-h1.md#t08). [Spec de trabajo](../specs/destinatario.md) · [v1.2 §5–6, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU05](../producto/casos-de-uso.md#cu05).

**Lectura específica.** [ADR-007](../adr/007-verificacion.md).

**Entrega.** Resolver enlace, enviar código temporal solo al buzón asignado y crear una sesión individual, renovable por actividad, con cookie separada de la cuenta del titular. El código y la sesión quedan asociados a una invitación concreta.

**Aceptación.** Un enlace solo no crea sesión. Se usan ocho cifras, caducidad de 10 minutos, cinco intentos por desafío y diez intentos acumulados por invitación. El reenvío espera 60 segundos, invalida el código anterior y respeta cinco envíos por buzón en 24 horas. Un código solo se consume una vez. Cerrar sesión, caducar tras siete días sin actividad, terminar o revocar la invitación impide continuar. Tokens inválidos reciben la misma respuesta genérica y no envían correo.

**Evidencia.** Verificado el 30 de noviembre de 2026 con `pnpm build`, `pnpm crypto:verify`, `pnpm auth:verify` y `git diff --check`. Mailpit confirmó el envío al buzón asignado y que el correo no revela datos del relevo. La integración prueba respuesta genérica para enlace desconocido, caducidad, reemplazo e invalidez del código anterior, cinco fallos por desafío, límite acumulado de diez, un solo uso, cooldown, cinco envíos diarios por buzón, cookies separadas, sesiones simultáneas, cierre de sesión y caducidad por siete días sin actividad manipulando el reloj de PostgreSQL. El script elimina cuentas y mensajes sintéticos al finalizar.

<a id="t10"></a>
## T10 · Consultar y confirmar una versión

**Entrada.** [T09](../entrega/tareas-h1.md#t09). [Spec de trabajo](../specs/destinatario.md) · [v1.2 §5–7, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU06](../producto/casos-de-uso.md#cu06).

**Lectura específica.** [Contratos de API](../specs/contratos-api.md).

**Entrega.** Mostrar resumen filtrado, contacto externo y botón de recepción. Guardar invitación, versión y hora en el servidor.

**Aceptación.** Leer mantiene pendiente. Dos pulsaciones para la misma versión devuelven la misma recepción. La otra persona sigue pendiente.

**Evidencia.** Verificado el 30 de noviembre de 2026 con `pnpm build`, `pnpm crypto:verify`, `pnpm auth:verify`, `pnpm db:migrate` y `git diff --check`. La integración recorre el snapshot individual de cada destinatario, comprueba que una lectura deja la recepción pendiente, que los campos de acceso permanecen ocultos hasta el inicio y que solo se incluye el contacto telefónico seleccionado. La pantalla ofrece ese teléfono como enlace de llamada. Repite la confirmación y obtiene la misma fecha; el creador ve a una persona recibida y a la otra pendiente. También rechaza confirmar una versión obsoleta y una sesión ausente.

<a id="t11"></a>
## T11 · Corregir destinatario y terminar acceso

**Entrada.** [T10](../entrega/tareas-h1.md#t10). [Spec de trabajo](../specs/destinatario.md) · [v1.2 §5–6, 14, 18](../../Pasa_el_Testigo_Especificacion.md) · [CU07](../producto/casos-de-uso.md#cu07).

**Lectura específica.** [Dominio y permisos](../tecnica/dominio.md).

**Entrega.** Implementar sustitución atómica, revocación individual y fin por reloj. Revalidar permiso en cada consulta.

**Aceptación.** El titular ve el nombre, correo, estado y campos seleccionados antes de sustituir a alguien. La sustitución exige confirmación, conserva las fichas/campos elegidos, incrementa la versión, crea un token nuevo y revoca inmediatamente las sesiones y desafíos anteriores; el destinatario nuevo verifica su propio buzón y debe confirmar la nueva versión. Repetir con el mismo correo no crea una versión adicional. Retirar una invitación invalida sus sesiones, desafíos y enlaces, oculta su URL y no altera a otros destinatarios. Con sesión abierta, el acceso antiguo deja de servir tras la confirmación. Al llegar la hora final se bloquean consultas y confirmaciones sin depender de un proceso programado. La publicación del titular muestra por separado acceso, envío y recepción por versión.

**Evidencia.** Verificado el 30 de noviembre de 2026 con `pnpm build`, `pnpm crypto:verify`, `pnpm auth:verify` (API local en el puerto 3101), `pnpm db:migrate` y `git diff --check`. La integración reemplaza el primer destinatario tras haber confirmado la versión 1, comprueba preservación de su recibo, correo y enlace nuevos, misma selección, verificación independiente, invalidación del enlace y sesiones anteriores y continuidad del segundo. También prueba que repetir el mismo correo no crea otra versión y que un correo ya asignado se rechaza. Después retira el segundo y comprueba que el primero sigue activo. Finalmente adelanta el reloj de base de datos más allá del fin y verifica que la sesión vigente ya no puede consultar y que la publicación oculta ambos enlaces por revocación/vencimiento. Mailpit confirma que el nuevo enlace llega únicamente al buzón corregido y que el correo no contiene datos de la ficha. La consulta de sesión ahora fija explícitamente el tipo de fecha para evitar la ambigüedad de PostgreSQL al renovarla. [PR #16](https://github.com/elkangri23/pasa-el-testigo/pull/16), integrada en `main` como `507c2c0`.

<a id="t12"></a>
## T12 · Demostrar el MVP de Lilo

**Entrada.** [T11](../entrega/tareas-h1.md#t11). [Spec de trabajo](../specs/experiencia.md) · [v1.2 §5–7, 14](../../Pasa_el_Testigo_Especificacion.md) · [CU02](../producto/casos-de-uso.md#cu02) · [CU03](../producto/casos-de-uso.md#cu03) · [CU05](../producto/casos-de-uso.md#cu05) · [CU06](../producto/casos-de-uso.md#cu06) · [CU07](../producto/casos-de-uso.md#cu07).

**Lectura específica.** [Guion del MVP](../producto/mvp.md).

**Entrega.** Recorrer en móvil y escritorio la demostración de MVP con los buzones ficticios. Corregir fallos del recorrido y guardar evidencia.

**Aceptación.** Un lector puede repetir envío, verificación, confirmación y retirada siguiendo el guion de MVP.

**Evidencia.** [Acta T12](../evidencia/t12/acta.md): recorrido completado el 30 de noviembre de 2026 en móvil (390 × 844) y escritorio con cuentas y buzones sintéticos. Se verificaron campos separados, envío individual, verificación, recepción, sustitución/versionado, revocación de sesiones y vencimiento; Lilo siguió disponible al titular. La prueba descubrió y corrigió la pérdida del token en la ruta de verificación de Next.js. No se adjuntan PNG: el navegador de pruebas bloqueó su escritura en las rutas permitidas; el acta deja pasos y resultados reproducibles. `pnpm build`, `pnpm auth:verify` y `git diff --check` pasan en la rama de T12.
