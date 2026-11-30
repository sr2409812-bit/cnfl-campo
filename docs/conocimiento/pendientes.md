# Pendientes y deuda técnica

Estado en `main` @ `729a129` (2026-11-29, auditoría 2026-W48). Los issues con la etiqueta `auditoria` son el registro vivo; esta lista es la foto consolidada.

## Alta
- **Notificaciones:** `notification-stops.js` publica 16 pares localización + coordenadas con forma de datos reales, sin marca de ficticios (#65). Esperando la decisión del propietario.
- **Base:** `sw.js` precarga archivos que ninguna página usa: `lectura-pdf.js`, `-v2`, `-v3`, `-hotfix`, `lectura-residential-flow.js`, `hoy.css` y `hoy.js`, más `hoy.html`, que solo redirige. Toca el service worker: necesita aprobación.
- **Datos:** prueba destructiva de persistencia en un teléfono real (capa 6 de M10).
- **M10:** capas 0, 1, 2 y 4 en `main` (#58, #59, #60) y etapa 1 del rediseño (#61). Capa 3 diferida (decisión 0008). Siguiente: corregir el corte de las 06:00 (ver «Media») → capa 5 (panel «Mis tiempos») → capa 6 (prueba en el teléfono).
- **Rediseño:** etapa 2a en `main` (#63). Etapa 2b (Waze y Maps sin señal) en el PR #64, listo para revisión; falta la prueba en el teléfono.

## Media
- **M10 (antes de la capa 5):** el motor de estadísticas (`operational-stats.js`, `summarizeJourney`) filtra por día operativo (`operational-stats.js:130-131`) antes de resolver las correcciones. Si una jornada cruza las 06:00 y se reabre o deshace una orden del día anterior, el resumen de ese día la sigue contando y el del día siguiente reporta `orphan_correction`. Hallazgo de Codex en el PR #59, verificado y todavía vigente el 2026-11-29. Solo afecta con la medición encendida.
- **Lecturas:** agregar el caso de Contrato vacío al generador de `validation/reading-pdf`.
- **Lecturas:** archivar los lectores PDF sin uso.
- **Base:** revisar `lectura-residencial.css` y `resolved_cache.json` (sin uso).
- **Mapa:** decidir el servicio de rutas que reemplace al OSRM público.

## Baja
- **Flujos:** 47 ramas con su PR ya fusionado siguen en el remoto. Borrarlas lo decide el propietario.
- **Flujos:** el PR #33 lleva sin actividad desde el 2026-11-01. #55 (M10-008) quedó superado por la decisión 0007. Propuesta: cerrarlos.
- **Base:** ordenar el repo en carpetas, después de la limpieza.
- **Cortes:** partir `app.js` (2.118 líneas).
- **Lecturas:** partir `lectura.js` (1.553 líneas).
- **Notificaciones:** pruebas propias.
- **Ideas:** decidir qué hacer con `hoy.html` (hoy solo redirige al último módulo).

## En revisión (PR en borrador de la auditoría 2026-W48)
- PR #66: guardia de coherencia entre las páginas y la precarga del service worker (solo prueba).
- PR #67: respaldo y restauración de `cnfl_journeys_v1` con los campos de cierre de la etapa 2a (solo prueba).

## Resuelto
- 2026-11-25: `data-store.js`, `campo-shell.*`, `lectura.css` y `journey.*` se cargan con un solo `?v=` en todas las páginas (#62, PR #63). Verificado por la auditoría 2026-W48.

## 2026-11-24
- El propietario **envió** el correo de consulta a TI de CNFL: geolocalización SIGEL → GPS automático, sesiones y acceso, datos y respaldo, hospedaje. Compartir la base de referencia con el grupo queda en espera de la respuesta. (Los nombres de los destinatarios están en la base privada.)
- Rediseño aprobado por etapas, conservando la estética actual. La etapa 1 se fusionó en el PR #61 (cronómetro junto a la orden actual). Siguientes: barra de navegación y pantalla de la orden; luego «Mis tiempos» (capa 5, después de corregir las correcciones que cruzan las 06:00).
