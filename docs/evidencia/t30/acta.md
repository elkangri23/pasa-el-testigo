# Acta T30 · Operación y despliegue

**Estado:** tarea completada con perfil de ensayo local; no se ha desplegado una instancia pública.

**Entrega:** [PR #55](https://github.com/elkangri23/pasa-el-testigo/pull/55), commit de función `1b58c07`, merge `24eaca0`. GitGuardian: correcto, sin secretos detectados.

## Alcance entregado

- Perfil de Compose de ejemplo con proxy Nginx local limitado a loopback, comprobación de readiness del API y puertos de Mailpit configurables para permitir ensayos aislados.
- Configuración de Nginx que limita rutas sensibles por la dirección del socket, sobrescribe XFF enviada por el cliente, responde con error genérico, desactiva access logs y no publica health/readiness.
- ADR-021 documenta las alternativas y mantiene la configuración como **propuesta de ensayo**, pendiente de aceptación o sustitución cuando se decida la topología real.
- Procedimiento operativo para preparar borde, aplicar cambios compatibles, observar incidentes, recuperar la aplicación y documentar pérdida de datos conforme a ADR-003.
- No se añadieron credenciales reales, configuración privada de despliegue ni valores de `.env` al repositorio. `.env` sigue ignorado por Git; las plantillas públicas contienen valores ficticios.

## Ensayo sintético ejecutado

Se utilizó Docker Compose local con credenciales aleatorias desechables, base de datos de ensayo y puertos alternativos de loopback para evitar servicios locales ya ocupados. No se usaron cuentas, correos ni datos personales reales. Al finalizar se detuvieron los contenedores y se eliminó el volumen de la base de datos de ensayo.

| Comprobación | Resultado |
|---|---|
| `docker compose -f compose.example.yaml config --quiet` | Correcto. |
| `docker compose -f compose.example.yaml run --rm --no-deps edge nginx -t` | Sintaxis válida; configuración de Nginx aceptada. |
| Arranque del stack aislado | API, PostgreSQL, Mailpit y proxy iniciaron y reportaron estado saludable; el proxy quedó en `127.0.0.1:8081`. |
| Resistencia a XFF falsificada | Diez solicitudes de registro desde el mismo socket, cada una con XFF diferente: cuatro respuestas `202`, seguidas de seis `429`. La cuota siguió el origen TCP observado por el proxy. |
| Frontera de salud | `/api/v1/health/live` respondió `200` por el proxy. Readiness y rutas no destinadas al público respondieron `404` por el proxy. |
| Fallo y recuperación | Con el API detenido, una petición a través del proxy devolvió `504`. Tras reiniciar API, readiness directa volvió a `200` con la base disponible. |
| Esquema de prueba | La base desechable indicó aplicadas las migraciones `0001`–`0029`. |
| `pnpm crypto:verify` | Correcto con la clave sintética activa `key-1` y después con `key-2`. No se hizo una rotación persistente de un valor de base durante este ensayo. |
| `pnpm build` | Correcto para contratos, web y API. |
| `git diff --check` y secreto local | Correcto; `.env` está ignorado por Git. |

## Límites y decisiones pendientes

- El perfil es HTTP de loopback. No demuestra firewall público, TLS, dominio, proveedor de correo/archivos, permisos del VPS, política real de logs ni ausencia de rutas de acceso directo en un servidor.
- El ensayo de fallo reinició el mismo binario y esquema. No había un artefacto anterior identificado con el que probar rollback; la vuelta a versión previa exige comprobar primero compatibilidad con el esquema aplicado. No existe rollback de datos ni recuperación de copias: se mantiene la decisión de ADR-003.
- El umbral Nginx de 10 solicitudes por minuto y ráfaga 3 es didáctico. Puede afectar a varias personas detrás de una NAT y no queda aprobado para producción. Revisar umbrales, falsos positivos, red confiable y la ruta completa en T33.
- Si se incorpora CDN/balanceador, varios proxies o réplicas, revisar ADR-021 y configurar explícitamente las redes confiables antes de admitir IP reenviada. No activar confianza genérica en XFF.
- La plantilla no mide capacidad ni latencia bajo carga. Eso corresponde a T32; auditorías de seguridad, privacidad y accesibilidad corresponden a T31.

**Conclusión:** T30 deja procedimientos y un ensayo reproducible para guiar el despliegue. Antes de publicar, T33 debe identificar el entorno real, aprobar y probar su configuración privada y completar las decisiones operativas pendientes.
