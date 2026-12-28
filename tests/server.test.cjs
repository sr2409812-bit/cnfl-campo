const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../server.js');

function setupFixture(t) {
  const outer = fs.mkdtempSync(path.join(os.tmpdir(), 'cnfl-server-test-'));
  const www = path.join(outer, 'www');
  fs.mkdirSync(path.join(www, 'sub'), { recursive: true });
  fs.mkdirSync(path.join(www, '.git'), { recursive: true });
  fs.writeFileSync(path.join(outer, 'outside.txt'), 'SECRETO_SINTETICO');
  fs.writeFileSync(path.join(www, 'index.html'), '<!doctype html><title>Prueba</title>');
  fs.writeFileSync(path.join(www, 'sub', 'script.js'), 'console.log("ok");');
  fs.writeFileSync(path.join(www, '.git', 'HEAD'), 'ref: refs/heads/main\n');

  const server = createServer(www);
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(outer, { recursive: true, force: true });
  });

  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      resolve({ port: server.address().port, outer, www });
    });
  });
}

function rawRequest(port, method, target) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1', () => {
      socket.write(`${method} ${target} HTTP/1.0\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`);
    });
    let raw = '';
    socket.setEncoding('utf8');
    socket.on('data', chunk => {
      raw += chunk;
    });
    socket.on('end', () => {
      const sep = raw.indexOf('\r\n\r\n');
      const head = sep >= 0 ? raw.slice(0, sep) : raw;
      const body = sep >= 0 ? raw.slice(sep + 4) : '';
      const lines = head.split('\r\n');
      const statusMatch = lines[0].match(/^HTTP\/\d\.\d (\d{3})/);
      const statusCode = statusMatch ? Number(statusMatch[1]) : 0;
      const headers = {};
      for (let i = 1; i < lines.length; i++) {
        const colon = lines[i].indexOf(':');
        if (colon > 0) {
          headers[lines[i].slice(0, colon).trim().toLowerCase()] = lines[i].slice(colon + 1).trim();
        }
      }
      resolve({ statusCode, headers, body });
    });
    socket.on('error', reject);
  });
}

test('server: GET / sirve index.html sin CORS abierto y con nosniff', async t => {
  const { port } = await setupFixture(t);
  const res = await rawRequest(port, 'GET', '/');
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['access-control-allow-origin'], undefined);
  assert.match(res.body, /Prueba/);
});

test('server: GET con query string ignora ?v= y usa MIME correcto', async t => {
  const { port } = await setupFixture(t);
  const res = await rawRequest(port, 'GET', '/sub/script.js?v=20261228');
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['content-type'], 'application/javascript; charset=utf-8');
  assert.equal(res.headers['access-control-allow-origin'], undefined);
  assert.equal(res.body, 'console.log("ok");');
});

test('server: HEAD / devuelve 200 con cabeceras y cuerpo vacío', async t => {
  const { port } = await setupFixture(t);
  const res = await rawRequest(port, 'HEAD', '/');
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['access-control-allow-origin'], undefined);
  assert.ok(Number(res.headers['content-length']) > 0);
  assert.equal(res.body, '');
});

test('server: POST / devuelve 405 con Allow: GET, HEAD', async t => {
  const { port } = await setupFixture(t);
  const res = await rawRequest(port, 'POST', '/');
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.allow, 'GET, HEAD');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
});

test('server: bloquea path traversal directo, codificado, barras invertidas y dos puntos', async t => {
  const { port } = await setupFixture(t);
  const targets = [
    '/../outside.txt',
    '/%2e%2e/outside.txt',
    '/sub/../../outside.txt',
    '/..%5coutside.txt',
    '/\\..\\outside.txt',
    '/index.html::$DATA'
  ];
  for (const target of targets) {
    const res = await rawRequest(port, 'GET', target);
    assert.equal(res.statusCode, 403, target);
    assert.doesNotMatch(res.body, /SECRETO_SINTETICO/, target);
  }
});

test('server: bloquea archivos y carpetas ocultas como .git', async t => {
  const { port } = await setupFixture(t);
  for (const target of ['/.git/HEAD', '/%2egit/HEAD']) {
    const res = await rawRequest(port, 'GET', target);
    assert.equal(res.statusCode, 403, target);
    assert.doesNotMatch(res.body, /refs\/heads\/main/, target);
  }
});

test('server: responde 400 ante URI malformada o byte nulo sin caer', async t => {
  const { port } = await setupFixture(t);
  for (const target of ['/%E0%A4%A', '/index.html%00.png']) {
    const res = await rawRequest(port, 'GET', target);
    assert.equal(res.statusCode, 400, target);
  }
  const ok = await rawRequest(port, 'GET', '/');
  assert.equal(ok.statusCode, 200);
});

test('server: devuelve 404 para rutas inexistentes y directorios', async t => {
  const { port } = await setupFixture(t);
  for (const target of ['/no-existe.html', '/sub']) {
    const res = await rawRequest(port, 'GET', target);
    assert.equal(res.statusCode, 404, target);
  }
});
