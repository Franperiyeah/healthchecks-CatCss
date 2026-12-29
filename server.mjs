import { createServer } from 'node:http';
import { openStore } from './backend/store.mjs';
import { Invalid } from './backend/schedule.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extname } from 'node:path';

export function start(port = 4317, folder = new URL('./.pulse/', import.meta.url)) {
  const db = openStore(folder);
  const assets = new Set(['app/index.html','app/dashboard.css','app/dashboard.js','app/views.js','index.html','pulse.css','pulse.js','theme.js','favicon.svg','vendor/catcss.min.css']);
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
        if (path === '/api/checks') return send(200,db.checks());
        if (path === '/api/projects') return send(200,db.projects());
        if (path === '/api/workspace') return send(200,{projects:db.projects(),checks:db.checks(),volume:db.volume()});
        const file = path === '/' ? 'app/index.html' : path.slice(1);
        if (assets.has(file)) {
          const content = readFileSync(new URL(file,import.meta.url));
          res.writeHead(200,{'Content-Type':mime[extname(file)]+'; charset=utf-8'});
          return res.end(content);
        }
      }
      const route = path.match(/^\/api\/(checks|projects)(?:\/(default|[a-f0-9-]{36}))?$/);
      if (route) {
        const [,resource,id] = route;
        const methods = !id ? ['POST'] : resource==='projects' ? ['PUT','DELETE'] : ['PUT','DELETE','PATCH'];
        if (!methods.includes(req.method)) return send(405,{error:'Unsupported method'});
        let input = {};
        if (req.method !== 'DELETE') {
          if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415,{error:'JSON required'});
          let body = '';
          req.setEncoding('utf8');
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 4096) return send(413,{error:'Request too large'});
          }
          try { input=JSON.parse(body); } catch { return send(400,{error:'Invalid JSON'}); }
          if (!input || typeof input!=='object') return send(400,{error:'Invalid request'});
        }
        const result = (resource==='projects'?db.project:db.change)(req.method,id,input);
        if (!result) return send(404,{error:'Not found'});
        return send(id?200:201,result);
      }
      const ping = path.match(/^\/ping\/([a-f0-9-]{36})(\/fail)?$/);
      if (req.method==='POST' && ping) {
        const result=db.ping(ping[1],ping[2]?'fail':'ok');
        if (!result) return send(404,{error:'Unknown check'});
        return send(result.paused?409:200,result);
      }
      send(404,{error:'Not found'});
    } catch (error) {
      if (error instanceof Invalid) return send(400,{error:error.message});
      send(500,{error:'Local operation failed'});
    }
  });
  server.on('close',()=>db.close());
  return server.listen(port,'127.0.0.1');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  start().on('listening',()=>console.log('Pulse by CatCSS · http://127.0.0.1:4317/'));
}
