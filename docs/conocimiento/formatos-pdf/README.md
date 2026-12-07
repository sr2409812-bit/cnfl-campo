# Formatos de listados PDF

El lector en uso es `lectura-pdf-v4.js`; `parseReadingPdfLayout` (`lectura-pdf-v4.js:312` en `ed7daff`) prueba los formatos en orden. Los archivos `lectura-pdf.js`, `-v2`, `-v3` y `-hotfix` no los carga ninguna página.

Principio del lector (estricto): si no puede comprobar que leyó **todos** los registros de un PDF, no carga nada de ese PDF. Es preferible bloquear una jornada que cargar una incorrecta. Desde 2026-11-30, en Residencial con varios PDF, uno que no se puede comprobar ya no frena a los demás: no aporta ningún medidor y se nombra en la revisión antes de guardar. La salida de emergencia en campo es **"Ingresar lista manualmente"** (formato `Localización Medidor`, una por línea).

| Formato | Función | Uso |
|---|---|---|
| LMR0475 | `parseLMR0475GenerationPdf` (`:271`) | Medidor de generación distribuida (Residencial): una parada con dos medidores |
| LMR0050 | `parseLMR0050RouteListPdf` (`:203`) | Listado de medidores a visitar de la ruta (lectura de demanda) |
| LMR0085 | `parseInspectionReadingPdf` (`:116`) | Inspecciones |
| Tabla de medidores sin lectura | `parseMissingReadingTablePdf` (`:195`) | Residencial |
| Etiquetado / columnas | `parseLabeledReadingPdf` (`:76`), `parseReadingPdfColumns` (`:131`) | Demanda y otros |

Detalle por formato: [lmr0050.md](lmr0050.md), [lmr0475.md](lmr0475.md). Los demás formatos se documentan cuando haya un cambio o incidente que los toque.

Validación: `validation/reading-pdf/README.md` (51 PDFs sintéticos con pdf.js real).
