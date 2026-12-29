import { DatabaseSync } from 'node:sqlite';
import { openStore } from '../backend/store.mjs';
import { nextDue } from '../backend/schedule.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, unlinkSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
const next=(cron,date)=>new Date(nextDue({cron,zone:'Europe/Madrid'},Date.parse(date))).toISOString();
assert.equal(next('0 9 * * 1-5','2026-03-27T09:00Z'),'2026-03-30T07:00:00.000Z');
assert.equal(next('30 2 * * *','2026-03-28T08:00Z'),'2026-03-30T00:30:00.000Z');
assert.equal(next('30 2 * * *','2026-10-25T00:30Z'),'2026-10-26T01:30:00.000Z');
assert.equal(next('*/15 * * * *','2026-12-28T08:10Z'),'2026-12-28T08:15:00.000Z');
assert.throws(()=>next('0 0 31 2 *','2026-01-01T00:00Z'));
assert.throws(()=>next('*/0 * * * *','2026-01-01T00:00Z'));
const folder=mkdtempSync(join(tmpdir(),'pulse-migration-'));
const dir=pathToFileURL(folder+sep);
const db=new DatabaseSync(join(folder,'pulse.sqlite'));
db.exec(`CREATE TABLE checks(id TEXT PRIMARY KEY, name TEXT NOT NULL, period INTEGER NOT NULL, grace INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE TABLE signals(id INTEGER PRIMARY KEY, check_id TEXT NOT NULL REFERENCES checks(id),at INTEGER NOT NULL,outcome TEXT NOT NULL);
CREATE INDEX recent ON signals(check_id,id DESC);
INSERT INTO checks VALUES('original','Test',60,15,123);
INSERT INTO signals VALUES(1,'original',321,'ok');`);
db.close();
const store=openStore(dir);
try {
  assert(readdirSync(folder).some(f=>f.startsWith('pulse.sqlite.before-011-')));
  assert.equal(store.checks()[0].due,60321);
  const {id}=store.project('POST',null,{name:'Platform'});
  store.change('PUT','original',{name:'Legacy',period:60,grace:30,project:id,tags:['A','a']});
  assert.deepEqual(store.checks()[0].tags,['a']);
  assert.equal(store.checks()[0].events.length,1);
  assert.throws(()=>store.project('DELETE',id));
  store.change('PATCH','original',{paused:true});
  assert.equal(store.ping('original','ok').received,false);
  store.change('PATCH','original',{paused:false});
  assert.equal(store.checks()[0].status,'New');
  store.ping('original','fail');
  assert.equal(store.checks()[0].status,'Down');
  store.ping('original','ok');
  assert.equal(store.checks()[0].status,'Up');
  assert.equal(store.volume().reduce((sum,r)=>sum+r.total,0),2);
  store.change('DELETE','original');
  assert.equal(store.ping('original','ok'),null);
  store.project('DELETE',id);
  assert.equal(store.projects().length,1);
  console.log('OK: calendar, DST, migration, backup, projects, tags, pause, deletion');
} finally {
  store.close();
  for(const name of readdirSync(folder)) {
    if(name==='pulse.sqlite'||name.startsWith('pulse.sqlite.before-011-')) unlinkSync(join(folder,name));
  }
  rmdirSync(folder);
}
