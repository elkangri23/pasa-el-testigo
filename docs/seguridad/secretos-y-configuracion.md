# Credenciales y configuración Docker

> **Regla de seguridad prioritaria.** Nunca publiques, incluyas en código ni compartas credenciales reales o secretos. Se aplica también a las pruebas, fixtures, logs, capturas, documentación, commits, ramas y solicitudes de integración.

## Dónde va cada archivo

| Archivo | Ubicación | ¿Se versiona? | Valores permitidos |
|---|---|---:|---|
| `.env` | Máquina de desarrollo, al lado del Compose local | No | Credenciales reales de desarrollo, si se necesitan |
| `.env.example` | Repositorio | Sí | Valores ficticios no funcionales y nombres de variables |
| `.env.test.example` | Repositorio | Sí | Valores de prueba ficticios |
| `.env.test` | Máquina de desarrollo | No | Datos sintéticos locales |
| Dockerfile/Compose de ejemplo | Repositorio | Sí | Configuración de desarrollo y credenciales ficticias |
| Dockerfile/YAML/Compose de producción | Ubicación privada de despliegue, fuera del repositorio | No | Referencias a archivos privados o secretos del entorno, nunca valores en el archivo versionado |

La lista de exclusión está en [`.gitignore`](../../.gitignore). El Compose de ejemplo usa la plantilla local `.env`. Las plantillas muestran el formato de variables y ayudan a construir un despliegue autoalojado. Sus contraseñas, claves, tokens, IDs de cliente y dominios son deliberadamente inválidos. `pnpm keys:generate` crea la primera clave local directamente en `.env`; `pnpm keys:add` añade otra sin activarla ni imprimirla. No se debe sustituir el marcador de la plantilla por una clave real.

Compose inicia Mailpit solo para desarrollo y enlaza su SMTP y su bandeja web a `127.0.0.1`. La configuración de SMTP real y el envío externo se concretarán fuera del Compose de ejemplo antes del despliegue.

## Reglas para desarrollo y pruebas

- No escribir valores reales en fuentes, scripts, pruebas, comentarios, ejemplos, documentación o mensajes de commit.
- Las pruebas usan secretos ficticios claramente reconocibles. Una fixture jamás lee la credencial privada del desarrollador ni de producción.
- No imprimir el contenido de `.env` ni ejecutar herramientas que vuelquen secretos al terminal. Al mostrar configuración, inspeccionar solo los nombres de variables o usar valores anonimizados.
- No cargar el contenido de `.env` en un ticket, PR, captura o log. Compartir el nombre de una variable y la causa del fallo, con su valor redactado.
- La configuración Docker versionada es únicamente de ejemplo. No insertar credenciales de producción en argumentos de build, variables, etiquetas o capas de imágenes. Los Dockerfiles de producción viven fuera de Git.
- Antes de cada commit revisar `git status --short`, `git diff --cached --name-only` y `git diff --cached`. Comprobar también archivos nuevos, ignorados forzadamente y renombrados.
- Los tokens de sesión, verificación, recuperación e invitación son credenciales: no incluirlos en logs, capturas, analítica, URLs de referencia, métricas ni informes. Los tokens nuevos de invitación van en el fragmento `#token=…`, que el navegador no envía al servidor web; la aplicación debe quitarlo de la barra de direcciones antes de iniciar la verificación. Los logs de proxy/APM deben excluir o redactar rutas antiguas `/invitacion/{token}` y cuerpos de las peticiones de desafío/verificación.
- Los datos de salud cifrados con AES-256-GCM protegen ante la exposición aislada de la base de datos. No constituyen cifrado de extremo a extremo: el proceso de la aplicación los descifra para titulares y destinatarios autorizados, por lo que también hay que proteger el host, `.env`, claves, TLS, procesos de soporte y acceso operativo.

## Si aparece un secreto en Git

Detener el push o la integración. Revocar o rotar la credencial de inmediato, aunque el commit parezca local o se haya borrado el archivo después. Identificar commits, ramas, PR, registros y copias accesibles. Limpiar el historial publicado coordinando la operación con el alojamiento y los colaboradores afectados. Reemplazar el valor por uno ficticio y comprobar el diff antes de reanudar.

## Ejemplos permitidos

- [`.env.example`](../../.env.example) muestra los nombres de variables de una instalación local.
- [`.env.test.example`](../../.env.test.example) muestra la configuración de pruebas ficticia.
- [`compose.example.yaml`](../../compose.example.yaml) y [`Dockerfile.example`](../../Dockerfile.example) son plantillas locales no aptas para producción.
- [`nginx.rehearsal.example.conf`](../../nginx.rehearsal.example.conf) es una plantilla de ensayo local, sin TLS ni dominio/credenciales reales; sus umbrales son didácticos y no se deben trasladar sin revisión.

Las variables declaradas en las plantillas se actualizarán cuando las tareas de arquitectura definan los nombres usados por la aplicación. No copiar en ellas valores obtenidos de una cuenta o servidor.
