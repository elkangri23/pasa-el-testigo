# Acta T31 · Auditoría de producto, privacidad, seguridad y accesibilidad

**Estado:** tarea de auditoría completada. La revisión identifica bloqueos de publicación que se mantienen abiertos en el informe y en T32/T33.

**Entrega funcional:** [PR #57](https://github.com/elkangri23/pasa-el-testigo/pull/57), commit `b7ce1e7`, merge `f40e286`. GitGuardian: correcto, sin secretos detectados.

**Evidencia principal:** [informe de auditoría T31](informe.md), con alcance, método, resultados, trazabilidad A01–A11 y CA01–CA13, hallazgos, responsables y criterios de cierre.

## Resultado

- Se incorporaron cabeceras comunes de seguridad en Next.js y la API, y se ocultó `X-Powered-By`.
- Se añadió un enlace para saltar la navegación repetida y enfocar el contenido principal.
- Los errores de transporte que el navegador exponía en inglés ahora muestran una indicación genérica en español.
- Se ejecutó revisión documental, automatizada y manual limitada. El informe diferencia controles con evidencia parcial, pendientes y bloqueados; no afirma conformidad WCAG/ASVS ni certificación.
- La decisión es **no abrir todavía una instancia pública**. Siguen abiertos los datos reales del responsable y proveedores, la revisión de accesibilidad completa, una revisión de seguridad independiente y la validación del despliegue. El rendimiento corresponde a T32 y la decisión de salida a T33.

## Verificaciones registradas

| Comprobación | Resultado |
|---|---|
| `pnpm build` | Correcto en el commit integrado. |
| `pnpm auth:verify` | Correcto en un Compose sintético aislado; servicios y volumen desechables eliminados al acabar. |
| `pnpm crypto:verify` | Correcto en el mismo entorno sintético. |
| `pnpm calendar:verify` | Correcto. |
| `pnpm audit --prod` | Sin vulnerabilidades conocidas en dependencias de producción durante la revisión. |
| Cabeceras de web y API | Verificadas en respuestas locales sintéticas; sin `X-Powered-By`. |
| Teclado y árbol accesible | Salto al contenido y mensaje offline revisados manualmente en rutas representativas. |
| GitGuardian | Correcto en PR #57. `.env` permaneció ignorado y no se añadió configuración de producción. |

## Pendientes que conserva la auditoría

1. Identificar al responsable, completar avisos de privacidad y derechos, y validar tratamiento de datos sensibles y de menores antes de recibir datos reales.
2. Evaluar proveedor, dominio, TLS/HSTS, firewall, registros, correo y tratamiento/ausencia de copias en el entorno de despliegue (T33).
3. Completar WCAG 2.2 A/AA aplicable con lector de pantalla, ampliación, contraste y recorridos completos.
4. Realizar revisión independiente de seguridad; las pruebas de dependencias e integración no sustituyen SAST, DAST ni pentest.
5. Medir carga, percentiles, errores y recursos según T32.

La tarea T31 se considera completada porque produjo el inventario de evidencia y riesgos exigido, corrigió tres defectos dentro del alcance y dejó criterios de cierre asignados. **La finalización de la auditoría no equivale a autorización para publicar.**
