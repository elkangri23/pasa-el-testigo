# Ficha del entorno representativo T32

**Estado:** pendiente de completar y aprobar por la persona responsable de la instancia. Esta ficha no autoriza un despliegue ni declara capacidad de producción.

Rellenar antes de medir. Registrar planes y límites, nunca credenciales, direcciones privadas, nombres de host sensibles ni archivos de configuración de producción. Guardar la configuración privada fuera de Git y adjuntar solo evidencia agregada y saneada.

## Identificación del ensayo

| Campo | Valor |
|---|---|
| Responsable que declara representatividad | Pendiente |
| Proveedor y plan | Pendiente |
| Región y fecha de revisión | Pendiente |
| Commit o imagen candidata | Pendiente |
| Sistema operativo, kernel y runtime de contenedores | Pendiente |
| Perfil que se ejecuta | Perfil normal 60/15/10/10/5; pico y recuperación según protocolo |
| Número de repetición y estado de caché | Pendiente |

## Recursos y topología

| Componente | Dónde corre | CPU asignada/límite | RAM asignada/límite | Almacenamiento y límite | Versión |
|---|---|---:|---:|---|---|
| Proxy público | Pendiente | Pendiente | Pendiente | No aplica | Pendiente |
| API | Pendiente | Pendiente | Pendiente | Volumen de fotos: pendiente | Pendiente |
| PostgreSQL | Pendiente | Pendiente | Pendiente | Tipo, capacidad e IOPS: pendiente | Pendiente |
| Generador de carga | Pendiente | Pendiente | Pendiente | No aplica | Node/runner: pendiente |
| Correo de ensayo | Pendiente | Pendiente | Pendiente | No aplica | Pendiente |

| Parámetro | Valor |
|---|---|
| ¿API y PostgreSQL comparten host? | Pendiente |
| ¿Generador corre fuera de la instancia medida? | Pendiente |
| Camino de red y terminación TLS | Pendiente |
| RTT observado entre generador y borde | Pendiente |
| Máximo de conexiones de PostgreSQL y pool de API | Pendiente |
| Cuotas antiabuso activas y origen de IP confiable | Pendiente |
| Política de logs y retención del proveedor | Pendiente |
| Copias/snapshots automáticos del proveedor y decisión del titular | Pendiente |

## Ejecuciones y evidencia

Completar tres repeticiones con la misma versión, semilla, límites, topología y configuración de proxy. Para cada repetición adjuntar NDJSON por fase, recursos, actividad/esperas PostgreSQL, atribución agregada de llamadas DB y cualquier desviación. Excluir secretos, SQL, valores, correos, cookies, tokens e identificadores personales.

| Repetición | Fecha/hora UTC | Commit | Resultado normal | Resultado pico | Evidencia | Desviación |
|---|---|---|---|---|---|---|
| 1 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| 2 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |
| 3 | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente | Pendiente |

## Dictamen de representatividad

- **¿Representa la topología prevista para abrir la instancia?** Pendiente.
- **Diferencias respecto al plan de producción y por qué son aceptables:** Pendiente.
- **Presupuestos que se compararon y peor p95 por ruta:** Pendiente.
- **Errores, arranques perdidos, saturación y waits atribuidos:** Pendiente.
- **Decisión y fecha de la persona responsable:** Pendiente.
- **Limitaciones y siguiente acción:** Pendiente.

Sin una respuesta afirmativa y justificada de quien opera la instancia, los resultados se clasifican como exploratorios y T32-02 permanece abierta.
