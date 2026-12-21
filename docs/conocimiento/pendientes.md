# Pendientes y deuda técnica

Estado en `main` @ `ed7daff` (revisado otra vez el 2026-12-20, auditoría 2026-W51; sin commits nuevos desde W49). Los issues con la etiqueta `auditoria` son el registro vivo; esta lista es la foto consolidada.

## Alta
- **Cortes:** «Procesar Texto» reemplaza la jornada en memoria antes de validar (`app.js:1677`). Si el texto se rechaza y después se marca una orden, se pierden los resultados guardados (#77). Arreglo en el PR #78. Mientras tanto: recargar la página después de un rechazo.
- **Cortes:** un PDF STR5080 con una orden repetida entre páginas se rechaza completo (#37, abierto desde el 2026-11-09). Falta la autorización para el arreglo.
- **Notificaciones:** `notification-stops.js` publica 16 pares localización + coordenadas con forma de datos reales, sin marca de ficticios (#65). Esperando la decisión del propietario desde el 2026-11-30 (21 días al 2026-12-20).
- **Lecturas:** probar el lector LMR0475 (PR #70, en `main`) en el teléfono con una hoja real.
- **Base:** `sw.js` precarga archivos que ninguna página usa: `lectura-pdf.js`, `-v2`, `-v3`, `-hotfix`, `lectura-residential-flow.js`, `hoy.css` y `hoy.js`, más `hoy.html`, que solo redirige. Toca el service worker: necesita aprobación.
- **Datos:** prueba destructiva de persistencia en un teléfono real (capa 6 de M10).
- **M10:** capas 0, 1, 2 y 4 en `main` (#58, #59, #60) y etapa 1 del rediseño (#61). Capa 3 diferida (decisión 0008). Capa 5 («Mi panel y Mis tiempos») en el PR #71, listo para revisión. Siguiente: capa 6 (prueba en el teléfono) antes de usar la medición en una jornada larga.

## Media
- **M10:** el motor de estadísticas (`operational-stats.js`, `summarizeJourney`) filtra por día operativo (`operational-stats.js:130-131`) antes de resolver las correcciones. Si una jornada cruza las 06:00 y se reabre o deshace una orden del día anterior, el resumen de ese día la sigue contando y el del día siguiente reporta `orphan_correction` (`operational-stats.js:182`). Hallazgo de Codex en el PR #59, verificado y todavía vigente en `ed7daff`. Solo afecta con la medición encendida. El panel de la capa 5 (PR #71) no usa `summarizeJourney`.
- **Flujos:** el PR de conocimiento de la auditoría 2026-W51 y el PR #71 (capa 5) chocan en `areas/ideas-y-futuro.md` y `arquitectura.md` si se fusionan los dos (`git merge-tree`). Propuesta: fusionar primero #71 y rehacer la base sobre `main`.
- **Flujos:** el PR de conocimiento de la auditoría 2026-W51 va directo a `main` y reúne lo de #69, #74 y #76. Propuesta: cerrar esos tres.
- **Lecturas:** agregar casos LMR0475 y el caso de Contrato vacío al generador de `validation/reading-pdf` (hoy LMR0475 se cubre con pruebas unitarias sintéticas).
- **Lecturas:** archivar los lectores PDF sin uso.
- **Base:** revisar `lectura-residencial.css` y `resolved_cache.json` (sin uso).
- **Mapa:** decidir el servicio de rutas que reemplace al OSRM público.
- **Cortes:** que el texto pegado conserve los resultados y pida confirmación, como el PDF (#77, punto 3). Cambia comportamiento: espera decisión.

## Baja
- **Flujos:** 52 ramas con su PR ya fusionado siguen en el remoto. Borrarlas lo decide el propietario.
- **Flujos:** el PR #33 no tiene actividad desde el 2026-11-01. #55 (M10-008) quedó superado por la decisión 0007. Propuesta: cerrarlos.
- **Base:** ordenar el repo en carpetas, después de la limpieza.
- **Cortes:** partir `app.js` (2.118 líneas).
- **Lecturas:** partir `lectura.js` (1.558 líneas).
- **Notificaciones:** pruebas propias.
- **Ideas:** decidir qué hacer con `hoy.html` (hoy solo redirige al último módulo).

## En revisión
- PR #78: validar el texto pegado antes de reemplazar la jornada de Cortes (auditoría 2026-W51). No sube `CACHE_NAME`: conviene fusionarlo antes del #71.
- PR #71: capa 5 de M10, «Mi panel y Mis tiempos» (sube `CACHE_NAME` a v79).
- PR #66: guardia de coherencia entre las páginas y la precarga del service worker (solo prueba, auditoría 2026-W48).
- PR #67: respaldo y restauración de `cnfl_journeys_v1` con los campos de cierre de la etapa 2a (solo prueba, auditoría 2026-W48).
- PR #72: respaldo y restauración de `medidorGeneracion` y `lecturaGeneracion` de LMR0475 (solo prueba, auditoría 2026-W49).
- PR de la auditoría 2026-W51: informes W48 a W51 y base de conocimiento (reemplaza a #69, #74 y #76).
- Verificado el 2026-12-20: la rama del #71 con #66, #67, #72 y #78 encima pasa `node --test` 300/300.

## Resuelto
- 2026-12-01: etapa 2b del rediseño (Waze y Maps abren la app sin señal) fusionada en el PR #64, `CACHE_NAME` v77.
- 2026-12-01: lector LMR0475 y carga parcial por archivo en Residencial fusionados en el PR #70, `CACHE_NAME` v78. Pages publica `ed7daff` (verificado por la auditoría 2026-W49).
- 2026-11-25: `data-store.js`, `campo-shell.*`, `lectura.css` y `journey.*` se cargan con un solo `?v=` en todas las páginas (#62, PR #63). Verificado otra vez en `ed7daff`.

## 2026-11-24
- El propietario **envió** el correo de consulta a TI de CNFL: geolocalización SIGEL → GPS automático, sesiones y acceso, datos y respaldo, hospedaje. Compartir la base de referencia con el grupo queda en espera de la respuesta. (Los nombres de los destinatarios están en la base privada.)
- Rediseño aprobado por etapas, conservando la estética actual. La etapa 1 se fusionó en el PR #61 (cronómetro junto a la orden actual). Siguientes: barra de navegación y pantalla de la orden; luego «Mis tiempos» (capa 5, hoy en el PR #71).
