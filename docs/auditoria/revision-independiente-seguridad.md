# Encargo de revisión independiente de seguridad

**Estado:** preparado; pendiente de revisión por una persona independiente.
**Resultado esperado:** informe de alcance y hallazgos sobre un SHA concreto. Este documento no es una auditoría, certificación ASVS ni autorización de publicación.

## 1. Objetivo

Revisar el código y, si el titular elige una candidata y autoriza el entorno, el despliegue de Pasa el Testigo antes de aceptar datos reales. Priorizar el acceso a datos de salud y del hogar, la separación entre titulares y destinatarios, la exposición de credenciales/tokens y los procesos que puedan provocar pérdida o divulgación de datos.

Usar OWASP ASVS 5.0 como catálogo de verificación. El revisor debe indicar la edición exacta y seleccionar/justificar el nivel y los controles aplicables; no se presupone que una puntuación o una ejecución automática implique conformidad. OWASP Top 10 puede orientar riesgos, pero no sustituye los controles ASVS ni el análisis del producto.

## 2. Independencia y objetivo de revisión

La revisión se considera independiente solo si quien la realiza no implementó los cambios revisados ni aprobó su propia corrección. Registrar persona u organización, relación con el proyecto y posibles conflictos. Si se usa asistencia automática, identificar herramienta/modelo y separar sus resultados de los hallazgos confirmados por una persona.

Antes de iniciar, registrar:

| Campo | Valor que debe completar quien encarga o revisa |
|---|---|
| Repositorio y URL | `elkangri23/pasa-el-testigo` / confirmar URL de acceso |
| SHA exacto y rama/tag | Pendiente; usar una candidata integrada en `main` |
| Fecha, alcance y versión ASVS | Pendiente de la persona revisora |
| Revisor/a e independencia | Pendiente de identificar y declarar |
| Entorno autorizado y responsable | Pendiente; laboratorio aislado por defecto |
| Contacto privado para hallazgos | Usar el canal de `SECURITY.md`; no publicar detalles en issues |

No solicitar ni adjuntar secretos de producción, copias de bases reales, fichas, fotos, correos personales, enlaces activos o códigos. Para inspección de configuración se entregan plantillas ficticias y código; la configuración real se revisa aparte por la persona operadora en un canal restringido.

## 3. Alcance de código

Registrar cobertura, archivos/servicios revisados y excepciones al menos para estas áreas:

1. **Autenticación y recuperación:** registro, inicio de sesión, passkeys, Google OIDC si está habilitado, MFA/TOTP, códigos de recuperación, cambio de correo/contraseña, cierre y sesiones.
2. **Autorización y aislamiento:** propiedad por cuenta, roles de colaboración, revocación, lectura de fichas/fotos, invitaciones por destinatario y cambios de versión.
3. **Datos sensibles:** cifrado y contexto, gestión/rotación de claves, almacenamiento de fotos, exportación, retención y eliminación. Confirmar qué metadatos quedan en claro y no asumir cifrado de extremo a extremo.
4. **Tokens y enlaces:** generación, almacenamiento, expiración, un solo uso, fragmentos frente a rutas/query, redacción de logs, cabeceras de caché y exposición en errores.
5. **Abuso y disponibilidad:** límites por desafío, correo, IP en la frontera prevista, cargas multipart, entradas grandes, consultas costosas, concurrencia y fallos del proveedor de correo.
6. **Errores y observabilidad:** excepciones, logs, trazas, métricas, capturas, analítica y mensajes al cliente. Buscar correo, códigos, tokens, contraseñas, contenido sanitario y claves.
7. **Supply chain y compilación:** lockfile completo, acciones fijadas, permisos de workflows, publicación del grafo pnpm, secretos del CI y proceso de actualización.
8. **Configuración de aplicación:** CORS, cookies, CSRF, SSR, `no-store`, `noindex`, CSP/cabeceras y variables de entorno ficticias frente a las que consume el código.

Usar como índice la [trazabilidad T31](../evidencia/t31/informe.md#trazabilidad-de-criterios-de-aceptacion-y-ejemplos-de-18), las [especificaciones](../specs/README.md), los [ADR](../adr/README.md), el [contrato API](../specs/contratos-api.md), [T31](../entrega/tareas-h4.md#t31) y los [controles de abuso](../adr/020-denuncias-bloqueo-y-limites.md). Verificar el código del SHA objetivo; no dar por hecho que la evidencia histórica corresponde a ese SHA.

## 4. Pruebas dinámicas permitidas

Ejecutar únicamente en un entorno efímero identificado, con datos sintéticos y autorización del responsable. Registrar commit, migraciones, contenedores/servicios y herramientas usados.

- Comprobar roles con dos cuentas titulares y destinatarios sintéticos distintos; intentar acceso cruzado a fichas, fotos, versiones, exportaciones y sesiones.
- Probar errores, caducidad, reintentos, concurrencia y revocación en registro, MFA, recuperación, invitación y cambio de datos.
- Revisar respuestas HTTP, cookies, cabeceras, URLs y logs saneados. Usar marcadores sintéticos únicos para detectar si entran en respuestas o logs.
- Probar rechazo de cargas excesivas y peticiones sin permiso antes del procesamiento costoso.
- **Límite por IP en la frontera:** identificar primero la topología del entorno ensayado (cliente → CDN/balanceador, si existe → proxy → API) y las rutas que el proxy limita. En el perfil local de T30, repetir una secuencia por encima de la cuota variando `X-Forwarded-For` desde el mismo origen TCP: la cuota debe seguir asociada a la IP de conexión, las respuestas deben ser genéricas `429` y el upstream debe recibir XFF sobrescrita por el proxy. Confirmar también que no se puede alcanzar la API por una ruta que evite el proxy. Registrar cuota, ráfaga, resultado y limitaciones de la muestra. Si hay CDN/balanceador, probar por la ruta pública autorizada y confirmar que solo sus rangos confiables pueden establecer la IP real; no reutilizar la evidencia local para dar por validado ese salto.
- Usar Mailpit o un transporte de ensayo. No enviar correos a terceros ni probar cuentas o autenticadores reales sin autorización separada.

No realizar denegación de servicio, fuzzing de carga destructivo, borrado/rotación de bases, phishing, escaneo de terceros, pruebas sobre producción ni ataques a proveedores. Si una comprobación requiere cualquiera de ellos, registrarla como bloqueada y especificar quién puede autorizarla y qué entorno necesita.

## 5. Revisión del despliegue real

Queda fuera de la revisión del código hasta que se identifiquen proveedor y responsable. Si se incluye más adelante, acordar por separado host/entorno, IP/rangos autorizados, ventana horaria, proveedor de correo, base de datos, almacenamiento, proxy/CDN, TLS, backups/snapshots, política de logs y procedimiento de parada. No copiar `.env`, claves ni configuración privada al repositorio o al informe.

El revisor no debe cambiar la topología, abrir puertos, bajar protecciones del sistema, aceptar compras ni modificar/eliminar datos. La persona responsable aprueba el plan operativo antes de empezar cualquier prueba sobre infraestructura real.

## 6. Informe y severidad

Entregar el informe en un canal privado. Para cada hallazgo, incluir:

| Campo | Requisito |
|---|---|
| ID, título y severidad | Consecuencia concreta; justificar prioridad |
| Estado y confianza | Confirmado, probable o no reproducido; indicar límites |
| Activo y SHA | Componente/ruta y commit exactos, sin tokens o URLs activos |
| Precondiciones y pasos | Reproducibles con datos sintéticos, sin payload de explotación destructivo |
| Impacto y alcance | Datos/roles afectados, frontera requerida y condiciones |
| Evidencia | Respuesta saneada, diff o log sin secretos ni datos reales |
| Corrección sugerida | Cambio mínimo y criterio observable de retest |
| Retest | SHA nuevo, resultado, fecha y quien verificó |

Clasificar por impacto y facilidad de explotación; explicar las razones. Los falsos positivos, controles no aplicables y áreas no probadas también quedan anotados con justificación. No publicar detalles explotables en el repositorio público; enlazar desde el backlog solo un resumen saneado.

## 7. Criterio de cierre

T31-07 solo puede considerarse lista para la decisión de T33 cuando exista un informe independiente ligado a una candidata identificada, controles/cobertura y exclusiones explícitos, hallazgos triados, correcciones retesteadas y riesgos residuales aceptados por la persona responsable. Un resultado sin hallazgos es una observación limitada al alcance, SHA y entorno informados; no demuestra seguridad absoluta ni sustituye la revisión de privacidad, accesibilidad, operación o autorización de publicación.

Hasta entonces T31-07 y la autorización de salida permanecen abiertas.

## Referencia integrada consultada para T31-07r

El paquete se refrescó el 2026-12-02 usando `main` en `90d6089` como **referencia informativa**, no como candidata de publicación ni como autorización para probar. El responsable y la persona revisora deben acordar y registrar el SHA objetivo antes de empezar. Los cambios posteriores a esta referencia se deben incluir si forman parte del objetivo elegido.

- [PR #194](https://github.com/elkangri23/pasa-el-testigo/pull/194), merge `10de4c5`: mueve los tokens de recuperación de contraseña y confirmación de correo al fragmento, limpia la barra y añade cabeceras de no almacenamiento e indexación; los checks de compilación, análisis, CodeQL y GitGuardian pasaron.
- [PR #197](https://github.com/elkangri23/pasa-el-testigo/pull/197), merge `487cd57`: amplía el aviso de privacidad con cifrado, acceso del servidor, plazos del software y límites de logs/proxy; mismos checks CI pasaron. No configura proveedores ni acredita revisión legal.
- [PR #198](https://github.com/elkangri23/pasa-el-testigo/pull/198), merge `90d6089`: sincroniza la evidencia y el acta de salida con los cambios anteriores; mismos checks CI pasaron.

Esta lista orienta la preparación del alcance. No es un informe de revisión, no verifica registros reales ni buzones y no convierte el SHA de referencia en una candidata aprobada.

## Referencia integrada consultada para T31-07u

El paquete se refrescó el 2026-12-02 con `main` en `50a683f0d2f90ed387e95b6bcf6ecf6e926fa77b` como **referencia informativa**. No es candidata de publicación, autorización de prueba ni dictamen. La referencia previa `90d6089` se conserva en el historial de T31-07r. Antes de empezar, el responsable y la persona revisora deben acordar el SHA exacto y completar la ficha de §2.

- [PR #208](https://github.com/elkangri23/pasa-el-testigo/pull/208), merge `aace779`: aclara el límite por IP del perfil Nginx local de ensayo y las comprobaciones aún necesarias en producción. No cambia topología ni configura el VPS.
- [PR #209](https://github.com/elkangri23/pasa-el-testigo/pull/209), merge `7875c38`: el cierre de sesión de destinatario verifica `response.ok`, retira datos privados del DOM solo en éxito y comunica éxito/error con regiones accesibles. No incluye validación hablada.
- [PR #210](https://github.com/elkangri23/pasa-el-testigo/pull/210), merge `bab4684`: aplica el mismo control al camino de fallback de verificación. La compilación no sustituye pruebas de lector de pantalla.
- [PR #211](https://github.com/elkangri23/pasa-el-testigo/pull/211), merge `50a683f`: registra una revisión estática de acciones sensibles de cuenta; no encontró transiciones que anuncien éxito ante respuestas HTTP no exitosas. No es una revisión independiente ni prueba dinámica.

Los cambios posteriores a `50a683f` se deben incluir si forman parte del objetivo elegido. El revisor debe verificar el código del SHA acordado; esta referencia no implica que la revisión haya comenzado.

## Frontera de red y límite por IP

El repositorio incluye un límite por IP en `nginx.rehearsal.example.conf`, aplicado solo en el perfil local de ensayo T30. ADR-021 registra que la clave usa la IP del socket (`$binary_remote_addr`), que el ejemplo sobrescribe `X-Forwarded-For` con `$remote_addr` y que una prueba local varió XFF sin cambiar el origen TCP. Esto acredita el comportamiento de esa plantilla en ese ensayo; no acredita el firewall, los registros, el enrutamiento ni la cuota del VPS real.

La afirmación de T31-07m de que ese cambio de aplicación «no implementa límite por IP» se refiere a que el cooldown por correo no añade un limitador en la API. El control de IP está en el proxy de ensayo y depende de la topología que se despliegue. Antes de publicar, la persona operadora debe documentar CDN/balanceador/proxy, acceso directo al API, rangos confiables, rutas protegidas, umbrales, respuestas `429` y tratamiento de IP en registros; el revisor debe verificarlo con el procedimiento de §4 en el entorno autorizado. Hasta entonces, el límite de producción permanece sin validar.
