# Área: Cortes y reconexiones

**Estado:** atención: el ingreso por texto puede borrar resultados (#77) y el importador rechaza órdenes repetidas entre páginas (#37).

## Qué hace
Pantalla `index.html`: carga órdenes de corte desde PDF con pdf.js, revisión del lote, orden manual de paradas, códigos de resultado, sellos, liquidación de cortes, compartir orden, botón a Telegram con la localización y optimizador de ruta local.

## Archivos
`index.html`, `app.js` (2.118 líneas en `ed7daff`), `style.css`, `cuts-manual-order.js`, `cuts-liquidation.js`, `order-share.js`, `telegram-fix.js`, `route-optimizer.js`.

## Datos
`cnfl_work_orders` (clave principal de órdenes), `cnfl_order_history_v1`, `cnfl_manual_route_v1`, `cnfl_geocache`, `cnfl_pdf_batch_stale`; IndexedDB vía `data-store.js`.

## Pruebas
`cuts-liquidation`, `cuts-pdf-review`, `cuts-manual-order`, `cuts-memory`, `order-share`. La del ingreso por texto (`cuts-raw-text`) está propuesta en el PR #78.

## Reglas
- Sello rojo = corte o servicio liquidado; 04 = corte exitoso; 0502 = notificado.
- `app.js` concentra mucho: cambios quirúrgicos y con prueba.
- `setOrderStatus` (`app.js:830` en `ed7daff`) es punto de captura de M10 (decisión 0004). Desde la etapa 2a también emite `cnfl-progress` para la tarjeta de cierre.

- Carga por PDF: `handlePdfUpload` (`app.js:1423`) compara el texto con la tabla, valida, abre una revisión y al confirmar conserva los resultados (`confirmCutsPdfImport`, `app.js:1386`; `mergeCnflFieldProgress`).
- Ingreso por texto: `processRawOrders` (`app.js:1662`) no tiene revisión ni conserva resultados. Hasta fusionar el PR #78, un texto rechazado reemplaza la jornada en memoria: recargar la página antes de marcar otra orden.

## Pendientes
- Alta: #77, «Procesar Texto» reemplaza la jornada antes de validar (`app.js:1677`, en `ed7daff`). Arreglo propuesto en el PR #78. Que un texto válido conserve los resultados espera decisión.
- Alta: #37, un STR5080 con una orden repetida entre páginas se rechaza completo (`mergeCnflPdfParsers`, `app.js:1271`; `validateCnflOrders`, `app.js:973`). Reproducido con datos ficticios en la auditoría 2026-W51.
- Idea · baja: partir `app.js` por responsabilidades.
