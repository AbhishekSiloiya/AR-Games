import assert from 'node:assert/strict';
import fs from 'node:fs';
import {bootFreeze,enterFreeze} from './freeze-fixture.mjs';
const {chromium}=await import(process.env.AR_PLAYWRIGHT_MODULE||'playwright');
const out=process.env.AR_TEST_OUTPUT||'output/playwright/freeze-music';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1280,height:720},permissions:['camera']});const errors=[];page.on('pageerror',e=>errors.push(e.message));
const url=process.env.AR_GAME_TEST_URL||'http://127.0.0.1:5183/';
const shot=async name=>{await page.screenshot({path:`${out}/${name}.png`});if(await page.evaluate(()=>!!window.render_game_to_text))fs.writeFileSync(`${out}/${name}.json`,await page.evaluate(()=>window.render_game_to_text()));};
try{
 await page.goto(url+'music-review.html');assert.equal(await page.locator('audio').count(),3);
 for(let p=0;p<3;p++){
  await page.locator('audio').nth(p).evaluate(el=>el.play());await page.waitForFunction(p=>{const a=document.querySelectorAll('audio')[p];return a.readyState>=2&&a.currentTime>.08;},p);
  const status=await page.locator('audio').evaluateAll(els=>els.map(a=>({on:!a.paused,length:a.duration})));assert.equal(status.filter(a=>a.on).length,1);assert.ok(status[p].length>25&&status[p].length<31);
 }
 await shot('compare-desktop');await page.setViewportSize({width:640,height:360});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),640);await shot('compare-landscape');await page.setViewportSize({width:1280,height:720});
 await page.getByRole('button',{name:'Use The Lab in Freeze',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('romp.danceTrack')),'lab');
 // Capture actual Web Audio kick scheduling; do not simulate the audio clock.
 await page.addInitScript(()=>{const create=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){const osc=create.call(this),set=osc.frequency.setValueAtTime.bind(osc.frequency),start=osc.start.bind(osc);let kick=false;osc.frequency.setValueAtTime=(v,t)=>{if(v===140)kick=true;return set(v,t);};osc.start=(at)=>{if(kick)(window.__kicks??=[]).push(at);return start(at);};return osc;};});
 await bootFreeze(page,url);
 const clocks=await page.evaluate(async()=>{
  const a=await import('/src/audio.ts'),d=await import('/src/dance-music.ts');const context=a.audio(),destination=a.musicOut(),createGain=context.createGain.bind(context),buses=[];context.createGain=()=>{const node=createGain(),connect=node.connect.bind(node),disconnect=node.disconnect.bind(node);node.connect=(target,...args)=>{if(target===destination)buses.push({node,disconnected:false});return connect(target,...args);};node.disconnect=(...args)=>{const owned=buses.find(b=>b.node===node);if(owned)owned.disconnected=true;return disconnect(...args);};return node;};d.chooseDance('synth');window.__build=d.startDanceTrack(a.audio().currentTime+.05);window.__build.gate(false);await a.audio().resume();
  const rows=[];
  for(let round=0;round<5;round++){
   window.__build.gate(false);window.__build.setRound(round);window.__kicks=[];
   const now=a.audio().currentTime;window.__build.gate(true);const immediate=window.__kicks.slice();await new Promise(r=>setTimeout(r,180));rows.push({round,...a.music.diagnostics,immediate,now,kicks:window.__kicks.slice()});
  }
  window.__build.gate(false);window.__kicks=[];await new Promise(r=>setTimeout(r,180));const frozenKicks=window.__kicks.length;const staleBuses=buses.slice(0,-1).filter(b=>!b.disconnected).length;
  const tempo=a.music.diagnostics.bpm;await a.setAudioPaused(true);const before=a.audio().currentTime;await new Promise(r=>setTimeout(r,100));const after=a.audio().currentTime;await a.setAudioPaused(false);
  a.music.start('cosmic');window.__build.setRound(4);const other=a.music.diagnostics;window.__build.stop();const replacement=a.music.diagnostics;a.music.stop();return {rows,staleBuses,frozenKicks,tempo,before,after,other,replacement};
 });
 assert.deepEqual(clocks.rows.map(x=>x.bpm),[128,134,140,146,152]);assert.ok(clocks.rows.every(r=>r.immediate.length===1&&r.immediate[0]>=r.now&&r.immediate[0]-r.now<.06),'every dance return immediately queues its downbeat despite25ms timer cadence');assert.equal(clocks.staleBuses,0,'quick reopening disconnects all previous segment buses and queued notes');assert.equal(clocks.frozenKicks,0);assert.equal(clocks.before,clocks.after);assert.equal(clocks.other.bpm,132);assert.equal(clocks.replacement.theme,'cosmic');fs.writeFileSync(`${out}/audio-clock.json`,JSON.stringify(clocks,null,2));
 await enterFreeze(page);await page.evaluate(()=>{window.__fixture.auto=true;window.__freeze.state.schedule=[[7,3.5],[9,4],[6,3],[8,4.5],[7,4]];});const rounds=[];
 for(let cycle=0;cycle<5;cycle++){
  await page.waitForFunction(c=>window.__freeze?.cycle===c&&window.__freeze.dancing,cycle,{timeout:20000});const snap=await page.evaluate(()=>window.__freeze.snapshot());rounds.push(snap.music);assert.equal(snap.music.bpm,[128,134,140,146,152][cycle]);if(cycle===0||cycle===4)await shot(`round-${cycle+1}-build`);
 }
 await page.waitForSelector('.freeze-party-results',{timeout:20000});await page.waitForTimeout(1700);const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('romp.v1')).sessions.filter(s=>s.game==='freeze').at(-1));assert.equal(stored.score,15,'music tempo never changes earned score or round timing');fs.writeFileSync(`${out}/round-tempos.json`,JSON.stringify(rounds,null,2));await shot('full-build-results');assert.deepEqual(errors,[]);console.log('PASS3 native audio auditions, mutual exclusion, selection, actual5-round tempos/downbeat scheduling, freeze silence, paused audio time, session isolation and perfect15-coin round.');
}catch(e){await shot('failure').catch(()=>{});throw e;}finally{await browser.close();}
