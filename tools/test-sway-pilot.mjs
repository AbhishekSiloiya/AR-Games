import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile, mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.AR_PLAYWRIGHT_MODULE||'playwright');

const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const origin='https://moon-pilot.test';
const out=path.resolve(process.env.AR_TEST_OUTPUT||'proof');
await mkdir(out,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.css':'text/css','.woff2':'font/woff2','.glb':'model/gltf-binary','.json':'application/json','.wasm':'application/wasm','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
async function routeBuild(page) {
  await page.route(origin+'/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/report')return route.fulfill({status:204});
    const pathname=url.pathname==='/'?'/index.html':url.pathname;
    const file=path.resolve('dist','.'+pathname);
    const body=await readFile(file).catch(()=>null);
    return route.fulfill(body?{status:200,contentType:types[path.extname(file)]??'application/octet-stream',body}:{status:404,body:'Missing '+pathname});
  });
}
async function boot(reducedMotion='no-preference') {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  await routeBuild(page);
  await page.addInitScript(()=>{Element.prototype.requestFullscreen=async()=>{};});
  await page.goto(origin+'/?sim');
  const button=(name)=>page.getByRole('button',{name,exact:typeof name==='string'});
  await button('Start').click();
  await button('Sway').click();
  const tile=page.locator('button.moon-poster[data-game="freeze"] img');
  assert.match(await tile.getAttribute('src'),/freeze-sway-pilot/);
  await tile.evaluate(img=>img.decode());
  await page.locator('button.moon-poster[data-game="freeze"]').screenshot({path:path.join(out,'06-freeze-poster.png')});
  await page.locator('.moon-player-chip').first().click();
  await button(/Meet the crew/).click();
  await button('Skip intro').click();
  assert.equal(await button('Cast Sway').getAttribute('aria-pressed'),'true');
  const portrait=page.locator('.moon-identity-main figure img');
  assert.match(await portrait.getAttribute('src'),/portrait-pilot/);
  await portrait.evaluate(img=>img.decode());
  await page.locator('dialog').screenshot({path:path.join(out,'07-chooser.png')});
  await button('Let’s play ↗').click();
  await button(/^Freeze —/).click();
  await button('Play').click();
  await button('Continue in simulator').click();
  await page.waitForFunction(()=>window.__freeze?.sway()?.character==='sway');
  return {page,button,errors};
}
try{
  if(process.argv.includes('--art')){
    const page=await browser.newPage({viewport:{width:820,height:820},deviceScaleFactor:1});
    await routeBuild(page);
    for(const pose of ['intro','hold']){
      await page.goto(origin+'/tools/sway-art.html?pose='+pose);
      await page.locator('[data-art-ready]').waitFor({state:'attached'});
      await page.locator('canvas').waitFor({state:'visible'});
      await page.screenshot({omitBackground:true,path:path.join(out,'art-'+pose+'.png')});
    }
  }else if(process.argv.includes('--motion')){
    const page=await browser.newPage({viewport:{width:460,height:460},deviceScaleFactor:1});
    await routeBuild(page);
    await page.goto(origin+'/tools/sway-art.html');
    await page.locator('[data-art-ready]').waitFor({state:'attached'});
    await page.locator('canvas').waitFor({state:'visible'});
    for(let i=0;i<30;i++){
      await page.evaluate(t=>window.renderSwayIntro(t),i/10);
      await page.screenshot({omitBackground:true,path:path.join(out,'intro-'+String(i).padStart(2,'0')+'.png')});
    }
  }else{
  const {page,button,errors}=await boot();
  const shot=(name)=>page.screenshot({path:path.join(out,name+'.png')});
  await page.waitForFunction(()=>window.__freeze.state.elapsed>.6);
  await shot('01-entrance');
  await page.waitForFunction(()=>window.__freeze.phase==='dance');
  const firstPose=await page.evaluate(()=>window.__freeze.sway().pose);
  let frame=0;
  while(await page.evaluate(()=>window.__freeze.phase==='dance')){
    await page.mouse.move(frame%2?670:930,frame%2?270:520);
    frame++;
    if(frame===12)await shot('02-groove');
    await new Promise(resolve=>setTimeout(resolve,90));
  }
  await page.waitForFunction(()=>window.__freeze.phase==='freeze'&&window.__freeze.state.elapsed>.32);
  const hold=await page.evaluate(()=>window.__freeze.sway());
  assert.notDeepEqual(hold.pose,firstPose);
  assert.ok(hold.feet[1][1]-hold.feet[0][1]>.3,'lifted foot visible');
  assert.ok(Math.abs(hold.feet[0][1]-hold.floor-.16*.92)<.09,'support ankle stays near the planted height');
  assert.equal(hold.rewardCount,0,'no Afterbeat at the whistle');
  await shot('03-freeze');
  await page.waitForFunction(()=>window.__freeze.sway().rewardCount===1&&window.__freeze.sway().ring);
  const bonus=await page.evaluate(()=>window.__freeze.snapshot());
  assert.equal(bonus.cleanHolds[0],1);
  await page.waitForTimeout(190);
  await shot('04-afterbeat');
  await button('Pause game').click();
  assert.equal((await page.evaluate(()=>window.__freeze.sway())).ring,false,'pause clears active visual reward');
  await button('Back to home').click();
  await button(/^Freeze —/).waitFor();
  assert.equal(await page.evaluate(()=>Boolean(window.__freeze)),false,'round actor is disposed on exit');
  assert.deepEqual(errors,[]);
  console.log('PASS live build: Sway choice, entrance, groove, one-foot freeze, earned Afterbeat, pause, exit');
  await page.close();
  const reduced=await boot('reduce');
  const pose=await reduced.page.evaluate(()=>window.__freeze.sway().pose);
  await reduced.page.waitForFunction(()=>window.__freeze.phase==='dance');
  assert.deepEqual(await reduced.page.evaluate(()=>window.__freeze.sway().pose),pose);
  await reduced.page.screenshot({path:path.join(out,'05-reduced-motion.png')});
  assert.deepEqual(reduced.errors,[]);
  console.log('PASS reduced motion keeps the partner steady through countdown and dance');
}
}finally{await browser.close();}

