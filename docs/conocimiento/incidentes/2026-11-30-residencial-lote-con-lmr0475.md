# 2026-11-30 — Residencial no cargaba un lote que traía una hoja LMR0475

## Qué pasó
El propietario eligió cinco PDF para Lectura residencial: cuatro LMR0085 (hojas de inspecciones a lecturas) y una LMR0475 (medidor de generación distribuida). La app no cargó ninguno.

## Causa (verificada en la sesión con los PDF del propietario, que no se suben al repositorio)
- Los cuatro LMR0085 se leían bien: elegidos juntos daban 38 medidores en 4 rutas.
- La hoja LMR0475 no tenía lector. Como la carga de varios PDF era todo o nada, ese único archivo bloqueaba el lote.
- El mensaje de error no nombraba el archivo, así que parecía que fallaban todos.

## Solución (PR de la rama `feat/residencial-lmr0475-y-carga-parcial`)
- Nuevo lector estricto LMR0475: una parada con Medidor 4Q y Medidor Generación, y dos lecturas en la tarjeta.
- En Residencial con varios PDF, uno que no se puede comprobar ya no frena a los demás. No aporta ningún medidor, se nombra en la revisión y nada se guarda hasta tocar «Agregar a jornada». Un PDF inseguro elegido solo sigue bloqueado por completo.
- En Demanda (un PDF por vez) no cambia nada. La hoja LMR0475 se rechaza en Demanda con el aviso de que va en Residencial.

## Salida de emergencia mientras tanto
Elegir solo los PDF reconocidos, o «Ingresar lista manualmente».
