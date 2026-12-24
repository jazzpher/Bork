/* Bork — optional local code runner.
 *
 * Lets the Auto / Code agent run real shell commands (tests, builds, node, python…)
 * against the Workspace files. Zero dependencies. Node 18+.
 *
 *   node relay/runner-server.js
 *
 * Then open Bork → Settings → Code runner and paste:  http://localhost:8787/run
 * (or set PORT / HOST, for example PORT=9000 HOST=0.0.0.0 node relay/runner-server.js).
 *
 * POST /run  { command, files: [{ path, content }], timeoutMs? }
 *   → { ok, exitCode, timedOut, stdout, stderr }
 *
 * SECURITY: the server runs whatever shell command it is sent. It binds to
 * 127.0.0.1 by default; only expose it (HOST=0.0.0.0) on a network you trust.
 * Every run happens in a fresh temporary folder that is deleted afterwards.
 */
'use strict';

var http = require('http');
var fs = require('fs');
var os = require('os');
var path = require('path');
var spawn = require('child_process').spawn;

var PORT = Number(process.env.PORT) || 8787;
var HOST = process.env.HOST || '127.0.0.1';
var MAX_BODY = 4 * 1024 * 1024;
var MAX_FILES = 80;
var MAX_OUTPUT = 20000;
var MAX_TIMEOUT = 60000;
var SAFE_PATH = /^[A-Za-z0-9_][A-Za-z0-9._/-]{0,159}$/;

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600'
  };
}

function sendJson(res, status, payload) {
  var body = JSON.stringify(payload);
  var headers = corsHeaders();
  headers['Content-Type'] = 'application/json; charset=utf-8';
  headers['Content-Length'] = Buffer.byteLength(body);
  res.writeHead(status, headers);
  res.end(body);
}

function safeTarget(root, rel) {
  var clean = String(rel || '').replace(/\\/g, '/').replace(/^\.?\//, '');
  if (!clean || !SAFE_PATH.test(clean)) return null;
  var parts = clean.split('/');
  for (var i = 0; i < parts.length; i++) {
    if (!parts[i] || parts[i] === '.' || parts[i] === '..') return null;
  }
  var target = path.join(root, clean);
  var normal = path.normalize(target);
  if (normal.indexOf(root + path.sep) !== 0) return null;
  return { clean: clean, target: normal };
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    var chunks = [];
    var size = 0;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () { resolve(Buffer.concat(chunks).toString('utf8')); });
    req.on('error', reject);
  });
}

function runJob(payload, res) {
  var command = String(payload && payload.command || '').trim();
  var files = Array.isArray(payload && payload.files) ? payload.files : [];
  var timeoutMs = Math.min(MAX_TIMEOUT, Math.max(1000, Number(payload && payload.timeoutMs) || 20000));
  if (!command) return sendJson(res, 400, { ok: false, error: 'command is required' });
  if (command.length > 500) return sendJson(res, 400, { ok: false, error: 'command is too long (max 500 characters)' });
  if (files.length > MAX_FILES) return sendJson(res, 400, { ok: false, error: 'too many files (max ' + MAX_FILES + ')' });

  var root = fs.mkdtempSync(path.join(os.tmpdir(), 'bork-run-'));
  try {
    for (var i = 0; i < files.length; i++) {
      var f = files[i] || {};
      var entry = safeTarget(root, f.path);
      if (!entry) continue;
      fs.mkdirSync(path.dirname(entry.target), { recursive: true });
      fs.writeFileSync(entry.target, String(f.content == null ? '' : f.content), 'utf8');
    }
  } catch (err) {
    cleanup(root);
    return sendJson(res, 500, { ok: false, error: 'Could not write workspace files: ' + err.message });
  }

  var stdout = '';
  var stderr = '';
  var timedOut = false;
  var settled = false;
  var child = spawn(command, { cwd: root, shell: true, windowsHide: true, env: process.env });

  var timer = setTimeout(function () {
    timedOut = true;
    try { child.kill('SIGKILL'); } catch (e) {}
  }, timeoutMs);

  function append(current, chunk) {
    var next = current + chunk.toString('utf8');
    return next.length > MAX_OUTPUT ? next.slice(0, MAX_OUTPUT) + '\n… output truncated' : next;
  }

  child.stdout.on('data', function (chunk) { stdout = append(stdout, chunk); });
  child.stderr.on('data', function (chunk) { stderr = append(stderr, chunk); });
  child.on('error', function (err) {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    cleanup(root);
    sendJson(res, 200, { ok: false, exitCode: null, timedOut: timedOut, stdout: stdout, stderr: (stderr ? stderr + '\n' : '') + String(err.message || err) });
  });
  child.on('close', function (code, signal) {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    cleanup(root);
    var exitCode = typeof code === 'number' ? code : (signal ? 128 : null);
    sendJson(res, 200, {
      ok: exitCode === 0 && !timedOut,
      exitCode: exitCode,
      timedOut: timedOut,
      stdout: stdout,
      stderr: stderr
    });
  });
}

function cleanup(root) {
  try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) {}
}

var server = http.createServer(function (req, res) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }
  if (req.method !== 'POST' || (req.url !== '/run' && req.url !== '/')) {
    return sendJson(res, 404, { ok: false, error: 'POST /run' });
  }
  readBody(req).then(function (raw) {
    var payload;
    try {
      payload = JSON.parse(raw || '{}');
    } catch (e) {
      return sendJson(res, 400, { ok: false, error: 'Body must be JSON' });
    }
    runJob(payload, res);
  }).catch(function (err) {
    sendJson(res, 400, { ok: false, error: String((err && err.message) || err) });
  });
});

server.listen(PORT, HOST, function () {
  console.log('Bork code runner listening on http://' + HOST + ':' + PORT + '/run');
  console.log('Paste that URL into Bork → Settings → Code runner.');
});
