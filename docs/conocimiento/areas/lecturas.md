# Área: Lecturas

**Estado:** en trabajo.

## Qué hace
Lectura de demanda (`lectura.html`) y residencial (`lectura-residencial.html`): importación de órdenes desde PDF (lector v4), captura de lecturas, mapa de la ruta y ruta de campo unificada. Ingreso manual como respaldo.

## Archivos
En uso: `lectura.html`, `lectura-residencial.html`, `lectura.js` (1.558 líneas en `ed7daff`), `lectura-ux.js`, `lectura-pdf-v4.js`, `lectura-map.js`, `field-route.js`, `lectura.css`.
Sin uso: `lectura-pdf.js`, `lectura-pdf-v2.js`, `lectura-pdf-v3.js`, `lectura-pdf-hotfix.js`, `lectura-residential-flow.js`, `lectura-residencial.css`.

## Formatos y validación
Ver [../formatos-pdf/](../formatos-pdf/). Validación: `validation/reading-pdf/` (51 casos).

## Pruebas
`lmr0475-generacion`, `lmr0050-demand`, `reading-pdf-validation`, `residential-import`, `residential-reading-entry`, `field-route`, `field-route-integration`.

## Reglas
- `501` = medidor no accesible; no es una lectura.
- Contrato es opcional en LMR0050; MED + Medidor son obligatorios.
- Todo cambio en el lector se valida con `validation/reading-pdf`.
- Si el lector bloquea en jornada: "Ingresar lista manualmente".
- `markCurrentReading` (`lectura.js:336`), `markCurrentVisit` (`lectura-ux.js:169`) y `editSavedReading` (`lectura-ux.js:263`) son puntos de captura de M10 (líneas en `ed7daff`). Después del PR #70 siguen llamando a `captureTransition` (`lectura-ux.js:198`, `lectura-ux.js:276`).
- Los ejemplos (placeholders) de `lectura.html:110` y `lectura-residencial.html:112` traen pares localización/medidor con forma real y sin marca de ficticios (#65).

## Historial
- 2026-11-23: [incidente LMR0050 con Contrato vacío](../incidentes/2026-11-23-lmr0050-contrato-vacio.md), resuelto en PR #56.
- 2026-11-30: [incidente: Residencial no cargaba un lote con una hoja LMR0475](../incidentes/2026-11-30-residencial-lote-con-lmr0475.md). Se agrega el lector [LMR0475](../formatos-pdf/lmr0475.md) y la carga parcial por archivo en Residencial.

## Pendientes
- Alta: probar LMR0475 en el teléfono con una hoja real (pendiente desde 2026-11-30).
- Media: la prueba de respaldo de los campos `medidorGeneracion` y `lecturaGeneracion` está en el PR #72.
- Media: agregar casos LMR0475 al generador de `validation/reading-pdf`.
- Media: caso de Contrato vacío en el generador de `validation/reading-pdf`.
- Media: archivar los lectores PDF sin uso.
- Baja: partir `lectura.js` en módulos.
