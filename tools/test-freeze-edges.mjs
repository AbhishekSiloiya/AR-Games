const {chromium}=await import(process.env.AR_PLAYWRIGHT_MODULE||'playwright');
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {bootFreeze,enterFreeze} from './freeze-fixture.mjs';
const out=process.env.AR_TEST_OUTPUT||'output/playwright/freeze-edges';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const page=await browser.newPage({viewport:{width:1280,height:720},permissions:['camera'],reducedMotion:'reduce'});page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 // Short explicit test schedules preserve real capture timing; the main flow suite uses authored durations.
 await page.addInitScript(()=>{
   localStorage.setItem('romp.fx','off');localStorage.setItem('romp.v1',JSON.stringify({profiles:['Kid One','Kid Two','Guest'],sessions:[{who:'Kid One',game:'freeze',score:330,points:5,t:1,stars:3,stage:1}]}));
 });
 await bootFreeze(page,process.env.AR_GAME_TEST_URL||'http://127.0.0.1:5183/');await page.getByRole('button',{name:'Take turns',exact:true}).click();await enterFreeze(page);await page.evaluate(()=>{window.__fixture.auto=true;window.__freeze.state.schedule=Array.from({length:5},()=>[4,1.5]);});
 await page.waitForFunction(()=>window.__freeze.dancing);const angle=await page.evaluate(()=>window.__freeze.party.angle);await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>window.__freeze.party.angle),angle,'reduced motion holds disco');assert.equal(await page.evaluate(()=>window.__pc.root.findByName('freeze-ribbon-0-0').enabled),false);
 await page.evaluate(()=>{window.__fixture.auto=false;window.__fixture.modes=['still','still'];window.__fixture.capturedOld[0]=true;});
 await page.waitForFunction(()=>window.__freeze.recovering);const coins=await page.evaluate(()=>window.__freeze.scores);const time=await page.evaluate(()=>window.__freeze.time);await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>window.__freeze.time),time);assert.deepEqual(await page.evaluate(()=>window.__freeze.scores),coins);assert.equal(await page.evaluate(()=>window.__pc.root.findByName('freeze-wrist-0-0').enabled),false,'stale capture hides glove despite new receipts');
 await page.evaluate(()=>window.__fixture.capturedOld[0]=false);await page.waitForTimeout(30);await page.keyboard.press('Escape');await page.waitForTimeout(3400);await page.getByRole('button',{name:'Keep playing',exact:true}).click();await page.waitForTimeout(250);
 assert.equal(await page.evaluate(()=>window.__freeze.recovering),true,'manual pause cannot consume the camera reacquisition gate');
 await page.waitForFunction(()=>!window.__freeze.recovering,null,{timeout:8000});await page.evaluate(()=>window.__fixture.auto=true);
 await page.getByRole('button',{name:'Ready',exact:true}).waitFor({timeout:65000});assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('romp.v1')).sessions.length),1,'first turn is not attributed to the second profile early');assert.equal(await page.getByRole('button',{name:'Ready',exact:true}).isEnabled(),true);await page.getByRole('button',{name:'Ready',exact:true}).click({force:true}); // Animated legacy hand-hover states do not change the enabled action.
 await page.waitForFunction(()=>window.__freeze?.phase==='dance');await page.evaluate(()=>window.__freeze.state.schedule=Array.from({length:5},()=>[4,1.5]));await page.waitForFunction(()=>!!document.querySelector('.freeze-party-results'),null,{timeout:65000});
 const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('romp.v1')).sessions.filter(s=>s.game==='freeze'));assert.equal(rows[0].score,330);assert.deepEqual(rows.slice(1).map(s=>[s.who,s.score,s.freeze.cleanHolds]),[['Kid One',15,5],['Kid Two',15,5]]);assert.ok(rows.slice(1).every(s=>s.variant==='freeze-flow-coins-v2'));
 assert.deepEqual(await page.locator('.freeze-result-glow').allTextContents(),['Your disco✦✦✦✦✦5.0 / 5 glow','Your disco✦✦✦✦✦5.0 / 5 glow']);
 await page.waitForTimeout(2100);
 for(const viewport of [{width:1280,height:720},{width:640,height:360}]){
  await page.setViewportSize(viewport);await page.locator('.freeze-party-results').evaluate(el=>el.scrollTop=0);
  assert.ok(await page.locator('.freeze-party-results>h1').evaluate(el=>el.getBoundingClientRect().top>=0),'results heading remains reachable');
  await page.getByRole('button',{name:'Play again',exact:true}).scrollIntoViewIfNeeded();assert.ok(await page.getByRole('button',{name:'Play again',exact:true}).isVisible(),'replay remains reachable');
 }
 await page.setViewportSize({width:1280,height:720});await page.locator('.freeze-party-results').evaluate(el=>el.scrollTop=0);
 assert.deepEqual(await page.locator('.freeze-result-coins').allTextContents(),['15','15']);
 await page.screenshot({path:out+'/turns-results.png'});assert.deepEqual(errors,[]);console.log('PASS: stale capture vs new receipt, reduced motion/low effects, manual restart precedence, two complete shortened test turns, responsive results and legacy/profile persistence.');
}catch(error){await page.screenshot({path:out+'/failure.png'}).catch(()=>{});console.error(await page.evaluate(()=>window.render_game_to_text?.()).catch(()=>''));throw error;}finally{await browser.close();}
