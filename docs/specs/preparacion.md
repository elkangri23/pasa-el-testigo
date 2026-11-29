# S3 · Preparación, versiones y calendario

**Entrada.** Cuenta verificada, al menos una ficha propia disponible y un periodo con fin. El flujo guarda automáticamente un borrador recuperable al retroceder o reabrir. [v1.2 §§3–5 y 18](../../Pasa_el_Testigo_Especificacion.md)

1. Elegir fichas, periodo y zona. Proponer la zona del dispositivo y permitir corregirla. Para vehículo preguntar si habrá conducción o custodia.
2. Añadir nombre y correo por persona. Elegir fichas, secciones, campos sensibles y fotos de forma explícita e independiente. Añadir notas del periodo.
3. Generar vista previa individual con dos momentos, «Antes del inicio» y «Durante el relevo». El servidor usa la misma selección, revisión y filtro que al consultar.
4. Enviar enlace individual y ofrecer copiar o compartir por el sistema. Mostrar si hay un fallo de entrega y permitir reintento. La creación lógica de invitaciones es idempotente.
5. Al cambiar una ficha base, el creador revisa diferencias y publica expresamente para los afectados. Medicación, alergia, contacto de emergencia, acceso y cualquier campo marcado importante originan aviso y nueva confirmación. El aviso externo es genérico.

| Situación | Resultado exigido |
|---|---|
| Una nota de la ocasión cambia | Solo afecta a esa ocasión o al alcance de edición seleccionado. |
| Campo sensible desmarcado | Se excluye por completo de la nueva proyección, de los resúmenes y del detalle de cambios del destinatario. |
| El creador descubre un correo equivocado | Revisa selección, invalida invitación y sesiones anteriores y envía otra invitación. Mantiene accesos de los demás. |
| Repetición | Diario, días seleccionados, semanal o cada dos semanas con fecha final. Mostrar hora del lugar y del receptor si difieren. |
| Ajuste de una serie | «Esta» afecta a esa ocurrencia. «Esta y las futuras» conserva el pasado. Si la hora local es ambigua o inexistente, aplicar la decisión de calendario documentada. |
| Ampliación | Solo antes del fin, con validación del nuevo intervalo. Recalcular vencimiento en el servidor. |

**Aceptación.** Comparar la proyección del jueves con la del viernes para la misma selección. A las 16:00 aparece el campo de acceso autorizado. Otro destinatario sin ese campo sigue sin recibirlo. Cambiar el reloj del navegador nunca adelanta el desbloqueo. [ADR-006](../adr/006-calendario.md)
