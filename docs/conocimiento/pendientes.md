# Pendientes y deuda técnica

Estado en `main` @ `4dcdaae` (2026-11-23). Los issues con etiqueta `auditoria` son el registro vivo; esta lista es la foto consolidada.

## Alta
- **Base:** `data-store.js` se carga con `?v=` distintos según la página (`notificaciones.html`, `lectura.html`, `backup.html`, `index.html`). Un teléfono puede mezclar código viejo y nuevo.
- **Base:** `sw.js` precarga archivos que ninguna página usa: `lectura-pdf.js`, `-v2`, `-v3`, `-hotfix`, `lectura-residential-flow.js`, `hoy.*`.
- **Datos:** prueba destructiva de persistencia en teléfono real.
- **M10:** capas 0, 1 y 2 en main. Capa 3 diferida (decisión 0008). Capa 4 (cronómetro visible) en PR. Siguiente: capa 5 (panel de estadísticas) y capa 6 (prueba en teléfono).

## Media
- **M10 (antes de la capa 5):** el motor de estadísticas (`operational-stats.js`, `summarizeJourney`) filtra por día operativo antes de resolver correcciones. Si una jornada cruza las 06:00 y se reabre o deshace una orden del día anterior, el resumen de ese día la sigue contando y el del día siguiente reporta `orphan_correction`. Hallazgo de Codex en PR #59, verificado. Solo afecta con la medición encendida.
- **Lecturas:** caso de Contrato vacío en el generador de `validation/reading-pdf`.
- **Lecturas:** archivar los lectores PDF sin uso.
- **Base:** revisar `lectura-residencial.css` y `resolved_cache.json` (sin uso).
- **Mapa:** decidir el servicio de rutas que reemplace al OSRM público.

## Baja
- **Base:** ordenar el repo en carpetas, después de la limpieza.
- **Cortes:** partir `app.js`.
- **Lecturas:** partir `lectura.js`.
- **Notificaciones:** pruebas propias.
- **Ideas:** decidir qué hacer con `hoy.html`.

## 2026-11-24
- Correo de consulta a TI (don Arturo Sánchez Maroto, copia a don Geiner Murillo) **enviado** por el propietario: geolocalización SIGEL → GPS automático, sesiones/acceso, datos y respaldo, hospedaje. Compartir la base de referencia con el grupo queda en espera de la respuesta.
- Rediseño aprobado por etapas conservando la estética actual. Etapa 1 en PR #61 (cronómetro junto a la orden actual). Siguientes: barra de navegación y pantalla de la orden; luego «Mis tiempos» (capa 5, antes corregir correcciones que cruzan las 06:00).

## 2026-11-30
- Lector LMR0475 (generación distribuida) y carga parcial por archivo en Residencial: PR de la rama `feat/residencial-lmr0475-y-carga-parcial`. Falta probarlo en el teléfono con una hoja LMR0475 real.
- Media: agregar casos LMR0475 al generador de `validation/reading-pdf` (hoy se cubren con pruebas unitarias sintéticas).
