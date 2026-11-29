# S1 · Cuenta y autenticación

**Fuente.** §8 y seguridad de cuenta de §18. El registro del creador y la verificación de la invitación son dos propósitos independientes. [v1.2](../../Pasa_el_Testigo_Especificacion.md)

| Flujo | Entrada y comportamiento | Salida o excepción |
|---|---|---|
| Registro | Correo, contraseña y PIN de registro de 8 dígitos. Validez 10 minutos, máximo 5 intentos. Reenvío invalida el anterior. | Verificar antes de continuar e iniciar sesión. Una solicitud repetida no revela si hay cuenta. |
| Contraseña | Al menos 15 caracteres, letras, número y carácter especial. Admitir espacios, Unicode, gestores y al menos 64 caracteres. Rechazar débiles conocidas o comprometidas. | Guardar hash Argon2id. Explicar qué regla necesita corregir quien introduce la contraseña. |
| Acceso | Correo/contraseña, passkey o Google. Cumplir el segundo factor cuando esté activo en el flujo correspondiente. | Sesión revocable en servidor. Vincular credenciales exige demostrar control de la cuenta. |
| Gestión de factores | Reautenticar con método configurado para operaciones sensibles. Al activar TOTP comprobar el código y entregar códigos de recuperación de un uso. | Avisar al correo verificado. Conservar al menos un método configurado. |
| Recuperación | Enlace de un solo uso. Restablecer contraseña mantiene MFA, cierra otras sesiones y envía aviso. | Un enlace ya consumido o caducado ofrece solicitar uno nuevo. Un código de recuperación tampoco puede reutilizarse. |
| Sesiones y cierre | Reautenticar para cambiar correo/contraseña, retirar factor, cerrar otras sesiones o solicitar cierre. | La siguiente operación de una sesión invalidada exige autenticarse. |

**Aceptación crítica.** Probar registro al quinto fallo y en el instante de caducidad, dos consumos simultáneos, reenvío, recuperación con MFA y retirada del último método. La política de desafíos de invitación tiene su propio ADR. [ADR-007](../adr/007-verificacion.md)
