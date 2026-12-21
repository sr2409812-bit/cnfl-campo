# Área: Notificaciones

**Estado:** atención: posibles datos reales en `notification-stops.js` (#65). Sin pruebas propias.

## Qué hace
`notificaciones.html`: lista de notificaciones a entregar, su estado y sus paradas para el mapa general.

## Archivos
`notificaciones.html` (con lógica embebida), `notification-stops.js`, `field-route.js` (compartido con Lecturas).

## Datos
`cnfl_notificaciones_20261019_v2`; historial diario `cnfl_notification_daily_history_v1` (`journey.js`, `prepareNotifications`).

## Pruebas
Ninguna propia. Se ejercitan indirectamente en `mapa-data`, `operational-hooks`, `field-route-integration` y `journey`.

## Reglas
- `markDone` (`notificaciones.html:207`) y `undoLastVisit` (`notificaciones.html:226`) son puntos de captura de M10 (líneas en `ed7daff`).
- `notification-stops.js` define las paradas por defecto (`DEFAULT_STOPS`, `notificaciones.html:78`), que también leen `mapa-data.js:35` y `campo-shell.js:118`. Trae 16 pares localización + coordenadas sin marca de ficticios: ver #65 antes de tocarlo.
- Antes de cambiar su lógica, crear pruebas propias.

## Pendientes
- Baja: crear pruebas de notificaciones.
- Alta: decidir #65 (¿datos reales en `notification-stops.js`?).
