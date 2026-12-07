# Área: Base de la app

**Estado:** en trabajo.

## Qué hace
Lo que comparten los módulos: navegación común (`campo-shell`), inicio de la PWA (`campo.html`), jornada (`journey`), service worker para uso sin señal, manifiesto, servidor local de desarrollo, CI y reglas del repo.

## Archivos
`campo-shell.js/.css`, `nav-links.js` (etapa 2b: Waze y Maps vuelven a la app sin señal, PR #64), `campo.html/.css`, `journey.js/.css`, `sw.js`, `manifest.json`, `server.js` (servidor local, puerto 8080), `robots.txt`, `AGENTS.md`, `.github/workflows/verify.yml`.

## Pruebas
`journey`, `guide-removal-integration`, `nav-links`, `knowledge-base`. La guardia general de la precarga está propuesta en el PR #66. CI corre `node --test` completo con Node 22.

## Reglas
- Cambios mínimos y reversibles (`AGENTS.md`).
- Cambiar un archivo precargado exige subir `CACHE_NAME` (hoy `cnfl-campo-v78`).
- `node --test` completo debe pasar antes de cada PR.

## Pendientes
- Alta: `sw.js` precarga archivos que ninguna página usa (7 archivos más `hoy.html`, que solo redirige; auditorías 2026-W48 y 2026-W49). Toca el service worker: necesita aprobación.
- Resuelto 2026-11-25: los `?v=` de un mismo archivo ya están unificados en todas las páginas (#62, PR #63). Verificado otra vez en `ed7daff`. La prueba que lo vigila está en el PR #66.
- Media: revisar `lectura-residencial.css` y `resolved_cache.json` (sin uso).
- Baja: ordenar el repo en carpetas, después de la limpieza.
