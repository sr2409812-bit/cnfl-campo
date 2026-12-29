const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');

test('UI fluida: Lectura Residencial y Demanda corrigen la superposición en la ficha superior y cabecera', () => {
  const css = read('lectura.css');
  assert.match(css, /\.topbar\{display:flex!important;align-items:center!important;gap:10px!important\}/);
  assert.match(css, /\.route-head\{[^}]*display:flex;flex-direction:column;gap:8px\}/);
  assert.match(css, /\.route-head \.route-title-row>div\{min-width:0;overflow:hidden\}/);
  assert.match(css, /\.route-head \.stats-grid\{display:flex;flex-wrap:wrap;gap:6px;margin:0;border:0\}/);
  assert.match(css, /\.reading-card\{[^}]*border-radius:22px!important/);
});

test('UI fluida: barra inferior clara estilo app nativa y superficies redondeadas en módulos', () => {
  const shell = read('campo-shell.css');
  assert.match(shell, /background:rgba\(255,255,255,\.96\)!important/);
  assert.match(shell, /background:#EEF4FF!important;\s*color:#0033A0!important/);

  const styleCss = read('style.css');
  assert.match(styleCss, /\.segmented-control\{background:#E2E8F0;border:0;border-radius:14px/);
  assert.match(styleCss, /\.order-card\{border:0;border-top:0;border-radius:22px/);

  const mapaCss = read('mapa.css');
  assert.match(mapaCss, /\.filters button\{border-radius:999px;border:0/);
  assert.match(mapaCss, /#fieldMap\{border:0;border-radius:20px/);

  const journeyCss = read('journey.css');
  assert.match(journeyCss, /body\.cnfl-day-home \.card\{border:0;border-radius:20px/);

  const notif = read('notificaciones.html');
  assert.match(notif, /\.panel,\.card\{border:0;border-radius:20px/);
});

test('UI fluida: versiones ?v= sincronizadas y CACHE_NAME >= v81', () => {
  for (const page of ['index.html', 'lectura.html', 'lectura-residencial.html', 'notificaciones.html', 'mapa.html', 'backup.html']) {
    assert.match(read(page), /campo-shell\.css\?v=20261229-[a-z0-9-]+/, page + ' campo-shell.css');
  }
  for (const page of ['index.html', 'lectura.html', 'lectura-residencial.html', 'notificaciones.html', 'mapa.html']) {
    assert.match(read(page), /operational-timer-ui\.js\?v=20261229-[a-z0-9-]+/, page + ' operational-timer-ui.js');
  }
  assert.ok(read('index.html').includes('style.css?v=20261229-fluido1'));
  assert.ok(read('lectura.html').includes('lectura.css?v=20261229-fluido1'));
  assert.ok(read('lectura-residencial.html').includes('lectura.css?v=20261229-fluido1'));
  assert.ok(read('mapa.html').includes('mapa.css?v=20261229-fluido1'));
  const m = read('sw.js').match(/const CACHE_NAME = 'cnfl-campo-v(\d+)';/);
  assert.ok(m && Number(m[1]) >= 81, 'CACHE_NAME debe ser >= v81');
});
