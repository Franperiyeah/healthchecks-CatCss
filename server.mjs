import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extname } from 'node:path';

export function start(port = 4317, folder = new URL('./.pulse/', import.meta.url)) {
  mkdirSync(folder, {recursive:true});
  const db = new DatabaseSync(fileURLToPath(new URL('pulse.sqlite', folder)));
  db.exec(`
    CREATE TABLE IF NOT EXISTS checks (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, period INTEGER NOT NULL,
      grace INTEGER NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS signals (
      id INTEGER PRIMARY KEY, check_id TEXT NOT NULL REFERENCES checks(id),
      at INTEGER NOT NULL, outcome TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS recent ON signals(check_id,id DESC);
  `);
  const recent = db.prepare('SELECT at,outcome FROM signals WHERE check_id=? ORDER BY id DESC LIMIT 36');
  const list = db.prepare('SELECT * FROM checks ORDER BY created DESC');
  function snapshot() {
    const now = Date.now();
    return list.all().map(check => {
      const events = recent.all(check.id);
      const last = events[0];
      const due = (last?.at ?? check.created) + check.period*1000;
      const status = last?.outcome === 'fail' || now >= due+check.grace*1000 ? 'Down'
        : now >= due ? 'Late' : last ? 'Up' : 'New';
      return {...check,events,due,status};
    });
  }
  const assets = new Set(['local.html','local.css','local.js','index.html','pulse.css','pulse.js','theme.js','favicon.svg','vendor/catcss.min.css']);
  const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
  const server = createServer(async (req,res) => {
    const send = (code,data) => {
      res.writeHead(code,{'Content-Type':'application/json'});
      res.end(JSON.stringify(data));
    };
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
    const host = '127.0.0.1:'+server.address().port;
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://'+host)
        || req.headers['sec-fetch-site'] === 'cross-site') return send(403,{error:'Local only'});
    const path = req.url.split('?')[0];
    try {
      if (req.method === 'GET') {
        if (path === '/api/checks') return send(200,snapshot());
        const file = path === '/' ? 'local.html' : path.slice(1);
        if (assets.has(file)) {
          const content = readFileSync(new URL(file,import.meta.url));
          res.writeHead(200,{'Content-Type':mime[extname(file)]+'; charset=utf-8'});
          return res.end(content);
        }
      }
      if (req.method === 'POST' && path === '/api/checks') {
        if (req.headers['content-type'] !== 'application/json') return send(415,{error:'JSON required'});
        let body = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 1024) return send(413,{error:'Request too large'});
        }
        let input;
        try { input = JSON.parse(body); } catch { return send(400,{error:'Invalid JSON'}); }
        const {name,period,grace} = input ?? {};
        if (typeof name !== 'string' || !name.trim() || name.length>64 ||
            !Number.isInteger(period) || period<5 || period>604800 ||
            !Number.isInteger(grace) || grace<0 || grace>86400) return send(400,{error:'Invalid check'});
        const id = randomUUID();
        db.prepare('INSERT INTO checks VALUES(?,?,?,?,?)').run(id,name.trim(),period,grace,Date.now());
        return send(201,{id});
      }
      const ping = path.match(/^\/ping\/([a-f0-9-]{36})(\/fail)?$/);
      if (req.method === 'POST' && ping) {
        if (!db.prepare('SELECT 1 FROM checks WHERE id=?').get(ping[1])) return send(404,{error:'Unknown check'});
        db.prepare('INSERT INTO signals(check_id,at,outcome) VALUES(?,?,?)').run(ping[1],Date.now(),ping[2]?'fail':'ok');
        return send(200,{received:true});
      }
      send(404,{error:'Not found'});
    } catch { send(500,{error:'Local operation failed'}); }
  });
  server.on('close',()=>db.close());
  return server.listen(port,'127.0.0.1');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  start().on('listening',()=>console.log('Pulse by CatCSS · http://127.0.0.1:4317/'));
}
