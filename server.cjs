const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const { valid } = require('./dist/model.js');

const root = path.join(__dirname, 'dist');
const file = path.join(__dirname, 'family-data.json');
const secretFile = path.join(__dirname, '.family-key');
const key = fs.existsSync(secretFile) ? fs.readFileSync(secretFile, 'utf8') : crypto.randomBytes(24).toString('hex');
fs.writeFileSync(secretFile, key);

let data = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, 'utf8'))
  : { rev: 1, state: { schema: 1, due: '', dueAt: 0, records: {} } };
const maxBodyBytes = 1_000_000;
const files = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/app.js': 'app.js',
  '/help.js': 'help.js',
  '/storage.js': 'storage.js',
  '/calendar.js': 'calendar.js',
  '/model.js': 'model.js',
  '/style.css': 'style.css',
};

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

function handleState(req, res) {
  if (req.method === 'GET') return json(res, 200, data);
  if (req.method !== 'PUT') return json(res, 405, {});
  if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) return json(res, 403, {});

  if (Number(req.headers['content-length']) > maxBodyBytes) {
    req.resume();
    return json(res, 413, { error: 'too_large' });
  }

  const chunks = [];
  let bodyBytes = 0;
  req.on('data', chunk => {
    if (bodyBytes > maxBodyBytes) return;
    bodyBytes += chunk.length;
    if (bodyBytes > maxBodyBytes) {
      chunks.length = 0;
      return json(res, 413, { error: 'too_large' });
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (bodyBytes > maxBodyBytes) return;
    try {
      const incoming = JSON.parse(Buffer.concat(chunks, bodyBytes).toString('utf8'));
      if (incoming.rev !== data.rev) return json(res, 409, data);
      if (!valid(incoming.state)) return json(res, 400, { error: 'invalid' });

      const next = { rev: data.rev + 1, state: incoming.state };
      fs.writeFileSync(file + '.tmp', JSON.stringify(next));
      fs.renameSync(file + '.tmp', file);
      data = next;
      return json(res, 200, { rev: data.rev });
    } catch {
      return json(res, 400, { error: 'invalid' });
    }
  });
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.searchParams.get('key') === key) {
    res.writeHead(302, {
      'Set-Cookie': `family=${key}; HttpOnly; SameSite=Strict; Path=/`,
      Location: '/',
      'Referrer-Policy': 'no-referrer',
    });
    return res.end();
  }
  if (!req.headers.cookie?.split(';').some(cookie => cookie.trim() === 'family=' + key)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('请使用启动窗口显示的家庭专属链接访问。');
  }
  if (url.pathname === '/api/state') return handleState(req, res);

  const name = files[url.pathname];
  if (!name) {
    res.writeHead(404);
    return res.end();
  }
  const isHtml = name === 'index.html';
  fs.readFile(path.join(root, name), (error, content) => {
    if (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500);
      return res.end();
    }
    res.writeHead(200, {
      'Content-Type': isHtml ? 'text/html; charset=utf-8'
        : name.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    });
    return res.end(isHtml
      ? content.toString('utf8').replace('<head>', '<head><meta name="family-server" content="1">')
      : content);
  });
}).listen(8787, '0.0.0.0', () => {
  console.log('家庭共享已启动。电脑需持续开机；夫妻手机连接同一可信Wi-Fi。请勿将此端口映射到公网。');
  for (const list of Object.values(os.networkInterfaces())) {
    for (const address of list) {
      if (address.family === 'IPv4') console.log(`http://${address.address}:8787/?key=${key}`);
    }
  }
});
