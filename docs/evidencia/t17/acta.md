# Acta de verificación · T17

**Resultado.** Plantas, vivienda y local están disponibles en la API y los formularios web. Aceptación de API comprobada con datos sintéticos el 30 de noviembre de 2026, rama `feat/t17-plantas-espacios`.

## Criterios observados

| Criterio | Resultado |
|---|---|
| Plantas y cuidados por separado | Pasa. Se guardan dos plantas con ubicación y cantidades/frecuencias distintas; el cuidado conserva sus datos. |
| Seleccionar una zona | Pasa. La vista antes y durante contiene solo «Balcón»; la zona «Dormitorio» no aparece. El selector usa ID estable por zona. |
| Vínculos no delegan acceso | Pasa. Vivienda acepta ficha propia activa de planta; rechaza ficha infantil. `linkedCards` no se ofrece en el selector ni se devuelve en la proyección. |
| Acceso bloqueado por horario | Pasa. El código no está en `before`, se informa como retenido y aparece en `during` después del inicio. |
| Local | Pasa. Se conservan instrucciones de apertura/cierre y equipo con precauciones. |
| Migración y compatibilidad | Pasa. Migración 0017 amplía los subtipos permitidos; suite integral sigue verificando cuentas, colaboración, fichas anteriores, fotos, publicación y revocación. |

## Verificaciones ejecutadas

| Comando | Resultado |
|---|---|
| `pnpm build` | Pasa; contratos, web (compilación, tipos y páginas) y API compilan en producción. |
| `docker compose -f compose.example.yaml up --build -d api` | Pasa; PostgreSQL, Mailpit y API arrancan; API ejecuta migraciones hasta 0017. |
| `pnpm auth:verify` | Pasa; termina con código 0 e incluye `verifySpaceCards` junto a los recorridos integrales previos. |
| `git diff --check` | Pasa; sin errores de espacios en el diff. |

La interfaz web quedó cubierta por compilación de producción; no se hizo una sesión manual en navegador. Los recorridos de ficha, selección, preview y filtro horario se ejecutaron contra la API real del Compose local. Datos y destinatarios usan valores sintéticos `example.invalid`.
