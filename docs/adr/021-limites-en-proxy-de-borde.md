# ADR-021 · Limitar abuso por IP en el proxy de borde

**Estado:** propuesta aplicada solo al perfil de ensayo local de T30. El titular debe aceptar o sustituirla al definir la topología real antes de publicar.

## Contexto y alcance

T28 definió que los límites por IP quedan pendientes hasta disponer de una frontera de red explícita. La API no debe aceptar como identidad la cabecera `X-Forwarded-For` que envía el cliente. La instancia objetivo es un VPS familiar con un único proxy público delante de servicios privados. El repositorio solo puede contener plantillas ficticias, nunca la configuración real del VPS.

## Opciones

| Opción | Beneficio | Coste y riesgo | Evidencia |
|---|---|---|---|
| Usar XFF directamente en la API | Pocas piezas | El cliente puede falsificar el origen si una ruta evita el proxy o el proxy no elimina la cadena recibida | No aceptable sin una lista exacta de proxies confiables |
| Limitar en Nginx por IP de conexión | Usa el par TCP que llega al borde, no persiste IP en la base y funciona antes de la API | Estado en memoria del proxy: las réplicas independientes no comparten cuota. Un CDN/LB anterior puede hacer que todos parezcan una sola IP hasta configurar y verificar su módulo real-IP | Perfil local aislado y prueba con XFF falsificada en T30 |
| Persistir HMAC de IP en PostgreSQL | Comparte contadores entre réplicas | Añade datos y retención, consultas por petición, clave HMAC y tratamiento de rotación | No necesario para el único proxy de un VPS; reabrir si se escala a varios bordes |

## Decisión propuesta y consecuencias

La plantilla `nginx.rehearsal.example.conf` usa `limit_req_zone` con `$binary_remote_addr` para registro, inicio de sesión, verificación MFA/TOTP, reautenticación, inicio de sesión con passkey, recuperación de cuenta y operaciones de invitación sensibles; aplica un límite de ensayo de 10 solicitudes por minuto con una ráfaga de 3. Una `map` deja fuera otras rutas. Nginx responde `429` de forma genérica, no registra access logs y sobrescribe `X-Forwarded-For` con la IP del socket. Este umbral didáctico puede afectar a varias personas detrás de una misma NAT; no es una cuota aprobada para producción.

La API no activa `trust proxy` ni usa XFF para autorización, logs o límites. El ejemplo Compose enlaza el proxy a loopback y conserva los puertos de API/DB ligados también a loopback para depuración local; no es una simulación de firewall público ni TLS. Ninguna configuración del repositorio debe copiarse a producción sin decidir dominio, TLS, rangos/red, rutas directas, registros y cuotas. Si hay un balanceador/CDN, el titular debe incluir su rango confiable y demostrar que una petición no puede saltar ese borde.

Un cambio al binario no revierte el estado en memoria del proxy. Al reiniciar el proxy, los contadores se reinician. Para varias réplicas se necesita un único punto de limitación o un servicio coordinado y una decisión nueva.

## Comprobación y revisión

En T30 se probó una ráfaga contra el proxy, cambiando XFF en cada solicitud; la cuota permaneció asociada al mismo origen TCP. También se detuvo la API, se observó un 504 del proxy y se recuperó readiness después de reiniciarla. La prueba es local y no demuestra la exposición ni el firewall de un VPS real. La decisión se revisa antes de T33 si el VPS añade una CDN, balanceador, múltiples proxies, réplicas o logs que expongan IP/URI. Fuentes: [Express detrás de proxies](https://expressjs.com/guide/behind-proxies/), [Nginx `limit_req`](https://nginx.org/en/docs/http/ngx_http_limit_req_module.html), [Nginx `map`](https://nginx.org/en/docs/http/ngx_http_map_module.html).
