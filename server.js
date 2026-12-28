const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const DIR = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

function isInsideRoot(base, target) {
  const rel = path.relative(base, target);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;
  return !rel.split(path.sep).some(seg => seg.startsWith('.'));
}

function resolveSafePath(rootDir, rawUrl) {
  if (typeof rawUrl !== 'string') return { status: 400 };
  const rawPath = rawUrl.split(/[?#]/)[0];
  if (!rawPath.startsWith('/')) return { status: 400 };

  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch (_) {
    return { status: 400 };
  }

  if (decoded.includes('\0')) return { status: 400 };
  if (decoded.includes('\\') || decoded.includes(':')) return { status: 403 };

  const target = decoded === '/' ? '/index.html' : decoded;
  const relInput = target.replace(/^\/+/, '');
  if (!relInput) return { status: 403 };

  const base = path.resolve(rootDir);
  const resolved = path.resolve(base, relInput);
  if (!isInsideRoot(base, resolved)) return { status: 403 };

  return { status: 200, filePath: resolved };
}

function sendError(req, res, status, message, extraHeaders) {
  const headers = Object.assign(
    {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff'
    },
    extraHeaders
  );
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : message);
}

function createServer(rootDir = DIR) {
  const realBase = fs.realpathSync(rootDir);

  return http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendError(req, res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
      return;
    }

    const check = resolveSafePath(realBase, req.url);
    if (check.status !== 200) {
      const msg = check.status === 400 ? 'Bad Request' : 'Forbidden';
      sendError(req, res, check.status, msg);
      return;
    }

    fs.realpath(check.filePath, (rpErr, realFile) => {
      if (rpErr) {
        sendError(req, res, 404, 'Not Found');
        return;
      }

      if (!isInsideRoot(realBase, realFile)) {
        sendError(req, res, 403, 'Forbidden');
        return;
      }

      fs.stat(realFile, (stErr, st) => {
        if (stErr || !st.isFile()) {
          sendError(req, res, 404, 'Not Found');
          return;
        }

        const ext = path.extname(realFile).toLowerCase();
        const headers = {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff'
        };

        if (req.method === 'HEAD') {
          headers['Content-Length'] = st.size;
          res.writeHead(200, headers);
          res.end();
          return;
        }

        fs.readFile(realFile, (err, data) => {
          if (err) {
            sendError(req, res, 404, 'Not Found');
            return;
          }
          res.writeHead(200, headers);
          res.end(data);
        });
      });
    });
  });
}

if (require.main === module) {
  const server = createServer(DIR);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CNFL Server running on http://0.0.0.0:${PORT}`);
  });
}

module.exports = { createServer, resolveSafePath, MIME, PORT };
