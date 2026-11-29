# Pasa el Testigo — especificación para implementación

**Versión:** 1.2 (reglas de acceso y gestión aprobadas)  
**Fecha:** 29 de noviembre de 2026  
**Autor:** Kangri23  
**Nombre del producto:** Pasa el Testigo (provisional)  
**Licencia prevista:** MIT

> Este documento reúne los acuerdos de producto y los requisitos para implementar la primera versión. Los puntos pendientes de implementación y la revisión antes de publicar se indican al final. No constituye una certificación legal ni de seguridad.

## 1. Qué es

Pasa el Testigo ayuda a preparar un relevo temporal de responsabilidades. Una persona crea fichas reutilizables sobre personas, mascotas, espacios, vehículos, plantas u objetos; selecciona qué información necesita cada destinatario; establece fechas de inicio y fin; y comparte un enlace individual.

El destinatario abre el enlace en el navegador, verifica su correo y consulta las instrucciones sin crear cuenta ni instalar la app. Puede confirmar que ha recibido el relevo. La app no registra si leyó cada instrucción ni si hizo las tareas. Si necesita hablar con quien creó el relevo, lo hace por llamada, mensaje u otro medio habitual, fuera de la app.

**Propuesta de valor:** dejar instrucciones claras para quien se hace cargo, compartir solo lo necesario y confirmar la recepción.

**Texto propuesto para la landing**
- Título: “Deja instrucciones claras para quien se hace cargo.”
- Descripción: “Organiza lo importante en una ficha, comparte solo lo necesario y confirma que el relevo se ha recibido. Para personas, mascotas, casas, plantas, vehículos y más.”
- Acciones: “Preparar mi primer relevo” y “Abrir un enlace recibido”.

## 2. Público, modelo y alcance

**Primera versión:** familias y uso personal. La instancia oficial será gratuita e ilimitada para uso normal, con un único plan personal, sin pagos, suscripciones, publicidad ni venta de datos. Repositorio público, autoalojado por Kangri23 en su VPS.

**Escenarios principales:** apoyo a una persona mayor; custodia compartida e intercambio de pertenencias de niños; cuidado de mascotas; cuidado de casas, locales y plantas; préstamo de vehículos y objetos.

**Más adelante:** profesionales y organizaciones (cuidadores, residencias de animales, empresas de servicios) y una app Android nativa en Kotlin que use la misma API.

**Fuera de alcance inicial:** funciones para organizaciones, pagos, chat interno, seguimiento de tareas, adjuntos/documentos, cuentas para destinatarios, SMS, app Android y uso offline de información sensible.

## 3. Conceptos y roles

### Conceptos

- **Ficha:** perfil reutilizable de un elemento que necesita cuidados, acceso o instrucciones.
- **Relevo:** conjunto temporal de fichas, instrucciones, fechas, destinatarios y permisos.
- **Versión compartida:** copia de los campos seleccionados para ese destinatario y relevo. Cambios en la ficha base no alteran silenciosamente relevos ya compartidos.

Un relevo puede contener varias fichas. Una actualización de relevo activo se aplica expresamente. La persona destinataria ve solo lo asignado a su invitación.

### Roles

| Rol | Alcance |
|---|---|
| Creador | Gestiona fichas y relevos, destinatarios, permisos, vigencia y confirmaciones de recepción. |
| Colaborador | Por ficha asignada recibe «Puede consultar» o «Puede editar». La edición se aplica a la ficha reutilizable. Solo el creador publica cambios en relevos activos, invita a destinatarios o retira accesos. |
| Destinatario | Consulta temporalmente la información asignada, confirma recepción y usa los contactos compartidos; no edita la ficha original ni informa del progreso de tareas. |
| Profesional/organización | Futuro. |

El creador necesita cuenta. Cada destinatario tiene enlace y permiso independientes ligados a su correo. No ve los datos, confirmaciones ni comunicaciones de otros destinatarios.

## 4. Formularios, campos y resúmenes por tipo

Al crear una ficha, la primera pregunta es **«¿De qué se va a hacer cargo la otra persona?»**. Se elige la categoría y, cuando corresponde, el subtipo. La pantalla siguiente solo pide el nombre visible. Elegir «Persona mayor», por ejemplo, ya establece el subtipo. Guardar la ficha y preparar un relevo son operaciones distintas: las fechas y los destinatarios se piden al preparar el relevo.

Las tablas describen los campos que debe soportar cada formulario. Las agrupaciones, etiquetas exactas, ejemplos y descripciones intermedias de las escalas son una propuesta de implementación de lo acordado. Todos los bloques posteriores a la identificación son opcionales. Un bloque repetible permite añadir otra entrada sin obligar a rellenar filas vacías.

### Reglas comunes de presentación y almacenamiento

| Elemento | Comportamiento |
|---|---|
| Nombre visible | Texto breve obligatorio. Usar el nombre familiar que permita reconocer a la persona, animal, espacio u objeto. |
| Foto | Opcional en los campos previstos. JPEG, PNG o WebP, máximo 5 MB por foto. Reducir tamaño cuando proceda y eliminar metadatos de ubicación. Comprobar formato y tamaño también en el servidor. |
| Instrucción | Texto con acción concreta. Admite hora, franja o pauta si corresponde. Puede marcarse como importante. |
| Contacto | Nombre o descripción, relación o función, teléfono y/o correo según lo necesario. Dirección y horario si son útiles. El creador elige los datos que comparte por destinatario. |
| Información desconocida | Campo vacío significa que no se ha facilitado. En datos críticos permitir declarar «No lo sé» o «Ninguna conocida» cuando tenga sentido. Mostrar esa respuesta explícita solo si está seleccionada para ese destinatario. |
| Ubicación | Descripción comprensible, por ejemplo «armario alto de la cocina». Dirección exacta solo cuando sea útil. |
| Datos sensibles | La persona que prepara el relevo selecciona expresamente qué secciones sensibles comparte. Una ficha relacionada o una fotografía tampoco da acceso por sí sola. |
| Resumen | Primero instrucciones urgentes y contacto importante, después lo que hay que saber en ese relevo. Omitir campos vacíos y secciones sin permiso, también en la respuesta de la API. |
| Versión compartida | Incluye fotos y datos seleccionados. La autorización de una foto se comprueba igual que la del resto del contenido. La retirada o el vencimiento impiden volver a consultarla en el servicio. |

### 4.1 Persona adulta

| Bloque | Campos y comportamiento |
|---|---|
| Identificación | Nombre visible, nombre por el que prefiere que la llamen y foto opcional. |
| Día a día | Rutina o actividad, momento del día y explicación breve. Entradas repetibles. |
| Apoyos | En qué necesita ayuda, cómo prefiere recibirla, ayuda técnica que utiliza y dónde encontrarla si procede. |
| Comunicación | Forma preferida de comunicarse e indicaciones prácticas para entenderse. |
| Salud | Bloque opcional y privado por defecto. Alergias relevantes, instrucciones facilitadas por la persona responsable y pauta de medicación ya indicada si hace falta transmitirla. Registrar qué hacer, cuándo y a quién consultar. La aplicación reproduce las indicaciones introducidas. |
| Contacto y urgencias | Persona de referencia, datos de contacto seleccionados y qué hacer ante la situación descrita por quien prepara la ficha. |

**Resumen:** nombre preferido, instrucción urgente si existe, siguiente rutina aplicable, ayuda concreta y contacto. La persona adulta puede tener una ficha útil con su nombre y una única instrucción.

### 4.2 Persona mayor

Formulario propio con identificación, rutinas, salud opcional y contactos como en la ficha adulta. Añade tres controles independientes y una nota por control. La pregunta se refiere a cómo se desenvuelve habitualmente **con las ayudas que ya utiliza**. Mostrar el significado junto al número al elegirlo y en el resumen compartido.

| Nivel | Movilidad | Visión | Audición |
|---|---|---|---|
| 1 | Se desplaza por sí misma, también si usa bastón o andador. | Se orienta y reconoce lo que necesita por sí misma, también con gafas. | Sigue conversaciones por sí misma, también con audífono. |
| 2 | Suele desplazarse sola y necesita ayuda puntual en situaciones concretas. | Necesita ayuda puntual con detalles pequeños o poca luz. | Necesita alguna repetición, por ejemplo cuando hay ruido. |
| 3 | Necesita apoyo en determinados desplazamientos habituales. | Necesita ayuda frecuente para algunas actividades, por ejemplo leer etiquetas. | En algunas conversaciones habituales necesita que le hablen de frente, repitan o escriban. |
| 4 | Necesita acompañamiento en la mayoría de los desplazamientos, aunque hace algunos sin apoyo. | Necesita que otra persona le ayude a localizar objetos u orientarse en muchas situaciones cotidianas. | Necesita apoyo de otra persona para seguir buena parte de las conversaciones cotidianas. |
| 5 | Necesita ayuda personal en casi todos sus desplazamientos o cambios de posición. | Depende del apoyo de otra persona en casi todas las actividades cotidianas que requieren visión. | Necesita apoyo personal en casi todas las situaciones en las que se transmite información oral. |

Ofrecer también **«No lo sé / no evaluado»** y **«No aplica»**. No preseleccionar ningún nivel. La nota da contexto práctico, por ejemplo «Usa el andador sola en casa; acompáñala en la escalera». No sumar los valores ni inferir diagnósticos. La ficha admite además el nombre de la ayuda técnica, su ubicación, las rutinas y el contacto relevante.

**Resumen:** instrucción prioritaria, apoyos compartidos con su descripción y nota, siguiente rutina y contacto. Una dimensión sin respuesta se omite.

### 4.3 Niño o niña y relevo entre hogares

| Bloque | Campos y alcance |
|---|---|
| Identificación | Nombre visible, nombre preferido y foto opcional. |
| Rutinas | Actividad, horario o franja, qué conviene saber y material necesario. |
| Colegio y actividades | Nombre del centro o actividad, ubicación si hace falta, horario e indicaciones de entrega o recogida. |
| Contactos autorizados | Nombre, relación, para qué se puede contactar con esa persona y datos de contacto compartidos. |
| Salud | Indicaciones relevantes para el periodo, alergias o pautas facilitadas por la persona responsable. Selección explícita por destinatario. |
| Intercambio entre hogares | En el relevo concreto, lista de pertenencias y nota del intercambio. Por elemento, indicar qué lleva, qué vuelve, qué se queda y dónde, o qué se ha olvidado. No convertir esta lista en tareas que deba marcar el destinatario. |

**Ejemplo de resumen:** «En la mochila van las gafas. El abrigo azul se queda en casa de papá. Falta el cuaderno de música». Estas notas corresponden al intercambio actual. La siguiente entrega puede tener una lista distinta sin modificar los datos habituales del niño.

### 4.4 Mascota

| Bloque | Campos |
|---|---|
| Identificación | Nombre, especie, raza y foto opcionales. |
| Alimentación | Comida, cantidad por toma, unidad, horario o frecuencia, preparación si hace falta y dónde está guardada. Repetir si las tomas son distintas. |
| Paseos y actividad | Actividad, hora o franja, duración si procede e indicación especial. |
| Comportamiento | Hábitos, situaciones que conviene evitar y cómo actuar según quien la cuida habitualmente. |
| Sus cosas | Objeto y lugar, por ejemplo correa, transportín, comedero o pienso. |
| Cuidados | Alergias conocidas, instrucciones especiales, medicación indicada por la persona responsable y qué hacer si ocurre algo. |
| Contactos | Responsable habitual, veterinario de confianza y veterinario alternativo cercano. Para cada clínica, nombre, teléfono, dirección y horario si se conocen. No exigir que se rellenen ambos veterinarios. |

**Resumen de Lilo:** mostrar primero cualquier instrucción urgente compartida; después, qué come en la siguiente toma y cuánto, cuándo sale, dónde está la correa y a qué veterinario llamar.

### 4.5 Plantas y jardín

| Bloque | Campos |
|---|---|
| Identificación | Nombre visible de la planta o zona; especie y foto opcionales. |
| Ubicación | Espacio y habitación o ubicación libre, por ejemplo «balcón, maceta de la izquierda». |
| Cuidados repetibles | Planta afectada, acción (regar, podar, abonar u otra), cantidad con unidad o duración, día, frecuencia o franja. |
| Condiciones | Luz o ubicación especial, precauciones y dónde encontrar regadera, abono o herramientas. |
| Grupo | Una zona puede agrupar varias plantas; conservar por planta las diferencias de frecuencia, cantidad o precauciones. |

**Resumen:** qué planta o grupo, dónde está y qué cuidado corresponde, con cantidad y momento. Si dos plantas del balcón necesitan cantidades distintas, mostrarlas por separado.

### 4.6 Vivienda

| Bloque | Campos |
|---|---|
| Identificación | Nombre de la vivienda; foto, dirección e indicaciones de llegada opcionales. |
| Acceso | Entrada que se usa, recogida y devolución de llaves, instrucciones de alarma. Los códigos se seleccionan expresamente al compartir. |
| Habitaciones o zonas | Nombre de la zona, instrucciones, restricciones y ubicación de cosas útiles. Se puede crear una vivienda sin dividirla en habitaciones. |
| Funcionamiento | Instrucciones domésticas generales o por habitación, qué hacer ante una incidencia y a quién llamar. |
| Fichas vinculadas | Asociar plantas o mascotas a la vivienda o a una zona. Elegir de forma independiente si se comparten sus instrucciones. |

**Resumen:** cómo entrar durante ese relevo, instrucción principal, zonas relevantes y contacto. Si solo se encarga regar el balcón, la vista previa debe permitir comprobar que las instrucciones de las demás habitaciones quedan fuera.

### 4.7 Local

| Bloque | Campos |
|---|---|
| Identificación y llegada | Nombre del local, dirección e indicaciones necesarias. |
| Apertura y cierre | Instrucciones diferenciadas para abrir y para cerrar, llaves y alarma si corresponde. |
| Zonas y permisos | Nombre de zona, acceso permitido, restricciones concretas. |
| Equipos | Equipo, ubicación, instrucciones pertinentes y precauciones. |
| Incidencias | Qué hacer en la situación indicada y contacto de referencia. |

**Resumen:** instrucciones de apertura o cierre según el encargo, zonas autorizadas, equipo necesario y contacto. La plantilla puede usarse desde una cuenta personal.

### 4.8 Vehículo

**Primera pregunta del relevo:** «¿La otra persona va a conducirlo o solo a custodiarlo?». La elección determina qué bloques tiene sentido mostrar para ese préstamo.

| Bloque | Campos | Cuándo |
|---|---|---|
| Identificación | Nombre visible y tipo; marca, modelo, matrícula y foto opcionales. | Ambos usos |
| Recogida | Lugar y momento, dónde están las llaves y cómo recoger el vehículo. | Ambos |
| Devolución | Lugar y momento acordados, dónde dejar las llaves e instrucciones particulares. | Ambos |
| Estado en la entrega | Nota descriptiva, kilometraje y fotos opcionales en los campos previstos. | Si aporta información útil |
| Accesorios | Qué se entrega con el vehículo y dónde está. | Ambos |
| Custodia | Dónde debe permanecer, restricciones, cuidado necesario y contacto si surge algo. | Custodia |
| Conducción | Indicaciones particulares de manejo, tipo de combustible o carga, instrucciones de repostaje o recarga. | Conducción |
| Documentación a bordo | Por elemento —permiso de circulación, documentación de ITV y documentación del seguro si se deja— indicar si está en el vehículo y dónde. Distinguir «No lo sé» de una respuesta afirmativa. | Solo conducción |
| Asistencia | Contacto de la persona propietaria y, si se comparte, teléfono del seguro o asistencia. | Según el encargo |

**Resumen de conducción:** recogida, llaves, particularidades del vehículo, ubicación de la documentación indicada, asistencia y devolución. **Resumen de custodia:** lugar, llaves, cuidados y contacto. La app no verifica la vigencia de los documentos ni solicita imágenes de ellos.

### 4.9 Objeto o equipo

| Bloque | Campos |
|---|---|
| Identificación | Nombre visible y foto opcional. |
| Componentes | Lista de elementos o accesorios que se entregan juntos. |
| Uso | Cómo utilizarlo, precauciones, restricciones e instrucciones especiales. |
| Entrega y devolución | Lugar, momento, estado descrito y foto opcional. En un préstamo concreto, esas condiciones pertenecen al relevo. |
| Incidencias | Qué hacer y a quién contactar. |

**Resumen:** qué se presta y con qué piezas, precaución principal, instrucciones de uso y condiciones de devolución.

### 4.10 Otro

| Bloque | Campos |
|---|---|
| Identificación | Título obligatorio; foto y descripción opcionales. |
| Encargo | Instrucciones, lista informativa, día, franja o pauta si aplica. |
| Contexto | Ubicación, precauciones, contactos y nota específica para el relevo. |

**Resumen:** título, instrucción principal y únicamente los bloques con contenido compartido. Una lista sirve de referencia visual; el receptor no marca elementos como realizados.


## 5. Crear y gestionar relevos

### Flujo del creador

1. Elegir o crear una o más fichas.
2. Definir inicio y fin; todo relevo termina en una fecha y hora.
3. Añadir destinatario por nombre y correo.
4. Elegir por persona las fichas y secciones que puede consultar.
5. Añadir instrucciones o notas propias de ese relevo sin alterar la ficha reutilizable.
6. Revisar una vista previa individual exacta.
7. Enviar enlace individual por correo y permitir copiarlo o compartirlo con opciones del dispositivo.
8. Consultar confirmaciones de recepción, ampliar o revocar acceso.

### Fechas y repetición

Se admiten relevos puntuales y repetidos: diario, días seleccionados, semanal o cada dos semanas, con fecha final. Cada ocurrencia conserva sus instrucciones. Para cambios se elige “esta” o “esta y las futuras”; las excepciones complejas quedan para más adelante. El creador puede ampliar el relevo antes de su fin. Al vencer se cierra el acceso automáticamente.

### Cambios importantes

Durante un relevo activo, cambios de medicación, alergias, contactos de emergencia o instrucciones de acceso, y cualquier campo que el creador marque como importante, generan aviso al destinatario. Este ve qué cambió y confirma la nueva versión. La confirmación anterior se conserva pero no sustituye la nueva.

### Retirada

El creador puede retirar el acceso en cualquier momento. Se invalida inmediatamente y el destinatario recibe un aviso breve sin datos sensibles.

### Acceso anticipado y datos de entrada

Al verificar el correo de la invitación, el destinatario ya puede consultar las instrucciones y confirmar la recepción antes de la fecha de inicio. Los códigos de entrada, las claves de alarma y la ubicación de las llaves de viviendas y locales se desbloquean a la hora de inicio. Guardar estos datos en campos identificables y aplicar la condición temporal en el servidor. Antes de esa hora, mostrar «Disponible el viernes a las 16:00». La vista previa del creador permite alternar entre «Antes del inicio» y «Durante el relevo» para cada destinatario.

### Cambiar destinatario

El creador elige «Cambiar destinatario», introduce el correo correcto y revisa las fichas y secciones seleccionadas. Al confirmar, se invalidan la invitación anterior y todas sus sesiones, y se envía una invitación nueva. La nueva persona verifica su propio correo y confirma por separado. La retirada impide futuras consultas en la aplicación. Los demás destinatarios conservan sus accesos.

### Archivar y eliminar fichas

Archivar oculta la ficha de la lista habitual. Se puede recuperar y los relevos preparados siguen disponibles en las condiciones acordadas. Para eliminarla, mostrar antes de confirmar el número de relevos afectados. Al confirmar, borrar la ficha, sus versiones compartidas y sus fotos, también del historial, y retirarla de todos los relevos donde aparecía. En un relevo con varias fichas, las restantes siguen disponibles según los permisos individuales. Si era la única, termina el acceso.

### Zona horaria del relevo

Al crear el relevo, proponer la zona horaria del dispositivo y permitir cambiarla. Guardar la zona del lugar del relevo. Calcular cada repetición según la hora local elegida, también al cambiar entre los horarios de verano e invierno. Si el destinatario está en otra zona, mostrar ambas horas, por ejemplo «Paseo de Lilo: 09:00 en Granada · 08:00 donde estás».


## 6. Experiencia del destinatario

1. Recibe un correo con enlace único.
2. Abre la web y verifica el correo asociado al enlace con un código temporal; no crea cuenta ni instala app.
3. Consulta resumen del relevo y los detalles autorizados.
4. Puede llamar o escribir usando los datos de contacto que el creador seleccionó; la comunicación abre herramientas del dispositivo y ocurre fuera de la app.
5. Puede pulsar “Confirmo que lo he recibido”. Abrir el enlace o leer no registra lectura. Solo el botón registra recepción y fecha.
6. La confirmación no significa aceptación legal ni que haya completado instrucciones.
7. No hay estados de tareas, botón “hecho”, registro de actividad, chat ni preguntas dentro de la app.
8. La sesión en ese navegador dura hasta 7 días sin actividad como máximo; vence antes si termina o se revoca el relevo. Se puede cerrar manualmente.

## 7. Tareas, recordatorios y resumen

Las tareas y listas transmiten instrucciones. El destinatario las lee y actúa o no; no deja un registro de ejecución. Se admiten instrucciones puntuales, ventanas horarias flexibles y pautas repetidas básicas. Recordatorios opcionales para el destinatario, desactivados inicialmente.

Cada tipo de ficha tiene un resumen propio que muestra primero lo importante y solo los campos cumplimentados y compartidos. Instrucciones urgentes y contacto destacado arriba; teléfono accionable en móvil.

### Navegación
- Inicio
- Fichas
- Relevos
- Cuenta

Móvil: barra inferior. Escritorio: navegación lateral. Inicio presenta recordatorios pertinentes, próximos relevos y confirmaciones pendientes; oculta paneles vacíos. Fichas se filtra por tipo. Relevos se organiza en borradores, próximos, activos y completados.

Formularios con guardado automático, progreso claro, secciones opcionales y microcopy sencillo. Avisos cortos y accionables. Sin indicador que exija rellenar toda la ficha. Si falta algo marcado importante, avisar antes de compartir.

## 8. Cuenta, acceso y autenticación

Métodos: correo y contraseña, passkeys, Google Sign-In y TOTP opcional como segundo factor.

El PIN de registro aprobado: 8 dígitos, vence en 10 minutos, máximo 5 intentos; reenviar invalida el anterior. Se verifica el correo antes de continuar y luego se inicia sesión.

Contraseña: mínimo 15 caracteres con letras, un número y un carácter especial, según decisión del proyecto. Permitir frases, espacios, Unicode y gestores; admitir al menos 64 caracteres y rechazar contraseñas comunes o comprometidas. Guardar hashes Argon2id, nunca contraseña recuperable.

Acciones de riesgo —eliminar cuenta, cambiar autenticación sensible, desactivar TOTP, quitar passkey o cerrar otras sesiones— requieren autenticación reciente con un método ya configurado. No se puede retirar el último método sin reemplazarlo. Avisar al correo verificado de cambios de seguridad. Cerrar sesiones invalida sesiones en servidor.

Recuperación de contraseña mediante enlace de un solo uso por correo; no evita MFA activo. Restablecer cierra otras sesiones y notifica al usuario. Al activar TOTP se entregan códigos de recuperación de un solo uso.

## 9. Correo, privacidad y datos

Resend es el proveedor previsto. No incluir datos de salud o contenido de fichas en asuntos/cuerpos de correo. Correo para verificación, invitaciones, cambios importantes, recepción y retirada de acceso. No SMS en v1.

### Principios

- Minimización de datos y selección por destinatario.
- Vista previa exacta antes de compartir.
- Datos de salud opcionales, limitados a instrucciones necesarias y compartidos explícitamente.
- Sin documentos médicos, identificativos o del vehículo; solo fotos en campos previstos.
- No vender datos ni usarlos para publicidad.
- No incluir datos sensibles en correos, logs, analítica ni errores.
- La política debe describir destinatarios y proveedores reales; no prometer “cero cesiones” de forma absoluta, pues se comparte lo elegido con receptores y se usan proveedores necesarios.
- Cookies necesarias solamente al inicio. Sin analítica ni cookies no esenciales. Si se añaden, aceptar y rechazar deben tener igual visibilidad y habrá una forma persistente de cambiar la elección.
- Landing con FAQ, ayuda, política de privacidad y configuración de cookies.

### Protección y cifrado

Cifrado en tránsito, almacenamiento y a nivel de aplicación para campos sensibles antes de guardarlos en base de datos. Claves separadas de la base de datos y del repositorio, con gestión segura y rotación. Autorización en servidor en cada solicitud; enlaces únicos, temporales y revocables; límites de intentos; protección ante abuso y enumeración; sin directorio público.

Registros técnicos mínimos de seguridad/operación durante 90 días, sin contenido de fichas, notas ni salud.

El cifrado de campos protege frente a una extracción aislada de la base de datos, pero no elimina el riesgo de compromiso del servidor o del sistema de claves. La política pública solo describirá controles implementados y verificados.

### Exportación y borrado

Exportación de datos de cuenta y fichas en JSON con fotos, más PDF legible de una ficha o relevo. Cierre ordinario cancelable durante 30 días; se revocan de inmediato enlaces y sesiones. La solicitud RGPD de supresión es independiente de ese periodo. El historial de relevos completados queda para el creador hasta 90 días, salvo las fichas y versiones compartidas que elimine antes; el destinatario pierde acceso al finalizar el relevo. Las fichas reutilizables permanecen hasta borrado o cierre de cuenta.

**Sin copias de seguridad:** decisión explícita. No mostrar aviso dentro de la aplicación. La revisión antes de publicar debe evaluar esta decisión, especialmente porque se admiten datos reales de salud y de menores.

## 10. Accesibilidad y seguridad

Objetivo WCAG 2.2 AA para landing, app y vista del destinatario. Mobile-first y usable en escritorio. Etiquetas visibles, foco claro, teclado, contraste y estados que no dependan solo del color. Lenguaje sencillo, controles previsibles y errores breves, específicos y reparables.

Tomar OWASP Top 10 y ASVS como referencias de seguridad verificables. Proteger intentos automatizados, abuso, acceso no autorizado, enumeración y uso indebido de enlaces. No prometer seguridad absoluta.

## 11. Landing y ayuda

La landing explica qué es, para quién, cómo funciona, ejemplos, privacidad y acceso/registro. Incluye nombre y logo (provisionales), acciones principales, FAQ, ayuda, privacidad, cookies y atribución/licencia del proyecto.

## 12. Arquitectura técnica

- Web responsive: Next.js y TypeScript.
- API: NestJS y TypeScript.
- Base de datos: PostgreSQL.
- API REST versionada bajo /api/v1, documentada con OpenAPI.
- Monorepo pnpm, contratos compartidos.
- Docker Compose para desarrollo y autoalojamiento.
- Resend para correo.
- API-first para futura app Android Kotlin.
- Monolito modular inicial, no microservicios.

Módulos sugeridos: cuentas/autenticación; fichas/plantillas; relevos/invitaciones; permisos/versiones compartidas; fotos; notificaciones; exportación/privacidad; seguridad/eventos.

## 13. Repositorio, licencia y despliegue

Repositorio público con licencia MIT. Cualquiera puede descargar, modificar, alojar y comercializar su propia versión, conservando los avisos de licencia y autoría que correspondan. La instancia oficial será gratuita, sin publicidad ni cobros, alojada por Kangri23 en su VPS. Atribución en licencia/README/créditos, sin requisito de mostrarla dentro de la app.

Nunca subir secretos al repositorio. El .env real se excluye de Git; .env.example contiene solo valores de muestra ficticios y no funcionales. Documentar configuración, Docker Compose, correo, claves y despliegue. Publicar canal de reporte de vulnerabilidades. No incluir credenciales reales en ejemplos.

## 14. Estados del relevo y criterios de aceptación

Estados contemplados: borrador, compartido, pendiente de recepción, recibido, activo, completado, cancelado, vencido y revocado. La confirmación de recepción es independiente de las tareas; no hay seguimiento de su cumplimiento.

La primera versión cumple el alcance funcional cuando:

1. Un creador verifica correo y crea fichas de las categorías acordadas.
2. Los formularios son progresivos, específicos por tipo y no exigen completar campos opcionales.
3. El creador prepara un relevo con fechas, varias fichas y permisos distintos para cada destinatario.
4. La vista previa coincide con lo que recibirá cada persona.
5. El destinatario abre el enlace web, verifica correo y consulta sin cuenta ni instalación.
6. Abrir/leer no registra actividad; solo el botón explícito registra recepción y fecha.
7. No existe seguimiento de tareas, chat ni mensajería interna.
8. Contactos compartidos abren llamada/correo/mensajería fuera de la app.
9. El acceso vence o se revoca inmediatamente según reglas.
10. Cambios importantes requieren aviso y nueva confirmación.
11. Se ocultan secciones vacías y datos sensibles no aparecen en correos ni logs.
12. Landing y app cumplen requisitos de accesibilidad y diseño responsive.
13. La instancia oficial no cobra, no incluye publicidad y no realiza copias.

## 15. Fuera de alcance v1

- Chat interno o consulta dentro de la app.
- Seguimiento de tareas completadas o de lectura.
- Archivos adjuntos/documentos.
- Cuenta de destinatario obligatoria.
- SMS.
- Pagos, anuncios o venta de datos.
- Profesionales/organizaciones.
- App Android nativa.
- Modo offline con datos sensibles.
- Copias de seguridad.

## 16. Pendientes reales

1. Nombre, logo y dominio definitivos; el nombre actual es provisional.
2. Detalles de implementación para gestión de claves, almacenamiento de fotos y seguridad del VPS.
3. Redacción y revisión de privacidad, cookies, ayuda y FAQ según la implementación real.
4. Revisión técnica y legal antes de publicar una instancia que admita datos sensibles.
5. Precisar durante la implementación las transiciones de estados administrativos, límites antiabuso y ajustes finales de campos.

Las categorías, formularios principales, navegación, permisos, experiencia del destinatario, tareas sin seguimiento, y decisiones principales de producto se consideran definidas.

## 17. Riesgo conocido

La decisión acordada es no tener copias de seguridad ni avisos dentro de la app, a la vez que se admiten datos reales de salud y de menores. Puede haber pérdida irreversible de datos y debe evaluarse antes de publicar. No afirmar cumplimiento total del RGPD ni seguridad absoluta sin revisar jurídica y técnicamente la instancia real.

---

**Autoría:** Kangri23  
**Licencia prevista:** MIT  
**Plan oficial:** uso personal, gratuito e ilimitado  
**Instancia oficial:** autoalojada por el autor en su VPS



## 18. Detalles transversales para implementar las pantallas

| Pantalla o acción | Comportamiento esperado |
|---|---|
| Nuevo relevo | Agrupar la preparación en pasos cortos: fichas, periodo, destinatarios, selección individual, instrucciones del periodo y revisión/envío. Permitir volver atrás y conservar el borrador. |
| Vista previa | Mostrar el nombre del destinatario que se está previsualizando. Reutilizar el mismo criterio de selección que aplica el servidor al abrir la invitación. Si una persona ve la alimentación de Lilo y otra también recibe el contacto del veterinario, solo la segunda previsualización incluye ese contacto. |
| Acceso con enlace | El enlace identifica la invitación y el código verifica el correo asignado. Copiar el enlace a otra persona no cambia el correo autorizado. La política de 8 dígitos, 10 minutos y 5 intentos corresponde al registro de cuenta. |
| Recepción | Guardar destinatario, versión y fecha solo por confirmación explícita. Con dos destinatarios pueden coexistir una invitación confirmada y otra pendiente, incluso mientras el relevo está activo. |
| Retirar acceso | Se puede retirar a una persona sin afectar a las demás. El motivo es opcional y privado para quien lo retiró. El receptor ve que el acceso ha terminado. |
| Urgencias | Destacar la instrucción y el contacto compartidos. El botón de llamada abre el teléfono del dispositivo. La aplicación no monitoriza situaciones ni llama automáticamente. |
| Seguridad de cuenta | Pedir autenticación reciente para cambiar correo o contraseña, retirar factores, cerrar otras sesiones o solicitar cierre de cuenta. Verificar TOTP si está activo en el flujo correspondiente; admitir reautenticación por passkey o Google para cuentas sin contraseña. |
| Privacidad | Presentar una primera capa breve con acceso al detalle. Permitir corregir, exportar y eliminar los datos propios. El creador puede eliminar o exportar sus relevos antes de los 90 días. Una copia descargada por el usuario queda fuera del control de revocación del servicio. |
| Prevención de abuso | Ofrecer denuncia, bloqueo y retirada de accesos. Aplicar límites técnicos a envíos y verificaciones incluso con plan personal ilimitado. Tomar OWASP Top 10:2025 y ASVS 5.0 como referencias para la revisión. |

### Microcopy de referencia

- Creación: «¿Cómo llamas a esta mascota?» Ayuda: «Usa el nombre que reconocerá quien vaya a cuidarla».
- Sección opcional: «Añadir alimentación». En el formulario: «¿Cuánto come en cada toma? Incluye la unidad».
- Selección: «Elige lo que podrá ver esta persona». Acción siguiente: «Ver como destinatario».
- Error de foto: «La foto supera los 5 MB. Elige una más pequeña».
- Código caducado: «El código ha caducado. Solicita uno nuevo».
- Recepción: «Confirmo que lo he recibido». Tras pulsarlo: «Recepción confirmada».
- Contacto: «Llamar» o «Enviar correo», según los datos compartidos.

### Comprobaciones con relevos reales de ejemplo

1. Un padre prepara el intercambio de este viernes. La mochila aparece en este relevo. Al crear el del siguiente viernes se conservan las rutinas del niño y se puede preparar otra lista de pertenencias.
2. Una familia comparte instrucciones de movilidad con dos personas, pero solo una necesita la sección de salud. La respuesta del servidor y las fotos disponibles respetan la selección de cada invitación.
3. La ficha del coche incluye información de ITV. Quien solo custodia las llaves recibe el resumen de custodia. Quien va a conducir ve dónde está la documentación seleccionada.
4. Se cambia una instrucción importante de un relevo activo. El creador publica la actualización; el receptor afectado ve el cambio y puede confirmar esa nueva versión. La recepción de la anterior conserva su fecha.
5. Un destinatario abre la ficha, consulta un horario y sale sin confirmar. El creador sigue viendo la recepción pendiente. Si se revoca ese acceso, la sesión recordada tampoco permite recuperar la ficha ni sus fotos.


