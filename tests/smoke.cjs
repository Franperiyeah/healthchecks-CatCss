const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const engines = require('playwright');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const headers = Object.fromEntries(require('../vercel.json').headers[0].headers.map(h => [h.key,h.value]));
const mime = {html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',jpg:'image/jpeg'};
const server = http.createServer((req,res) => {
  const name = req.url === '/' ? '/index.html' : req.url;
  if (!/^\/(vendor\/)?[a-zA-Z0-9.-]+$/.test(name)) return res.writeHead(404).end();
  const file = path.join(root,'dist',name);
  if (!fs.statSync(file,{throwIfNoEntry:false})?.isFile()) return res.writeHead(404).end();
  res.writeHead(200,{...headers,'Content-Type':(mime[name.split('.').pop()] || 'text/plain')+'; charset=utf-8'});
  res.end(fs.readFileSync(file));
});
async function run() {
  execFileSync(process.execPath,['build.mjs'],{cwd:root,stdio:'inherit'});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:'+server.address().port;
  const engine = process.env.BROWSER || 'chromium';
  const browser = await engines[engine].launch();
  try {
    for (const width of [1440,390,320]) {
      const p = await browser.newPage({viewport:{width,height:900},colorScheme:'dark',reducedMotion:'reduce'});
      p.setDefaultTimeout(4000);
      const errors = [];
      p.on('pageerror',e=>errors.push(e.message));
      p.on('requestfailed',r=>errors.push(r.url()));
      p.on('request',r=>{if(new URL(r.url()).origin!==origin) errors.push(r.url())});
      await p.goto(origin);
      const theme = () => p.locator('html').getAttribute('data-cat-theme');
      assert.equal(await theme(),'light');
      assert.equal(await p.locator('#theme').getAttribute('title'),'Dark mode');
      await p.evaluate(require('axe-core').source);
      async function scan(view) {
        const result = await p.evaluate(async () => {
          const report = await axe.run();
          return {issues:report.violations.map(v=>[v.id,v.nodes[0].target]),review:report.incomplete.map(v=>[v.id,v.nodes[0].target])};
        });
        console.log(engine,width,view,JSON.stringify(result));
        assert.deepEqual(result.issues,[]);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      }
      if (engine === 'webkit') await p.focus('.skip'); else await p.keyboard.press('Tab');
      await p.keyboard.press('Enter');
      assert.equal(await p.evaluate(()=>document.activeElement.id),'heading');
      await scan('overview');
      await p.click('#quick');
      await p.fill('#term','backup');
      await scan('search');
      await p.press('#term','Enter');
      await scan('drawer');
      await p.keyboard.press('Escape');
      await p.click('#simulate');
      assert.equal(await p.locator('#alerts .event').count(),3);
      await p.click('nav a[href="#incidents"]');
      await p.waitForSelector('#feed .Failed');
      await scan('incidents');
      await p.click('#simulate');
      await p.click('#feed .Healthy');
      assert.equal(await p.locator('#events li:nth-child(2)').getAttribute('class'),'Failed');
      await p.keyboard.press('Escape');
      await p.click('#restart');
      await p.click('#theme');
      for (const page of ['activity','checks','overview']) {
        await p.click('nav a[href="#'+page+'"]');
        await p.waitForSelector('nav a[aria-current][href="#'+page+'"]');
        await scan('dark '+page);
      }
      await p.fill('#query','invoice');
      assert.equal(await p.locator('.job').count(),1);
      await p.reload();
      assert.equal(await theme(),'dark');
      assert.equal(await p.locator('#theme').getAttribute('title'),'Light mode');
      await p.click('#theme');
      await p.reload();
      assert.equal(await theme(),'light');
      assert.deepEqual(errors,[]);
      await p.close();
    }
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
