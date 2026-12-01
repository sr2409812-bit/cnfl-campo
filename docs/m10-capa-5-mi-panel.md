# M10 · Capa 5 — Mi panel y «Mis tiempos»

**Aprobado por el propietario (2026-11-30):** construir «Mis tiempos», «menos botones» y el panel de control, por etapas. Esta etapa junta en una página el panel de control (jornada en curso) y las estadísticas («Mis tiempos»), con la estética actual de la app.

## Qué ve el técnico (`panel.html`)
- **Jornada en curso:** módulo, ruta, avance («4 de 6 · faltan 2») con barra, orden actual y jornada efectiva (si mide), y los botones «Continuar trabajo» y «Mi jornada». Si la jornada es de otro día, ofrece verla en Mi jornada para cerrarla.
- **Mis tiempos:** mediana, promedio y P90 por orden; jornada efectiva, tiempo en pausa (no cuenta), órdenes terminadas y órdenes por hora (solo con 2 o más órdenes y 15 minutos o más). Debajo, una barra por orden; la que dura más del doble de la mediana se marca «atípica» con texto, no solo con color.
- **Jornadas anteriores:** las últimas 10 jornadas medidas, con día, trabajo, órdenes, mediana y jornada efectiva. Las archivadas sin cerrar dicen «sin cerrar».
- **Estados vacíos:** medición apagada (explica cómo encenderla), cronómetro sin arrancar y jornada sin órdenes medidas. Si el reloj del teléfono cambió, dice «No medido» y no muestra números.

## Cómo se llega
- Menú ☰ › «Mi panel y tiempos» (visible también durante la jornada).
- Mi jornada: en la tarjeta de la jornada y en «Otras opciones».
- Tarjeta del cronómetro: «Ver mis tiempos».

## Cómo funciona
- `panel.js` solo lee: `cnfl_journeys_v1`, `cnfl_operation_timer_v1`, `cnfl_operation_events_v1` y el avance de cada módulo (`CNFLJourney.progress`). No escribe nada, no usa GPS ni red, y no usa HTML dinámico (`createElement`/`textContent`).
- Los tiempos salen del motor del cronómetro (`operational-timer.js`), que cuenta **por jornada** desde marcas guardadas. Por eso no depende del pendiente de `summarizeJourney` (correcciones que cruzan las 06:00), que queda registrado en `docs/conocimiento/pendientes.md`.
- Una jornada cerrada usa su hora de cierre; una archivada sin cerrar termina en su última orden finalizada, así su tiempo no crece con la hora.
- Se actualiza cada 15 segundos, salvo que haya un control con foco.

## Revisión de Codex (2 hallazgos P2, corregidos)
1. En una jornada archivada sin cerrar, una pausa posterior a la última orden se tomaba como reloj alterado y la jornada salía «No medido». Ahora esas pausas se recortan al final inferido; una marca posterior a «ahora» sigue contando como reloj alterado.
2. «Continuar trabajo» se salteaba el mapa cuando la ruta todavía no estaba armada. Ahora sigue la misma regla que Mi jornada: paso `map` sin órdenes hechas → mapa del módulo.

## Riesgos
- **Almacenamiento:** ninguno; la página solo lee.
- **Service worker:** precarga `panel.html` y `panel.js`; `CACHE_NAME` sube a `cnfl-campo-v79` (v78 fue el lector LMR0475).
- **Interpretación:** cada orden mezcla traslado y atención (decisión 0003). Son tiempos de uso propio, no una evaluación.

## Evidencia
- `node --test`: 293/293 (incluye el lector LMR0475, #70, y las pruebas de la revisión de Codex). Pruebas nuevas en `tests/panel.test.cjs`: tiempos por orden y atípica, jornada cerrada que no sigue corriendo, jornada archivada sin cerrar, medición apagada, solo lectura sin HTML dinámico ni GPS/red, accesos y precarga.
- Navegador, Chromium 390×844, con datos ficticios: avance 4 de 6; mediana 11:00, promedio 17:30 y P90 40:00, con la orden 4 «atípica»; la jornada del día anterior aparece en la tabla y la tabla entra en el ancho del teléfono. El menú durante la jornada muestra Mi jornada, Mi panel y tiempos, Lectura de demanda y Respaldo. «Ver mis tiempos» abre el panel. Sin errores de script.

## Cómo revertir
Revertir el merge y subir `CACHE_NAME`. Los datos no cambian.
