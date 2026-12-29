import { start } from '../server.mjs';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
const folder = mkdtempSync(join(tmpdir(),'pulse-test-'));
const dir = pathToFileURL(folder+sep);
const now = Date.now;
let clock = now();
Date.now = () => clock;
let server, origin;
async function boot() {
  server = start(0,dir);
  await once(server,'listening');
  origin = 'http://127.0.0.1:'+server.address().port;
}
const checks = () => fetch(origin+'/api/checks').then(r=>r.json());
const status = async expected => assert.equal((await checks())[0].status,expected);
try {
  await boot();
  const response = await fetch(origin+'/api/checks',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name:'Backup',period:10,grace:5})});
  assert.equal(response.status,201);
  const {id} = await response.json();
  const ping = path => fetch(origin+'/ping/'+id+path,{method:'POST'});
  await status('New');
  await ping('');
  await status('Up');
  clock += 10000;
  await status('Late');
  clock += 5000;
  await status('Down');
  await ping('');
  await status('Up');
  await ping('/fail');
  await status('Down');
  await ping('');
  await new Promise(resolve=>server.close(resolve));
  await boot();
  await status('Up');
  assert.equal((await checks())[0].events.length,4);
  assert.equal((await fetch(origin+'/.pulse/pulse.sqlite')).status,404);
  assert.equal((await fetch(origin+'/api/checks',{headers:{Origin:'https://example.org'}})).status,403);
  console.log('OK: deadlines, signals, recovery, restart and access checks');
} finally {
  Date.now = now;
  if (server?.listening) await new Promise(resolve=>server.close(resolve));
  unlinkSync(join(folder,'pulse.sqlite'));
  rmdirSync(folder);
}
