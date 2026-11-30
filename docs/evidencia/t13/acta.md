# Acta de implementación y comprobación · T13

**Resultado:** permisos de colaboración por ficha comprobados en API e interfaz con datos sintéticos.

| Dato | Valor |
|---|---|
| Fecha | 30 de noviembre de 2026 (Europe/Madrid) |
| Entorno | Compose de ejemplo, PostgreSQL, API y web locales |
| Cuentas | Titular, editor y lector; todas las direcciones son de `example.invalid` |
| Fichas de integración | Lilo y Mora, sin datos personales reales |
| Permisos | Editor en Lilo; lector en Mora |
| Revisión de trabajo | Rama `feat/t13-permisos-colaboracion` |

No se incluyen contraseñas, códigos, sesiones, teléfonos reales ni tokens en el acta. Los mensajes de verificación y cuentas de prueba se alojaron localmente en Mailpit/PostgreSQL.

## Matriz de acceso

| Acción | Titular | Editor asignado a Lilo | Lector asignado a Mora |
|---|---|---|---|
| Listar y abrir ficha asignada | Permitido | Permitido; la lista solo contiene Lilo | Permitido; la lista solo contiene Mora |
| Cambiar contenido base | Permitido | Permitido en Lilo; la actualización persistió y el titular la leyó | Denegado por API (`403`) y controles deshabilitados en web |
| Abrir ficha no asignada | — | Denegado (`404`) para Mora | Denegado (`404`) para Lilo |
| Asignar o administrar colaboradores | Permitido | Denegado (`404`); no aparece gestión en su vista | Denegado (`404`); no aparece gestión en su vista |
| Preparar un relevo con la ficha compartida | Permitido como titular | Denegado (`404`) en la API; el botón no se muestra | Denegado; el botón no se muestra |
| Retirar colaboración | Permitido; acceso posterior denegado | — | — |

El lector conserva el acceso de consulta a su ficha mientras el titular retira el acceso de edición de Lilo. Cada ficha tiene una asignación independiente; la edición no modifica snapshots ya publicados.

## Recorrido de interfaz

1. El titular abrió la sección «Colaboradores de esta ficha», asignó una cuenta verificada a Lilo con «Puede editar» y vio el permiso guardado en la lista de gestión.
2. En el contexto aislado del editor, la lista indicó «Puede editar», mostró la ficha y ocultó la gestión de colaboradores y la acción para preparar un relevo.
3. El titular asignó una segunda cuenta a Lilo con «Puede consultar».
4. En el contexto aislado del lector, la lista indicó «Solo consulta»; al abrir la ficha, inputs y botones de edición aparecieron deshabilitados. No hubo controles de colaboración ni de preparación de relevos.

La integración automatizada amplió el recorrido a dos fichas: el editor actualizó un campo de Lilo, el titular leyó la nueva base, el lector no pudo escribir en Mora, ningún rol accedió a la ficha no asignada, la API rechazó gestión e invitación por los colaboradores y la revocación eliminó la lectura posterior del editor.

## Verificación

- `pnpm build` compila contratos, web y API.
- `pnpm auth:verify` termina con código 0 e incluye una matriz de colaboración con tres cuentas y dos fichas, además de la suite previa de registro, cifrado, publicación, verificación, recepción, sustitución, revocación y vencimiento.
- `git diff --check` no encuentra errores de espacios.
- El guion de matriz puede repetirse con la integración sin enviar datos a buzones reales; las cuentas y mensajes de la prueba se limpian al terminar.
