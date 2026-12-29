const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');
const pdfApi = require('../report-pdf.js');
const { snapshot } = require('../cuts-liquidation.js');

function bytesToLatin1(bytes) {
  return Buffer.from(bytes).toString('latin1');
}

function assertValidPdfStructure(bytes, { minPages = 1 } = {}) {
  assert.ok(bytes instanceof Uint8Array, 'Debe devolver Uint8Array');
  const raw = bytesToLatin1(bytes);
  assert.ok(raw.startsWith('%PDF-1.4\n'), 'Debe iniciar con %PDF-1.4\\n');
  assert.ok(raw.endsWith('%%EOF\n'), 'Debe terminar con %%EOF\\n');
  assert.match(raw, /\/Encoding \/WinAnsiEncoding/);
  assert.match(raw, /\/Type \/Catalog \/Pages 2 0 R/);

  const countMatch = raw.match(/\/Type \/Pages \/Kids \[[^\]]+\] \/Count (\d+)/);
  assert.ok(countMatch, 'Debe incluir /Count en /Pages');
  const pageCount = Number(countMatch[1]);
  assert.ok(pageCount >= minPages, `Se esperaban >= ${minPages} páginas, se obtuvieron ${pageCount}`);

  const startXrefMatch = raw.match(/startxref\n(\d+)\n%%EOF\n$/);
  assert.ok(startXrefMatch, 'Debe incluir startxref');
  const xrefPos = Number(startXrefMatch[1]);
  assert.equal(raw.slice(xrefPos, xrefPos + 5), 'xref\n', 'startxref debe apuntar exactamente a xref');

  const xrefSection = raw.slice(xrefPos).split('trailer\n')[0].replace(/\n$/, '').split('\n');
  const headerParts = xrefSection[1].split(' ');
  const totalEntries = Number(headerParts[1]);
  const entries = xrefSection.slice(2);
  assert.equal(entries.length, totalEntries, 'Cantidad de entradas xref debe coincidir');
  assert.equal(entries[0], '0000000000 65535 f ', 'Entrada 0 libre exacta');

  for (let i = 1; i < entries.length; i++) {
    const line = entries[i];
    assert.match(line, /^\d{10} 00000 n $/, `Formato xref inválido en objeto ${i}: ${line}`);
    const offset = Number(line.slice(0, 10));
    const expected = `${i} 0 obj\n`;
    assert.equal(
      raw.slice(offset, offset + expected.length),
      expected,
      `Offset xref ${offset} no coincide con "${expected.trim()}"`
    );
  }

  return { raw, pageCount };
}

test('pdfEscape codifica acentos en octal WinAnsi y reemplaza colones por CRC', () => {
  const escaped = pdfApi.pdfEscape('ÁÉÍÓÚ áéíóú Ññ ¿¡ ₡5000 (prueba) \\ fin');
  assert.match(escaped, /CRC 5000/);
  assert.match(escaped, /\\\(prueba\\\)/);
  assert.match(escaped, /\\\\ fin/);
  assert.match(escaped, /\\361/); // ñ
  assert.match(escaped, /\\321/); // Ñ
  assert.match(escaped, /\\277/); // ¿
  assert.match(escaped, /\\241/); // ¡
  for (let i = 0; i < escaped.length; i++) {
    const code = escaped.charCodeAt(i);
    assert.ok(code >= 32 && code <= 126, `Carácter fuera de ASCII en stream: ${code}`);
  }
});

test('buildCutsPdf genera PDF válido con KPIs, orden por localización y sin pendientes', () => {
  const orders = [
    { localizacion: '2010000030', status: 'pending', orden: '9999', nis: '1003', medidor: '800003' },
    { localizacion: '2010000020', status: 'no_acceso', orden: '1002', nis: '2002', medidor: '800002', observaciones: 'Portón cerrado' },
    { localizacion: '2010000010', status: 'cortado', orden: '1001', nis: '2001', medidor: '800001', lectura: '4521', sello_retirado: 'SR-11', sello_instalado: 'SI-22', observaciones: 'Cobro ₡15000' }
  ];
  const report = snapshot(orders);
  const bytes = pdfApi.buildCutsPdf({ report, now: new Date('2026-12-29T14:30:00') });
  const { raw, pageCount } = assertValidPdfStructure(bytes, { minPages: 1 });
  assert.equal(pageCount, 1);

  assert.match(raw, /Cierre de Jornada/);
  assert.match(raw, /2010000010/);
  assert.match(raw, /2010000020/);
  assert.doesNotMatch(raw, /2010000030/, 'No debe listar órdenes pendientes en cierre de cortes');
  assert.doesNotMatch(raw, /9999/, 'No debe incluir orden pendiente');
  assert.ok(raw.indexOf('2010000010') < raw.indexOf('2010000020'), 'Debe ordenar por localización');
  assert.match(raw, /SR-11/);
  assert.match(raw, /SI-22/);
  assert.match(raw, /CRC 15000/);
  assert.match(raw, /P\\341gina 1 de 1/);
});

test('buildReadingPdf soporta modo demanda y residencial con medidor dual LMR0475', () => {
  const fixedNow = new Date('2026-12-29T10:15:00');
  const demandaBytes = pdfApi.buildReadingPdf({
    mode: 'demanda',
    routeInfo: { name: 'Ruta Demanda Sintética', subtitle: 'Sector prueba' },
    orders: [
      { originalSequence: 1, localizacion: '2010000001', medidor: '800001', status: 'read', readAt: '2026-12-29T09:10:00Z' },
      { originalSequence: 2, localizacion: '2010000002', medidor: '800002', status: 'pending' }
    ],
    now: fixedNow
  });
  const demanda = assertValidPdfStructure(demandaBytes, { minPages: 1 });
  assert.match(demanda.raw, /Lectura de Demanda/);
  assert.match(demanda.raw, /2010000001/);
  assert.match(demanda.raw, /VISITADO/);
  assert.match(demanda.raw, /PENDIENTE/);

  const resBytes = pdfApi.buildReadingPdf({
    mode: 'residencial',
    routeInfo: { name: 'Ruta Residencial Prueba' },
    orders: [
      {
        originalSequence: 1,
        sourceRoute: 'R01',
        localizacion: '2010000011',
        medidor: '800011',
        medidorGeneracion: '800012',
        lectura: '1234',
        lecturaGeneracion: '567',
        status: 'read',
        readAt: '2026-12-29T10:00:00Z'
      }
    ],
    now: fixedNow
  });
  const res = assertValidPdfStructure(resBytes, { minPages: 1 });
  assert.match(res.raw, /Lectura Residencial/);
  assert.match(res.raw, /R01/);
  assert.match(res.raw, /4Q: 800011/);
  assert.match(res.raw, /Gen: 800012/);
  assert.match(res.raw, /4Q: 1234/);
  assert.match(res.raw, /Gen: 567/);
});

test('buildNotificationsPdf incluye control de 2 dígitos y estados', () => {
  const bytes = pdfApi.buildNotificationsPdf({
    stops: [
      ['0200000001', 9.93, -84.08],
      ['1400000002', 9.94, -84.07]
    ],
    done: { '0200000001': true },
    meta: { control: '02' },
    now: new Date('2026-12-29T11:00:00')
  });
  const { raw } = assertValidPdfStructure(bytes, { minPages: 1 });
  assert.match(raw, /Notificaciones/);
  assert.match(raw, /0200000001/);
  assert.match(raw, /1400000002/);
  assert.match(raw, /GESTIONADA/);
  assert.match(raw, /PENDIENTE/);
});

test('paginación multipágina genera >= 2 páginas y pies Página X de Y', () => {
  const manyOrders = Array.from({ length: 65 }, (_, i) => ({
    localizacion: `201000${String(i + 1).padStart(4, '0')}`,
    status: i % 2 === 0 ? 'cortado' : 'avisado',
    orden: String(7000 + i),
    nis: String(20000 + i),
    medidor: String(800000 + i),
    observaciones: `Observación sintética ${i + 1} con detalle adicional para comprobar el salto de línea.`
  }));
  const report = snapshot(manyOrders);
  const bytes = pdfApi.buildCutsPdf({ report, now: new Date('2026-12-29T15:00:00') });
  const { raw, pageCount } = assertValidPdfStructure(bytes, { minPages: 2 });
  assert.match(raw, new RegExp(`P\\\\341gina 1 de ${pageCount}`));
  assert.match(raw, new RegExp(`P\\\\341gina ${pageCount} de ${pageCount}`));
  assert.match(raw, /continuaci\\363n/);
});

test('shareOrDownloadPdf usa Web Share API, maneja AbortError y cae a descarga', async () => {
  const src = read('report-pdf.js');
  const sampleBytes = pdfApi.buildNotificationsPdf({ stops: [['0200000001', 9.9, -84.0]], done: {} });

  // 1) Web Share con archivos
  let sharedPayload = null;
  let downloaded = 0;
  function makeCtx(navOverride) {
    const ctx = {
      Uint8Array, Blob, Date, Math, Number, String, Array, Object, Error, RegExp, setTimeout,
      File: function (parts, name, opts) { this.parts = parts; this.name = name; this.type = opts.type; },
      URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
      document: {
        body: { appendChild: () => {} },
        createElement: () => ({ click: () => { downloaded++; }, remove: () => {} })
      },
      navigator: navOverride
    };
    ctx.window = ctx;
    vm.runInContext(src, vm.createContext(ctx));
    return ctx.CNFLReportPdf;
  }

  const shareApi = makeCtx({
    canShare: data => Array.isArray(data.files) && data.files.length === 1 && data.files[0].type === 'application/pdf',
    share: async data => { sharedPayload = data; }
  });
  const r1 = await shareApi.shareOrDownloadPdf({ bytes: sampleBytes, filename: 'prueba.pdf', title: 'T', text: 'X' });
  assert.deepEqual({ ...r1 }, { ok: true, method: 'share', filename: 'prueba.pdf' });
  assert.equal(sharedPayload.files[0].name, 'prueba.pdf');
  assert.equal(sharedPayload.files[0].type, 'application/pdf');
  assert.equal(downloaded, 0);

  // 2) Cancelación (AbortError) no descarga
  const abortApi = makeCtx({
    canShare: () => true,
    share: async () => { const e = new Error('cancel'); e.name = 'AbortError'; throw e; }
  });
  const r2 = await abortApi.shareOrDownloadPdf({ bytes: sampleBytes, filename: 'prueba.pdf' });
  assert.deepEqual({ ...r2 }, { ok: false, method: 'cancelled', filename: 'prueba.pdf' });
  assert.equal(downloaded, 0);

  // 3) Error en share o sin soporte -> fallback descarga
  const fallbackApi = makeCtx({
    canShare: () => true,
    share: async () => { throw new Error('share failed'); }
  });
  const r3 = await fallbackApi.shareOrDownloadPdf({ bytes: sampleBytes, filename: 'prueba.pdf' });
  assert.deepEqual({ ...r3 }, { ok: true, method: 'download', filename: 'prueba.pdf' });
  assert.equal(downloaded, 1);

  const noShareApi = makeCtx({});
  const r4 = await noShareApi.shareOrDownloadPdf({ bytes: sampleBytes, filename: 'prueba2.pdf' });
  assert.deepEqual({ ...r4 }, { ok: true, method: 'download', filename: 'prueba2.pdf' });
  assert.equal(downloaded, 2);
});

test('módulos cargan report-pdf.js, exponen botones y sw.js/campo-shell.js están sincronizados en v84', () => {
  for (const page of ['index.html', 'lectura.html', 'lectura-residencial.html', 'notificaciones.html']) {
    const html = read(page);
    assert.ok(html.includes('report-pdf.js?v=20261229-b2'), `${page} debe cargar report-pdf.js`);
  }
  assert.ok(read('index.html').includes('onclick="shareLiquidationPdf()"'));
  assert.ok(read('lectura.html').includes('onclick="shareReadingPdf()"'));
  assert.ok(read('lectura-residencial.html').includes('onclick="shareReadingPdf()"'));
  assert.ok(read('notificaciones.html').includes('onclick="shareNotificationsPdf()"'));

  const sw = read('sw.js');
  const shell = read('campo-shell.js');
  assert.ok(sw.includes("'./report-pdf.js'"), 'sw.js debe precargar ./report-pdf.js');
  const swVer = sw.match(/const CACHE_NAME = 'cnfl-campo-(v\d+)';/);
  const shellVer = shell.match(/const APP_VERSION='(v\d+)';/);
  assert.ok(swVer && shellVer, 'Debe existir versión en sw.js y campo-shell.js');
  assert.equal(shellVer[1], swVer[1]);
  assert.ok(Number(swVer[1].slice(1)) >= 84, 'Versión debe ser >= v84');
});
