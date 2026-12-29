import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { nextDue, requireValid } from './schedule.mjs';

function label(value,limit=64) {
  requireValid(typeof value==='string' && value.trim() && value.length<=limit,'Enter a valid name.');
  return value.trim();
}
export function openStore(folder) {
  mkdirSync(folder,{recursive:true});
  const file = fileURLToPath(new URL('pulse.sqlite',folder));
  const db = new DatabaseSync(file);
  const run = (sql,...args)=>db.prepare(sql).run(...args);
  const get = (sql,...args)=>db.prepare(sql).get(...args);
  const all = (sql,...args)=>db.prepare(sql).all(...args);
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const result=fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000');
  if (get('PRAGMA user_version').user_version===0) {
    if (get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='checks'")) {
      run('VACUUM INTO ?',file+'.before-011-'+randomUUID());
    }
    transaction(()=>db.exec(`
      CREATE TABLE IF NOT EXISTS checks(id TEXT PRIMARY KEY,name TEXT NOT NULL,period INTEGER NOT NULL,
        grace INTEGER NOT NULL,created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS signals(id INTEGER PRIMARY KEY, check_id TEXT NOT NULL REFERENCES checks(id),
        at INTEGER NOT NULL,outcome TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS recent ON signals(check_id,id DESC);
      CREATE TABLE projects(id TEXT PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE NOT NULL);
      INSERT INTO projects VALUES('default','Personal');
      ALTER TABLE checks ADD COLUMN project TEXT NOT NULL DEFAULT 'default';
      ALTER TABLE checks ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE checks ADD COLUMN cron TEXT NOT NULL DEFAULT '';
      ALTER TABLE checks ADD COLUMN zone TEXT NOT NULL DEFAULT 'UTC';
      ALTER TABLE checks ADD COLUMN paused INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE checks ADD COLUMN due INTEGER;
      ALTER TABLE checks ADD COLUMN outcome TEXT;
      UPDATE checks SET due=COALESCE((SELECT at FROM signals WHERE check_id=checks.id ORDER BY id DESC LIMIT 1),created)+period*1000,
        outcome=(SELECT outcome FROM signals WHERE check_id=checks.id ORDER BY id DESC LIMIT 1);
      PRAGMA user_version=1;
    `));
  }
  function volume() {
    const now=Date.now();
    return all(`SELECT check_id, CAST((?-at)/3600000 AS INTEGER) AS bucket,
      count(*) AS total, sum(outcome='fail') AS failed FROM signals
      WHERE at>? AND at<=? GROUP BY check_id,bucket`,now,now-86400000,now);
  }
  function checks() {
    const now = Date.now();
    return all('SELECT * FROM checks ORDER BY created DESC').map(c=>{
      const events=all('SELECT at,outcome FROM signals WHERE check_id=? ORDER BY id DESC LIMIT 36',c.id);
      const status = c.paused ? 'Paused' : c.outcome==='fail' || now>=c.due+c.grace*1000 ? 'Down'
        : now>=c.due ? 'Late' : c.outcome ? 'Up' : 'New';
      return {...c,tags:JSON.parse(c.tags),due:c.paused?null:c.due,status,events};
    });
  }
  function project(method,id,input) {
    if (id && !get('SELECT id FROM projects WHERE id=?',id)) return null;
    if (method==='DELETE') {
      requireValid(id!=='default' && !get('SELECT id FROM checks WHERE project=?',id),'Only empty custom projects can be deleted.');
      run('DELETE FROM projects WHERE id=?',id);
    } else {
      const name=label(input.name,40);
      requireValid(!get('SELECT id FROM projects WHERE name=? AND id<>?',name,id||''),'This project already exists.');
      if (id) run('UPDATE projects SET name=? WHERE id=?',name,id);
      else { id=randomUUID(); run('INSERT INTO projects VALUES(?,?)',id,name); }
    }
    return {id};
  }
  function change(method,id,input) {
    const old=id && get('SELECT * FROM checks WHERE id=?',id);
    if (id && !old) return null;
    const now=Date.now();
    if (method==='DELETE') {
      transaction(()=>{
        run('DELETE FROM signals WHERE check_id=?',id);
        run('DELETE FROM checks WHERE id=?',id);
      });
      return {id};
    }
    if (method==='PATCH') {
      requireValid(typeof input.paused==='boolean','Expected paused flag.');
      if (Boolean(old.paused)!==input.paused) {
        if (input.paused) run('UPDATE checks SET paused=1 WHERE id=?',id);
        else run('UPDATE checks SET paused=0,outcome=NULL,due=? WHERE id=?',nextDue(old,now),id);
      }
      return {id};
    }
    const {period=60,grace,project='default',tags=[],cron='',zone='UTC'}=input;
    const name=label(input.name);
    requireValid(Number.isInteger(period)&&period>=5&&period<=604800,'Period must be 5–604800 seconds.');
    requireValid(Number.isInteger(grace)&&grace>=0&&grace<=86400,'Grace must be 0–86400 seconds.');
    requireValid(typeof project==='string' && get('SELECT id FROM projects WHERE id=?',project),'Unknown project.');
    requireValid(Array.isArray(tags)&&tags.length<=12,'Use up to 12 tags.');
    const encoded=JSON.stringify([...new Set(tags.map(t=>label(t,24).toLowerCase()))]);
    requireValid(typeof cron==='string' && cron.length<=100 && typeof zone==='string' && zone.length<=80,'Invalid schedule.');
    const same=old && old.cron===cron && old.period===period && old.zone===zone;
    const due=same?old.due:nextDue({period,cron,zone},now);
    if (old) run('UPDATE checks SET name=?,period=?,grace=?,project=?,tags=?,cron=?,zone=?,due=?,outcome=? WHERE id=?',
      name,period,grace,project,encoded,cron,zone,due,same?old.outcome:null,id);
    else {
      id=randomUUID();
      run('INSERT INTO checks(id,name,period,grace,created,project,tags,cron,zone,due) VALUES(?,?,?,?,?,?,?,?,?,?)',
        id,name,period,grace,now,project,encoded,cron,zone,due);
    }
    return {id,due};
  }
  function ping(id,outcome) {
    const c=get('SELECT * FROM checks WHERE id=?',id);
    if (!c) return null;
    if (c.paused) return {received:false,paused:true};
    const at=Date.now();
    const due=nextDue(c,at);
    transaction(()=>{
      run('INSERT INTO signals(check_id,at,outcome) VALUES(?,?,?)',id,at,outcome);
      run('UPDATE checks SET due=?,outcome=? WHERE id=?',due,outcome,id);
    });
    return {received:true};
  }
  return {volume,checks,project,change,ping,projects:()=>all('SELECT * FROM projects ORDER BY name'),close:()=>db.close()};
}
