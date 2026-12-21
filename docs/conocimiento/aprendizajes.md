# Aprendizajes

Formato: fecha · tipo · aprendizaje · fuente. Tipos: patrón, preferencia, corrección, lección.

## Forma de trabajar del propietario
- 2026-11-21 · patrón · Hitos por fases numeradas (M10-002, M10-003…), una rama por fase, PR en borrador. · ramas `feat/m10-*`
- 2026-11-21 · patrón · Cada fase lleva `docs/m10-xxx-*.md`: autorización y límites, contrato, reglas verificables, riesgos, puertas de aceptación. · PR #48–#51
- 2026-11-21 · patrón · Orden de construcción: motor puro → adaptadores → demo con datos ficticios → integración. · M10
- 2026-11-21 · patrón · Antes de integrar, rama de compatibilidad con CI registrado. · PR #54
- 2026-11-21 · preferencia · Lo opcional nunca bloquea el trabajo de campo; falla cerrado. · M10-003
- 2026-11-21 · preferencia · Lo no medido se muestra como "No medido"; nada de tiempos, km o velocidades inventados. · M10-002/005
- 2026-11-23 · patrón · El propietario fusiona los PR desde el teléfono después de ver CI en verde. · PR #56
- 2026-11-23 · preferencia · El sistema de ingeniería no debe depender de que él entre a Claude. · decisión 0005

## Lecciones técnicas
- 2026-11-23 · lección · Los listados reales pueden traer columnas vacías sin marcador; distinguir vacío permitido de vacío bloqueante. · incidente LMR0050
- 2026-11-23 · lección · El service worker ignora `?v=`; todo cambio en archivos precargados exige `CACHE_NAME` nuevo. · `sw.js:103`, `sw.js:110`, `sw.js:149` en `ed7daff` (la base citaba `sw.js:97`; corregido en la auditoría 2026-W50)
- 2026-11-23 · lección · Ante un bloqueo del lector en jornada, la salida es el ingreso manual `Localización Medidor`. · `lectura.html`
- 2026-11-23 · lección · Codex revisa cada PR automáticamente al marcarlo listo. · PR #56
- 2026-11-23 · lección · El repo es público: el conocimiento operativo sensible no se versiona aquí. · decisión 0006
- 2026-11-29 · corrección · El service worker pide primero la red cuando hay señal (`sw.js:121` en `ed7daff`) y solo ignora el `?v=` sin señal. La regla de subir `CACHE_NAME` se mantiene: así se vuelve a precargar todo y se evita mezclar versiones sin señal. · auditoría 2026-W48
- 2026-11-29 · lección · La guardia de datos reales solo revisa `docs/conocimiento/`. El código y las pruebas también pueden traer datos con forma real. · issue #65
- 2026-12-06 · lección · Un PR de documentación de la auditoría queda en conflicto si se fusiona antes otro PR que toque `docs/conocimiento/` (#69 tras #70). La auditoría siguiente lo rehace sobre `main` en vez de tocar la rama vieja. · auditoría 2026-W49
- 2026-12-06 · lección · Cuando cambian los datos que se guardan (campos nuevos en una clave `cnfl_`), conviene una prueba de respaldo y restauración aunque `backup.js` copie la clave completa: deja fijo el comportamiento. · PR #72
- 2026-12-13 · lección · Dos PR abiertos que tocan las mismas fichas de `docs/conocimiento/` chocan aunque cada uno esté limpio contra `main` (#74 y #71). La auditoría revisa el cruce con `git merge-tree` y recomienda el orden de fusión. · auditoría 2026-W50
- 2026-12-20 · lección · Validar antes de reemplazar el estado en memoria. Un «no cargué» que ya cambió `workOrders` termina guardándose con la siguiente acción. · #77, `app.js:1677` en `ed7daff`
- 2026-12-20 · corrección · Los issues abiertos sin etiqueta `auditoria` también se revisan: #37 (alta) llevaba semanas fuera de `pendientes.md`. · auditoría 2026-W51
- 2026-12-20 · corrección · La última revisión de Codex se mira en su comentario de resumen del PR, no solo en la lista de revisiones: una revisión sin hallazgos solo aparece ahí. · PR #71, auditoría 2026-W51
