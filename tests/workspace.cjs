const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {once}=require('node:events');
(async()=>{
  const {start}=await import('../server.mjs');
  const browser=await chromium.launch();
  try {
    for(const width of [1440,390,320]) {
      const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pulse-ui-'));
      const server=start(0,pathToFileURL(dir+path.sep));
      await once(server,'listening');
      const p=await browser.newPage({viewport:{width,height:900}});
      const errors=[];
      p.on('pageerror',error=>{console.log(error.message);errors.push(error)});
      p.setDefaultTimeout(2800);
      try {
        await p.goto('http://127.0.0.1:'+server.address().port);
        await p.click('#newProject');
        await p.fill('#confirm input','Platform');
        await p.click('#apply');
        await p.waitForFunction(()=>document.querySelector('#project').selectedOptions[0]?.text==='Platform');
        await p.click('#first');
        await p.fill('#form [name=name]','Daily backup');
        await p.fill('[name=tags]','billing, Prod, prod');
        await p.selectOption('[name=kind]','weekly');
        await p.fill('[name=zone]','Europe/Madrid');
        await p.click('#form button.primary');
        await p.waitForSelector('#drawer[open]');
        const cmd=await p.textContent('#command');
        await p.click('#success');
        await p.waitForSelector('#detail .Up');
        await p.click('#failure');
        await p.waitForSelector('#detail .Down');
        await p.click('#pause');
        await p.waitForSelector('#detail .Paused');
        assert(await p.isDisabled('#success'));
        await p.click('#pause');
        await p.waitForSelector('#detail .New');
        await p.click('#edit');
        await p.fill('#form [name=name]','Nightly backup');
        await p.click('#form button.primary');
        await p.waitForSelector('#detailName:text("Nightly backup")');
        assert.equal(await p.textContent('#command'),cmd);
        await p.click('#success');
        await p.waitForSelector('#detail .Up');
        await p.keyboard.press('Escape');
        await p.selectOption('#tag','prod');
        assert.equal(await p.locator('.chip').count(),2);
        assert.equal(await p.locator('#stats strong').textContent(),'3');
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
        await p.click('.job');
        await p.click('#remove');
        await p.click('#prompt [data-close]');
        await p.click('#remove');
        await p.click('#apply');
        await p.waitForSelector('#welcome');
        await p.click('a[href="#projects"]');
        await p.click('#feed .danger');
        await p.click('#apply');
        await p.waitForSelector('#feed .danger',{state:'detached'});
        assert.deepEqual(errors,[]);
        console.log('OK',width);
      } finally {
        await p.close();
        await new Promise(resolve=>server.close(resolve));
        fs.unlinkSync(path.join(dir,'pulse.sqlite'));
        fs.rmdirSync(dir);
      }
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
